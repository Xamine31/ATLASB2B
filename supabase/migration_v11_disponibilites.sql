-- NATBEDS V11 · à exécuter APRÈS les migrations V5 à V10.5, sur une copie de la base.
-- Les écritures ci-dessous restent fictives. Aucun virement bancaire n'est initié.
BEGIN;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS property_type text NOT NULL DEFAULT 'hotel';
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_property_type_v11_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_property_type_v11_check CHECK (property_type IN ('hotel','aparthotel','apartment'));
ALTER TABLE public.rates ADD COLUMN IF NOT EXISTS refundable_price numeric(12,2);
ALTER TABLE public.rates ADD COLUMN IF NOT EXISTS nonrefundable_price numeric(12,2);
UPDATE public.rates SET refundable_price=net_price WHERE refundable_price IS NULL AND nonrefundable_price IS NULL;
ALTER TABLE public.rates DROP CONSTRAINT IF EXISTS rates_variants_positive_v11;
ALTER TABLE public.rates ADD CONSTRAINT rates_variants_positive_v11 CHECK (
 (refundable_price IS NULL OR refundable_price>=0) AND (nonrefundable_price IS NULL OR nonrefundable_price>=0)
 AND (refundable_price IS NOT NULL OR nonrefundable_price IS NOT NULL)
);
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS fare_type_v11 text NOT NULL DEFAULT 'refundable';
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS confirmation_code_v11 text;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS confirmation_source_v11 text NOT NULL DEFAULT 'manual';
GRANT SELECT (fare_type_v11,confirmation_code_v11,confirmation_source_v11) ON public.booking_requests TO authenticated;
ALTER TABLE public.booking_requests DROP CONSTRAINT IF EXISTS booking_fare_type_v11_check;
ALTER TABLE public.booking_requests ADD CONSTRAINT booking_fare_type_v11_check CHECK(fare_type_v11 IN ('refundable','nonrefundable'));

CREATE TABLE IF NOT EXISTS public.room_inventory_v11 (
 room_id uuid NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
 stay_date date NOT NULL,
 available integer NOT NULL CHECK(available>=0 AND available<=10000),
 stop_sale boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(room_id,stay_date)
);
CREATE INDEX IF NOT EXISTS inventory_v11_stay_idx ON public.room_inventory_v11(stay_date);
ALTER TABLE public.room_inventory_v11 ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.room_inventory_v11 TO authenticated;
DROP POLICY IF EXISTS inventory_v11_read ON public.room_inventory_v11;
CREATE POLICY inventory_v11_read ON public.room_inventory_v11 FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.room_types rt JOIN public.hotels h ON h.id=rt.hotel_id
 WHERE rt.id=room_id AND (public.is_admin() OR h.dmc_id=public.my_dmc() OR (h.status='published' AND public.is_approved_agency())))
);

CREATE TABLE IF NOT EXISTS public.booking_inventory_v11 (
 booking_id uuid NOT NULL REFERENCES public.booking_requests(id) ON DELETE RESTRICT,
 room_id uuid NOT NULL REFERENCES public.room_types(id),
 stay_date date NOT NULL,
 rooms integer NOT NULL CHECK(rooms BETWEEN 1 AND 100),
 PRIMARY KEY(booking_id,stay_date)
);
ALTER TABLE public.booking_inventory_v11 ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.booking_inventory_v11 TO authenticated;
DROP POLICY IF EXISTS booking_inventory_v11_read ON public.booking_inventory_v11;
CREATE POLICY booking_inventory_v11_read ON public.booking_inventory_v11 FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.booking_requests b WHERE b.id=booking_id AND
 (public.is_admin() OR b.agency_id=public.my_agency() OR EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=b.hotel_id AND h.dmc_id=public.my_dmc())))
);

