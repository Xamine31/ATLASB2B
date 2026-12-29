-- NATSTAY V12.9.5 | audit de configuration Supabase - REV2 (LECTURE SEULE)
-- À exécuter dans le SQL Editor. Aucune modification, aucune donnée de clients renvoyée.
-- Les résultats A_VERIFIER demandent une analyse, pas un GRANT automatique.
-- Les tests des profils réels et des Edge Functions restent indispensables.
WITH
tables_client(name) AS (VALUES
    ('agencies'),
    ('agency_hotel_markups'),
    ('api_suppliers'),
    ('booking_holds_v7'),
    ('booking_requests'),
    ('dmcs'),
    ('hotel_contracts_v8'),
    ('hotel_gallery_v10_4'),
    ('hotel_promotion_periods'),
    ('hotel_promotions'),
    ('hotels'),
    ('natbeds_settings_v12'),
    ('natstay_billing_settings'),
    ('profiles'),
    ('rates'),
    ('room_inventory_v11'),
    ('room_types'),
    ('supplier_payables'),
    ('wallet_entries'),
    ('wallet_topup_requests')
),
tables_interne(name) AS (VALUES
    ('booking_guest_details_v8'),
    ('booking_inventory_v11'),
    ('finance_audit'),
    ('natstay_booking_invoices'),
    ('notification_outbox_v12'),
    ('voucher_outbox_v11'),
    ('agency_invites_v11')
),
fonctions_attendues(name) AS (VALUES
    ('admin_archive_partner_v10_5'),
    ('admin_booking_profit_v10_5'),
    ('admin_contract_status_v8'),
    ('admin_convert_dmc_to_agency_v12_2'),
    ('admin_create_payable'),
    ('admin_create_topup_request_v12_2'),
    ('admin_payable_action'),
    ('admin_review_topup'),
    ('admin_set_agency_credit_limit_v12_2'),
    ('admin_set_hotel_markup_v8'),
    ('admin_set_user'),
    ('agency_credit_status_v12_2'),
    ('agency_members_v11'),
    ('agency_rename_v12_2'),
    ('agency_set_logo_v11'),
    ('decide_booking_v11'),
    ('delete_draft_hotel_v9'),
    ('dmc_finance_summary_v10'),
    ('hotel_offers'),
    ('hotel_options_v11'),
    ('hotel_search_v11'),
    ('import_hotel_excel_v12'),
    ('import_inventory_v11'),
    ('import_rate_variants_v11'),
    ('natstay_booking_document_data'),
    ('natstay_ensure_invoice'),
    ('natstay_publish_own_hotel'),
    ('natstay_report_bookings_v12_9_2'),
    ('natstay_report_payables_v12_9_2'),
    ('natstay_set_agency_billing_address'),
    ('partner_ack_payable_v11'),
    ('set_room_inventory_v11'),
    ('submit_booking'),
    ('submit_booking_v11')
),
tables_attendues AS (
  SELECT name, true AS client FROM tables_client
  UNION ALL SELECT name, false FROM tables_interne
),
tables_public AS (
  SELECT c.oid, c.relname::text AS name, c.relrowsecurity AS rls
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p')
),
pr AS (
  SELECT p.oid, p.proname::text AS name, p.prosecdef,
         has_function_privilege('authenticated',p.oid,'EXECUTE') AS auth_exec,
         has_function_privilege('anon',p.oid,'EXECUTE') AS anon_exec
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.prokind='f'
),
rpc_critique(signature) AS (VALUES
  ('public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb)'),
  ('public.decide_booking_v11(uuid,text)'),
  ('public.natstay_report_bookings_v12_9_2()'),
  ('public.natstay_report_payables_v12_9_2()'),
  ('public.natstay_booking_document_data(uuid)'),
  ('public.natstay_ensure_invoice(uuid)')
),
colonnes_booking(name) AS (VALUES
  ('id'),('agency_id'),('hotel_id'),('room_name'),('board'),
  ('checkin'),('checkout'),('guest_name'),('total_eur'),('status'),
  ('created_at'),('room_count'),('adults'),('children'),('fare_type_v11'),
  ('confirmation_code_v11'),('confirmation_source_v11')
),
droits_colonnes(table_name,column_name,privilege,expected) AS (
  SELECT 'booking_requests',name,'SELECT',true FROM colonnes_booking
  UNION ALL VALUES
   ('booking_requests','net_total_eur','SELECT',false),
   ('booking_requests','price_snapshot','SELECT',false),
   ('profiles','role','UPDATE',false),
   ('profiles','agency_id','UPDATE',false),
   ('profiles','dmc_id','UPDATE',false)
),
droits_ecriture(table_name) AS (VALUES
  ('booking_requests'),('wallet_entries'),('booking_holds_v7'),('supplier_payables')
),
buckets_attendus(name,est_public) AS (VALUES
  ('hotel-photos',true),('account-avatars',true),('natbeds-vouchers',false)
),
resultats AS (
  -- 1. Tables utilisées par le frontend et tables internes critiques.
  SELECT '01_TABLES'::text AS section, e.name AS objet,
   CASE WHEN t.oid IS NULL THEN 'ALERTE'
        WHEN NOT t.rls THEN 'ALERTE'
        WHEN e.client AND NOT has_any_column_privilege('authenticated',t.oid,'SELECT')
          THEN 'A_VERIFIER'
        ELSE 'OK' END AS resultat,
   CASE WHEN t.oid IS NULL THEN 'Table absente'
        ELSE format('RLS=%s ; politiques=%s ; lecture authenticated (au moins une colonne)=%s',
          t.rls,(SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name),
          has_any_column_privilege('authenticated',t.oid,'SELECT')) END AS details
  FROM tables_attendues e LEFT JOIN tables_public t ON t.name=e.name

  UNION ALL
  SELECT '02_RLS_PUBLIC', t.name,
         CASE WHEN t.rls THEN 'OK' ELSE 'ALERTE' END,
         format('RLS=%s ; droit SELECT anon (au moins une colonne)=%s ; politiques=%s',
          t.rls, has_any_column_privilege('anon',t.oid,'SELECT'),
          (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name))
  FROM tables_public t

  UNION ALL
  -- 3. RPC référencées dans le code : contrôle de présence et droit EXECUTE.
  SELECT '03_RPC', e.name,
   CASE WHEN e.name='submit_booking' THEN
          CASE WHEN coalesce(bool_or(p.auth_exec OR p.anon_exec),false) THEN 'ALERTE' ELSE 'OK' END
        WHEN count(p.oid)=0 THEN 'ALERTE'
        WHEN NOT coalesce(bool_or(p.auth_exec),false) THEN 'ALERTE'
        WHEN coalesce(bool_or(p.anon_exec),false) THEN 'A_VERIFIER'
        ELSE 'OK' END,
   CASE WHEN e.name='submit_booking' AND count(p.oid)=0 THEN 'Ancienne RPC absente : normal (remplacée par submit_booking_v11)'
        WHEN count(p.oid)=0 THEN 'Fonction absente'
        WHEN e.name='submit_booking' THEN format('RPC historique : EXECUTE authenticated=%s ; EXECUTE anon=%s ; les deux doivent être false',bool_or(p.auth_exec),bool_or(p.anon_exec))
        ELSE format('Surcharges=%s ; EXECUTE authenticated=%s ; EXECUTE anon=%s ; SECURITY DEFINER=%s',
          count(p.oid),bool_or(p.auth_exec),bool_or(p.anon_exec),bool_or(p.prosecdef)) END
  FROM fonctions_attendues e LEFT JOIN pr p ON p.name=e.name GROUP BY e.name

  UNION ALL
  -- 4. Signatures exactes des fonctions métier essentielles.
  SELECT '04_RPC_CRITIQUES', e.signature,
   CASE WHEN p.oid IS NULL OR NOT p.auth_exec OR NOT p.prosecdef THEN 'ALERTE'
        WHEN p.anon_exec THEN 'A_VERIFIER' ELSE 'OK' END,
   CASE WHEN p.oid IS NULL THEN 'Signature absente'
        ELSE format('EXECUTE authenticated=%s ; anon=%s ; SECURITY DEFINER=%s',p.auth_exec,p.anon_exec,p.prosecdef) END
  FROM rpc_critique e LEFT JOIN pr p ON p.oid=to_regprocedure(e.signature)::oid

  UNION ALL
  -- 5. Droits par colonne : protection des tarifs nets et interdiction de changer son rôle.
  SELECT '05_COLONNES', d.table_name||'.'||d.column_name||' ('||d.privilege||')',
   CASE WHEN a.attnum IS NULL THEN 'ALERTE'
        WHEN has_column_privilege('authenticated',t.oid,a.attnum,d.privilege)=d.expected THEN 'OK'
        ELSE 'ALERTE' END,
   CASE WHEN a.attnum IS NULL THEN 'Colonne ou table absente'
        ELSE format('Droit effectif=%s ; attendu=%s',
          has_column_privilege('authenticated',t.oid,a.attnum,d.privilege),d.expected) END
  FROM droits_colonnes d LEFT JOIN tables_public t ON t.name=d.table_name
  LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid=t.oid AND a.attname=d.column_name AND a.attnum>0 AND NOT a.attisdropped

  UNION ALL
  -- 6. Écritures directes des tables financières : aucune pour le client.
  SELECT '06_ECRITURES_DIRECTES', e.table_name,
   CASE WHEN t.oid IS NULL THEN 'ALERTE'
        WHEN has_any_column_privilege('authenticated',t.oid,'INSERT')
          OR has_any_column_privilege('authenticated',t.oid,'UPDATE')
          OR has_table_privilege('authenticated',t.oid,'DELETE')
          OR has_any_column_privilege('anon',t.oid,'INSERT')
          OR has_any_column_privilege('anon',t.oid,'UPDATE')
          OR has_table_privilege('anon',t.oid,'DELETE') THEN 'ALERTE'
        ELSE 'OK' END,
   CASE WHEN t.oid IS NULL THEN 'Table absente'
        ELSE format('authenticated I/U/D=%s/%s/%s ; anon I/U/D=%s/%s/%s',
         has_any_column_privilege('authenticated',t.oid,'INSERT'),
         has_any_column_privilege('authenticated',t.oid,'UPDATE'),
         has_table_privilege('authenticated',t.oid,'DELETE'),
         has_any_column_privilege('anon',t.oid,'INSERT'),
         has_any_column_privilege('anon',t.oid,'UPDATE'),
         has_table_privilege('anon',t.oid,'DELETE')) END
  FROM droits_ecriture e LEFT JOIN tables_public t ON t.name=e.table_name

  UNION ALL
  SELECT '07_POLICY_BOOKING','booking_read',
   CASE WHEN NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='booking_requests' AND policyname='booking_read' AND cmd='SELECT') THEN 'ALERTE'
        WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='booking_requests' AND policyname='booking_read'
          AND qual LIKE '%is_admin(%' AND qual LIKE '%my_agency(%' AND qual LIKE '%my_role(%' AND qual LIKE '%my_dmc(%'
          AND 'authenticated'=ANY(roles)) THEN 'OK'
        ELSE 'A_VERIFIER' END,
   coalesce((SELECT qual FROM pg_policies WHERE schemaname='public' AND tablename='booking_requests' AND policyname='booking_read'),'Politique absente')
  UNION ALL
  SELECT '07_POLICY_BOOKING',policyname,
   CASE WHEN cmd IN ('ALL','INSERT','UPDATE','DELETE') THEN 'ALERTE' ELSE 'A_VERIFIER' END,
   format('Commande=%s ; rôles=%s ; USING=%s ; WITH CHECK=%s',cmd,roles,qual,with_check)
  FROM pg_policies WHERE schemaname='public' AND tablename='booking_requests' AND policyname<>'booking_read'
  UNION ALL
  SELECT '07_POLICY_BOOKING','Lecture directe anon',
   CASE WHEN t.oid IS NULL OR has_any_column_privilege('anon',t.oid,'SELECT') THEN 'ALERTE' ELSE 'OK' END,
   CASE WHEN t.oid IS NULL THEN 'Table absente'
        ELSE format('Droit SELECT anon (au moins une colonne)=%s',has_any_column_privilege('anon',t.oid,'SELECT')) END
  FROM (VALUES ('booking_requests')) e(name) LEFT JOIN tables_public t ON t.name=e.name

  UNION ALL
  -- 8. Buckets attendus dans les migrations.
  SELECT '08_STORAGE', e.name,
   CASE WHEN b.id IS NULL OR b.public IS DISTINCT FROM e.est_public THEN 'ALERTE' ELSE 'OK' END,
   CASE WHEN b.id IS NULL THEN 'Bucket absent'
        ELSE format('Public=%s ; attendu=%s ; limite fichier=%s octets',b.public,e.est_public,b.file_size_limit) END
  FROM buckets_attendus e LEFT JOIN storage.buckets b ON b.id=e.name

  UNION ALL
  SELECT '09_STORAGE_POLICIES',e.name,
   CASE WHEN p.policyname IS NULL THEN 'A_VERIFIER' ELSE 'OK' END,
   CASE WHEN p.policyname IS NULL THEN 'Politique attendue absente (vérifier si remplacée)'
        ELSE format('Commande=%s ; rôles=%s ; USING=%s ; WITH CHECK=%s',p.cmd,p.roles,p.qual,p.with_check) END
  FROM (VALUES ('photo_public_read'),('photo_upload_owner'),('photo_delete_owner_v10_4'),
          ('account_avatars_v9_read'),('account_avatars_v9_insert'),('account_avatars_v9_delete'),
          ('natbeds_v11_voucher_read')) e(name)
  LEFT JOIN pg_policies p ON p.schemaname='storage' AND p.tablename='objects' AND p.policyname=e.name
)
SELECT section, objet, resultat, details
FROM resultats
ORDER BY CASE resultat WHEN 'ALERTE' THEN 0 WHEN 'A_VERIFIER' THEN 1 ELSE 2 END,
         section,objet;
