-- NATSTAY V13.2 — après V13.1 (et V12 notifications).
BEGIN;
CREATE TABLE IF NOT EXISTS public.hotel_board_supplements_v13_2 (
 hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
 board text NOT NULL CHECK(board IN ('BB','HB','FB','ALL IN')),
 supplement_eur numeric(12,2) NOT NULL CHECK(supplement_eur BETWEEN 0 AND 100000),
 PRIMARY KEY(hotel_id,board)
);
ALTER TABLE public.hotel_board_supplements_v13_2 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_board_supplements_v13_2 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hotel_board_supplements_v13_2 TO authenticated;
DROP POLICY IF EXISTS supplement_owner_v132 ON public.hotel_board_supplements_v13_2;
CREATE POLICY supplement_owner_v132 ON public.hotel_board_supplements_v13_2 FOR ALL TO authenticated
 USING (public.can_edit_hotel_v10_5(hotel_id))
 WITH CHECK (public.can_edit_hotel_v10_5(hotel_id));
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS fixed_discount_v13_2 numeric(12,2) CHECK(fixed_discount_v13_2 BETWEEN 0 AND 100000);
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_google_maps_embed_v13_1_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_google_maps_embed_v13_1_check CHECK (
 google_maps_embed_v13_1 IS NULL OR (char_length(google_maps_embed_v13_1)<=4096 AND
 (google_maps_embed_v13_1 ~ '^https://www[.]google[.]com/maps/embed[?]pb=![^&#[:space:][:cntrl:]<>]+$'
 OR google_maps_embed_v13_1 ~ '^https://(maps[.]app[.]goo[.]gl/|goo[.]gl/maps/|www[.]google[.]com/maps([/?]|$)|maps[.]google[.]com/)[^[:space:][:cntrl:]<>]*$')));
CREATE OR REPLACE FUNCTION public.nightly_price_v12(
 p_hotel uuid,p_room text,p_board text,p_night date,p_fare text)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer;v_price numeric;v_supp numeric;v_board text:=p_board;
