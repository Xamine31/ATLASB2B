# Installation NATBEDS Premium V12 — ordre recommandé

## 0. Sécurité préalable
Cette archive est une livraison de code, **pas** un déploiement sur votre production. Sauvegarder la base, les fichiers et les variables d'environnement, puis tester d'abord sur une base Supabase de préproduction. Ne pas supprimer les tables ou migrations précédentes.

## 1. Prérequis
- NATBEDS V11 déjà présent et `migration_v11_disponibilites.sql` appliquée, ainsi que les migrations précédentes.
- Dépôt GitHub Pages `Xamine31/ATLASB2B` avec branche `main` et **Settings → Pages → Source : GitHub Actions**.
- Variables publiques GitHub Actions : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (jamais la clé `service_role` ni la clé Resend dans le navigateur).

## 2. Migrations SQL, dans l'ordre
Dans Supabase → SQL Editor, exécuter sur une **copie de la base** :
1. `supabase/migration_v12_coherence.sql` : recherche souple, tarifs par nuitée, import non destructif, adresse/points forts, paramètres WhatsApp.
2. `supabase/migration_v12_notifications.sql` : file d'attente et déclencheurs d'email.

Ne pas réexécuter le schéma initial sur une base existante. Si une migration échoue, vérifier le message PostgreSQL et ne pas continuer à la suivante tant qu'elle n'a pas été corrigée. La syntaxe des migrations n'a pas été validée sur une instance Supabase réelle dans cet environnement.

**Important :** `migration_v12_coherence.sql` retire aux comptes authentifiés l'accès à l'ancien import V6, qui supprimait des tarifs de saisons chevauchantes. Le nouvel import V12 conserve les tarifs et les variantes non concernés.

## 3. Déploiement frontend
Importer **le contenu** de l'archive à la racine du dépôt `ATLASB2B` (pas dans un sous-dossier), puis faire un commit. GitHub Actions exécute `npm install`, les contrôles V10.1/V11/V12, `vite build`, `check:dist`, et publie le dossier **`dist`**. Vérifier la page https://xamine31.github.io/ATLASB2B/ sans 404 de `/src/main.jsx`.

## 4. Utiliser les nouveaux classeurs
- `modele_tarifs_natbeds.xlsx` : remplir les prix remboursables dans `Tarifs NATBEDS` et les non remboursables dans `NON REMBOURSABLE`, dans **les mêmes coordonnées**. Tous les prix sont **par nuitée**. Laisser une case vide ne supprime pas la variante déjà enregistrée. Sélectionner la saison dans la fiche hôtel lors de l'import. Un chevauchement nouveau fera échouer l'ensemble de l'import pour éviter des erreurs de prix.
- `NATBEDS_disponibilites_V12.xlsx` : stocks par chambre et date dans `CALENDRIER`, fermetures `OUI/NON` dans `STOP SALE`; les stocks doivent être renseignés lorsque Stop Sale est renseigné. Le module reste compatible avec `Donnees` du modèle précédent.
- Les données doivent être vérifiées dans Supabase puis réexportées et comparées à l'Excel d'origine. Ne pas réimporter un ancien état de stock après avoir reçu de nouvelles réservations sans vérification humaine.

## 5. WhatsApp
Un administrateur ouvre `FAQ & support`, saisit le numéro au format international (ex. `33612345678`), puis enregistre. Le bouton rond WhatsApp apparaîtra en bas à droite de la FAQ des utilisateurs. Le numéro est conservé dans `natbeds_settings_v12` (RLS : mise à jour par admin seulement).

## 6. Resend et email automatique
1. Vérifier votre domaine d'envoi dans Resend.
2. Dans **Supabase → Edge Functions → Secrets**, définir : `RESEND_API_KEY`, `NATBEDS_EMAIL_FROM`, `NATBEDS_WEBHOOK_SECRET` (secret long et aléatoire), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et `NATBEDS_SITE_URL`.
3. Déployer l'Edge Function **`send-notifications-v12`**. Déployer également la version mise à jour de **`dispatch-voucher`**. Pour ces deux fonctions, le webhook est protégé par l'en-tête `x-natbeds-webhook-token` ; si `verify_jwt=false`, cet en-tête secret est obligatoire et ne doit jamais être exposé au navigateur.
4. Créer le webhook Supabase INSERT sur `public.notification_outbox_v12`, destination `https://<project-ref>.supabase.co/functions/v1/send-notifications-v12`, en-tête `x-natbeds-webhook-token: <secret>`.
5. Conserver / créer le webhook Supabase INSERT sur `public.voucher_outbox_v11`, destination `https://<project-ref>.supabase.co/functions/v1/dispatch-voucher`, même en-tête secret.
6. Tester une nouvelle inscription, une validation, une demande en attente, une réservation confirmée et une annulation. Contrôler les statuts `pending/sent/failed` dans les deux tables d'outbox et la réception des pièces jointes. Les secrets ne doivent jamais être ajoutés au dépôt GitHub.

**Si les webhooks ou Resend ne sont pas configurés, les emails ne sont PAS envoyés.** Un PDF téléchargeable dans le navigateur n'est pas une preuve d'email envoyé.

## 7. Scénarios de vérification indispensables
- Hôtel : créer/modifier adresse, points forts, photos, chambres, disponibilités et deux variantes tarifaires.
- Recherche : ville avec faute de frappe, nom d'hôtel, pays, filtres étoiles/type.
- Prix : trois nuits avec deux saisons distinctes, deux chambres, marge agence, prix final identique devis/réservation/débit.
- Import : tester les cases vides, deux imports successifs, chevauchements, puis export et relecture depuis Supabase.
- Stock : deux réservations concurrentes pour la dernière chambre ; aucun stock négatif ni double débit.
- Règlements : ne retrouver au CSV que les opérations de statut `approved`.
- Emails : vérifier les différents destinataires, langues, transitions, et que les réservations déjà confirmées n'envoient pas un faux message « en attente ».
- Parcours visuel : Admin/DMC/Agence × français/anglais/arabe × ordinateur/tablette/mobile.

## 8. Limitations à résoudre avant mise en production réelle
- `npm run build` **non exécuté ici** car l'environnement ne parvient pas à contacter registry.npmjs.org ; GitHub Actions exécutera le build, à vérifier.
- Pas d'accès à votre base Supabase ni à un compte Resend pour les tests d'intégration réels.
- Traductions de l'interface étendues, mais revue humaine complète FR/EN/AR et du RTL toujours nécessaire ; les vouchers PDF serveur comportent certains libellés anglais afin de rester compatibles avec les polices embarquées.
- Promotions, réductions enfants et conditions d'annulation contractuelles demandent un moteur de calcul serveur dédié avant de pouvoir être automatiquement déduites et juridiquement fiabilisées.
- Les virements réels restent réalisés hors NATBEDS ; aucun ordre bancaire n'est initié par le site.
