# NATBEDS V12.3 — Installation dans Codespaces et Supabase

## 0. Sauvegarder
Sauvegarder le dépôt GitHub et la base avant toute migration. Tester sur une base Supabase de développement. La V12.3 suppose que **toutes les migrations précédentes jusqu'à la V12.2** ont été appliquées.

## 1. Migrer les réglages hôteliers
Dans **Supabase → SQL Editor**, sur la base de test, ouvrir et exécuter **une seule fois** :

`supabase/migration_v12_3_conditions_hotel.sql`

Cette migration ajoute une politique remboursable par hôtel (défaut 48 h), les plages check-in/check-out et le fuseau horaire ; elle met à jour la transaction `submit_booking_v11` pour enregistrer les conditions effectivement acceptées dans `price_snapshot`.

Les réservations antérieures ne sont pas modifiées. Les droits RLS des hôtels demeurent ceux déjà définis. Vérifier la politique d'accès en écriture dans le projet réel.

## 2. Redéployer les fonctions (obligatoire pour résoudre l'erreur collaborateur)
Dans le terminal Codespaces, à la racine du projet :

```bash
npx supabase login
npx supabase link --project-ref VOTRE_PROJECT_REF
npx supabase functions deploy create-agency-collaborator-v12-2
npx supabase functions deploy dispatch-voucher --no-verify-jwt
```

Ne désactiver **jamais** `verify_jwt` pour la fonction de collaborateurs ; elle reçoit la session du responsable d'agence.

Vérifier dans **Supabase → Edge Functions → Secrets** que les variables suivantes existent lorsque les emails sont activés : `RESEND_API_KEY`, `NATBEDS_EMAIL_FROM`, `NATBEDS_WEBHOOK_SECRET` et `NATBEDS_SITE_URL`. La clé `SUPABASE_SERVICE_ROLE_KEY` reste strictement côté serveur. Ne jamais la déclarer dans une variable GitHub `VITE_`.

**Si « Failed to send a request to the Edge Function » revient :** ouvrir Edge Functions → `create-agency-collaborator-v12-2` → Logs ; contrôler que la fonction est déployée sur le même projet que les variables `VITE_SUPABASE_URL` du site, que le navigateur n'a pas bloqué la requête OPTIONS (Network), et que la clé JWT est bien transmise. Un problème de CORS peut être résolu par ce correctif ; un problème réseau ou de configuration demande un diagnostic distinct.

## 3. Déployer l'interface
Remplacer les fichiers du dépôt par ceux de la V12.3 et exécuter :

```bash
npm install
npm run check:v10-1
npm run check:v11
npm run check:v12
npm run check:v12-1
npm run check:v12-2
npm run check:v12-3
npm run build
```

Conserver le déploiement GitHub Pages depuis `dist`, Vite `base: '/ATLASB2B/'` et les variables existantes. Ne pas publier directement `/src/main.jsx`.

## 4. Scénarios de recette
1. Gestion d'un hôtel : renseigner 14:00–23:59, 07:00–12:00 et 48 h ; sauvegarder puis actualiser.
2. Ouvrir sa rubrique Tarifs et réduire/augmenter le délai ; vérifier sa persistance en base.
3. Recherche agence : changer chambre, pension et type de tarif ; vérifier la variation du récapitulatif et du prix final.
4. Réserver avec stock configuré ; contrôler `booking_requests.price_snapshot` et le montant facturé ; ne pas oublier le jour de départ exclu.
5. Vérifier le voucher téléchargeable et celui de l'email, dans les deux langues, avec horaires et agence correcte.
6. Créer un collaborateur via l'espace agence ; vérifier son association, le plafond de cinq comptes et l'absence de confirmation email.
7. Tester desktop, tablette, mobile et le survol des flèches ; vérifier la position des filtres au défilement.

**Important :** afficher une limite de remboursement ne met pas en place automatiquement la procédure de remboursement ni la gestion complète des pénalités. À finaliser avant la production.
