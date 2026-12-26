-- NATBEDS V12 · installer APRÈS migration_v11_disponibilites.sql.
-- Les réservations et portefeuilles existants ne sont pas effacés.
BEGIN;
SET LOCAL search_path TO public, extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS highlights text[] NOT NULL DEFAULT ARRAY[]::text[];
COMMENT ON COLUMN public.hotels.address IS 'Adresse publique de l’établissement';
COMMENT ON COLUMN public.hotels.highlights IS 'Equipements vérifiés et communiqués par le fournisseur';
CREATE INDEX IF NOT EXISTS hotels_name_trgm_v12 ON public.hotels USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS hotels_city_trgm_v12 ON public.hotels USING gin (city gin_trgm_ops);
CREATE INDEX IF NOT EXISTS hotels_country_trgm_v12 ON public.hotels USING gin (country gin_trgm_ops);
CREATE INDEX IF NOT EXISTS rates_nightly_v12 ON public.rates (hotel_id,room_name,board,date_start,date_end);
CREATE INDEX IF NOT EXISTS inventory_room_date_v12 ON public.room_inventory_v11(room_id,stay_date);

-- En cas de chevauchement, REFUSER le tarif ambigu au lieu de choisir arbitrairement.
-- Une nuitée ne doit correspondre qu'à un seul tarif pour la variante choisie.
CREATE OR REPLACE FUNCTION public.nightly_price_v12(
 p_hotel uuid,p_room text,p_board text,p_night date,p_fare text)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer;v_price numeric;
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_fare NOT IN ('refundable','nonrefundable') THEN RAISE EXCEPTION 'Type de tarif inconnu'; END IF;
 SELECT count(*),max(CASE WHEN p_fare='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END)
 INTO v_count,v_price
 FROM public.rates r
 WHERE r.hotel_id=p_hotel AND r.room_name=p_room AND r.board=p_board
 AND p_night BETWEEN r.date_start AND r.date_end
 AND (CASE WHEN p_fare='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END) IS NOT NULL;
 IF v_count>1 THEN RETURN NULL;END IF; -- Non affiché en recherche ; réservation refusée faute de prix unique.
 RETURN v_price;
END $$;
REVOKE ALL ON FUNCTION public.nightly_price_v12(uuid,text,text,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.nightly_price_v12(uuid,text,text,date,text) TO authenticated;

-- Recherche = somme des nuitées (départ exclu) + majoration, pour 1 chambre.
-- L'option est visible seulement si TOUTES les nuits ont un tarif non ambigu.
CREATE OR REPLACE FUNCTION public.hotel_options_v11(p_hotel uuid,p_checkin date,p_checkout date)
RETURNS TABLE(hotel_id uuid,room_name text,room_label text,room_description text,room_photo text,capacity integer,board text,fare_type text,total_price numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_checkin IS NULL OR p_checkout IS NULL OR p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 RETURN QUERY
 WITH variants AS (
  SELECT DISTINCT r.room_name,r.board,f.fare_type
  FROM public.rates r CROSS JOIN (VALUES('refundable'::text),('nonrefundable'::text)) f(fare_type)
  WHERE r.hotel_id=p_hotel AND (CASE WHEN f.fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END) IS NOT NULL
 ), nightly AS (
  SELECT v.room_name,v.board,v.fare_type,
   count(*) FILTER(WHERE p.price IS NOT NULL) AS priced_nights,sum(p.price) AS net
  FROM variants v CROSS JOIN generate_series(p_checkin,p_checkout-1,interval '1 day') n(night)
  CROSS JOIN LATERAL (SELECT public.nightly_price_v12(p_hotel,v.room_name,v.board,n.night::date,v.fare_type) AS price) p
  GROUP BY v.room_name,v.board,v.fare_type
 )
 SELECT h.id,rt.name,coalesce(nullif(rt.display_name,''),rt.name),rt.description,rt.photo_url,
 rt.capacity,n.board,n.fare_type,round(n.net*(1+coalesce(m.markup_percent,a.markup_percent)/100),2)
 FROM public.hotels h
 JOIN public.room_types rt ON rt.hotel_id=h.id AND rt.is_public=true
 JOIN nightly n ON n.room_name=rt.name AND n.priced_nights=(p_checkout-p_checkin)
 JOIN public.agencies a ON a.id=public.my_agency() AND a.approved
 LEFT JOIN public.agency_hotel_markups m ON m.agency_id=a.id AND m.hotel_id=h.id
 WHERE h.id=p_hotel AND h.status='published'
 ORDER BY round(n.net*(1+coalesce(m.markup_percent,a.markup_percent)/100),2),rt.name,n.board;
END $$;

-- Recherche souple par hôtel, ville et pays, y compris les petites fautes.
CREATE OR REPLACE FUNCTION public.hotel_search_v11(p_checkin date,p_checkout date,p_city text DEFAULT '',p_rooms integer DEFAULT 1,p_adults integer DEFAULT 2,p_children integer DEFAULT 0)
RETURNS TABLE(hotel_id uuid,hotel_name text,city text,country text,stars integer,cover_url text,description text,from_price numeric,options_count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE v_term text:=trim(coalesce(p_city,''));
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_rooms NOT BETWEEN 1 AND 5 OR p_adults NOT BETWEEN 1 AND 20 OR p_children NOT BETWEEN 0 AND 20 THEN RAISE EXCEPTION 'Composition invalide'; END IF;
 IF p_checkin IS NULL OR p_checkout IS NULL OR p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 RETURN QUERY SELECT h.id,h.name,h.city,h.country,h.stars,h.cover_url,h.description,min(o.total_price*p_rooms),count(*)
 FROM public.hotels h CROSS JOIN LATERAL public.hotel_options_v11(h.id,p_checkin,p_checkout) o
 WHERE h.status='published' AND o.capacity*p_rooms>=p_adults+p_children
 AND (v_term='' OR h.name ILIKE '%'||v_term||'%' OR h.city ILIKE '%'||v_term||'%' OR h.country ILIKE '%'||v_term||'%'
 OR similarity(h.name,v_term)>=0.3 OR similarity(h.city,v_term)>=0.3 OR similarity(h.country,v_term)>=0.3)
 GROUP BY h.id ORDER BY min(o.total_price*p_rooms),h.name;
END $$;

-- Les comptes existants conservent leurs droits : réglages du support modifiables uniquement par admin.
CREATE TABLE IF NOT EXISTS public.natbeds_settings_v12 (
 id text PRIMARY KEY CHECK(id='main'),support_whatsapp text NOT NULL DEFAULT '',updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.natbeds_settings_v12(id) VALUES('main') ON CONFLICT DO NOTHING;
ALTER TABLE public.natbeds_settings_v12 ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS natbeds_settings_read_v12 ON public.natbeds_settings_v12;
CREATE POLICY natbeds_settings_read_v12 ON public.natbeds_settings_v12 FOR SELECT TO authenticated USING(true);
DROP POLICY IF EXISTS natbeds_settings_admin_v12 ON public.natbeds_settings_v12;
CREATE POLICY natbeds_settings_admin_v12 ON public.natbeds_settings_v12 FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
GRANT SELECT,UPDATE(support_whatsapp,updated_at) ON public.natbeds_settings_v12 TO authenticated;
-- La réservation définitive utilise le MEME prix quotidien que la recherche.
CREATE OR REPLACE FUNCTION public.submit_booking_v11(
 p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_guest text,
 p_room_count integer,p_adults integer,p_children integer,p_fare_type text,
 p_email text,p_phone text,p_nationality text,p_special text,p_guests jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a uuid;v_room uuid;v_capacity integer;v_markup numeric;v_net numeric:=0;v_price numeric;v_needed numeric;v_available numeric;v_id uuid;v_auto boolean;v_nights int;v_days int;v_payee text;v_payee_type text;v_date date;v_nightly numeric;
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_room_count NOT BETWEEN 1 AND 5 OR p_adults NOT BETWEEN 1 AND 20 OR p_children NOT BETWEEN 0 AND 20 OR p_fare_type NOT IN ('refundable','nonrefundable') THEN RAISE EXCEPTION 'Paramètres invalides'; END IF;
 IF p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 OR p_checkin IS NULL THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 IF length(trim(coalesce(p_guest,'')))<3 OR length(trim(coalesce(p_email,'')))<5 OR position('@' IN p_email)=0 OR length(trim(coalesce(p_phone,'')))<5 OR length(trim(coalesce(p_nationality,'')))<2 THEN RAISE EXCEPTION 'Coordonnées invalides'; END IF;
 IF jsonb_typeof(p_guests)<>'array' OR jsonb_array_length(p_guests)<1 OR jsonb_array_length(p_guests)>40 OR length(coalesce(p_special,''))>1500 THEN RAISE EXCEPTION 'Voyageurs invalides'; END IF;
 a:=public.my_agency();
 -- Sérialisation des demandes d'une même agence et de la même chambre.
 SELECT ag.markup_percent INTO v_markup FROM public.agencies ag WHERE ag.id=a AND ag.approved FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence inactive'; END IF;
 SELECT rt.id,rt.capacity INTO v_room,v_capacity FROM public.room_types rt JOIN public.hotels h ON h.id=rt.hotel_id
 WHERE rt.hotel_id=p_hotel AND rt.name=p_room AND rt.is_public=true AND h.status='published';
 IF v_room IS NULL OR p_adults+p_children>v_capacity*p_room_count THEN RAISE EXCEPTION 'Chambre ou capacité invalide'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(v_room::text)::bigint);
 FOR v_date IN SELECT g::date FROM generate_series(p_checkin,p_checkout-1,'1 day'::interval) g LOOP
  v_nightly:=public.nightly_price_v12(p_hotel,p_room,p_board,v_date,p_fare_type);
  IF v_nightly IS NULL THEN RAISE EXCEPTION 'Tarif % indisponible pour le %',p_fare_type,v_date; END IF;
  v_net:=v_net+v_nightly;
 END LOOP;
 SELECT coalesce(m.markup_percent,v_markup) INTO v_markup FROM public.agency_hotel_markups m WHERE m.agency_id=a AND m.hotel_id=p_hotel;
 IF NOT FOUND THEN SELECT markup_percent INTO v_markup FROM public.agencies WHERE id=a;END IF;
 v_net:=round(v_net*p_room_count,2);v_needed:=round((v_net/p_room_count)*(1+v_markup/100),2)*p_room_count;
 SELECT coalesce(sum(e.amount_eur),0)-(SELECT coalesce(sum(b.amount_eur),0) FROM public.booking_holds_v7 b WHERE b.agency_id=a AND b.state='active')
 INTO v_available FROM public.wallet_entries e WHERE e.agency_id=a;
 IF v_available<v_needed THEN RAISE EXCEPTION 'Crédit insuffisant';END IF;
 -- v_auto recalculé : sans grille complète = demande manuelle ; Stop Sale = demande manuelle (aucune réduction de stock).
 SELECT (count(*)=p_checkout-p_checkin AND coalesce(bool_and(i.available>=p_room_count AND NOT i.stop_sale),false))
 INTO v_auto FROM public.room_inventory_v11 i WHERE i.room_id=v_room AND i.stay_date>=p_checkin AND i.stay_date<p_checkout;
 INSERT INTO public.booking_requests(agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,total_eur,net_total_eur,room_count,adults,children,price_snapshot,fare_type_v11,confirmation_source_v11)
 VALUES(a,p_hotel,p_room,p_board,p_checkin,p_checkout,trim(p_guest),v_needed,v_net,p_room_count,p_adults,p_children,
 jsonb_build_object('fare_type',p_fare_type,'net_eur',v_net,'agency_eur',v_needed,'markup_percent',v_markup,'currency','EUR'),p_fare_type,CASE WHEN v_auto THEN 'inventory' ELSE 'manual' END) RETURNING id INTO v_id;
 INSERT INTO public.booking_guest_details_v8(booking_id,contact_email,contact_phone,nationality,special_requests,guests)
 VALUES(v_id,trim(p_email),trim(p_phone),trim(p_nationality),coalesce(p_special,''),p_guests);
 INSERT INTO public.booking_holds_v7(booking_id,agency_id,amount_eur) VALUES(v_id,a,v_needed);
 IF v_auto THEN
  UPDATE public.room_inventory_v11 SET available=available-p_room_count,updated_at=now()
  WHERE room_id=v_room AND stay_date>=p_checkin AND stay_date<p_checkout;
  INSERT INTO public.booking_inventory_v11(booking_id,room_id,stay_date,rooms)
  SELECT v_id,v_room,g::date,p_room_count FROM generate_series(p_checkin,p_checkout-1,'1 day'::interval) g;
  INSERT INTO public.wallet_entries(agency_id,amount_eur,entry_type,note,booking_id) VALUES(a,-v_needed,'booking_debit','Confirmation automatique du stock NATBEDS',v_id);
  UPDATE public.booking_holds_v7 SET state='captured',finalized_at=now() WHERE booking_id=v_id;
  SELECT coalesce(d.name,h.name),CASE WHEN h.dmc_id IS NULL THEN 'hotel' ELSE 'dmc' END INTO v_payee,v_payee_type
  FROM public.hotels h LEFT JOIN public.dmcs d ON d.id=h.dmc_id WHERE h.id=p_hotel;
  INSERT INTO public.supplier_payables(beneficiary_name,beneficiary_type,booking_id,amount_eur,reference,status)
  VALUES(v_payee,v_payee_type,v_id,v_net,'RES-'||left(v_id::text,8),'draft');
  UPDATE public.booking_requests SET status='confirmed',confirmation_code_v11='NAT-'||upper(left(replace(v_id::text,'-',''),10)) WHERE id=v_id;
 ELSE
  INSERT INTO public.finance_audit(event,entity_id,details) VALUES('booking_pending_v11',v_id,jsonb_build_object('stock_status','manual confirmation','amount',v_needed));
 END IF;
 RETURN v_id;
END $$;


-- Un import ne supprime pas une variante dont la cellule est vide.
CREATE OR REPLACE FUNCTION public.import_rate_variants_v11(p_hotel uuid,p_lines jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_hotel public.hotels%ROWTYPE;x jsonb;v_ref numeric;v_non numeric;v_start date;v_end date;v_room text;v_board text;v_count integer:=0;
BEGIN
 SELECT * INTO v_hotel FROM public.hotels WHERE id=p_hotel;
 IF NOT FOUND OR NOT ((v_hotel.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5()) OR (v_hotel.dmc_id IS NULL AND public.is_admin())) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 IF jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)>2000 OR jsonb_array_length(p_lines)=0 THEN RAISE EXCEPTION 'Import invalide'; END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
  v_room:=x->>'room_name';v_board:=x->>'board';v_start:=(x->>'date_start')::date;v_end:=(x->>'date_end')::date;
  v_ref:=nullif(x->>'refundable_price','')::numeric;v_non:=nullif(x->>'nonrefundable_price','')::numeric;
  IF v_ref IS NULL AND v_non IS NULL THEN CONTINUE;END IF;
  IF v_ref<0 OR v_non<0 OR v_start>v_end OR v_board NOT IN('RO','BB','HB','FB','ALL IN') OR NOT EXISTS(SELECT 1 FROM public.room_types WHERE hotel_id=p_hotel AND name=v_room)
   THEN RAISE EXCEPTION 'Ligne tarifaire invalide : %',x;END IF;
  IF EXISTS(SELECT 1 FROM public.rates r WHERE r.hotel_id=p_hotel AND r.room_name=v_room AND r.board=v_board
   AND r.date_start<=v_end AND r.date_end>=v_start
   AND NOT (r.date_start=v_start AND r.date_end=v_end)
   AND ((v_ref IS NOT NULL AND r.refundable_price IS NOT NULL) OR (v_non IS NOT NULL AND r.nonrefundable_price IS NOT NULL)))
   THEN RAISE EXCEPTION 'Chevauchement tarifaire % / % : % - %',v_room,v_board,v_start,v_end;END IF;
  INSERT INTO public.rates(hotel_id,room_name,board,date_start,date_end,net_price,refundable_price,nonrefundable_price)
  VALUES(p_hotel,v_room,v_board,v_start,v_end,coalesce(v_ref,v_non),v_ref,v_non)
  ON CONFLICT(hotel_id,room_name,board,date_start,date_end)
  DO UPDATE SET refundable_price=coalesce(EXCLUDED.refundable_price,public.rates.refundable_price),
   nonrefundable_price=coalesce(EXCLUDED.nonrefundable_price,public.rates.nonrefundable_price),
   net_price=coalesce(EXCLUDED.refundable_price,public.rates.refundable_price,EXCLUDED.nonrefundable_price,public.rates.nonrefundable_price);
  v_count:=v_count+1;
 END LOOP;
 RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.import_rate_variants_v11(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_rate_variants_v11(uuid,jsonb) TO authenticated;

-- Les deux imports font partie d'une même transaction PostgreSQL.
CREATE OR REPLACE FUNCTION public.import_hotel_excel_v12(p_hotel uuid,p_rates jsonb,p_promotions jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer;promo jsonb;season jsonb;v_id uuid;
BEGIN
 -- Important : ne PAS appeler l'ancienne fonction import_hotel_excel_v6 : elle supprime
 -- toutes les grilles de l'intervalle de saison. Ici l'import est non destructif.
 v_count:=public.import_rate_variants_v11(p_hotel,p_rates);
 IF jsonb_typeof(p_promotions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_promotions)>30 THEN RAISE EXCEPTION 'Promotions invalides'; END IF;
 FOR promo IN SELECT value FROM jsonb_array_elements(p_promotions) LOOP
  IF coalesce(promo->>'code','') NOT IN ('CHILD_0_2','CHILD_2_6','CHILD_6_11','THIRD_ADULT','EARLY_BOOKING','HONEYMOON','SENIOR') OR (promo->>'discount_percent')::numeric NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Promotion invalide';END IF;
  INSERT INTO public.hotel_promotions(hotel_id,code,label,kind,discount_percent,imported)
  VALUES(p_hotel,promo->>'code',promo->>'label',promo->>'kind',(promo->>'discount_percent')::numeric,true)
  ON CONFLICT(hotel_id,code) DO UPDATE SET discount_percent=excluded.discount_percent,imported=true,updated_at=now()
  RETURNING id INTO v_id;
  -- Ne remplacer que les périodes explicitement présentes dans le fichier.
  FOR season IN SELECT value FROM jsonb_array_elements(coalesce(promo->'periods','[]'::jsonb)) LOOP
   IF (season->>'discount_percent')::numeric NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Promotion saisonnière invalide';END IF;
   DELETE FROM public.hotel_promotion_periods
   WHERE promotion_id=v_id AND date_start=(season->>'date_start')::date AND date_end=(season->>'date_end')::date;
   INSERT INTO public.hotel_promotion_periods(promotion_id,date_start,date_end,discount_percent)
   VALUES(v_id,(season->>'date_start')::date,(season->>'date_end')::date,(season->>'discount_percent')::numeric);
  END LOOP;
 END LOOP;
 RETURN v_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.import_hotel_excel_v6(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.import_hotel_excel_v12(uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_hotel_excel_v12(uuid,jsonb,jsonb) TO authenticated;

COMMIT;
