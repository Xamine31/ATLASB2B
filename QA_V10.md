# NATBEDS V10 — Rapport de vérification

## Contrôles effectués ici

- **JavaScript / JSX : PASS** — analyse syntaxique de tous les fichiers `src` avec le parseur TypeScript 5.8.
- **Structure de l'application : PASS** — `node scripts/check-v10.mjs` et `node scripts/check-v7.mjs`. Contrôles d'existence des pages, des fonctions, des règles de sécurité, des traductions et des classeurs.
- **Styles CSS : PASS** — `src/style.css` et `src/v9.css` analysés par `tinycss2`, aucune erreur de syntaxe signalée.
- **Classeur Excel : PASS** — intégrité SHA-256 : les versions racine et `public/` du modèle et de l'exemple rempli sont identiques.
- **Revue graphique statique : PASS partiel** — rendu Chromium de maquettes utilisant les véritables CSS et le logo NATBEDS à 1440 × 900 et 390 × 844. Pas de débordement horizontal constaté ; sidebar fixe en desktop. Test RTL de la position de la sidebar. Mesures de contraste calculées : texte principal/blanc 12,83:1 ; blanc/bleu marine 10,78:1 ; texte secondaire/blanc 4,83:1.
- **Permissions Supabase : ANALYSE STATIQUE** — `booking_requests` retire l'accès à `net_total_eur` côté navigateur, `GRANT SELECT` listé explicitement, policies par rôle et RPC DMC à autorisation interne. Ces vérifications doivent être répétées sur une base de test réelle.

## Non exécuté ici / n'affirmons pas l'avoir testé

- **Build Vite complet : NON VÉRIFIÉ**. L'installation npm n'a pas pu accéder au registre dans cet environnement.
- **Tests du vrai rendu React dans un navigateur : NON VÉRIFIÉS**. La maquette visuelle est statique, elle ne remplace pas un test de l'application compilée.
- **Migration PostgreSQL réelle : NON VÉRIFIÉE**. Une copie de la base doit confirmer les permissions, le schéma et l'application de la migration.
- **Transactions financières simulées de bout en bout : NON VÉRIFIÉES**. Nécessitent une base de test et trois comptes.
- **Connexion API RateHawk : NON VÉRIFIÉE / PAS D'IDENTIFIANTS**. L'Edge Function reste désactivée tant qu'elle n'a pas été déployée et configurée avec un endpoint de santé non destructif.
- **Couverture de traduction : PARTIELLE**. La navigation, les tableaux de bord et de nombreux formulaires disposent de traductions, mais la révision exhaustive des textes et de la terminologie métier est nécessaire pour l'anglais et l'arabe.

## Tests d'acceptation conseillés (sur l'environnement de développement)

1. `npm install --no-audit --no-fund`
2. `npm run check:v10 && npm run build && npm run check:dist`
3. Vérifier la connexion, la redirection et le chargement du profil dans les trois rôles.
4. Admin : lire des réservations, filtrer toutes les agences et tous les DMC, valider une agence. Vérifier que la fonction `is_approved_agency()` renvoie vrai pour cette agence lorsque l'appel est fait dans sa session authentifiée.
5. Agence : recherche, filtres chambre/pension, fiche hôtel distincte, retour à la recherche, création de demande, montant bloqué, lecture « Mes réservations », débit / libération.
6. DMC : accéder uniquement aux hôtels et réservations de son propre groupe, consulter uniquement ses sommes à recevoir.
7. Ouvrir les pages principales en français, anglais et arabe sur ordinateur et smartphone. Vérifier les contenus spécialisés encore non traduits.
8. Confirmer que le diagnostic RateHawk indique « non configuré » sans clés et n'effectue aucune réservation.

## Précaution

Ne pas déployer sur une base servant à de vraies transactions avant une revue de sécurité indépendante et une sauvegarde testée. Les éventuels flux de fonds réels nécessitent un cadre juridique et une intégration de paiement autorisés.
