-- NATBEDS V12 · installer après migration_v12_coherence.sql.
-- Les notifications sont mises en file ; la livraison exige Resend + Edge Function.
BEGIN;
CREATE TABLE IF NOT EXISTS public.notification_outbox_v12 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_key text UNIQUE NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('signup_received','signup_admin','account_approved','booking_pending','booking_cancelled')),
 recipient_email text NOT NULL, payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','sending','sent','failed')),
 attempts integer NOT NULL DEFAULT 0, last_error text, sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.notification_outbox_v12 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_outbox_v12 FROM anon,authenticated;
GRANT SELECT,UPDATE ON public.notification_outbox_v12 TO service_role;
CREATE OR REPLACE FUNCTION public.claim_notification_v12(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.notification_outbox_v12 SET status='sending',attempts=attempts+1,last_error=NULL
 WHERE id=p_id AND status IN('pending','failed') AND attempts<6;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.claim_notification_v12(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_v12(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.queue_notification_v12(p_event text,p_key text,p_email text,p_payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(p_email,'')='' THEN RETURN;END IF;
 INSERT INTO public.notification_outbox_v12(event_key,event_type,recipient_email,payload)
 VALUES(p_key,p_event,p_email,p_payload) ON CONFLICT(event_key) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.queue_notification_v12(text,text,text,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.notify_signup_v12() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE recipient record;
BEGIN
 IF new.role='admin' THEN RETURN new;END IF;
 IF new.role='agency' AND new.agency_member_role_v11='collaborator' THEN RETURN new;END IF;
 PERFORM public.queue_notification_v12('signup_received','signup:'||new.id::text,new.email,
  jsonb_build_object('name',new.display_name,'role',new.role));
 FOR recipient IN SELECT email FROM public.profiles WHERE role='admin' AND nullif(email,'') IS NOT NULL LOOP
  PERFORM public.queue_notification_v12('signup_admin','signup_admin:'||new.id::text||':'||recipient.email,recipient.email,
   jsonb_build_object('name',new.display_name,'role',new.role,'email',new.email));
 END LOOP;
 RETURN new;
END $$;
DROP TRIGGER IF EXISTS profiles_notify_signup_v12 ON public.profiles;
CREATE TRIGGER profiles_notify_signup_v12 AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.notify_signup_v12();

CREATE OR REPLACE FUNCTION public.notify_approval_v12() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE user_row record;
BEGIN
 IF new.approved=true AND old.approved IS DISTINCT FROM new.approved THEN
  FOR user_row IN SELECT email FROM public.profiles WHERE
   (TG_TABLE_NAME='agencies' AND agency_id=new.id AND agency_member_role_v11='manager') OR
   (TG_TABLE_NAME='dmcs' AND dmc_id=new.id) LOOP
   PERFORM public.queue_notification_v12('account_approved','approved:'||TG_TABLE_NAME||':'||new.id::text||':'||user_row.email,
    user_row.email,jsonb_build_object('company',new.name));
  END LOOP;
 END IF;
 RETURN new;
END $$;
DROP TRIGGER IF EXISTS agencies_notify_approval_v12 ON public.agencies;
CREATE TRIGGER agencies_notify_approval_v12 AFTER UPDATE OF approved ON public.agencies FOR EACH ROW EXECUTE FUNCTION public.notify_approval_v12();
DROP TRIGGER IF EXISTS dmcs_notify_approval_v12 ON public.dmcs;
CREATE TRIGGER dmcs_notify_approval_v12 AFTER UPDATE OF approved ON public.dmcs FOR EACH ROW EXECUTE FUNCTION public.notify_approval_v12();

CREATE OR REPLACE FUNCTION public.notify_booking_v12() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE recipient record;hotel_owner uuid;v_event text;v_payload jsonb;
BEGIN
 IF new.status='pending' AND (TG_OP='INSERT' OR old.status IS DISTINCT FROM new.status) THEN v_event:='booking_pending';
 ELSIF new.status IN('cancelled','rejected') AND TG_OP='UPDATE' AND old.status IS DISTINCT FROM new.status THEN v_event:='booking_cancelled';
 ELSE RETURN new;END IF;
 v_payload:=jsonb_build_object('booking',new.id,'hotel',new.hotel_id,'guest',new.guest_name,'checkin',new.checkin,'checkout',new.checkout,'status',new.status);
 SELECT dmc_id INTO hotel_owner FROM public.hotels WHERE id=new.hotel_id;
 FOR recipient IN SELECT DISTINCT email FROM public.profiles WHERE
   (role='agency' AND agency_id=new.agency_id AND agency_member_role_v11='manager') OR
   (hotel_owner IS NOT NULL AND role='dmc' AND dmc_id=hotel_owner) OR
   (hotel_owner IS NULL AND role='admin') LOOP
  PERFORM public.queue_notification_v12(v_event,v_event||':'||new.id::text||':'||recipient.email,
   recipient.email,v_payload);
 END LOOP;
 RETURN new;
END $$;
DROP TRIGGER IF EXISTS booking_notify_v12 ON public.booking_requests;
CREATE TRIGGER booking_notify_v12 AFTER INSERT OR UPDATE OF status ON public.booking_requests
FOR EACH ROW EXECUTE FUNCTION public.notify_booking_v12();
COMMIT;
