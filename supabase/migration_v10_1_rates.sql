-- NATBEDS V10.1 — Correctifs d'import des tarifs.
-- À exécuter APRÈS la V10 sur une sauvegarde de la base de test.
-- Un import remplace seulement les plages concernées pour la même chambre et pension.
-- Toute validation/suppression/insertion est contenue dans une transaction PostgreSQL.
BEGIN;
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
 IF NOT (public.is_admin() OR (public.my_role()='dmc' AND h.dmc_id=public.my_dmc() AND h.status='draft')) THEN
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
REVOKE ALL ON FUNCTION public.import_hotel_excel_v6(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_hotel_excel_v6(uuid,jsonb,jsonb) TO authenticated;
COMMIT;
