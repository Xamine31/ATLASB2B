# NATSTAY Premium V12.9.4 — correctif PDF et permissions

## 1. Déploiement frontend (ATLASB2B)
- Sauvegarder la V12.9.3 et remplacer les fichiers du dépôt par ceux de cette archive. Conserver les variables GitHub et secrets Supabase.
- Inclure le nouveau `package-lock.json` et le workflow `.github/workflows/deploy.yml`.
- En local/Codespaces :
  ```bash
  npm ci
  npm run check:v12-9-4
  GITHUB_PAGES=true GITHUB_REPOSITORY=xamine31/ATLASB2B npm run build
  GITHUB_PAGES=true GITHUB_REPOSITORY=xamine31/ATLASB2B npm run check:dist
  ```
- Commiter et pousser vers main. Attendre la réussite du workflow de déploiement. Le workflow publie le dossier dist complet.
- Ouvrir https://xamine31.github.io/ATLASB2B/ puis Ctrl+F5 (Windows) / Cmd+Shift+R (Mac), ou utiliser une nouvelle fenêtre privée.
- Tester le rapport financier pour admin/agence/DMC, et le voucher/facture pour une réservation confirmée. Pour la facture, vérifier la configuration de facturation et, pour les rapports admin/DMC, la migration V12.9.2.
- Pas de migration ni de redéploiement Edge Function requis pour le correctif PDF.

## 2. Important — sécurité de booking_requests
Le frontend joint explicitement les colonnes autorisées; les écritures passent déjà par les RPC `submit_booking_v11` et `decide_booking_v11`. Les droits SQL de table complets accordés lors du diagnostic risquent d'exposer le tarif fournisseur et le détail des prix aux utilisateurs autorisés à lire certaines lignes. Des droits d'écriture directe contourneraient le calcul et la réservation du crédit.

Si les GRANT et politiques proposés pendant le diagnostic ont été appliqués, sauvegarder et tester d'abord :
`supabase/migration_v12_9_4_booking_permissions.sql`.

Ce script remplace les droits directs par les droits SELECT des seules colonnes autorisées V10/V11, conserve booking_read et n'altère ni les réservations ni les RPC. Il retire uniquement les trois politiques d'écriture proposées lors du diagnostic. Ne pas réaccorder SELECT sur la table entière.

Résultat attendu du diagnostic final : read_id=true, read_net=false, read_snapshot=false, direct_insert=false, direct_update=false. Un test de droit SELECT sur la table entière peut alors être false, ce qui est normal avec les droits par colonne. Vérifier la liste de réservations pour les trois rôles et créer/confirmer/refuser via le parcours habituel sur une base de test. Vérifier également l'isolation entre agences et le périmètre des DMC.
