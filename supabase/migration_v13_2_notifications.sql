-- Installer après migration_v12_notifications.sql. Les envois exigent les fonctions et leurs secrets.
BEGIN;
ALTER TABLE public.notification_outbox_v12 DROP CONSTRAINT IF EXISTS notification_outbox_v12_event_type_check;
ALTER TABLE public.notification_outbox_v12 ADD CONSTRAINT notification_outbox_v12_event_type_check
 CHECK(event_type IN ('signup_received','signup_admin','account_approved','booking_pending','booking_cancelled','booking_confirmed','topup_pending','topup_reviewed','credit_changed','payable_changed'));
CREATE OR REPLACE FUNCTION public.notify_topup_v13_2() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r record; ev text;
BEGIN
 IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 ev:=CASE WHEN NEW.status='pending' THEN 'topup_pending' ELSE 'topup_reviewed' END;
 FOR r IN SELECT DISTINCT email FROM public.profiles WHERE (role='agency' AND agency_id=NEW.agency_id AND agency_member_role_v11='manager') OR role='admin' LOOP
 PERFORM public.queue_notification_v12(ev,ev||':'||NEW.id||':'||NEW.status||':'||r.email,r.email,jsonb_build_object('status',NEW.status,'topup',NEW.id));
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_topup_v13_2() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS topup_notify_v13_2 ON public.wallet_topup_requests;
CREATE TRIGGER topup_notify_v13_2 AFTER INSERT OR UPDATE OF status ON public.wallet_topup_requests FOR EACH ROW EXECUTE FUNCTION public.notify_topup_v13_2();
CREATE OR REPLACE FUNCTION public.notify_credit_v13_2() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r record; k text:=gen_random_uuid()::text;
BEGIN
 IF NEW.credit_limit_eur IS NOT DISTINCT FROM OLD.credit_limit_eur THEN RETURN NEW; END IF;
 FOR r IN SELECT DISTINCT email FROM public.profiles WHERE role='agency' AND agency_id=NEW.id AND agency_member_role_v11='manager' LOOP
 PERFORM public.queue_notification_v12('credit_changed','credit:'||k||':'||r.email,r.email,'{}'::jsonb);
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_credit_v13_2() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS credit_notify_v13_2 ON public.agencies;
CREATE TRIGGER credit_notify_v13_2 AFTER UPDATE OF credit_limit_eur ON public.agencies FOR EACH ROW EXECUTE FUNCTION public.notify_credit_v13_2();
CREATE OR REPLACE FUNCTION public.notify_payable_v13_2() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r record; owner_id uuid;
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 SELECT h.dmc_id INTO owner_id FROM public.booking_requests b JOIN public.hotels h ON h.id=b.hotel_id WHERE b.id=NEW.booking_id;
 FOR r IN SELECT DISTINCT email FROM public.profiles WHERE role='admin' OR (role='dmc' AND dmc_id=owner_id) LOOP
 PERFORM public.queue_notification_v12('payable_changed','payable:'||NEW.id||':'||NEW.status||':'||r.email,r.email,jsonb_build_object('status',NEW.status));
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_payable_v13_2() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS payable_notify_v13_2 ON public.supplier_payables;
CREATE TRIGGER payable_notify_v13_2 AFTER UPDATE OF status ON public.supplier_payables FOR EACH ROW EXECUTE FUNCTION public.notify_payable_v13_2();
-- Les réservations confirmées gardent le canal voucher existant : pas de doublon.
-- Limiter les tentatives de réexpédition.
CREATE OR REPLACE FUNCTION public.claim_voucher_v11(p_booking uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE public.voucher_outbox_v11 SET status='sending',attempts=attempts+1,last_error=NULL
 WHERE booking_id=p_booking AND status IN('pending','failed') AND attempts<6;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.claim_voucher_v11(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_voucher_v11(uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