BEGIN
 IF p_board<>'RO' THEN
  SELECT supplement_eur INTO v_supp FROM public.hotel_board_supplements_v13_2 WHERE hotel_id=p_hotel AND board=p_board;
  IF FOUND THEN v_board:='RO'; END IF;
 END IF;
 IF p_fare NOT IN ('refundable','nonrefundable') THEN RAISE EXCEPTION 'Type de tarif inconnu'; END IF;
 SELECT count(*),max(CASE WHEN p_fare='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END)
 INTO v_count,v_price
 FROM public.rates r
 WHERE r.hotel_id=p_hotel AND r.room_name=p_room AND r.board=v_board
 AND p_night BETWEEN r.date_start AND r.date_end
 AND (CASE WHEN p_fare='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END) IS NOT NULL;
 IF v_count>1 THEN RETURN NULL;END IF; -- Non affiché en recherche ; réservation refusée faute de prix unique.
 RETURN v_price+coalesce(v_supp,0);
END $$;
REVOKE ALL ON FUNCTION public.nightly_price_v12(uuid,text,text,date,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.nightly_price_v12(uuid,text,text,date,text) FROM authenticated;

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
  UNION
  SELECT DISTINCT r.room_name,s.board,f.fare_type FROM public.rates r
  JOIN public.hotel_board_supplements_v13_2 s ON s.hotel_id=r.hotel_id
  CROSS JOIN (VALUES('refundable'::text),('nonrefundable'::text)) f(fare_type)
  WHERE r.hotel_id=p_hotel AND r.board='RO' AND (CASE WHEN f.fare_type='refundable' THEN r.refundable_price ELSE r.nonrefundable_price END) IS NOT NULL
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

CREATE OR REPLACE FUNCTION public.calculate_booking_v13(p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_room_count integer,p_adults integer,p_children integer,p_fare_type text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_cap int; v_markup numeric; v_base numeric:=0; v_nightly numeric; v_date date; v_best numeric:=0; v_code text; v_label text; v_review text; v_review_discount numeric:=0; v_review_code text; v_discount numeric; v_percent numeric; v_eligible int; v_total numeric; v_net numeric; v_ages jsonb; pr record; v_room_guests jsonb; rg jsonb; v_adults int:=0; v_children int:=0; v_room_adults int; v_room_children int; v_all_ages jsonb:='[]';
BEGIN
 IF NOT coalesce((public.is_approved_agency() OR public.is_admin() OR (public.my_dmc_approved_v10_5() AND EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=p_hotel AND h.dmc_id=public.my_dmc()))),false) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 IF p_room_count IS NULL OR p_adults IS NULL OR p_children IS NULL OR p_fare_type IS NULL OR p_room_count NOT BETWEEN 1 AND 5 OR p_adults NOT BETWEEN p_room_count AND 20 OR p_children NOT BETWEEN 0 AND 3 OR p_fare_type NOT IN ('refundable','nonrefundable') OR p_checkin IS NULL OR p_checkout IS NULL OR p_checkin<current_date OR p_checkout-p_checkin NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Voyageurs ou dates invalides'; END IF;
 SELECT rt.capacity INTO v_cap FROM public.room_types rt JOIN public.hotels h ON h.id=rt.hotel_id WHERE rt.hotel_id=p_hotel AND rt.name=p_room AND rt.is_public AND h.status='published';
 IF v_cap IS NULL THEN RAISE EXCEPTION 'Chambre indisponible'; END IF;
 v_room_guests:=p_context->'room_guests'; v_ages:=p_context->'children_ages';
 IF jsonb_typeof(v_room_guests) IS DISTINCT FROM 'array' OR jsonb_array_length(v_room_guests)<>p_room_count OR jsonb_typeof(v_ages) IS DISTINCT FROM 'array' OR jsonb_array_length(v_ages)<>p_children THEN RAISE EXCEPTION 'Répartition des voyageurs invalide'; END IF;
 FOR rg IN SELECT value FROM jsonb_array_elements(v_room_guests) LOOP
  IF jsonb_typeof(rg->'adults') IS DISTINCT FROM 'number' OR jsonb_typeof(rg->'children_ages') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Répartition invalide'; END IF;
  v_room_adults:=(rg->>'adults')::integer; v_room_children:=jsonb_array_length(rg->'children_ages');
  IF v_room_adults<1 OR v_room_adults+v_room_children>v_cap THEN RAISE EXCEPTION 'Capacité par chambre dépassée'; END IF;
  v_adults:=v_adults+v_room_adults; v_children:=v_children+v_room_children; v_all_ages:=v_all_ages||(rg->'children_ages');
 END LOOP;
 IF v_adults<>p_adults OR v_children<>p_children OR (SELECT array_agg(value ORDER BY value) FROM jsonb_array_elements(v_ages)) IS DISTINCT FROM (SELECT array_agg(value ORDER BY value) FROM jsonb_array_elements(v_all_ages)) OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_ages) AS j(value) WHERE jsonb_typeof(value)<>'number' OR value::text !~ '^(0|[1-9]|1[0-7])$') THEN RAISE EXCEPTION 'Âges des enfants invalides'; END IF;
 IF public.my_dmc_approved_v10_5() AND NOT public.is_admin() AND NOT public.is_approved_agency() THEN v_markup:=0; ELSE
 SELECT coalesce(m.markup_percent,a.markup_percent) INTO v_markup FROM public.agencies a LEFT JOIN public.agency_hotel_markups m ON m.agency_id=a.id AND m.hotel_id=p_hotel WHERE a.id=CASE WHEN public.is_admin() THEN nullif(p_context->>'simulation_agency','')::uuid ELSE public.my_agency() END AND a.approved;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence inactive'; END IF; END IF;
 FOR v_date IN SELECT g::date FROM generate_series(p_checkin,p_checkout-1,'1 day'::interval) g LOOP
  v_nightly:=public.nightly_price_v12(p_hotel,p_room,p_board,v_date,p_fare_type);
  IF v_nightly IS NULL THEN RAISE EXCEPTION 'Tarif indisponible pour le %',v_date; END IF;
  v_base:=v_base+v_nightly;
 END LOOP;
 v_base:=round(v_base*p_room_count,2);
 FOR pr IN SELECT * FROM public.hotel_promotions WHERE hotel_id=p_hotel AND is_public AND mode_v13<>'disabled' ORDER BY code LOOP
  IF pr.min_nights_v13>p_checkout-p_checkin OR pr.advance_days_v13>p_checkin-current_date OR (pr.room_v13<>'' AND pr.room_v13<>p_room) OR (pr.board_v13<>'' AND pr.board_v13<>p_board) OR (pr.fare_v13<>'' AND pr.fare_v13<>p_fare_type) THEN CONTINUE; END IF;
  IF pr.kind='child' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_ages) j(value) WHERE value::text::integer BETWEEN pr.min_age_v13 AND pr.max_age_v13) THEN CONTINUE; END IF;
  IF pr.code='THIRD_ADULT' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_room_guests) j(value) WHERE (value->>'adults')::int>=3) THEN CONTINUE; END IF;
  IF pr.code='EARLY_BOOKING' AND pr.advance_days_v13=0 THEN CONTINUE; END IF;
  IF pr.code IN ('HONEYMOON','SENIOR') AND pr.mode_v13<>'review' THEN CONTINUE; END IF;
  IF EXISTS(SELECT 1 FROM public.hotel_promotion_periods WHERE promotion_id=pr.id) THEN
   SELECT min(discount_percent) INTO v_percent FROM public.hotel_promotion_periods WHERE promotion_id=pr.id AND date_start<=p_checkin AND date_end>=p_checkout-1;
   IF v_percent IS NULL THEN CONTINUE; END IF;
  ELSE v_percent:=pr.discount_percent; END IF;
  IF pr.mode_v13='review' AND p_context->>'selected_promo' IS DISTINCT FROM pr.code THEN CONTINUE; END IF;
  IF pr.mode_v13='manual' AND p_context->>'selected_promo' IS DISTINCT FROM pr.code THEN CONTINUE; END IF;
  -- Pour les réductions enfants/3e adulte : part proportionnelle du tarif de chaque chambre.
  IF pr.fixed_discount_v13_2 IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.hotel_promotion_periods WHERE promotion_id=pr.id) THEN
   IF pr.kind='child' THEN SELECT count(*) INTO v_eligible FROM jsonb_array_elements(v_ages) j(value) WHERE value::text::int BETWEEN pr.min_age_v13 AND pr.max_age_v13;
   ELSIF pr.code='THIRD_ADULT' THEN SELECT count(*) INTO v_eligible FROM jsonb_array_elements(v_room_guests) j(value) WHERE (value->>'adults')::int>=3;
   ELSE v_eligible:=p_room_count; END IF;
   v_discount:=pr.fixed_discount_v13_2*v_eligible*(p_checkout-p_checkin);
  ELSIF pr.kind='child' OR pr.code='THIRD_ADULT' THEN
   v_discount:=0;
   FOR rg IN SELECT value FROM jsonb_array_elements(v_room_guests) LOOP
    v_room_adults:=(rg->>'adults')::int; v_room_children:=jsonb_array_length(rg->'children_ages');
    IF pr.kind='child' THEN SELECT count(*) INTO v_eligible FROM jsonb_array_elements(rg->'children_ages') j(value) WHERE value::text::int BETWEEN pr.min_age_v13 AND pr.max_age_v13;
    ELSE v_eligible:=CASE WHEN v_room_adults>=3 THEN 1 ELSE 0 END; END IF;
    v_discount:=v_discount+(v_base/p_room_count)*v_eligible/(v_room_adults+v_room_children)*v_percent/100;
   END LOOP;
  ELSE v_discount:=v_base*v_percent/100; END IF;
  v_discount:=least(v_base,greatest(0,round(v_discount,2)));
  IF pr.mode_v13='review' THEN v_review:=pr.label;v_review_code:=pr.code;v_review_discount:=v_discount;CONTINUE; END IF;
  IF v_discount>v_best THEN v_best:=v_discount;v_code:=pr.code;v_label:=pr.label; END IF;
 END LOOP;
 v_net:=v_base-v_best; v_total:=round((v_net/p_room_count)*(1+v_markup/100),2)*p_room_count;
 IF v_review IS NOT NULL AND v_base-greatest(v_best,v_review_discount)<=0 THEN RAISE EXCEPTION 'Une promotion rendant le séjour gratuit nécessite un traitement hors plateforme.'; END IF;
 IF v_net<=0 OR v_total<=0 THEN RAISE EXCEPTION 'Un séjour entièrement gratuit nécessite un traitement hors réservation automatique.'; END IF;
 RETURN jsonb_build_object('total_eur',v_total,'base_eur',round((v_base/p_room_count)*(1+v_markup/100),2)*p_room_count,'net_eur',v_net,'markup_percent',v_markup,'promotion_code',v_code,'promotion_label',v_label,'review_label',v_review,'review_code',v_review_code,'review_net_eur',CASE WHEN v_review IS NOT NULL THEN v_base-greatest(v_best,v_review_discount) END,'review_total_eur',CASE WHEN v_review IS NOT NULL THEN round(((v_base-greatest(v_best,v_review_discount))/p_room_count)*(1+v_markup/100),2)*p_room_count END,'terms_version',(SELECT updated_at FROM public.natstay_terms_v13 WHERE id=1));
