-- Lecture seule : à exécuter après migration_v13_1_google_maps.sql.
SELECT
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='hotels' AND column_name='google_maps_embed_v13_1') AS map_column_present,
 EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.hotels'::regclass AND conname='hotels_google_maps_embed_v13_1_check' AND convalidated) AS map_constraint_validated,
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.hotels'::regclass) AS hotels_rls_enabled,
 has_column_privilege('authenticated','public.hotels','google_maps_embed_v13_1','SELECT') AS read_map,
 has_column_privilege('authenticated','public.hotels','google_maps_embed_v13_1','INSERT') AS insert_map,
 has_column_privilege('authenticated','public.hotels','google_maps_embed_v13_1','UPDATE') AS update_map,
 has_column_privilege('authenticated','public.booking_requests','net_total_eur','SELECT') AS read_net,
 has_column_privilege('authenticated','public.booking_requests','price_snapshot','SELECT') AS read_snapshot,
 has_table_privilege('authenticated','public.booking_requests','INSERT') AS direct_insert_booking,
 has_table_privilege('authenticated','public.booking_requests','UPDATE') AS direct_update_booking,
 has_function_privilege('authenticated','public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz)','EXECUTE') AS submit_auth;
-- Les droits INSERT/UPDATE au niveau colonne ne contournent pas les politiques de lignes hôtels.
