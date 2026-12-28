# V12.7 — Bandeau compact et nom d’agence

- Bandeau de recherche et filtres raccourci sur ordinateur et tablette, champs et boutons ré-alignés.
- Taille des champs et boutons conservée pour l’accessibilité tactile sur téléphone.
- Responsable d’agence : champ nom de l’agence éditable même si le rôle historique est absent; les collaborateurs explicites restent en lecture seule.
- Enregistrement via la RPC sécurisée `agency_rename_v12_2`, qui actualise `agencies.name` (utilisé pour les vouchers).
- Migration de régularisation des anciens comptes agence sans responsable : `supabase/migration_v12_7_agency_manager.sql`.
- Aucun changement des formules de prix, du stock ou des paiements.
