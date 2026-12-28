-- NATBEDS V12.7 — régularisation des anciens comptes principaux d'agence.
-- À exécuter une seule fois après la migration V12.2, de préférence sur une base de test.
-- Ne modifie pas les agences qui ont déjà un responsable.
-- Ne promeut jamais un collaborateur explicitement désigné : à résoudre manuellement avec l’admin.
WITH agencies_without_manager AS (
  SELECT DISTINCT p.agency_id
  FROM public.profiles p
  WHERE p.role='agency' AND p.agency_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles m
      WHERE m.agency_id=p.agency_id AND m.role='agency'
        AND m.agency_member_role_v11='manager'
    )
), earliest_member AS (
  SELECT DISTINCT ON (p.agency_id) p.id
  FROM public.profiles p
  JOIN agencies_without_manager a ON a.agency_id=p.agency_id
  WHERE p.role='agency' AND p.agency_member_role_v11 IS NULL
  ORDER BY p.agency_id, p.created_at NULLS LAST, p.id
)
UPDATE public.profiles p
SET agency_member_role_v11='manager'
WHERE p.id IN (SELECT id FROM earliest_member)
  AND p.agency_member_role_v11 IS DISTINCT FROM 'manager';

-- Contrôle après migration : chaque agence active doit posséder un responsable.
SELECT a.id,a.name,count(p.id) FILTER (WHERE p.agency_member_role_v11='manager') AS managers
FROM public.agencies a
LEFT JOIN public.profiles p ON p.agency_id=a.id AND p.role='agency'
GROUP BY a.id,a.name
HAVING count(p.id) FILTER (WHERE p.agency_member_role_v11='manager') <> 1;
