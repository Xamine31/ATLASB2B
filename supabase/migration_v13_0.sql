-- NATSTAY V13.0 : après V12.9.10. À exécuter dans une base de test en premier.
BEGIN;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS promotion_label_v13 text;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS promotion_review_v13 text CHECK(promotion_review_v13 IN ('pending','approved','rejected'));
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS promotion_request_v13 text;
GRANT SELECT(promotion_label_v13,promotion_review_v13,promotion_request_v13) ON public.booking_requests TO authenticated;
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS mode_v13 text NOT NULL DEFAULT 'disabled' CHECK(mode_v13 IN ('disabled','automatic','manual','review'));
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS min_age_v13 integer NOT NULL DEFAULT 0 CHECK(min_age_v13 BETWEEN 0 AND 17);
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS max_age_v13 integer NOT NULL DEFAULT 17 CHECK(max_age_v13 BETWEEN 0 AND 17);
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS min_nights_v13 integer NOT NULL DEFAULT 1 CHECK(min_nights_v13 BETWEEN 1 AND 30);
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS advance_days_v13 integer NOT NULL DEFAULT 0 CHECK(advance_days_v13 BETWEEN 0 AND 730);
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS room_v13 text NOT NULL DEFAULT '';
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS board_v13 text NOT NULL DEFAULT '';
ALTER TABLE public.hotel_promotions ADD COLUMN IF NOT EXISTS fare_v13 text NOT NULL DEFAULT '' CHECK(fare_v13 IN ('','refundable','nonrefundable'));
UPDATE public.hotel_promotions SET min_age_v13=CASE code WHEN 'CHILD_0_2' THEN 0 WHEN 'CHILD_2_6' THEN 2 ELSE 6 END,max_age_v13=CASE code WHEN 'CHILD_0_2' THEN 1 WHEN 'CHILD_2_6' THEN 5 ELSE 11 END WHERE mode_v13='disabled' AND code IN ('CHILD_0_2','CHILD_2_6','CHILD_6_11');
INSERT INTO public.room_types(hotel_id,name,display_name,capacity,is_public)
SELECT h.id,r.name,r.label,r.capacity,false FROM public.hotels h CROSS JOIN (VALUES
 ('SGL VK','Individuelle vue Kaaba',1),('DBL VK','Double vue Kaaba',2),('TRPL VK','Triple vue Kaaba',3),('QDL VK','Quadruple vue Kaaba',4),
 ('SGL VH','Individuelle vue Haram',1),('DBL VH','Double vue Haram',2),('TRPL VH','Triple vue Haram',3),('QDL VH','Quadruple vue Haram',4)
) r(name,label,capacity) ON CONFLICT(hotel_id,name) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.natstay_terms_v13 (
 id integer PRIMARY KEY CHECK(id=1), body text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.natstay_terms_v13(id,body) VALUES(1,'Projet de conditions de vente — à valider avant publication commerciale.

Les réservations sont soumises à la disponibilité et aux conditions affichées lors de la demande. Les prix contractuels sont en EUR ; les autres devises sont indicatives. Les conditions remboursables ou non remboursables et les délais applicables sont indiqués avant confirmation. Toute demande de modification ou annulation doit être adressée via NATSTAY. Les voyageurs doivent fournir des informations exactes. Les promotions sont soumises aux critères du partenaire. Les modalités de paiement et de règlement sont celles du contrat professionnel. En cas de difficulté, contactez le support NATSTAY.') ON CONFLICT DO NOTHING;
ALTER TABLE public.natstay_terms_v13 ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS terms_read_v13 ON public.natstay_terms_v13;
CREATE POLICY terms_read_v13 ON public.natstay_terms_v13 FOR SELECT TO authenticated USING(true);
DROP POLICY IF EXISTS terms_write_v13 ON public.natstay_terms_v13;
CREATE POLICY terms_write_v13 ON public.natstay_terms_v13 FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
REVOKE ALL ON public.natstay_terms_v13 FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE(body,updated_at) ON public.natstay_terms_v13 TO authenticated;
-- Moteur interne : ne donne jamais le prix net au navigateur.
CREATE OR REPLACE FUNCTION public.calculate_booking_v13(p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_room_count integer,p_adults integer,p_children integer,p_fare_type text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_cap int; v_markup numeric; v_base numeric:=0; v_nightly numeric; v_date date; v_best numeric:=0; v_code text; v_label text; v_review text; v_review_discount numeric:=0; v_review_code text; v_discount numeric; v_percent numeric; v_eligible int; v_total numeric; v_net numeric; v_ages jsonb; pr record; v_room_guests jsonb; rg jsonb; v_adults int:=0; v_children int:=0; v_room_adults int; v_room_children int; v_all_ages jsonb:='[]';
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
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
 SELECT coalesce(m.markup_percent,a.markup_percent) INTO v_markup FROM public.agencies a LEFT JOIN public.agency_hotel_markups m ON m.agency_id=a.id AND m.hotel_id=p_hotel WHERE a.id=public.my_agency() AND a.approved;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence inactive'; END IF;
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
  IF pr.kind='child' OR pr.code='THIRD_ADULT' THEN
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
CREATE OR REPLACE FUNCTION public.quote_booking_v13(p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_room_count integer,p_adults integer,p_children integer,p_fare_type text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN RETURN public.calculate_booking_v13(p_hotel,p_room,p_board,p_checkin,p_checkout,p_room_count,p_adults,p_children,p_fare_type,p_context)-'net_eur'-'markup_percent'-'review_net_eur'; END $$;
REVOKE ALL ON FUNCTION public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.submit_booking_v13(
 p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_guest text,
 p_room_count integer,p_adults integer,p_children integer,p_fare_type text,
 p_email text,p_phone text,p_nationality text,p_special text,p_guests jsonb,p_context jsonb,p_expected_total numeric,p_terms_version timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a uuid;v_room uuid;v_capacity integer;v_markup numeric;v_net numeric:=0;v_price numeric;v_needed numeric;v_available numeric;v_id uuid;v_auto boolean;v_nights int;v_days int;v_payee text;v_payee_type text;v_date date;v_nightly numeric;v_credit_limit numeric:=0;v_cancel_hours integer;v_checkin_start time;v_time_zone text;v_cancel_deadline timestamptz; v_quote jsonb; v_guest_row jsonb; v_guest_index int; v_saved_guests jsonb:='[]';
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non approuvée'; END IF;
 IF p_room_count NOT BETWEEN 1 AND 5 OR p_adults NOT BETWEEN 1 AND 20 OR p_children NOT BETWEEN 0 AND 20 OR p_fare_type NOT IN ('refundable','nonrefundable') THEN RAISE EXCEPTION 'Paramètres invalides'; END IF;
 IF p_checkin<current_date OR p_checkout<=p_checkin OR p_checkout>p_checkin+30 OR p_checkin IS NULL THEN RAISE EXCEPTION 'Dates invalides'; END IF;
 IF length(trim(coalesce(p_guest,'')))<3 OR length(trim(coalesce(p_email,'')))<5 OR position('@' IN p_email)=0 OR length(trim(coalesce(p_phone,'')))<5 OR length(trim(coalesce(p_nationality,'')))<2 THEN RAISE EXCEPTION 'Coordonnées invalides'; END IF;
 IF jsonb_typeof(p_guests)<>'array' OR jsonb_array_length(p_guests)<1 OR jsonb_array_length(p_guests)>40 OR length(coalesce(p_special,''))>1500 THEN RAISE EXCEPTION 'Voyageurs invalides'; END IF;
 a:=public.my_agency();
 -- Sérialisation des demandes d'une même agence et de la même chambre.
 SELECT ag.markup_percent,coalesce(ag.credit_limit_eur,0) INTO v_markup,v_credit_limit FROM public.agencies ag WHERE ag.id=a AND ag.approved FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence inactive'; END IF;
 SELECT rt.id,rt.capacity INTO v_room,v_capacity FROM public.room_types rt JOIN public.hotels h ON h.id=rt.hotel_id
 WHERE rt.hotel_id=p_hotel AND rt.name=p_room AND rt.is_public=true AND h.status='published';
 IF v_room IS NULL OR p_adults+p_children>v_capacity*p_room_count THEN RAISE EXCEPTION 'Chambre ou capacité invalide'; END IF;
 SELECT refundable_cancel_hours_v12_3,checkin_start_time,time_zone INTO v_cancel_hours,v_checkin_start,v_time_zone FROM public.hotels WHERE id=p_hotel;
 v_cancel_deadline:=((p_checkin+v_checkin_start)-make_interval(hours=>v_cancel_hours)) AT TIME ZONE v_time_zone;
 PERFORM pg_advisory_xact_lock(hashtext(v_room::text)::bigint);
 v_quote:=public.calculate_booking_v13(p_hotel,p_room,p_board,p_checkin,p_checkout,p_room_count,p_adults,p_children,p_fare_type,p_context);
 IF p_expected_total IS DISTINCT FROM (v_quote->>'total_eur')::numeric OR p_terms_version IS DISTINCT FROM (v_quote->>'terms_version')::timestamptz THEN RAISE EXCEPTION 'Le prix ou les conditions ont changé. Recalculez votre offre.'; END IF;
 IF jsonb_array_length(p_guests)<>p_room_count THEN RAISE EXCEPTION 'Un voyageur principal par chambre est requis'; END IF;
 FOR v_guest_index IN 0..p_room_count-1 LOOP
  v_guest_row:=p_guests->v_guest_index;
  IF length(trim(coalesce(v_guest_row->>'first_name','')))<2 OR length(trim(coalesce(v_guest_row->>'last_name','')))<2 THEN RAISE EXCEPTION 'Nom voyageur invalide'; END IF;
  v_saved_guests:=v_saved_guests||jsonb_build_array(jsonb_build_object('first_name',trim(v_guest_row->>'first_name'),'last_name',trim(v_guest_row->>'last_name'),'room_number',v_guest_index+1,'adults',p_context->'room_guests'->v_guest_index->'adults','children_ages',p_context->'room_guests'->v_guest_index->'children_ages'));
 END LOOP;
 v_net:=(v_quote->>'net_eur')::numeric; v_needed:=(v_quote->>'total_eur')::numeric; v_markup:=(v_quote->>'markup_percent')::numeric;
 SELECT coalesce(sum(e.amount_eur),0)-(SELECT coalesce(sum(b.amount_eur),0) FROM public.booking_holds_v7 b WHERE b.agency_id=a AND b.state='active')
 INTO v_available FROM public.wallet_entries e WHERE e.agency_id=a;
 IF v_available-v_needed < -v_credit_limit THEN RAISE EXCEPTION 'Limite de crédit atteinte : demandez un rechargement dans Mon portefeuille, puis faites valider votre virement par NATSTAY.';END IF;
 -- v_auto recalculé : sans grille complète = demande manuelle ; Stop Sale = demande manuelle (aucune réduction de stock).
 SELECT (count(*)=p_checkout-p_checkin AND coalesce(bool_and(i.available>=p_room_count AND NOT i.stop_sale),false))
 INTO v_auto FROM public.room_inventory_v11 i WHERE i.room_id=v_room AND i.stay_date>=p_checkin AND i.stay_date<p_checkout;
 v_auto:=v_auto AND (v_quote->>'review_label' IS NULL);
 INSERT INTO public.booking_requests(agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,total_eur,net_total_eur,room_count,adults,children,price_snapshot,fare_type_v11,confirmation_source_v11,promotion_label_v13,promotion_request_v13,promotion_review_v13)
 VALUES(a,p_hotel,p_room,p_board,p_checkin,p_checkout,trim(p_guest),v_needed,v_net,p_room_count,p_adults,p_children,
 jsonb_build_object('fare_type',p_fare_type,'net_eur',v_net,'agency_eur',v_needed,'markup_percent',v_markup,'currency','EUR','refundable_cancel_hours',v_cancel_hours,'cancel_deadline_utc',CASE WHEN p_fare_type='refundable' THEN v_cancel_deadline ELSE NULL END,'hotel_time_zone',v_time_zone,'checkin_start_time',v_checkin_start,'promotion_code',v_quote->'promotion_code','promotion_label',v_quote->'promotion_label','review_label',v_quote->'review_label','review_code',v_quote->'review_code','review_net_eur',v_quote->'review_net_eur','review_total_eur',v_quote->'review_total_eur','base_eur',v_quote->'base_eur','terms_version',p_terms_version,'terms_body',(SELECT body FROM public.natstay_terms_v13 WHERE id=1),'room_guests',p_context->'room_guests'),p_fare_type,CASE WHEN v_auto THEN 'inventory' ELSE 'manual' END,v_quote->>'promotion_label',v_quote->>'review_label',CASE WHEN v_quote->>'review_label' IS NOT NULL THEN 'pending' END) RETURNING id INTO v_id;
 INSERT INTO public.booking_guest_details_v8(booking_id,contact_email,contact_phone,nationality,special_requests,guests)
 VALUES(v_id,trim(p_email),trim(p_phone),trim(p_nationality),concat_ws(E'\n',NULLIF(p_special,''),CASE WHEN v_quote->>'review_label' IS NOT NULL THEN 'Promotion à vérifier (prix sans cette remise) : '||(v_quote->>'review_label') END),v_saved_guests);
 INSERT INTO public.booking_holds_v7(booking_id,agency_id,amount_eur) VALUES(v_id,a,v_needed);
 IF v_auto THEN
  UPDATE public.room_inventory_v11 SET available=available-p_room_count,updated_at=now()
  WHERE room_id=v_room AND stay_date>=p_checkin AND stay_date<p_checkout;
  INSERT INTO public.booking_inventory_v11(booking_id,room_id,stay_date,rooms)
  SELECT v_id,v_room,g::date,p_room_count FROM generate_series(p_checkin,p_checkout-1,'1 day'::interval) g;
  INSERT INTO public.wallet_entries(agency_id,amount_eur,entry_type,note,booking_id) VALUES(a,-v_needed,'booking_debit','Confirmation automatique du stock NATSTAY',v_id);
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

REVOKE ALL ON FUNCTION public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_booking_promotion_v13(p_booking uuid,p_approve boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE b public.booking_requests%ROWTYPE; h public.hotels%ROWTYPE; hold public.booking_holds_v7%ROWTYPE; n numeric; t numeric;
BEGIN
 IF p_approve IS NULL THEN RAISE EXCEPTION 'Décision requise'; END IF;
 SELECT * INTO b FROM public.booking_requests WHERE id=p_booking FOR UPDATE;
 IF NOT FOUND OR b.status<>'pending' OR b.promotion_review_v13 IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Promotion non en attente'; END IF;
 SELECT * INTO h FROM public.hotels WHERE id=b.hotel_id;
 IF NOT coalesce((h.dmc_id IS NULL AND public.is_admin()) OR (h.dmc_id IS NOT NULL AND public.my_dmc()=h.dmc_id AND public.my_dmc_approved_v10_5()),false) THEN RAISE EXCEPTION 'Partenaire non autorisé'; END IF;
 SELECT * INTO hold FROM public.booking_holds_v7 WHERE booking_id=b.id FOR UPDATE;
 IF NOT FOUND OR hold.state<>'active' OR hold.amount_eur<>b.total_eur THEN RAISE EXCEPTION 'Blocage financier manquant'; END IF;
 PERFORM 1 FROM public.agencies WHERE id=b.agency_id FOR UPDATE;
 IF p_approve THEN
  n:=(b.price_snapshot->>'review_net_eur')::numeric; t:=(b.price_snapshot->>'review_total_eur')::numeric;
  IF n IS NULL OR t IS NULL OR n<=0 OR t<=0 OR n>b.net_total_eur OR t>b.total_eur THEN RAISE EXCEPTION 'Montant promotion invalide'; END IF;
  UPDATE public.booking_holds_v7 SET amount_eur=t WHERE booking_id=b.id;
  UPDATE public.booking_requests SET total_eur=t,net_total_eur=n,promotion_review_v13='approved',
   promotion_label_v13=CASE WHEN n<b.net_total_eur THEN b.promotion_request_v13 ELSE b.promotion_label_v13 END,
   price_snapshot=b.price_snapshot||jsonb_build_object('agency_eur',t,'net_eur',n,'review_decision','approved','reviewed_at',now(),'promotion_label',CASE WHEN n<b.net_total_eur THEN b.promotion_request_v13 ELSE b.promotion_label_v13 END,'promotion_code',CASE WHEN n<b.net_total_eur THEN b.price_snapshot->>'review_code' ELSE b.price_snapshot->>'promotion_code' END)
   WHERE id=b.id;
 ELSE
  UPDATE public.booking_requests SET promotion_review_v13='rejected',price_snapshot=b.price_snapshot||jsonb_build_object('review_decision','rejected','reviewed_at',now()) WHERE id=b.id;
 END IF;
 INSERT INTO public.finance_audit(event,entity_id,details) VALUES('promotion_review_v13',b.id,jsonb_build_object('approved',p_approve,'actor',auth.uid()));
END $$;
REVOKE ALL ON FUNCTION public.review_booking_promotion_v13(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_booking_promotion_v13(uuid,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_promo_confirmation_v13() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE v_room uuid; v_days int; v_can boolean;
BEGIN
 IF NEW.status='confirmed' AND OLD.status='pending' AND NEW.promotion_review_v13 IS NOT NULL THEN
  IF NEW.promotion_review_v13='pending' THEN RAISE EXCEPTION 'Validez ou refusez la promotion avant de confirmer.'; END IF;
  SELECT id INTO v_room FROM public.room_types WHERE hotel_id=NEW.hotel_id AND name=NEW.room_name;
  IF v_room IS NULL THEN RAISE EXCEPTION 'Chambre non disponible'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(v_room::text)::bigint);
  PERFORM 1 FROM public.room_inventory_v11 WHERE room_id=v_room AND stay_date>=NEW.checkin AND stay_date<NEW.checkout ORDER BY stay_date FOR UPDATE;
  SELECT count(*),coalesce(bool_and(available>=NEW.room_count AND NOT stop_sale),false) INTO v_days,v_can
   FROM public.room_inventory_v11 WHERE room_id=v_room AND stay_date>=NEW.checkin AND stay_date<NEW.checkout;
  -- Une grille complète doit pouvoir couvrir tout le séjour. Une grille absente
  -- ou incomplète conserve le processus de confirmation manuelle historique.
  IF v_days=NEW.checkout-NEW.checkin THEN
   IF NOT v_can THEN RAISE EXCEPTION 'Stock insuffisant ou Stop Sale : vérifiez le calendrier avant confirmation.'; END IF;
   UPDATE public.room_inventory_v11 SET available=available-NEW.room_count,updated_at=now() WHERE room_id=v_room AND stay_date>=NEW.checkin AND stay_date<NEW.checkout;
   INSERT INTO public.booking_inventory_v11(booking_id,room_id,stay_date,rooms)
    SELECT NEW.id,v_room,g::date,NEW.room_count FROM generate_series(NEW.checkin,NEW.checkout-1,'1 day'::interval) g;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_promo_confirmation_v13() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS guard_promo_confirmation_v13 ON public.booking_requests;
CREATE TRIGGER guard_promo_confirmation_v13 BEFORE UPDATE OF status ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.guard_promo_confirmation_v13();
COMMIT;
