# Installation V12.7

1. Sauvegarder le dépôt GitHub et la base Supabase.
2. Vérifier que les migrations jusqu'à `migration_v12_2_credit_agence.sql` sont déjà présentes. Sur une **base de test**, exécuter `supabase/migration_v12_7_agency_manager.sql`. Examiner le résultat du SELECT de contrôle : une agence à 0 ou plusieurs responsables nécessite une revue manuelle.
3. Remplacer le code par celui du dossier V12.7, sans écraser les variables de configuration GitHub existantes.
4. Dans Codespaces : `npm ci` (ou `npm install` si le lockfile ne correspond pas), `npm run build`, puis les contrôles de version.
5. Vérifier les vues à 390 / 768 / 1024 / 1440 px, la sauvegarde du nom de l'agence et sa réapparition après reconnexion; générer un voucher de test.
6. Si le message `agency_rename_v12_2 does not exist` apparaît, appliquer la migration V12.2 sur la base de test avant de refaire l'essai.

La migration ne crée pas de nouveaux droits pour les collaborateurs et ne touche pas aux montants financiers. Ne pas déployer sur production sans validation.
