-- NATBEDS V10.5 · À appliquer après V10.4 sur une copie de la base.
-- La migration NE supprime pas de comptes utilisateurs ni d'historique financier.
BEGIN;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.dmcs ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- L'approbation est l'autorité unique pour l'accès agence.
CREATE OR REPLACE FUNCTION public.is_approved_agency()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.agencies a WHERE a.id=public.my_agency() AND a.approved AND a.archived_at IS NULL)
$$;

-- Une DMC/Partenaire peut gérer UNIQUEMENT ses propres établissements quand elle est active.
CREATE OR REPLACE FUNCTION public.can_manage_hotel_v10_5(p_hotel uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.hotels h JOIN public.dmcs d ON d.id=h.dmc_id
 WHERE h.id=p_hotel AND h.dmc_id=public.my_dmc() AND d.approved AND d.archived_at IS NULL AND public.my_role()='dmc')
$$;
CREATE OR REPLACE FUNCTION public.can_edit_hotel_v10_5(p_hotel uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=p_hotel AND
  ((h.dmc_id IS NULL AND public.is_admin()) OR public.can_manage_hotel_v10_5(h.id)))
$$;
CREATE OR REPLACE FUNCTION public.my_dmc_approved_v10_5()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.dmcs d WHERE d.id=public.my_dmc() AND d.approved AND d.archived_at IS NULL AND public.my_role()='dmc')
$$;
REVOKE ALL ON FUNCTION public.can_manage_hotel_v10_5(uuid),public.can_edit_hotel_v10_5(uuid),public.my_dmc_approved_v10_5() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_hotel_v10_5(uuid),public.can_edit_hotel_v10_5(uuid),public.my_dmc_approved_v10_5() TO authenticated;

-- Admin : catalogue en lecture et contrôle de publication uniquement pour les hôtels partenaires.
DROP POLICY IF EXISTS hotels_update ON public.hotels;
CREATE POLICY hotels_update ON public.hotels FOR UPDATE TO authenticated
 USING ((public.is_admin() AND dmc_id IS NULL) OR public.can_manage_hotel_v10_5(id))
 WITH CHECK ((public.is_admin() AND dmc_id IS NULL) OR public.can_manage_hotel_v10_5(id));
DROP POLICY IF EXISTS hotels_insert ON public.hotels;
CREATE POLICY hotels_insert ON public.hotels FOR INSERT TO authenticated
 WITH CHECK ((public.is_admin() AND dmc_id IS NULL AND status='draft') OR
  (public.my_dmc_approved_v10_5() AND dmc_id=public.my_dmc() AND status='draft'));
-- Interdit la modification du propriétaire et du statut depuis l'interface DMC.
CREATE OR REPLACE FUNCTION public.guard_hotel_ownership_v10_5()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.dmc_id IS DISTINCT FROM OLD.dmc_id THEN RAISE EXCEPTION 'Le propriétaire de cet hôtel ne peut pas être modifié'; END IF;
 IF NEW.status IS DISTINCT FROM OLD.status AND public.my_role()='dmc' THEN
   RAISE EXCEPTION 'Seule la validation administrative peut publier ou suspendre cet hôtel';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_hotel_ownership_v10_5_trg ON public.hotels;
CREATE TRIGGER guard_hotel_ownership_v10_5_trg BEFORE UPDATE ON public.hotels
 FOR EACH ROW EXECUTE FUNCTION public.guard_hotel_ownership_v10_5();

