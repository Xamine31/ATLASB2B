-- Correctif séparé : rétablir les permissions prévues par NATSTAY V10/V11.
-- À appliquer sur une base sauvegardée après V12.9.2, d'abord en test.
-- La création et la décision passent par submit_booking_v11 / decide_booking_v11
-- (tarification, crédit, disponibilité et audit). Aucune écriture directe.
BEGIN;
-- Arrêter la transaction si les RPC de réservation sont absentes ou inaccessibles.
DO $$
BEGIN
 IF to_regprocedure('public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb)') IS NULL
 OR to_regprocedure('public.decide_booking_v11(uuid,text)') IS NULL THEN
  RAISE EXCEPTION 'Installer les migrations V11 et V12 cohérence avant ce correctif';
 END IF;
 IF NOT has_function_privilege('authenticated','public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb)','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.decide_booking_v11(uuid,text)','EXECUTE') THEN
  RAISE EXCEPTION 'Droits EXECUTE manquants sur les RPC de réservation';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='booking_requests' AND policyname='booking_read' AND cmd='SELECT') THEN
  RAISE EXCEPTION 'Politique booking_read manquante; vérifier la migration V10';
 END IF;
END $$;
ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;
-- Retirer les politiques ajoutées lors du diagnostic, si présentes.
DROP POLICY IF EXISTS booking_admin_insert ON public.booking_requests;
DROP POLICY IF EXISTS booking_admin_update ON public.booking_requests;
DROP POLICY IF EXISTS booking_agency_insert ON public.booking_requests;
-- Retirer les droits de table trop larges; remettre uniquement la liste d'origine.
REVOKE ALL PRIVILEGES ON TABLE public.booking_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES (id,agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,
  total_eur,net_total_eur,status,created_at,room_count,adults,children,price_snapshot,
  fare_type_v11,confirmation_code_v11,confirmation_source_v11)
ON TABLE public.booking_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT (id,agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,
  total_eur,status,created_at,room_count,adults,children,
  fare_type_v11,confirmation_code_v11,confirmation_source_v11)
ON TABLE public.booking_requests TO authenticated;
-- booking_read et les RPC existantes ne sont pas modifiées.
COMMIT;

-- Vérification : les quatre droits sensibles doivent être false ; lecture id true.
SELECT
  has_column_privilege('authenticated','public.booking_requests','id','SELECT') AS read_id,
  has_column_privilege('authenticated','public.booking_requests','net_total_eur','SELECT') AS read_net,
  has_column_privilege('authenticated','public.booking_requests','price_snapshot','SELECT') AS read_snapshot,
  has_table_privilege('authenticated','public.booking_requests','INSERT') AS direct_insert,
  has_table_privilege('authenticated','public.booking_requests','UPDATE') AS direct_update;
