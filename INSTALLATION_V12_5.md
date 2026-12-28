# Installation NATBEDS V12.5

1. Faire une sauvegarde de la V12.4 et de la base.
2. Remplacer le contenu du dépôt GitHub par la racine du dossier `NATBEDS_V12_5`.
3. Vérifier les variables GitHub Actions `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. Dans Codespaces : `npm install`, `npm run check:v12-5`, `npm run build`.
5. Vérifier l’artefact GitHub Pages `dist` et recharger l’application.
6. Recette sur mobile/tablette/ordinateur : recherche, filtres, fiches, galeries, réservation, tableau de bord, Finance, DMC, langues RTL.

Pas de migration SQL ni de redéploiement Edge Functions pour cette version graphique.