-- Les sous-ressources hôtelières sont modifiables par le seul propriétaire.
DROP POLICY IF EXISTS room_write ON public.room_types;
CREATE POLICY room_write ON public.room_types FOR INSERT TO authenticated WITH CHECK(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS room_edit ON public.room_types;
CREATE POLICY room_edit ON public.room_types FOR UPDATE TO authenticated
 USING(public.can_edit_hotel_v10_5(hotel_id)) WITH CHECK(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS rates_write ON public.rates;
CREATE POLICY rates_write ON public.rates FOR INSERT TO authenticated WITH CHECK(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS rates_update ON public.rates;
CREATE POLICY rates_update ON public.rates FOR UPDATE TO authenticated
 USING(public.can_edit_hotel_v10_5(hotel_id)) WITH CHECK(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS rates_delete ON public.rates;
CREATE POLICY rates_delete ON public.rates FOR DELETE TO authenticated USING(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS hotel_promotions_write ON public.hotel_promotions;
CREATE POLICY hotel_promotions_write ON public.hotel_promotions FOR ALL TO authenticated
 USING(public.can_edit_hotel_v10_5(hotel_id)) WITH CHECK(public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS promo_periods_write ON public.hotel_promotion_periods;
CREATE POLICY promo_periods_write ON public.hotel_promotion_periods FOR ALL TO authenticated
 USING(EXISTS(SELECT 1 FROM public.hotel_promotions p WHERE p.id=promotion_id AND public.can_edit_hotel_v10_5(p.hotel_id)))
 WITH CHECK(EXISTS(SELECT 1 FROM public.hotel_promotions p WHERE p.id=promotion_id AND public.can_edit_hotel_v10_5(p.hotel_id)));
DROP POLICY IF EXISTS gallery_v10_4_insert ON public.hotel_gallery_v10_4;
CREATE POLICY gallery_v10_4_insert ON public.hotel_gallery_v10_4 FOR INSERT TO authenticated
 WITH CHECK(created_by=auth.uid() AND public.can_edit_hotel_v10_5(hotel_id));
DROP POLICY IF EXISTS gallery_v10_4_delete ON public.hotel_gallery_v10_4;
CREATE POLICY gallery_v10_4_delete ON public.hotel_gallery_v10_4 FOR DELETE TO authenticated
 USING(public.can_edit_hotel_v10_5(hotel_id));

-- Un administrateur peut seulement publier / dépublier, sans modifier la fiche partenaire.
CREATE OR REPLACE FUNCTION public.admin_publish_hotel_v10_5(p_hotel uuid,p_publish boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis'; END IF;
 IF p_publish AND EXISTS(SELECT 1 FROM public.hotels h JOIN public.dmcs d ON d.id=h.dmc_id
   WHERE h.id=p_hotel AND (NOT d.approved OR d.archived_at IS NOT NULL)) THEN
  RAISE EXCEPTION 'Impossible de publier un hôtel dont le partenaire n est pas actif';
 END IF;
 UPDATE public.hotels SET status=CASE WHEN p_publish THEN 'published' ELSE 'draft' END WHERE id=p_hotel;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hôtel introuvable'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_publish_hotel_v10_5(uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_publish_hotel_v10_5(uuid,boolean) TO authenticated;

-- Le bénéfice brut estimé est calculé serveur : aucun prix d'achat n'est envoyé aux agences.
CREATE OR REPLACE FUNCTION public.admin_booking_profit_v10_5()
RETURNS TABLE(booking_id uuid,agency_id uuid,hotel_id uuid,gross_profit_eur numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis'; END IF;
 RETURN QUERY SELECT b.id,b.agency_id,b.hotel_id,
  round(coalesce(b.total_eur,0)-coalesce(b.net_total_eur,0),2)
 FROM public.booking_requests b WHERE b.status='confirmed';
END $$;
REVOKE ALL ON FUNCTION public.admin_booking_profit_v10_5() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_booking_profit_v10_5() TO authenticated;

-- Archivage comptable, pas suppression irréversible d'un auth.users : préserve les réservations et le journal financier.
CREATE OR REPLACE FUNCTION public.admin_archive_partner_v10_5(p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.profiles%ROWTYPE;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis'; END IF;
 SELECT * INTO v FROM public.profiles WHERE id=p_user FOR UPDATE;
 IF NOT FOUND OR v.role='admin' THEN RAISE EXCEPTION 'Seul un partenaire peut être archivé'; END IF;
 IF v.role='agency' THEN
   IF EXISTS(SELECT 1 FROM public.booking_requests WHERE agency_id=v.agency_id AND status='pending')
      OR EXISTS(SELECT 1 FROM public.booking_holds_v7 WHERE agency_id=v.agency_id AND state='active') THEN
     RAISE EXCEPTION 'Dossiers ou crédits bloqués : traiter les demandes avant archivage';
   END IF;
   UPDATE public.agencies SET approved=false,archived_at=now() WHERE id=v.agency_id;
 ELSIF v.role='dmc' THEN
   IF EXISTS(SELECT 1 FROM public.booking_requests b JOIN public.hotels h ON h.id=b.hotel_id
     WHERE h.dmc_id=v.dmc_id AND b.status='pending') THEN
    RAISE EXCEPTION 'Réservations en attente : confirmer ou refuser avant archivage';
   END IF;
   UPDATE public.dmcs SET approved=false,archived_at=now() WHERE id=v.dmc_id;
   UPDATE public.hotels SET status='draft' WHERE dmc_id=v.dmc_id AND status='published';
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_archive_partner_v10_5(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_archive_partner_v10_5(uuid) TO authenticated;

-- Empêche une réactivation accidentelle d'un partenaire archivé via le bouton Valider.
CREATE OR REPLACE FUNCTION public.admin_set_user(p_user uuid,p_role text,p_approve boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pr public.profiles%ROWTYPE;new_id uuid;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis'; END IF;
 IF p_user=auth.uid() THEN RAISE EXCEPTION 'Modification de soi interdite'; END IF;
 SELECT * INTO pr FROM public.profiles WHERE id=p_user FOR UPDATE;
 IF NOT FOUND OR pr.role='admin' THEN RAISE EXCEPTION 'Compte administrateur non modifiable'; END IF;
 IF p_role='agency' AND pr.role='agency' THEN
   IF EXISTS(SELECT 1 FROM public.agencies a WHERE a.id=pr.agency_id AND a.archived_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Partenaire archivé : demande de réactivation spécifique requise'; END IF;
   UPDATE public.agencies SET approved=p_approve WHERE id=pr.agency_id;
 ELSIF p_role='dmc' AND pr.role IN ('agency','dmc') THEN
   IF pr.role='agency' THEN
     IF EXISTS(SELECT 1 FROM public.agencies a WHERE a.id=pr.agency_id AND a.archived_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Impossible de convertir un compte archivé'; END IF;
     INSERT INTO public.dmcs(name,approved) VALUES(coalesce(nullif(pr.display_name,''),pr.email),p_approve) RETURNING id INTO new_id;
     UPDATE public.profiles SET role='dmc',agency_id=NULL,dmc_id=new_id WHERE id=p_user;
   ELSE
     IF EXISTS(SELECT 1 FROM public.dmcs d WHERE d.id=pr.dmc_id AND d.archived_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Partenaire archivé : demande de réactivation spécifique requise'; END IF;
     UPDATE public.dmcs SET approved=p_approve WHERE id=pr.dmc_id;
   END IF;
 ELSE RAISE EXCEPTION 'Action non autorisée'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_user(uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user(uuid,text,boolean) TO authenticated;

-- Remplace l'ancienne fonction d'import avec vérification de propriété stricte.
CREATE OR REPLACE FUNCTION public.import_hotel_excel_v6(p_hotel uuid,p_rates jsonb,p_promotions jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 h public.hotels; v jsonb; p jsonb; season jsonb; promo_id uuid;
 current_row public.rates%ROWTYPE;
 start_d date; end_d date; old_start date; old_end date;
 room text; board_name text; price numeric;
 new_item record;
BEGIN
 SELECT * INTO h FROM public.hotels WHERE id=p_hotel FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hôtel introuvable'; END IF;
 IF NOT public.can_edit_hotel_v10_5(p_hotel) THEN
  RAISE EXCEPTION 'Modification des tarifs non autorisée'; END IF;
 IF jsonb_typeof(p_rates) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rates) NOT BETWEEN 1 AND 3000 THEN
  RAISE EXCEPTION 'Grille tarifaire invalide'; END IF;
 IF jsonb_typeof(p_promotions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_promotions)>30 THEN
  RAISE EXCEPTION 'Règles commerciales invalides'; END IF;
 -- Ne pas laisser un import réintroduire deux tarifs couvrant la même nuit.
 FOR new_item IN
  SELECT a.value AS value_a,b.value AS value_b
  FROM jsonb_array_elements(p_rates) WITH ORDINALITY a(value,idx)
  JOIN jsonb_array_elements(p_rates) WITH ORDINALITY b(value,idx) ON a.idx<b.idx
  WHERE upper(trim(a.value->>'room_name'))=upper(trim(b.value->>'room_name'))
    AND a.value->>'board'=b.value->>'board'
    AND (a.value->>'date_start')::date <= (b.value->>'date_end')::date
    AND (b.value->>'date_start')::date <= (a.value->>'date_end')::date
 LOOP RAISE EXCEPTION 'Périodes tarifaires en chevauchement pour % / %',new_item.value_a->>'room_name',new_item.value_a->>'board'; END LOOP;
 FOR v IN SELECT value FROM jsonb_array_elements(p_rates) LOOP
  room:=upper(trim(coalesce(v->>'room_name','')));
  board_name:=v->>'board';
  start_d:=(v->>'date_start')::date;
  end_d:=(v->>'date_end')::date;
  price:=(v->>'net_price')::numeric;
  IF room='' OR length(room)>80 OR board_name NOT IN ('RO','BB','HB','FB','ALL IN')
   OR start_d IS NULL OR end_d IS NULL OR end_d<start_d OR end_d>start_d+interval '2 years'
   OR price IS NULL OR price<0 OR price>100000 THEN
   RAISE EXCEPTION 'Ligne tarifaire invalide: %',v; END IF;
 END LOOP;
 FOR v IN SELECT value FROM jsonb_array_elements(p_rates) LOOP
  room:=upper(trim(v->>'room_name'));board_name:=v->>'board';
  start_d:=(v->>'date_start')::date;end_d:=(v->>'date_end')::date;
  price:=(v->>'net_price')::numeric;
  INSERT INTO public.room_types(hotel_id,name,capacity,display_name,is_public)
  VALUES(p_hotel,room,CASE WHEN room LIKE 'SGL%' THEN 1 WHEN room LIKE 'QDL%' THEN 4 WHEN room LIKE 'TR%L%' THEN 3 ELSE 2 END,room,false)
  ON CONFLICT(hotel_id,name) DO NOTHING;
  -- Capturer les segments restant avant de supprimer la plage qui chevauche.
  FOR current_row IN
   SELECT * FROM public.rates rr
    WHERE rr.hotel_id=p_hotel AND upper(rr.room_name)=room AND rr.board=board_name
      AND rr.date_start<=end_d AND rr.date_end>=start_d FOR UPDATE
  LOOP
   old_start:=current_row.date_start;old_end:=current_row.date_end;
   DELETE FROM public.rates WHERE id=current_row.id;
   IF old_start<start_d THEN
    INSERT INTO public.rates(hotel_id,room_name,board,date_start,date_end,net_price)
    VALUES(p_hotel,current_row.room_name,board_name,old_start,start_d-1,current_row.net_price);
   END IF;
   IF old_end>end_d THEN
    INSERT INTO public.rates(hotel_id,room_name,board,date_start,date_end,net_price)
    VALUES(p_hotel,current_row.room_name,board_name,end_d+1,old_end,current_row.net_price);
   END IF;
  END LOOP;
  INSERT INTO public.rates(hotel_id,room_name,board,date_start,date_end,net_price)
  VALUES(p_hotel,room,board_name,start_d,end_d,price);
 END LOOP;
 FOR p IN SELECT value FROM jsonb_array_elements(p_promotions) LOOP
  IF coalesce(p->>'code','') NOT IN ('CHILD_0_2','CHILD_2_6','CHILD_6_11','THIRD_ADULT','EARLY_BOOKING','HONEYMOON','SENIOR')
    OR (p->>'discount_percent')::numeric NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Promotion invalide'; END IF;
  INSERT INTO public.hotel_promotions(hotel_id,code,label,kind,discount_percent,imported)
   VALUES(p_hotel,p->>'code',p->>'label',p->>'kind',(p->>'discount_percent')::numeric,true)
  ON CONFLICT(hotel_id,code) DO UPDATE SET discount_percent=excluded.discount_percent,imported=true,updated_at=now()
  RETURNING id INTO promo_id;
  DELETE FROM public.hotel_promotion_periods WHERE promotion_id=promo_id;
  FOR season IN SELECT value FROM jsonb_array_elements(coalesce(p->'periods','[]'::jsonb)) LOOP
   IF (season->>'discount_percent')::numeric NOT BETWEEN 0 AND 100
    OR (season->>'date_start')::date>(season->>'date_end')::date
    THEN RAISE EXCEPTION 'Réduction saisonnière invalide'; END IF;
   INSERT INTO public.hotel_promotion_periods(promotion_id,date_start,date_end,discount_percent)
   VALUES(promo_id,(season->>'date_start')::date,(season->>'date_end')::date,(season->>'discount_percent')::numeric);
  END LOOP;
 END LOOP;
 RETURN jsonb_array_length(p_rates);
END $$;

REVOKE EXECUTE ON FUNCTION public.replace_hotel_rates(uuid,jsonb) FROM authenticated;

CREATE OR REPLACE FUNCTION public.delete_draft_hotel_v9(p_hotel uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h public.hotels%ROWTYPE;
BEGIN
 SELECT * INTO h FROM public.hotels WHERE id=p_hotel FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hôtel introuvable'; END IF;
 IF NOT public.can_edit_hotel_v10_5(p_hotel) THEN
   RAISE EXCEPTION 'Suppression refusée : établissement appartenant à un autre partenaire'; END IF;
 IF h.status<>'draft' THEN RAISE EXCEPTION 'Seuls les hôtels en brouillon peuvent être supprimés'; END IF;
 IF EXISTS(SELECT 1 FROM public.booking_requests WHERE hotel_id=p_hotel) THEN
   RAISE EXCEPTION 'Hôtel lié à des réservations : suppression interdite'; END IF;
 IF EXISTS(SELECT 1 FROM public.hotel_contracts_v8 WHERE hotel_id=p_hotel AND status<>'draft') THEN
   RAISE EXCEPTION 'Contrat historique : suppression interdite'; END IF;
 DELETE FROM public.hotel_contracts_v8 WHERE hotel_id=p_hotel;
 DELETE FROM public.hotels WHERE id=p_hotel;
END $$;
REVOKE ALL ON FUNCTION public.delete_draft_hotel_v9(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_draft_hotel_v9(uuid) TO authenticated;


COMMIT;
