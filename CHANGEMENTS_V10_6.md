# NATBEDS Premium V10.6 — corrections et nouveautés

Base : ZIP V10.5 fourni dans cette conversation.

## Modifications

- Retrait des compteurs décoratifs dans les onglets Chambres, Tarifs et Promotions ; suppression des compteurs de listings visibles dans les tableaux financiers, le tableau de bord non financier, les partenaires et les résultats de recherche.
- Conservation des quantités nécessaires au séjour (voyageurs, chambres demandées, nuits) et des montants essentiels aux finances.
- Création d’un composant `src/ImageCarousel.jsx` utilisé par les galeries des hôtels et des chambres : flèches, points de navigation, clavier gauche/droite et balayage tactile.
- Dans l’espace agence : galerie sur les cartes de résultats, l'en-tête de la fiche hôtel, et la fiche individuelle de chaque type de chambre ; clic pour agrandir les photos.
- Dans l’espace DMC/Partenaire : galerie déroulante sur la gestion des photos et sélection de la photo principale, avec suppression de la photo affichée.
- CSS responsive associé dans `src/v9.css`.
- Nouveau contrôle statique `scripts/check-v10-6.mjs` et exécution dans GitHub Actions.
- Amélioration du diagnostic public : indication de l'URL `index.html` réellement contrôlée.

## Audit de l'existant

- Le `vite.config.js` génère le préfixe `/<repository>/` en déploiement GitHub Pages.
- Le workflow doit publier exclusivement `dist/` et `scripts/check-dist.mjs` empêche la publication de la référence `/src/main.jsx`.
- Les réservations et finances conservent leurs RPC et contrôles de rôles ; aucune migration SQL V10.6 n'est requise.
- L'import/export NATBEDS est conservé sans modification du format Excel.
- Le connecteur RateHawk n'est pas activé : aucune réservation réelle fournisseur.

## Évolutions proposées, non incluses

1. Prévisualisation du prix de vente par agence avant publication.
2. Historique et annulation contrôlée des imports Excel.
3. Compression, redimensionnement et chargement progressif des photographies.
4. Tests de bout en bout avec comptes Admin, DMC et Agence sur une base Supabase de développement.

## Limites des vérifications

Les contrôles de syntaxe et de structure sont exécutés localement. `npm install` n'a pas abouti à cause de l’accès indisponible au registre npm, donc la compilation Vite complète, le parcours React et les RPC Supabase doivent être confirmés sur GitHub Actions et une base Supabase de test. Le contrôle visuel local porte sur une maquette CSS, pas sur l'application connectée.