END $$;
REVOKE ALL ON FUNCTION public.calculate_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb) FROM PUBLIC,anon,authenticated;

-- Simulation : calcul identique au moteur de réservation, aucun écrit.
CREATE OR REPLACE FUNCTION public.preview_quote_v13_2(p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_room_count integer,p_adults integer,p_children integer,p_fare_type text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT coalesce((public.is_admin() OR (public.my_dmc_approved_v10_5() AND EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=p_hotel AND h.dmc_id=public.my_dmc()))),false) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
 RETURN public.calculate_booking_v13(p_hotel,p_room,p_board,p_checkin,p_checkout,p_room_count,p_adults,p_children,p_fare_type,p_context);
END $$;
REVOKE ALL ON FUNCTION public.preview_quote_v13_2(uuid,text,text,date,date,integer,integer,integer,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.preview_quote_v13_2(uuid,text,text,date,date,integer,integer,integer,text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.quote_booking_v13(p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_room_count integer,p_adults integer,p_children integer,p_fare_type text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT coalesce(public.is_approved_agency(),false) THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 RETURN public.calculate_booking_v13(p_hotel,p_room,p_board,p_checkin,p_checkout,p_room_count,p_adults,p_children,p_fare_type,p_context)-'net_eur'-'markup_percent'-'review_net_eur';
END $$;
REVOKE ALL ON FUNCTION public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
