-- NATSTAY V12.9.2 : accès sécurisé aux données des rapports Admin et DMC.
-- À exécuter après les migrations V12.8. Aucune ouverture des tarifs nets aux agences.
BEGIN;

CREATE OR REPLACE FUNCTION public.natstay_report_bookings_v12_9_2()
RETURNS TABLE (
  id uuid, hotel_id uuid, status text, total_eur numeric,
  net_total_eur numeric, created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.is_admin() OR public.my_dmc_approved_v10_5()
  ) THEN
    RAISE EXCEPTION 'Accès au rapport non autorisé' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
    SELECT b.id, b.hotel_id, b.status, b.total_eur, b.net_total_eur, b.created_at
    FROM public.booking_requests AS b
    WHERE b.created_at >= now() - interval '30 days'
      AND b.created_at <= now()
      AND (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.hotels AS h
          WHERE h.id=b.hotel_id AND h.dmc_id=public.my_dmc()
        )
      )
    ORDER BY b.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.natstay_report_bookings_v12_9_2() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.natstay_report_bookings_v12_9_2() TO authenticated;

CREATE OR REPLACE FUNCTION public.natstay_report_payables_v12_9_2()
RETURNS TABLE (
  id uuid, booking_id uuid, amount_eur numeric, status text,
  created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.is_admin() OR public.my_dmc_approved_v10_5()
  ) THEN
    RAISE EXCEPTION 'Accès au rapport non autorisé' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
    SELECT p.id, p.booking_id, p.amount_eur, p.status, p.created_at
    FROM public.supplier_payables AS p
    JOIN public.booking_requests AS b ON b.id=p.booking_id
    JOIN public.hotels AS h ON h.id=b.hotel_id
    WHERE p.created_at >= now() - interval '30 days'
      AND p.created_at <= now()
      AND (public.is_admin() OR h.dmc_id=public.my_dmc())
    ORDER BY p.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.natstay_report_payables_v12_9_2() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.natstay_report_payables_v12_9_2() TO authenticated;
COMMIT;
