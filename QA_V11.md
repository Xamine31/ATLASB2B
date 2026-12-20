# Rapport QA NATBEDS V11

## Contrôles effectués
- Analyse syntaxique JavaScript/JSX de 21 modules avec le transpileur TypeScript disponible : PASS.
- Résolution statique des chemins d'import relatifs : PASS.
- Contrôle structurel `scripts/check-v11.mjs` : PASS en local avec TypeScript disponible ; en CI via npm.
- Deux nouveaux classeurs Excel créés et archivés (formules non requises) : PASS.
- Image de fond et logo utilisateur intégrés dans le projet : PASS.
- Captures de contrôle CSS statique avec Chromium 1440 × 900 et 390 × 844 : PASS (pas de débordement horizontal).
- Contraste du titre du bandeau : CORRIGÉ (blanc sur image assombrie).
- GitHub Actions vérifie que `dist/index.html` appelle bien les assets compilés et non `/src/main.jsx`.

## Non vérifiés ici
- `npm run build` en environnement complet (npm registry inaccessible ici).
- Requêtes Supabase et migrations V11 appliquées à un projet réel.
- Tests multi-comptes et accès RLS effectifs.
- Envoi d'emails transactionnels / webhook.
- Authentification et stockage privés Supabase.

## Avant toute mise en production
- Tester la migration sur une copie de la base, puis les transitions sous concurrence (deux réservations simultanées sur une seule chambre).
- Vérifier les clés, les politiques RLS, les logs et la reprise des échecs d'envoi email.
- Ajouter un système d'annulation et de réaffectation du stock confirmé selon des règles de contrat, et la politique de remboursement.
- Vérifier le cadre juridique et financier applicable aux prépaiements réels.
