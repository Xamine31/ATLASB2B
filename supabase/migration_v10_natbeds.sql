-- NATBEDS V10 : apply after V9 on a backed-up TEST database only.
-- No banking operation or provider booking is performed by this migration.
BEGIN;

-- Booking access: keep supplier net amounts inaccessible to agency/DMC clients.
-- The former UI requested net_total_eur, a column intentionally not granted to authenticated.
REVOKE ALL ON public.booking_requests FROM anon, authenticated;
GRANT SELECT (id,agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,total_eur,status,created_at,room_count,adults,children)
 ON public.booking_requests TO authenticated;
ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS booking_read ON public.booking_requests;
CREATE POLICY booking_read ON public.booking_requests FOR SELECT TO authenticated
 USING (
   public.is_admin()
   OR (agency_id=public.my_agency() AND public.my_role()='agency')
   OR (public.my_role()='dmc' AND EXISTS(
      SELECT 1 FROM public.hotels h WHERE h.id=booking_requests.hotel_id AND h.dmc_id=public.my_dmc()
   ))
 );

-- A single authoritative agency approval check shared by search and booking functions.
CREATE OR REPLACE FUNCTION public.is_approved_agency() RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.profiles p
   JOIN public.agencies a ON a.id=p.agency_id
   WHERE p.id=(SELECT auth.uid()) AND p.role='agency' AND a.approved IS TRUE
 );
$$;
REVOKE ALL ON FUNCTION public.is_approved_agency() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_agency() TO authenticated;

-- DMC: a partner may only read financial totals tied to bookings at their own hotels.
CREATE OR REPLACE FUNCTION public.dmc_finance_summary_v10()
RETURNS TABLE(due_eur numeric,paid_eur numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.my_role()<>'dmc' OR public.my_dmc() IS NULL THEN
  RAISE EXCEPTION 'DMC access required';
 END IF;
 RETURN QUERY
 SELECT
  COALESCE(SUM(sp.amount_eur) FILTER (WHERE sp.status IN ('draft','approved')),0)::numeric,
  COALESCE(SUM(sp.amount_eur) FILTER (WHERE sp.status='paid'),0)::numeric
 FROM public.supplier_payables sp
 JOIN public.booking_requests b ON b.id=sp.booking_id
 JOIN public.hotels h ON h.id=b.hotel_id
 WHERE h.dmc_id=public.my_dmc() AND sp.beneficiary_type='dmc';
END; $$;
REVOKE ALL ON FUNCTION public.dmc_finance_summary_v10() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dmc_finance_summary_v10() TO authenticated;

-- Disable only published *simulated* RateHawk hotels, retaining all records and booking history.
-- No customer bookings are deleted; these hotels become invisible in public search.
UPDATE public.hotels h SET status='draft'
 WHERE h.status='published' AND EXISTS (SELECT 1 FROM public.demo_ratehawk_hotels_v8 d WHERE d.hotel_id=h.id);

-- Retire privileges on old demo RPC entrypoints: they cannot be called by browser accounts.
REVOKE EXECUTE ON FUNCTION public.admin_seed_ratehawk_demo_v8() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_set_demo_mode_v8(boolean) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.demo_ratehawk_resolve_v8(uuid,text) FROM authenticated;

-- Admin-only API diagnostic event log (no credentials or customer data).
CREATE TABLE IF NOT EXISTS public.api_health_events_v10 (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 provider text NOT NULL DEFAULT 'ratehawk',
 connected boolean NOT NULL,
 environment text NOT NULL DEFAULT '',
 response_ms integer,
 error_code text,
 message text NOT NULL,
 checked_by uuid REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.api_health_events_v10 ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api_health_events_v10_admin_read ON public.api_health_events_v10;
CREATE POLICY api_health_events_v10_admin_read ON public.api_health_events_v10 FOR SELECT TO authenticated USING (public.is_admin());
REVOKE ALL ON public.api_health_events_v10 FROM anon,authenticated;
GRANT SELECT ON public.api_health_events_v10 TO authenticated;

-- Preferred UI language is a profile setting; only the owner may change it.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'fr';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_preferred_language_v10;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_preferred_language_v10 CHECK(preferred_language IN ('fr','en','ar'));
GRANT UPDATE (preferred_language) ON public.profiles TO authenticated;

COMMIT;