CREATE TABLE IF NOT EXISTS public.voucher_outbox_v11 (
 booking_id uuid PRIMARY KEY REFERENCES public.booking_requests(id) ON DELETE RESTRICT,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed')),
 attempts integer NOT NULL DEFAULT 0,
 last_error text,
 delivered_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION public.claim_voucher_v11(p_booking uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
 UPDATE public.voucher_outbox_v11 SET status='sending',attempts=attempts+1,last_error=NULL
 WHERE booking_id=p_booking AND status IN('pending','failed') RETURNING booking_id INTO v_id;
 RETURN v_id IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION public.claim_voucher_v11(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_voucher_v11(uuid) TO service_role;
ALTER TABLE public.voucher_outbox_v11 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voucher_outbox_v11 FROM anon,authenticated;
GRANT SELECT ON public.voucher_outbox_v11 TO authenticated;
CREATE POLICY voucher_outbox_admin_v11 ON public.voucher_outbox_v11 FOR SELECT TO authenticated USING(public.is_admin());

-- Ce trigger couvre aussi les confirmations manuelles déjà existantes.
CREATE OR REPLACE FUNCTION public.enqueue_voucher_v11() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF new.status='confirmed' AND (tg_op='INSERT' OR old.status IS DISTINCT FROM 'confirmed') THEN
  INSERT INTO public.voucher_outbox_v11(booking_id) VALUES(new.id) ON CONFLICT DO NOTHING;
 END IF;
 RETURN new;
END $$;
DROP TRIGGER IF EXISTS booking_confirmed_enqueue_v11 ON public.booking_requests;
CREATE TRIGGER booking_confirmed_enqueue_v11 AFTER INSERT OR UPDATE OF status ON public.booking_requests
FOR EACH ROW EXECUTE FUNCTION public.enqueue_voucher_v11();
INSERT INTO public.voucher_outbox_v11(booking_id)
SELECT id FROM public.booking_requests WHERE status='confirmed' ON CONFLICT DO NOTHING;

-- Un DMC modifie uniquement le stock de ses hôtels ; l'admin gère uniquement les contrats directs.
CREATE OR REPLACE FUNCTION public.set_room_inventory_v11(p_room uuid,p_from date,p_to date,p_available integer,p_stop boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_hotel public.hotels%ROWTYPE; v_count integer;
BEGIN
 SELECT h.* INTO v_hotel FROM public.room_types rt JOIN public.hotels h ON h.id=rt.hotel_id WHERE rt.id=p_room;
 IF NOT FOUND THEN RAISE EXCEPTION 'Chambre introuvable'; END IF;
 IF NOT ((v_hotel.dmc_id IS NOT NULL AND v_hotel.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5())
    OR (v_hotel.dmc_id IS NULL AND public.is_admin())) THEN RAISE EXCEPTION 'Vous ne gérez pas cet hôtel'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to>p_from+366 OR p_from<current_date-365 THEN RAISE EXCEPTION 'Période invalide'; END IF;
 IF p_available IS NULL OR p_available<0 OR p_available>10000 THEN RAISE EXCEPTION 'Disponibilité invalide'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_room::text)::bigint);
 -- Une opération de stock ne doit pas remettre des chambres déjà consommées en circulation par mégarde : l'opérateur ajuste le stock restant.
 INSERT INTO public.room_inventory_v11(room_id,stay_date,available,stop_sale,updated_at)
 SELECT p_room,g::date,p_available,p_stop,now() FROM generate_series(p_from,p_to,'1 day'::interval) g
 ON CONFLICT(room_id,stay_date) DO UPDATE SET available=excluded.available,stop_sale=excluded.stop_sale,updated_at=now();
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.set_room_inventory_v11(uuid,date,date,integer,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_room_inventory_v11(uuid,date,date,integer,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.import_inventory_v11(p_hotel uuid,p_lines jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_line jsonb;v_room uuid;v_hotel public.hotels%ROWTYPE;v_count integer:=0;v_date date;v_available integer;v_stop boolean;
BEGIN
 SELECT * INTO v_hotel FROM public.hotels WHERE id=p_hotel;
 IF NOT FOUND OR NOT ((v_hotel.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5()) OR (v_hotel.dmc_id IS NULL AND public.is_admin())) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 IF jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)>2000 OR jsonb_array_length(p_lines)=0 THEN RAISE EXCEPTION 'Import invalide'; END IF;
 FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
  SELECT id INTO v_room FROM public.room_types WHERE hotel_id=p_hotel AND name=v_line->>'room_name';
  IF v_room IS NULL THEN RAISE EXCEPTION 'Chambre inconnue : %',v_line->>'room_name'; END IF;
  v_date:=(v_line->>'stay_date')::date;
  v_available:=(v_line->>'available')::integer;
  v_stop:=coalesce((v_line->>'stop_sale')::boolean,false);
  PERFORM public.set_room_inventory_v11(v_room,v_date,v_date,v_available,v_stop);
  v_count:=v_count+1;
 END LOOP;
 RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.import_inventory_v11(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_inventory_v11(uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.import_rate_variants_v11(p_hotel uuid,p_lines jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_hotel public.hotels%ROWTYPE; x jsonb;v_ref numeric;v_non numeric;v_start date;v_end date;v_room text;v_board text;v_count int:=0;
BEGIN
 SELECT * INTO v_hotel FROM public.hotels WHERE id=p_hotel;
 IF NOT FOUND OR NOT ((v_hotel.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5()) OR (v_hotel.dmc_id IS NULL AND public.is_admin())) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 IF jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)>2000 OR jsonb_array_length(p_lines)=0 THEN RAISE EXCEPTION 'Import invalide'; END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
  v_room:=x->>'room_name';v_board:=x->>'board';v_start:=(x->>'date_start')::date;v_end:=(x->>'date_end')::date;
  v_ref:=nullif(x->>'refundable_price','')::numeric;v_non:=nullif(x->>'nonrefundable_price','')::numeric;
  IF v_ref IS NULL AND v_non IS NULL THEN CONTINUE; END IF;
  IF v_ref<0 OR v_non<0 OR v_start>v_end OR v_board NOT IN('RO','BB','HB','FB','ALL IN') OR NOT EXISTS(SELECT 1 FROM public.room_types WHERE hotel_id=p_hotel AND name=v_room)
   THEN RAISE EXCEPTION 'Ligne tarifaire invalide : %',x; END IF;
  INSERT INTO public.rates(hotel_id,room_name,board,date_start,date_end,net_price,refundable_price,nonrefundable_price)
  VALUES(p_hotel,v_room,v_board,v_start,v_end,coalesce(v_ref,v_non),v_ref,v_non)
  ON CONFLICT(hotel_id,room_name,board,date_start,date_end)
  DO UPDATE SET net_price=excluded.net_price,refundable_price=excluded.refundable_price,nonrefundable_price=excluded.nonrefundable_price;
  v_count:=v_count+1;
 END LOOP;
 RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.import_rate_variants_v11(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_rate_variants_v11(uuid,jsonb) TO authenticated;


-- Liste de prix par type de politique. Le contrôle de chaque nuit est réalisé dans PostgreSQL.
CREATE OR REPLACE FUNCTION public.hotel_options_v11(p_hotel uuid,p_checkin date,p_checkout date)
RETURNS TABLE(hotel_id uuid,room_name text,room_label text,room_description text,room_photo text,capacity integer,board text,fare_type text,total_price numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_checkin IS NULL OR p_checkout IS NULL OR p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 RETURN QUERY
 SELECT h.id,rt.name,coalesce(nullif(rt.display_name,''),rt.name),rt.description,rt.photo_url,rt.capacity,r.board,f.fare_type,
 round(sum(CASE WHEN f.fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END)
   *(1+coalesce(m.markup_percent,a.markup_percent)/100),2)
 FROM public.hotels h JOIN public.room_types rt ON rt.hotel_id=h.id AND rt.is_public=true
 JOIN public.rates r ON r.hotel_id=h.id AND r.room_name=rt.name
 CROSS JOIN (VALUES('refundable'::text),('nonrefundable'::text)) f(fare_type)
 JOIN public.agencies a ON a.id=public.my_agency() AND a.approved
 LEFT JOIN public.agency_hotel_markups m ON m.agency_id=a.id AND m.hotel_id=h.id
 JOIN LATERAL generate_series(p_checkin::timestamp,(p_checkout-1)::timestamp,interval '1 day') n(d)
   ON n.d::date BETWEEN r.date_start AND r.date_end
 WHERE h.id=p_hotel AND h.status='published'
   AND (CASE WHEN f.fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END) IS NOT NULL
 GROUP BY h.id,rt.id,r.board,f.fare_type,a.markup_percent,m.markup_percent
 HAVING count(DISTINCT n.d::date)=p_checkout-p_checkin
 ORDER BY round(sum(CASE WHEN f.fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END)
   *(1+coalesce(m.markup_percent,a.markup_percent)/100),2),rt.name,r.board;
END $$;
REVOKE ALL ON FUNCTION public.hotel_options_v11(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hotel_options_v11(uuid,date,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.hotel_search_v11(p_checkin date,p_checkout date,p_city text DEFAULT '',p_rooms integer DEFAULT 1,p_adults integer DEFAULT 2,p_children integer DEFAULT 0)
RETURNS TABLE(hotel_id uuid,hotel_name text,city text,country text,stars integer,cover_url text,description text,from_price numeric,options_count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_rooms NOT BETWEEN 1 AND 5 OR p_adults NOT BETWEEN 1 AND 20 OR p_children NOT BETWEEN 0 AND 20 THEN RAISE EXCEPTION 'Composition invalide'; END IF;
 IF p_checkin IS NULL OR p_checkout IS NULL OR p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 RETURN QUERY SELECT h.id,h.name,h.city,h.country,h.stars,h.cover_url,h.description,min(o.total_price*p_rooms),count(*)
 FROM public.hotels h CROSS JOIN LATERAL public.hotel_options_v11(h.id,p_checkin,p_checkout) o
 WHERE h.status='published' AND o.capacity*p_rooms>=p_adults+p_children
  AND (trim(coalesce(p_city,''))='' OR h.name ILIKE '%'||trim(p_city)||'%' OR h.city ILIKE '%'||trim(p_city)||'%' OR h.country ILIKE '%'||trim(p_city)||'%')
 GROUP BY h.id ORDER BY min(o.total_price*p_rooms),h.name;
END $$;
REVOKE ALL ON FUNCTION public.hotel_search_v11(date,date,text,integer,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hotel_search_v11(date,date,text,integer,integer,integer) TO authenticated;

-- Choix explicite du prix, recalcul côté serveur, blocage du crédit et éventuelle confirmation automatique.
-- Les prix/quantités ne sont jamais acceptés depuis le navigateur.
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
  SELECT CASE WHEN p_fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END INTO v_nightly
  FROM public.rates r WHERE r.hotel_id=p_hotel AND r.room_name=p_room AND r.board=p_board AND v_date BETWEEN r.date_start AND r.date_end LIMIT 1;
  IF v_nightly IS NULL THEN RAISE EXCEPTION 'Tarif % indisponible pour le %',p_fare_type,v_date; END IF;
  v_net:=v_net+v_nightly;
 END LOOP;
 SELECT coalesce(m.markup_percent,v_markup) INTO v_markup FROM public.agency_hotel_markups m WHERE m.agency_id=a AND m.hotel_id=p_hotel;
 IF NOT FOUND THEN SELECT markup_percent INTO v_markup FROM public.agencies WHERE id=a;END IF;
 v_net:=round(v_net*p_room_count,2);v_needed:=round(v_net*(1+v_markup/100),2);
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
REVOKE ALL ON FUNCTION public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb) TO authenticated;
-- Utiliser seulement le parcours V11 pour éviter un contournement du stock et du tarif.
REVOKE EXECUTE ON FUNCTION public.submit_booking_with_guests_v8(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,jsonb) FROM PUBLIC,anon,authenticated;


-- Confirmations manuelles réservées à la DMC propriétaire ou à l'admin pour un contrat direct.
CREATE OR REPLACE FUNCTION public.decide_booking_v11(p_booking uuid,p_decision text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_b public.booking_requests%ROWTYPE;v_h public.hotels%ROWTYPE;v_hold public.booking_holds_v7%ROWTYPE;v_payee text;v_type text;
BEGIN
 IF p_decision NOT IN ('confirmed','rejected') THEN RAISE EXCEPTION 'Décision non autorisée'; END IF;
 SELECT * INTO v_b FROM public.booking_requests WHERE id=p_booking FOR UPDATE;
 IF NOT FOUND OR v_b.status<>'pending' THEN RAISE EXCEPTION 'Dossier non en attente'; END IF;
 SELECT * INTO v_h FROM public.hotels WHERE id=v_b.hotel_id;
 IF NOT ((v_h.dmc_id IS NULL AND public.is_admin()) OR
 (v_h.dmc_id IS NOT NULL AND public.my_dmc()=v_h.dmc_id AND public.my_dmc_approved_v10_5()))
 THEN RAISE EXCEPTION 'Le propriétaire de cet hôtel doit répondre à la demande'; END IF;
 SELECT * INTO v_hold FROM public.booking_holds_v7 WHERE booking_id=p_booking FOR UPDATE;
 IF NOT FOUND OR v_hold.state<>'active' OR v_hold.amount_eur<>v_b.total_eur THEN RAISE EXCEPTION 'Blocage financier manquant'; END IF;
 PERFORM 1 FROM public.agencies WHERE id=v_b.agency_id FOR UPDATE;
 IF p_decision='confirmed' THEN
   INSERT INTO public.wallet_entries(agency_id,amount_eur,entry_type,note,booking_id) VALUES(v_b.agency_id,-v_b.total_eur,'booking_debit','Réservation confirmée par le partenaire NATBEDS',v_b.id);
   UPDATE public.booking_holds_v7 SET state='captured',finalized_at=now() WHERE booking_id=v_b.id;
   SELECT coalesce(d.name,v_h.name),CASE WHEN v_h.dmc_id IS NULL THEN 'hotel' ELSE 'dmc' END
    INTO v_payee,v_type FROM public.hotels h LEFT JOIN public.dmcs d ON d.id=h.dmc_id WHERE h.id=v_h.id;
   INSERT INTO public.supplier_payables(beneficiary_name,beneficiary_type,booking_id,amount_eur,reference,status)
    VALUES(v_payee,v_type,v_b.id,v_b.net_total_eur,'RES-'||left(v_b.id::text,8),'draft');
   UPDATE public.booking_requests SET status='confirmed',confirmation_code_v11='NAT-'||upper(left(replace(v_b.id::text,'-',''),10)) WHERE id=v_b.id;
 ELSE
   UPDATE public.booking_holds_v7 SET state='released',finalized_at=now() WHERE booking_id=v_b.id;
   UPDATE public.booking_requests SET status='rejected' WHERE id=v_b.id;
 END IF;
 INSERT INTO public.finance_audit(event,entity_id,details) VALUES('booking_decided_v11',v_b.id,jsonb_build_object('decision',p_decision,'performed_by',auth.uid()));
END $$;
REVOKE ALL ON FUNCTION public.decide_booking_v11(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decide_booking_v11(uuid,text) TO authenticated;

-- Processus de règlement à deux accusés de réception, sans ordre bancaire.
ALTER TABLE public.supplier_payables ADD COLUMN IF NOT EXISTS supplier_acknowledged_at_v11 timestamptz;
ALTER TABLE public.supplier_payables ADD COLUMN IF NOT EXISTS supplier_acknowledged_by_v11 uuid;
DROP POLICY IF EXISTS payables_select ON public.supplier_payables;
CREATE POLICY payables_select ON public.supplier_payables FOR SELECT TO authenticated USING (public.is_admin() OR EXISTS(
 SELECT 1 FROM public.booking_requests b JOIN public.hotels h ON h.id=b.hotel_id
 WHERE b.id=supplier_payables.booking_id AND h.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5()
));
CREATE OR REPLACE FUNCTION public.partner_ack_payable_v11(p_payable uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_payable public.supplier_payables%ROWTYPE;
BEGIN
 SELECT * INTO v_payable FROM public.supplier_payables WHERE id=p_payable FOR UPDATE;
 IF NOT FOUND OR v_payable.status<>'paid' THEN RAISE EXCEPTION 'Règlement non déclaré effectué'; END IF;
 IF v_payable.supplier_acknowledged_at_v11 IS NOT NULL THEN RAISE EXCEPTION 'Réception déjà confirmée'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.booking_requests b JOIN public.hotels h ON h.id=b.hotel_id
   WHERE b.id=v_payable.booking_id AND h.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5()) THEN RAISE EXCEPTION 'Partenaire non autorisé'; END IF;
 UPDATE public.supplier_payables SET supplier_acknowledged_at_v11=now(),supplier_acknowledged_by_v11=auth.uid() WHERE id=p_payable AND supplier_acknowledged_at_v11 IS NULL;
 INSERT INTO public.finance_audit(event,entity_id,details) VALUES('supplier_receipt_confirmed_v11',p_payable,jsonb_build_object('user',auth.uid()));
END $$;
REVOKE ALL ON FUNCTION public.partner_ack_payable_v11(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.partner_ack_payable_v11(uuid) TO authenticated;

-- L'ancien point d'entrée de validation permettait à l'admin de confirmer un hôtel DMC : le désactiver.
REVOKE EXECUTE ON FUNCTION public.admin_booking_status(uuid,text) FROM PUBLIC,anon,authenticated;

-- Logo propre à l'agence pour ses vouchers.
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS logo_url_v11 text;
CREATE OR REPLACE FUNCTION public.agency_set_logo_v11(p_logo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.my_role()<>'agency' OR NOT public.is_approved_agency()
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND agency_member_role_v11='manager')
 THEN RAISE EXCEPTION 'Responsable agence requis'; END IF;
 IF p_logo IS NOT NULL AND (p_logo NOT LIKE 'https://%' OR length(p_logo)>2000) THEN RAISE EXCEPTION 'Adresse du logo invalide'; END IF;
 UPDATE public.agencies SET logo_url_v11=p_logo WHERE id=public.my_agency();
END $$;
REVOKE ALL ON FUNCTION public.agency_set_logo_v11(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agency_set_logo_v11(text) TO authenticated;

-- Sous-comptes agence : invitation à jeton temporaire, non forgeable à l'inscription.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS agency_member_role_v11 text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS agency_member_role_v11_check;
ALTER TABLE public.profiles ADD CONSTRAINT agency_member_role_v11_check CHECK(agency_member_role_v11 IS NULL OR agency_member_role_v11 IN('manager','collaborator'));
CREATE TABLE IF NOT EXISTS public.agency_invites_v11 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),agency_id uuid NOT NULL REFERENCES public.agencies(id),
 email text NOT NULL,token_hash text NOT NULL UNIQUE,
 created_by uuid REFERENCES auth.users(id),created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days',used_at timestamptz
);
ALTER TABLE public.agency_invites_v11 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_invites_v11 FROM anon,authenticated;
UPDATE public.profiles SET agency_member_role_v11='manager' WHERE role='agency' AND agency_member_role_v11 IS NULL
 AND id IN(SELECT min(p.id::text)::uuid FROM public.profiles p WHERE p.role='agency' GROUP BY p.agency_id);
UPDATE public.profiles SET agency_member_role_v11='collaborator' WHERE role='agency' AND agency_member_role_v11 IS NULL;

CREATE OR REPLACE FUNCTION public.on_signup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE company_id uuid;requested text;token text;inv public.agency_invites_v11%ROWTYPE;
BEGIN
 token:=new.raw_user_meta_data->>'agency_invite_token';
 IF nullif(token,'') IS NOT NULL THEN
  SELECT * INTO inv FROM public.agency_invites_v11 WHERE token_hash=encode(digest(token,'sha256'),'hex')
   AND lower(email)=lower(new.email) AND used_at IS NULL AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation agence non valide'; END IF;
  PERFORM 1 FROM public.agencies WHERE id=inv.agency_id AND approved=true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Agence non active'; END IF;
  IF (SELECT count(*) FROM public.profiles WHERE agency_id=inv.agency_id)>=5 THEN RAISE EXCEPTION 'Limite de cinq comptes atteinte'; END IF;
  INSERT INTO public.profiles(id,email,display_name,role,agency_id,agency_member_role_v11)
  VALUES(new.id,new.email,coalesce(new.raw_user_meta_data->>'name',''),'agency',inv.agency_id,'collaborator');
  UPDATE public.agency_invites_v11 SET used_at=now() WHERE id=inv.id;
  RETURN new;
 END IF;
 requested:=coalesce(new.raw_user_meta_data->>'account_type','agency');
 IF requested='dmc' THEN
   INSERT INTO public.dmcs(name,approved) VALUES(coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1)),false) RETURNING id INTO company_id;
   INSERT INTO public.profiles(id,email,display_name,role,dmc_id) VALUES(new.id,new.email,coalesce(new.raw_user_meta_data->>'name',''),'dmc',company_id);
 ELSE
   INSERT INTO public.agencies(name,approved) VALUES(coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1)),false) RETURNING id INTO company_id;
   INSERT INTO public.profiles(id,email,display_name,role,agency_id,agency_member_role_v11)
   VALUES(new.id,new.email,coalesce(new.raw_user_meta_data->>'name',''),'agency',company_id,'manager');
 END IF;
 RETURN new;
END $$;

CREATE OR REPLACE FUNCTION public.register_agency_invite_v11(p_agency uuid,p_email text,p_token_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ident uuid;
BEGIN
 -- Important : la fonction n'est accordée QU'au rôle service_role via Edge Function.
 PERFORM 1 FROM public.agencies WHERE id=p_agency AND approved=true FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF (SELECT count(*) FROM public.profiles WHERE agency_id=p_agency)>=5 THEN RAISE EXCEPTION 'Limite de 5 collaborateurs atteinte'; END IF;
 INSERT INTO public.agency_invites_v11(agency_id,email,token_hash,created_by)
 VALUES(p_agency,lower(trim(p_email)),p_token_hash,auth.uid()) RETURNING id INTO ident;
 RETURN ident;
END $$;
REVOKE ALL ON FUNCTION public.register_agency_invite_v11(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_agency_invite_v11(uuid,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.agency_members_v11()
RETURNS TABLE(id uuid,email text,display_name text,member_role text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non active'; END IF;
 RETURN QUERY SELECT p.id,p.email,p.display_name,p.agency_member_role_v11 FROM public.profiles p
 WHERE p.agency_id=public.my_agency() ORDER BY p.created_at;
END $$;
REVOKE ALL ON FUNCTION public.agency_members_v11() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agency_members_v11() TO authenticated;

-- Les vouchers sont privés et uniquement téléchargés pour les réservations autorisées.
INSERT INTO storage.buckets(id,name,public) VALUES('natbeds-vouchers','natbeds-vouchers',false)
ON CONFLICT(id) DO UPDATE SET public=false;
DROP POLICY IF EXISTS natbeds_v11_voucher_read ON storage.objects;
CREATE POLICY natbeds_v11_voucher_read ON storage.objects FOR SELECT TO authenticated
USING(bucket_id='natbeds-vouchers' AND (public.is_admin() OR EXISTS(
 SELECT 1 FROM public.booking_requests b
 WHERE b.agency_id=public.my_agency() AND b.status='confirmed'
 AND name=(b.agency_id::text||'/'||b.id::text||'.pdf')
)));
COMMIT;
