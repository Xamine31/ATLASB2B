-- Lecture seule, après migration V13.0.
SELECT
 has_function_privilege('authenticated','public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS quote_auth,
 has_function_privilege('anon','public.quote_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS quote_anon,
 has_function_privilege('authenticated','public.calculate_booking_v13(uuid,text,text,date,date,integer,integer,integer,text,jsonb)','EXECUTE') AS internal_calc_auth,
 has_function_privilege('authenticated','public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz)','EXECUTE') AS submit_auth,
 has_function_privilege('anon','public.submit_booking_v13(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb,jsonb,numeric,timestamptz)','EXECUTE') AS submit_anon,
 has_function_privilege('authenticated','public.review_booking_promotion_v13(uuid,boolean)','EXECUTE') AS review_auth,
 has_function_privilege('anon','public.review_booking_promotion_v13(uuid,boolean)','EXECUTE') AS review_anon,
 has_column_privilege('authenticated','public.booking_requests','id','SELECT') AS read_id,
 has_column_privilege('authenticated','public.booking_requests','net_total_eur','SELECT') AS read_net,
 has_column_privilege('authenticated','public.booking_requests','price_snapshot','SELECT') AS read_snapshot,
 has_column_privilege('authenticated','public.booking_requests','promotion_review_v13','SELECT') AS read_promo_review,
 has_table_privilege('authenticated','public.booking_requests','INSERT') AS direct_insert,
 has_table_privilege('authenticated','public.booking_requests','UPDATE') AS direct_update;
SELECT relname,relrowsecurity FROM pg_class WHERE oid IN ('public.booking_requests'::regclass,'public.natstay_terms_v13'::regclass,'public.hotel_promotions'::regclass);
SELECT count(*) AS hotels_missing_new_categories FROM public.hotels h WHERE (SELECT count(*) FROM public.room_types r WHERE r.hotel_id=h.id AND r.name IN ('SGL VK','DBL VK','TRPL VK','QDL VK','SGL VH','DBL VH','TRPL VH','QDL VH'))<>8;
SELECT mode_v13,count(*) FROM public.hotel_promotions GROUP BY mode_v13 ORDER BY mode_v13;
SELECT EXISTS(SELECT 1 FROM public.natstay_terms_v13 WHERE id=1) AS terms_present;
