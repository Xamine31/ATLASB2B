# NATBEDS Premium V11 — Installation (environnement de TEST)

## Prérequis
- Dépôt GitHub Pages `ATLASB2B`, GitHub Actions publiant **uniquement `dist`**.
- Base Supabase déjà migrée jusqu'à V10.5, dont la galerie V10.4.
- Variables GitHub Actions **Repository variables** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (clé publique uniquement). Jamais la clé `service_role` dans GitHub/Vite.
- Sauvegarde SQL préalable, et idéalement une **base Supabase de test séparée**.

## 1. Migration
Dans Supabase → SQL Editor, exécuter **uniquement** `supabase/migration_v11_disponibilites.sql` sur une base correctement migrée. Cette migration ajoute : stocks quotidiens, tarifs remboursables/non remboursables, codes de confirmation, vouchers en attente, utilisateurs d'agence et contrôle de réception fournisseur. Les anciennes données restent présentes ; les prix historiques sont repris comme tarif remboursable.

**Important :** le SQL n'a pas été exécuté ici sur ton Supabase réel. Faire la sauvegarde, exécuter sur une copie de la base et vérifier les politiques RLS avant toute utilisation.

## 2. Déploiement GitHub
Décompresser l'archive à la racine du dépôt (`index.html`, `src/`, `public/`, `supabase/`, `.github/`, etc.). Ne pas imbriquer un dossier supplémentaire. Commit sur `main` : le workflow exécute `npm install`, `check:v11`, `npm run build`, `check:dist`, puis déploie `dist`.

Dans Settings → Pages, sélectionner **GitHub Actions**. URL de référence : `https://xamine31.github.io/ATLASB2B/`.

## 3. Modèles Excel
- `public/NATBEDS_disponibilites_V11.xlsx` : Chambre / Date / Disponibles / Stop sale (`OUI` ou `NON`), une nuit par ligne.
- `public/NATBEDS_tarifs_remboursables_V11.xlsx` : Chambre / Pension / Date début / Date fin / Prix remboursable / Prix non remboursable. **Cellule vide = aucun tarif pour cette variante**.
- Les modèles NATBEDS historiques et l'ancien import/export sont conservés pour référence. Pour distinguer les deux conditions de remboursement, utiliser le nouveau module **Tarifs remboursables**.

## 4. DMC et validations
À l'inscription, choisir Agence ou DMC/Partenaire. Le compte est créé **non approuvé** ; l'administration valide le partenaire. Une agence validée peut inviter jusqu'à quatre collaborateurs, soit cinq utilisateurs au total. Cela nécessite l'Edge Function ci-dessous.

## 5. Inviter des sous-comptes agence
Déployer `supabase/functions/invite-agency-user` (Supabase CLI ou Dashboard → Edge Functions) avec vérification JWT active. La fonction utilise le `SUPABASE_SERVICE_ROLE_KEY` **côté Supabase uniquement**, valide le compte responsable et la limite de cinq comptes, puis envoie une invitation via Supabase Auth. Configurer `NATBEDS_SITE_URL=https://xamine31.github.io/ATLASB2B/` dans les secrets Supabase.

Vérifier que l'envoi d'emails Supabase Auth fonctionne dans ton projet (en développement les limites par défaut peuvent s'appliquer).

## 6. Voucher PDF et envoi automatique par email
L'application permet de télécharger le voucher PDF côté agence pour une réservation confirmée. Pour **l'envoi automatique**, il faut activer une intégration sécurisée supplémentaire :
1. Déployer l'Edge Function `supabase/functions/dispatch-voucher` avec `verify_jwt=false` : elle **refuse tout appel sans le secret d'en-tête** `x-natbeds-webhook-token`.
2. Configurer dans les secrets Supabase : `RESEND_API_KEY`, `NATBEDS_EMAIL_FROM` (domaine expéditeur vérifié), `NATBEDS_WEBHOOK_SECRET` (valeur aléatoire longue), `NATBEDS_SITE_URL` (URL publique complète avec `/ATLASB2B/`).
3. Dans Supabase → Database → Webhooks, ajouter un webhook **INSERT** sur `public.voucher_outbox_v11`, URL `https://<project-ref>.supabase.co/functions/v1/dispatch-voucher`, en-tête `x-natbeds-webhook-token: <la même valeur secrète>`.
4. Effectuer un test d'envoi avec une réservation fictive confirmée. Vérifier `voucher_outbox_v11.status` (`sent` ou `failed`) et le PDF stocké dans le bucket privé `natbeds-vouchers`.

**Sans ces réglages, aucun email automatique ne part.** Les vouchers sont en attente dans la file Supabase ; ne pas annoncer un email envoyé tant que `status != sent`.

## 7. Assistance WhatsApp
Optionnel : ajouter dans GitHub → Settings → Secrets and variables → Actions → Variables : `VITE_SUPPORT_WHATSAPP` avec le numéro international sans `+` ni espace. Le workflow l'injecte au build ; sinon la FAQ reste accessible sans lien WhatsApp actif.

## 8. Vérifications prioritaires
- Admin : une demande d'agence ou DMC non validée n'a accès à aucune page métier.
- DMC : mise à jour des stocks sur ses hôtels uniquement, vérification que l'admin ne peut pas modifier le stock DMC.
- Agence : deux chambres disponibles pour 3 nuits → première réservation de 1 chambre confirmée automatiquement, 1 disponible ; seconde de 1 chambre confirmée et stock 0 ; troisième reste en attente du partenaire.
- Réservations : une demande en attente sur hôtel DMC est validable par son DMC, une demande sur hôtel direct par l'admin.
- Finance : crédit bloqué lors d'une demande en attente, débit lors d'une confirmation, pas de double débit, dette fournisseur en brouillon.
- Voucher : PDF après confirmation ; email uniquement lorsque webhook et fournisseur email sont configurés.
- Import Excel : tarifs cellule vide, stop sale, manuels et export cohérents.
- Règlements : admin déclare un virement fait **hors plateforme** ; DMC confirme réception. Aucun transfert d'argent par NATBEDS.

## Attention
Cette livraison est une **version de test**, pas encore une version certifiée pour des réservations commerciales ou pour gérer réellement des fonds prépayés. Il reste à exécuter les tests d'intégration sur Supabase, et à vérifier les contraintes juridiques françaises applicables avant la production.
