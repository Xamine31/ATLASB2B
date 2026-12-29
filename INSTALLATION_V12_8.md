# Installer NATSTAY Premium V12.8

## Avant toute action
1. Sauvegarder le dépôt GitHub et la base Supabase (données et fichiers du Storage).
2. Créer une base Supabase de test si cela n'a pas déjà été fait.
3. Vérifier que la version V12.7 est fonctionnelle et que ses migrations ont déjà été installées.
4. Ne pas rejouer toutes les migrations historiques : ne lancer que la nouvelle migration V12.8 une fois les prérequis installés.

## Étape 1 — Migration SQL (indispensable)

Dans Supabase → SQL Editor, ouvrir **`supabase/migration_v12_8_natstay.sql`** et l'exécuter sur **la base de test**.

Elle ajoute :
- une fonction sécurisée de publication par le propriétaire et les ajustements de droits ;
- les coordonnées de facturation de NATSTAY et des agences ;
- les factures numérotées, accessibles uniquement pour les dossiers autorisés ;
- les fonctions RPC de téléchargement et d'émission des documents.

**Précaution :** la migration modifie des politiques RLS et une fonction de trigger. Ne la lancer sur une base utilisée par des clients qu'après validation du test DMC/admin.

## Étape 2 — Déployer les fichiers frontend

1. Copier le **contenu du dossier NATSTAY_V12_8** à la racine du dépôt `ATLASB2B` (conserver le nom du dépôt GitHub si l'URL est déjà en service).
2. Dans Codespaces :

```bash
npm install
npm run check:v10-1
npm run check:v11
npm run check:v12
npm run check:v12-1
npm run check:v12-8
npm run build
```

3. Faire un commit, puis vérifier GitHub → Actions → Deploy.
4. Contrôler que GitHub Pages publie `dist` et que l'adresse reste `https://xamine31.github.io/ATLASB2B/` tant que le dépôt n'a pas changé de nom.

## Étape 3 — Configurer la facturation

Dans NATSTAY, avec un compte Admin : **Réservations → Paramètres de facturation NATSTAY → Configurer**.
Renseigner la raison sociale de l'émetteur, son adresse légale, ses identifiants, son email et son taux de TVA applicable. Ce taux n'est pas déterminé automatiquement par NATSTAY. Le montant vendu à l'agence est actuellement considéré comme TTC pour ce calcul : **faire valider le traitement fiscal et l'identité de l'émetteur avant une facture réelle**.

Dans l'espace Agence, le responsable peut renseigner **Paramètres du compte → Adresse de facturation de l'agence**. Cette adresse est copiée sur les nouvelles factures.

## Étape 4 — Mettre à jour la fonction des vouchers et emails

Dans Codespaces, après connexion à Supabase CLI et liaison au **bon projet** :

```bash
npx supabase login
npx supabase link --project-ref VOTRE_PROJECT_REF
npx supabase functions deploy dispatch-voucher --no-verify-jwt
```

La fonction est appelée par le webhook existant sur `public.voucher_outbox_v11`, événement `INSERT` (ne pas créer de second webhook si le premier fonctionne). Vérifier que l'en-tête `x-natbeds-webhook-token` porte la même valeur que le secret `NATBEDS_WEBHOOK_SECRET` défini dans Supabase Edge Functions → Secrets.

Les secrets déjà utilisés dans V12.7 restent les mêmes :
- `RESEND_API_KEY`
- `NATBEDS_EMAIL_FROM`
- `NATBEDS_WEBHOOK_SECRET`
- `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` : secrets systèmes disponibles côté serveur ; **ne jamais les placer dans des variables VITE_**.

**Important :** le nom commercial des emails est maintenant NATSTAY, mais les noms techniques des secrets restent inchangés pour assurer la compatibilité.

L'email de confirmation comprend **voucher + facture** en pièces jointes. Tant que les coordonnées de facturation de l'émetteur ne sont pas complètes, le traitement de l'email peut échouer avec une erreur explicite dans les logs ; la réservation confirmée reste confirmée. Pour un dossier déjà en échec, vérifier l'état `failed` de `voucher_outbox_v11` et relancer explicitement la fonction en suivant votre procédure d'exploitation ; ne pas créer un doublon de réservation.

## Étape 5 — Recette recommandée

1. Rechercher un hôtel et cliquer sur **Affiner la recherche** ; cocher plusieurs équipements, vérifier la liste filtrée et réinitialiser.
2. Se connecter comme DMC A : publier son hôtel ; vérifier que le même DMC ne peut pas publier un hôtel DMC B.
3. Se connecter comme admin : publier un hôtel admin ; vérifier que l'hôtel DMC ne propose pas de bouton de publication pour l'admin.
4. Confirmer une réservation d'agence A auprès de DMC A : ouvrir le dossier avec l'agence A, DMC A et l'admin, puis télécharger les deux documents.
5. Tester en tant qu'agence B et DMC B : accès aux documents de ce dossier **interdit**.
6. Contrôler un email Resend, avec deux pièces jointes PDF valides ; vérifier les numéros et montants identiques entre application, documents et base.
7. Ouvrir les nouveaux fichiers Excel NATSTAY et vérifier les feuilles et libellés ; effectuer un cycle import/export sur la base de test.
8. Essayer mobile et tablette ; vérifier le panneau des filtres et le nouveau logo sans découpe.

## Contrôle commercial avant facture réelle

La facture nécessite le nom légal exact de l'émetteur, la correcte détermination des taxes, la conformité des numéros et mentions obligatoires et la vérification des règles applicables dans votre pays. Cette mise à jour apporte une solution technique configurable, **pas une validation fiscale automatique**.
