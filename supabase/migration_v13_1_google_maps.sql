-- NATSTAY V13.1 — à exécuter après la migration V13.0.
-- Les hôtels existants conservent leurs données. Le champ facultatif est NULL.
BEGIN;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS google_maps_embed_v13_1 text;
-- Stocker uniquement une URL de carte intégrée Google Maps, pas du HTML.
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_google_maps_embed_v13_1_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_google_maps_embed_v13_1_check CHECK (
 google_maps_embed_v13_1 IS NULL OR (
 char_length(google_maps_embed_v13_1) <= 4096
 AND google_maps_embed_v13_1 ~ '^https://www[.]google[.]com/maps/embed[?]pb=![^&#[:space:][:cntrl:]<>]+$'
 )
);
-- Ne pas élargir les accès aux lignes : les RLS hôtels existantes restent en vigueur.
GRANT SELECT(google_maps_embed_v13_1), INSERT(google_maps_embed_v13_1), UPDATE(google_maps_embed_v13_1) ON public.hotels TO authenticated;
REVOKE SELECT(google_maps_embed_v13_1), INSERT(google_maps_embed_v13_1), UPDATE(google_maps_embed_v13_1), REFERENCES(google_maps_embed_v13_1) ON public.hotels FROM anon, PUBLIC;
NOTIFY pgrst, 'reload schema';
COMMIT;
