-- NATSTAY V12.8 - droits de publication et documents de reservation
-- A executer APRES les migrations V12.7 sur une base de test.
BEGIN;

-- La publication relève du propriétaire: admin seulement pour ses propres hôtels,
-- partenaire approuvé uniquement pour les hôtels qui lui appartiennent.
CREATE OR REPLACE FUNCTION public.natstay_publish_own_hotel(p_hotel uuid,p_publish boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_hotel public.hotels%ROWTYPE;
BEGIN
 SELECT * INTO v_hotel FROM public.hotels WHERE id=p_hotel FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Etablissement introuvable'; END IF;
 IF NOT ((v_hotel.dmc_id IS NULL AND public.is_admin()) OR
       (v_hotel.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5() AND public.my_role()='dmc')) THEN
  RAISE EXCEPTION 'Seul le propriétaire peut publier cet établissement';
 END IF;
 IF v_hotel.status NOT IN ('draft','published') THEN RAISE EXCEPTION 'Etat de publication non pris en charge'; END IF;
 UPDATE public.hotels SET status=CASE WHEN p_publish THEN 'published' ELSE 'draft' END WHERE id=p_hotel;
END $$;
REVOKE ALL ON FUNCTION public.natstay_publish_own_hotel(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.natstay_publish_own_hotel(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_hotel_ownership_v10_5()
RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.dmc_id IS DISTINCT FROM OLD.dmc_id THEN
   RAISE EXCEPTION 'Le propriétaire de cet hôtel ne peut pas être modifié';
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status THEN
   IF NOT ((OLD.dmc_id IS NULL AND public.is_admin()) OR
           (OLD.dmc_id=public.my_dmc() AND public.my_dmc_approved_v10_5() AND public.my_role()='dmc')) THEN
     RAISE EXCEPTION 'La publication est réservée au propriétaire de cet hôtel';
   END IF;
 END IF;
 RETURN NEW;
END $$;

-- RLS : seul le propriétaire de la fiche peut changer son statut.
DROP POLICY IF EXISTS hotels_update ON public.hotels;
CREATE POLICY hotels_update ON public.hotels FOR UPDATE TO authenticated
 USING ((public.is_admin() AND dmc_id IS NULL) OR public.can_manage_hotel_v10_5(id))
 WITH CHECK ((public.is_admin() AND dmc_id IS NULL) OR public.can_manage_hotel_v10_5(id));

-- Désactive l'ancien raccourci de publication administrateur sur les hôtels DMC.
CREATE OR REPLACE FUNCTION public.admin_publish_hotel_v10_5(p_hotel uuid,p_publish boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrateur requis'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.hotels WHERE id=p_hotel AND dmc_id IS NULL) THEN
   RAISE EXCEPTION 'L administrateur ne publie que ses propres hôtels';
 END IF;
 PERFORM public.natstay_publish_own_hotel(p_hotel,p_publish);
END $$;

-- Adresse professionnelle acheteur, modifiable exclusivement par le responsable de l'agence.
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS billing_address_v12_8 text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.natstay_set_agency_billing_address(p_address text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF public.my_role()<>'agency' OR public.my_agency() IS NULL OR NOT EXISTS (
   SELECT 1 FROM public.profiles p WHERE p.id=auth.uid()
   AND COALESCE(p.agency_member_role_v11,'manager')='manager'
 ) THEN RAISE EXCEPTION 'Seul le responsable agence peut modifier ses coordonnées de facturation'; END IF;
 IF length(btrim(coalesce(p_address,'')))>450 THEN RAISE EXCEPTION 'Adresse trop longue'; END IF;
 UPDATE public.agencies SET billing_address_v12_8=btrim(coalesce(p_address,'')) WHERE id=public.my_agency();
 IF NOT FOUND THEN RAISE EXCEPTION 'Agence introuvable'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.natstay_set_agency_billing_address(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.natstay_set_agency_billing_address(text) TO authenticated;

-- En-tête légal des factures : à renseigner par l'administrateur avant émission.
CREATE TABLE IF NOT EXISTS public.natstay_billing_settings (
 id text PRIMARY KEY DEFAULT 'main' CHECK(id='main'),
 legal_name text NOT NULL DEFAULT '',
 address text NOT NULL DEFAULT '',
 registration_number text NOT NULL DEFAULT '',
 tax_identifier text NOT NULL DEFAULT '',
 vat_number text NOT NULL DEFAULT '',
 billing_email text NOT NULL DEFAULT '',
 currency text NOT NULL DEFAULT 'EUR',
 vat_rate numeric(5,2) CHECK(vat_rate>=0 AND vat_rate<=100),
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.natstay_billing_settings(id) VALUES('main') ON CONFLICT DO NOTHING;
ALTER TABLE public.natstay_billing_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS natstay_billing_admin_read ON public.natstay_billing_settings;
CREATE POLICY natstay_billing_admin_read ON public.natstay_billing_settings FOR SELECT TO authenticated USING(public.is_admin());
DROP POLICY IF EXISTS natstay_billing_admin_write ON public.natstay_billing_settings;
CREATE POLICY natstay_billing_admin_write ON public.natstay_billing_settings FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
GRANT SELECT,UPDATE ON public.natstay_billing_settings TO authenticated;

CREATE SEQUENCE IF NOT EXISTS public.natstay_invoice_seq START 1;
REVOKE ALL ON SEQUENCE public.natstay_invoice_seq FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS public.natstay_booking_invoices (
 booking_id uuid PRIMARY KEY REFERENCES public.booking_requests(id) ON DELETE RESTRICT,
 invoice_number text NOT NULL UNIQUE,
 issued_at timestamptz NOT NULL DEFAULT now(),
 issuer_name text NOT NULL,issuer_address text NOT NULL,
 issuer_registration text,issuer_tax_id text,issuer_vat_number text,issuer_email text,
 agency_name text NOT NULL,
 agency_address text NOT NULL DEFAULT '',
 total_eur numeric(12,2) NOT NULL,
 vat_rate numeric(5,2) NOT NULL,
 vat_amount_eur numeric(12,2) NOT NULL,
 subtotal_eur numeric(12,2) NOT NULL,
 currency text NOT NULL DEFAULT 'EUR'
);
ALTER TABLE public.natstay_booking_invoices ADD COLUMN IF NOT EXISTS agency_address text NOT NULL DEFAULT '';
ALTER TABLE public.natstay_booking_invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS natstay_booking_invoice_read ON public.natstay_booking_invoices;
CREATE POLICY natstay_booking_invoice_read ON public.natstay_booking_invoices FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.booking_requests b WHERE b.id=booking_id AND (
 public.is_admin() OR (b.agency_id=public.my_agency() AND public.my_role()='agency') OR
 (public.my_role()='dmc' AND EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=b.hotel_id AND h.dmc_id=public.my_dmc())))));
GRANT SELECT ON public.natstay_booking_invoices TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.natstay_booking_invoices FROM authenticated,anon;

-- Enregistrement immuable et idempotent : numéro réservé à la première émission.
CREATE OR REPLACE FUNCTION public.natstay_ensure_invoice(p_booking uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_book public.booking_requests%ROWTYPE;v_issuer public.natstay_billing_settings%ROWTYPE;
        v_agency text;v_agency_address text;v_number text;v_total numeric;v_vat numeric;v_sub numeric;
BEGIN
 SELECT * INTO v_book FROM public.booking_requests WHERE id=p_booking;
 IF NOT FOUND OR v_book.status<>'confirmed' THEN RAISE EXCEPTION 'Facture uniquement sur réservation confirmée'; END IF;
 IF NOT (auth.role()='service_role' OR public.is_admin() OR (public.my_role()='agency' AND v_book.agency_id=public.my_agency()) OR
         (public.my_role()='dmc' AND EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=v_book.hotel_id AND h.dmc_id=public.my_dmc()))) THEN
   RAISE EXCEPTION 'Accès interdit à ce dossier';
 END IF;
 SELECT invoice_number INTO v_number FROM public.natstay_booking_invoices WHERE booking_id=p_booking;
 IF FOUND THEN RETURN v_number; END IF;
 SELECT * INTO v_issuer FROM public.natstay_billing_settings WHERE id='main';
 IF v_issuer.legal_name IS NULL OR btrim(v_issuer.legal_name)='' OR
    v_issuer.address IS NULL OR btrim(v_issuer.address)='' OR v_issuer.vat_rate IS NULL THEN
   RAISE EXCEPTION 'L administrateur doit compléter les informations de facturation et le taux de TVA applicable';
 END IF;
 SELECT name,billing_address_v12_8 INTO v_agency,v_agency_address FROM public.agencies WHERE id=v_book.agency_id;
 v_total:=round(v_book.total_eur::numeric,2);
 -- Montant réservation supposé TTC : la TVA doit être paramétrée selon le traitement fiscal validé.
 v_sub:=round(v_total/(1+v_issuer.vat_rate/100),2);v_vat:=v_total-v_sub;
 v_number:='NS-'||to_char(now(),'YYYY')||'-'||lpad(nextval('public.natstay_invoice_seq')::text,7,'0');
 INSERT INTO public.natstay_booking_invoices(booking_id,invoice_number,issuer_name,issuer_address,issuer_registration,issuer_tax_id,issuer_vat_number,issuer_email,agency_name,agency_address,total_eur,vat_rate,vat_amount_eur,subtotal_eur,currency)
 VALUES(p_booking,v_number,v_issuer.legal_name,v_issuer.address,v_issuer.registration_number,v_issuer.tax_identifier,v_issuer.vat_number,v_issuer.billing_email,COALESCE(v_agency,'Agence'),COALESCE(v_agency_address,''),v_total,v_issuer.vat_rate,v_vat,v_sub,COALESCE(v_issuer.currency,'EUR'))
 ON CONFLICT(booking_id) DO NOTHING;
 SELECT invoice_number INTO v_number FROM public.natstay_booking_invoices WHERE booking_id=p_booking;
 RETURN v_number;
END $$;
REVOKE ALL ON FUNCTION public.natstay_ensure_invoice(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.natstay_ensure_invoice(uuid) TO authenticated,service_role;

-- Documents: fournit les données autorisées au dossier, sans donner un accès libre aux autres agences.
CREATE OR REPLACE FUNCTION public.natstay_booking_document_data(p_booking uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_book public.booking_requests%ROWTYPE;v_result jsonb;
BEGIN
 SELECT * INTO v_book FROM public.booking_requests WHERE id=p_booking;
 IF NOT FOUND OR v_book.status<>'confirmed' THEN RAISE EXCEPTION 'Réservation non confirmée'; END IF;
 IF NOT (auth.role()='service_role' OR public.is_admin() OR (public.my_role()='agency' AND v_book.agency_id=public.my_agency()) OR
         (public.my_role()='dmc' AND EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=v_book.hotel_id AND h.dmc_id=public.my_dmc()))) THEN
   RAISE EXCEPTION 'Accès interdit à ce dossier';
 END IF;
 SELECT jsonb_build_object(
 'agency', (SELECT jsonb_build_object('name',a.name,'logo_url_v11',a.logo_url_v11) FROM public.agencies a WHERE a.id=v_book.agency_id),
 'hotel', (SELECT to_jsonb(h) - 'net_total_eur' FROM public.hotels h WHERE h.id=v_book.hotel_id),
 'guests',(SELECT to_jsonb(g) FROM public.booking_guest_details_v8 g WHERE g.booking_id=p_booking),
 'invoice',(SELECT to_jsonb(i) FROM public.natstay_booking_invoices i WHERE i.booking_id=p_booking)
 ) INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.natstay_booking_document_data(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.natstay_booking_document_data(uuid) TO authenticated;
COMMIT;
