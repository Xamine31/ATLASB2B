-- NATBEDS V12.2 · migration additive après V12, à tester sur une copie de la base.
-- La limite de crédit est un découvert autorisé, en EUR, par agence : 0 = prépaiement obligatoire.
BEGIN;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS credit_limit_eur numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.agencies DROP CONSTRAINT IF EXISTS agencies_credit_limit_v12_2_check;
ALTER TABLE public.agencies ADD CONSTRAINT agencies_credit_limit_v12_2_check CHECK (credit_limit_eur BETWEEN 0 AND 10000000);

CREATE OR REPLACE FUNCTION public.admin_set_agency_credit_limit_v12_2(p_agency uuid,p_limit numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Accès interdit';END IF;
 IF p_limit IS NULL OR p_limit<0 OR p_limit>10000000 THEN RAISE EXCEPTION 'Limite de crédit invalide';END IF;
 UPDATE public.agencies SET credit_limit_eur=round(p_limit,2) WHERE id=p_agency AND approved;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence introuvable ou inactive';END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_agency_credit_limit_v12_2(uuid,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_agency_credit_limit_v12_2(uuid,numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.agency_credit_status_v12_2()
RETURNS TABLE(balance_eur numeric,blocked_eur numeric,credit_limit_eur numeric,remaining_capacity_eur numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ag uuid;
BEGIN
 IF NOT public.is_approved_agency() THEN RAISE EXCEPTION 'Agence non active';END IF;
 ag:=public.my_agency();
 RETURN QUERY SELECT
 (SELECT coalesce(sum(e.amount_eur),0) FROM public.wallet_entries e WHERE e.agency_id=ag),
 (SELECT coalesce(sum(h.amount_eur),0) FROM public.booking_holds_v7 h WHERE h.agency_id=ag AND h.state='active'),
 a.credit_limit_eur,
 (SELECT coalesce(sum(e.amount_eur),0) FROM public.wallet_entries e WHERE e.agency_id=ag)
 -(SELECT coalesce(sum(h.amount_eur),0) FROM public.booking_holds_v7 h WHERE h.agency_id=ag AND h.state='active')+a.credit_limit_eur
 FROM public.agencies a WHERE a.id=ag;
END $$;
REVOKE ALL ON FUNCTION public.agency_credit_status_v12_2() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agency_credit_status_v12_2() TO authenticated;

-- Le nom de l'agence n'a qu'une seule source : agencies.name.
CREATE OR REPLACE FUNCTION public.agency_rename_v12_2(p_name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ag uuid;
BEGIN
 IF NOT public.is_approved_agency() OR NOT EXISTS(
 SELECT 1 FROM public.profiles WHERE id=auth.uid() AND agency_member_role_v11='manager')
 THEN RAISE EXCEPTION 'Responsable agence requis'; END IF;
 IF length(trim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Nom d’agence invalide';END IF;
 ag:=public.my_agency();
 UPDATE public.agencies SET name=trim(p_name) WHERE id=ag;
END $$;
REVOKE ALL ON FUNCTION public.agency_rename_v12_2(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agency_rename_v12_2(text) TO authenticated;

-- Un rechargement créé par l'admin reste une DEMANDE, jamais un crédit immédiat.
-- admin_review_topup le valide ensuite une seule fois après contrôle du virement.
CREATE OR REPLACE FUNCTION public.admin_create_topup_request_v12_2(p_agency uuid,p_amount numeric,p_reference text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ident uuid;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis';END IF;
 IF p_amount IS NULL OR p_amount<=0 OR p_amount>1000000 OR length(trim(coalesce(p_reference,''))) NOT BETWEEN 3 AND 120
 THEN RAISE EXCEPTION 'Montant ou référence incorrects';END IF;
 PERFORM 1 FROM public.agencies WHERE id=p_agency AND approved=true;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence inactive';END IF;
 INSERT INTO public.wallet_topup_requests(agency_id,amount_eur,transfer_reference,requested_by)
 VALUES(p_agency,round(p_amount,2),trim(p_reference),auth.uid()) RETURNING id INTO ident;
 RETURN ident;
END $$;
REVOKE ALL ON FUNCTION public.admin_create_topup_request_v12_2(uuid,numeric,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_create_topup_request_v12_2(uuid,numeric,text) TO authenticated;

-- Conversion de DMC à agence : refus si le partenaire possède des hôtels ou des règlements,
-- afin de ne pas perdre l'identité légale et les responsabilités de fournisseur.
CREATE OR REPLACE FUNCTION public.admin_convert_dmc_to_agency_v12_2(p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pr public.profiles%ROWTYPE;new_agency uuid;old_dmc uuid;
BEGIN
 IF NOT public.is_admin() OR p_user=auth.uid() THEN RAISE EXCEPTION 'Action interdite';END IF;
 SELECT * INTO pr FROM public.profiles WHERE id=p_user FOR UPDATE;
 IF NOT FOUND OR pr.role<>'dmc' THEN RAISE EXCEPTION 'Compte DMC requis';END IF;
 old_dmc:=pr.dmc_id;
 IF (SELECT count(*) FROM public.profiles WHERE dmc_id=old_dmc)>1
 OR EXISTS(SELECT 1 FROM public.hotels WHERE dmc_id=old_dmc)
 OR EXISTS(SELECT 1 FROM public.supplier_payables p JOIN public.dmcs d ON d.name=p.beneficiary_name WHERE d.id=old_dmc)
 THEN RAISE EXCEPTION 'Conversion impossible : ce DMC possède des hôtels, des collaborateurs ou des règlements. Contactez l’assistance pour une reprise contrôlée.';END IF;
 IF EXISTS(SELECT 1 FROM public.dmcs WHERE id=old_dmc AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Compte archivé';END IF;
 INSERT INTO public.agencies(name,approved) SELECT name,false FROM public.dmcs WHERE id=old_dmc RETURNING id INTO new_agency;
 UPDATE public.profiles SET role='agency',agency_id=new_agency,dmc_id=NULL,agency_member_role_v11='manager' WHERE id=p_user;
 UPDATE public.dmcs SET archived_at=now(),approved=false WHERE id=old_dmc;
END $$;
REVOKE ALL ON FUNCTION public.admin_convert_dmc_to_agency_v12_2(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_convert_dmc_to_agency_v12_2(uuid) TO authenticated;

-- Remplacement du moteur de confirmation : la vérification de limite est faite
-- DANS la transaction qui réserve le stock et le portefeuille.
CREATE OR REPLACE FUNCTION public.submit_booking_v11(
 p_hotel uuid,p_room text,p_board text,p_checkin date,p_checkout date,p_guest text,
 p_room_count integer,p_adults integer,p_children integer,p_fare_type text,
 p_email text,p_phone text,p_nationality text,p_special text,p_guests jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a uuid;v_room uuid;v_capacity integer;v_markup numeric;v_net numeric:=0;v_price numeric;v_needed numeric;v_available numeric;v_id uuid;v_auto boolean;v_nights int;v_days int;v_payee text;v_payee_type text;v_date date;v_nightly numeric;v_credit_limit numeric:=0;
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
COMMIT;
