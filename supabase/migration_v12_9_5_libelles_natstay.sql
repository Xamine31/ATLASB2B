-- NATSTAY V12.9.5 — optionnel : harmonisation des trois libellés système
-- des fonctions actuelles, sans toucher aux données historiques, droits ou signatures.
-- À appliquer sur une base sauvegardée et testée.
BEGIN;
DO $$
DECLARE
 sig text;
 fn_oid oid;
 original text;
 updated text;
 auth_before boolean;
 anon_before boolean;
BEGIN
 FOREACH sig IN ARRAY ARRAY[
  'public.submit_booking_v11(uuid,text,text,date,date,text,integer,integer,integer,text,text,text,text,text,jsonb)',
  'public.decide_booking_v11(uuid,text)'
 ] LOOP
  fn_oid:=to_regprocedure(sig)::oid;
  IF fn_oid IS NULL THEN RAISE EXCEPTION 'Fonction absente : %',sig; END IF;
  auth_before:=has_function_privilege('authenticated',fn_oid,'EXECUTE');
  anon_before:=has_function_privilege('anon',fn_oid,'EXECUTE');
  original:=pg_get_functiondef(fn_oid);
  updated:=replace(replace(replace(original,
   'Confirmation automatique du stock NATBEDS','Confirmation automatique du stock NATSTAY'),
   'Réservation confirmée par le partenaire NATBEDS','Réservation confirmée par le partenaire NATSTAY'),
   'puis faites valider votre virement par NATBEDS.','puis faites valider votre virement par NATSTAY.');
  IF original IS DISTINCT FROM updated THEN
   EXECUTE updated;
  END IF;
  IF to_regprocedure(sig)::oid IS DISTINCT FROM fn_oid
   OR has_function_privilege('authenticated',fn_oid,'EXECUTE') IS DISTINCT FROM auth_before
   OR has_function_privilege('anon',fn_oid,'EXECUTE') IS DISTINCT FROM anon_before THEN
   RAISE EXCEPTION 'Droits de la fonction modifiés de façon inattendue : %',sig;
  END IF;
 END LOOP;
END $$;
COMMIT;
