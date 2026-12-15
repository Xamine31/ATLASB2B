# NATBEDS Premium V10.6

Application de démonstration B2B hôtelière (Admin, DMC/Partenaire, Agence) sous React/Vite, GitHub Pages et Supabase.

**Nouveauté V10.6 :** compteurs décoratifs retirés et galeries d'hôtels et de chambres avec flèches et navigation tactile/clavier.

- Installer : `npm install`, puis `npm run dev` ou `npm run build`.
- Publier sur GitHub Pages avec `.github/workflows/deploy.yml` ; seule la compilation `dist/` doit être publiée.
- Variables publiques GitHub : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- En cas d'installation à partir d'une V10.5 fonctionnelle, aucune nouvelle migration Supabase n'est requise.
- Voir `INSTALLATION_V10_6.md`, `CHANGEMENTS_V10_6.md`, `QA_V10_6.md`.
- Fichiers tarifaires : `modele_tarifs_natbeds.xlsx` et `exemple_tarifs_fictifs.xlsx` (également disponibles dans `public/`).

**Attention :** logiciel de test, sans intégration RateHawk active, réservation fournisseur réelle ni paiements bancaires.
