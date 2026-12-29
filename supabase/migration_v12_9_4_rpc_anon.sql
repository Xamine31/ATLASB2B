-- NATSTAY V12.9.4 | correctif ciblé des 26 RPC accessibles à anon
-- À appliquer après sauvegarde, d'abord en test. Aucune donnée métier modifiée.
-- Ne réactive pas submit_booking (fonction historique volontairement bloquée).
BEGIN;
SET LOCAL search_path = pg_catalog;
DO $$
DECLARE
  noms constant text[] := ARRAY[
    'admin_archive_partner_v10_5',
    'admin_booking_profit_v10_5',
    'admin_contract_status_v8',
    'admin_convert_dmc_to_agency_v12_2',
    'admin_create_payable',
    'admin_create_topup_request_v12_2',
    'admin_payable_action',
    'admin_review_topup',
    'admin_set_agency_credit_limit_v12_2',
    'admin_set_hotel_markup_v8',
    'admin_set_user',
    'agency_credit_status_v12_2',
    'agency_members_v11',
    'agency_rename_v12_2',
    'agency_set_logo_v11',
    'decide_booking_v11',
    'delete_draft_hotel_v9',
    'dmc_finance_summary_v10',
    'hotel_offers',
    'hotel_options_v11',
    'hotel_search_v11',
    'import_inventory_v11',
    'import_rate_variants_v11',
    'partner_ack_payable_v11',
    'set_room_inventory_v11',
    'submit_booking_v11'
  ];
  nom text;
  fn record;
  nb integer;
  signature text;
  service_autorise boolean;
BEGIN
  FOREACH nom IN ARRAY noms LOOP
    SELECT count(*) INTO nb
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=nom AND p.prokind='f';
    IF nb <> 1 THEN
      RAISE EXCEPTION 'RPC % : % signatures trouvées au lieu de 1. Contrôler avant application.',nom,nb;
    END IF;
    SELECT p.oid,p.prosecdef INTO fn
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=nom AND p.prokind='f';
    IF NOT fn.prosecdef OR NOT has_function_privilege('authenticated',fn.oid,'EXECUTE') THEN
      RAISE EXCEPTION 'RPC % : configuration différente de l’audit; transaction annulée.',nom;
    END IF;
    signature := fn.oid::regprocedure::text;
    service_autorise := has_function_privilege('service_role',fn.oid,'EXECUTE');
    -- Maintenir les accès qui existaient déjà avant de retirer le droit public.
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',signature);
    IF service_autorise THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',signature);
    END IF;
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon',signature);
    IF has_function_privilege('anon',fn.oid,'EXECUTE')
       OR NOT has_function_privilege('authenticated',fn.oid,'EXECUTE')
       OR has_function_privilege('service_role',fn.oid,'EXECUTE') IS DISTINCT FROM service_autorise THEN
      RAISE EXCEPTION 'RPC % : résultat inattendu; vérifier les rôles hérités.',nom;
    END IF;
  END LOOP;
END $$;
COMMIT;

-- Contrôle après modification : 26 lignes, authenticated=t, anon=f.
SELECT p.oid::regprocedure::text AS signature,
  has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
  has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind='f'
  AND p.proname=ANY(ARRAY[
    'admin_archive_partner_v10_5',
    'admin_booking_profit_v10_5',
    'admin_contract_status_v8',
    'admin_convert_dmc_to_agency_v12_2',
    'admin_create_payable',
    'admin_create_topup_request_v12_2',
    'admin_payable_action',
    'admin_review_topup',
    'admin_set_agency_credit_limit_v12_2',
    'admin_set_hotel_markup_v8',
    'admin_set_user',
    'agency_credit_status_v12_2',
    'agency_members_v11',
    'agency_rename_v12_2',
    'agency_set_logo_v11',
    'decide_booking_v11',
    'delete_draft_hotel_v9',
    'dmc_finance_summary_v10',
    'hotel_offers',
    'hotel_options_v11',
    'hotel_search_v11',
    'import_inventory_v11',
    'import_rate_variants_v11',
    'partner_ack_payable_v11',
    'set_room_inventory_v11',
    'submit_booking_v11'
  ])
ORDER BY p.proname;
