-- NATBEDS V12.3. A executer apres la migration V12.2, une seule fois.
-- Politique hôtelière configurable, et conditions prises en photo à la réservation.
BEGIN;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS refundable_cancel_hours_v12_3 integer NOT NULL DEFAULT 48;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS checkin_start_time time NOT NULL DEFAULT '14:00';
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS checkin_end_time time NOT NULL DEFAULT '23:59';
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS checkout_start_time time NOT NULL DEFAULT '07:00';
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS checkout_end_time time NOT NULL DEFAULT '12:00';
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS time_zone text NOT NULL DEFAULT 'UTC';
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_cancel_hours_v12_3_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_cancel_hours_v12_3_check CHECK (refundable_cancel_hours_v12_3 BETWEEN 0 AND 720);
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_checkin_hours_v12_3_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_checkin_hours_v12_3_check CHECK (checkin_start_time<=checkin_end_time AND checkout_start_time<=checkout_end_time);
-- La recherche du jeton invitation doit fonctionner lorsque pgcrypto est dans le schéma extensions.
ALTER FUNCTION public.on_signup() SET search_path TO public, extensions;
-- Les permissions existantes sur hotels continuent de s'appliquer : aucun accès public en écriture.
GRANT SELECT(refundable_cancel_hours_v12_3,checkin_start_time,checkin_end_time,checkout_start_time,checkout_end_time,time_zone) ON public.hotels TO authenticated;
GRANT UPDATE(refundable_cancel_hours_v12_3,checkin_start_time,checkin_end_time,checkout_start_time,checkout_end_time,time_zone) ON public.hotels TO authenticated;
CREATE OR REPLACE FUNCTION public.submit_booking_v11(
 p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_guest text,
 p_room_count integer,p_adults integer,p_children integer,p_fare_type text,
 p_email text,p_phone text,p_nationality text,p_special text,p_guests jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a uuid;v_room uuid;v_capacity integer;v_markup numeric;v_net numeric:=0;v_price numeric;v_needed numeric;v_available numeric;v_id uuid;v_auto boolean;v_nights int;v_days int;v_payee text;v_payee_type text;v_date date;v_nightly numeric;v_credit_limit numeric:=0;v_cancel_hours integer;v_checkin_start time;v_time_zone text;v_cancel_deadline timestamptz;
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
 IF v_available-v_needed < -v_credit_limit THEN RAISE EXCEPTION 'Limite de crédit atteinte : demandez un rechargement dans Mon portefeuille, puis faites valider votre virement par NATBEDS.';END IF;
 -- v_auto recalculé : sans grille complète = demande manuelle ; Stop Sale = demande manuelle (aucune réduction de stock).
 SELECT (count(*)=p_checkout-p_checkin AND coalesce(bool_and(i.available>=p_room_count AND NOT i.stop_sale),false))
 INTO v_auto FROM public.room_inventory_v11 i WHERE i.room_id=v_room AND i.stay_date>=p_checkin AND i.stay_date<p_checkout;
 INSERT INTO public.booking_requests(agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,total_eur,net_total_eur,room_count,adults,children,price_snapshot,fare_type_v11,confirmation_source_v11)
 VALUES(a,p_hotel,p_room,p_board,p_checkin,p_checkout,trim(p_guest),v_needed,v_net,p_room_count,p_adults,p_children,
 jsonb_build_object('fare_type',p_fare_type,'net_eur',v_net,'agency_eur',v_needed,'markup_percent',v_markup,'currency','EUR','refundable_cancel_hours',v_cancel_hours,'cancel_deadline_utc',CASE WHEN p_fare_type='refundable' THEN v_cancel_deadline ELSE NULL END,'hotel_time_zone',v_time_zone,'checkin_start_time',v_checkin_start),p_fare_type,CASE WHEN v_auto THEN 'inventory' ELSE 'manual' END) RETURNING id INTO v_id;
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
COMMIT;
