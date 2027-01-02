-- Lecture uniquement. Tous les booléens attendus sont true ; *_denied = accès bien refusé.
SELECT
 to_regclass('public.hotel_board_supplements_v13_2') IS NOT NULL AS supplements_present,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='hotel_promotions' AND column_name='fixed_discount_v13_2') AS fixed_promo_present,
 to_regprocedure('public.preview_quote_v13_2(uuid,text,text,date,date,integer,integer,integer,text,jsonb)') IS NOT NULL AS preview_present,
 to_regprocedure('public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz)') IS NOT NULL AS submit_present,
 to_regprocedure('public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb)') IS NOT NULL AS quote_present;
SELECT
 has_function_privilege('authenticated','public.preview_quote_v13_2(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS preview_authenticated,
 NOT has_function_privilege('anon','public.preview_quote_v13_2(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS preview_anon_denied,
 NOT has_function_privilege('authenticated','public.nightly_price_v12(uuid,text,text,date,text)','EXECUTE') AS nightly_net_denied,
 NOT has_function_privilege('authenticated','public.calculate_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS calc_net_denied,
 NOT has_column_privilege('authenticated','public.booking_requests','net_total_eur','SELECT') AS read_net_denied,
 NOT has_column_privilege('authenticated','public.booking_requests','price_snapshot','SELECT') AS read_snapshot_denied,
 NOT has_table_privilege('authenticated','public.booking_requests','INSERT') AS insert_denied,
 NOT has_table_privilege('authenticated','public.booking_requests','UPDATE') AS update_denied;
SELECT relname,relrowsecurity FROM pg_class WHERE oid IN ('public.hotel_board_supplements_v13_2'::regclass,'public.booking_requests'::regclass,'public.notification_outbox_v12'::regclass);
SELECT policyname,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='hotel_board_supplements_v13_2';
SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('topup_notify_v13_2','credit_notify_v13_2','payable_notify_v13_2','booking_notify_v12','profiles_notify_signup_v12');
SELECT status,count(*) AS total FROM public.notification_outbox_v12 GROUP BY status ORDER BY status;
SELECT status,count(*) AS total FROM public.voucher_outbox_v11 GROUP BY status ORDER BY status;
