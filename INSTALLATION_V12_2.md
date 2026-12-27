# NATBEDS V12.2 — installation

## Prérequis
- Dépôt V12.1 et migrations **jusqu’à V12** appliquées.
- Sauvegarde testée de la base et des fichiers avant déploiement.
- Créer un environnement Supabase de test séparé ; ne pas tester directement les premiers crédits sur la production.

## Étape 1 — base de données
Dans **Supabase → SQL Editor**, sur la **base de test**, exécuter dans une transaction le fichier :
`supabase/migration_v12_2_credit_agence.sql`.
Ce fichier conserve les données, ajoute la limite par agence et met à jour la réservation en transaction.
Il crée les fonctions `agency_credit_status_v12_2`, `agency_rename_v12_2`, `admin_set_agency_credit_limit_v12_2`, `admin_create_topup_request_v12_2`, `admin_convert_dmc_to_agency_v12_2`.
Ne l’exécuter qu’après la V12 ; inspecter les éventuelles personnalisations des fonctions existantes avant de les remplacer.

## Étape 2 — collaborateurs sans confirmation email
Avec Supabase CLI et les secrets déjà configurés (dont `SUPABASE_SERVICE_ROLE_KEY` conservé exclusivement côté serveur), déployer :
`supabase functions deploy create-agency-collaborator-v12-2`
La fonction utilise les invitations à jeton stockées en V11, mais crée le compte directement avec email confirmé. Elle renvoie un mot de passe provisoire au responsable d’agence, une seule fois. La responsabilité de le partager de manière sécurisée incombe au responsable.
Ne jamais mettre de clé `service_role` dans les variables `VITE_` ou dans le frontend.

## Étape 3 — voucher transactionnel
Si le webhook d’envoi de voucher V11/V12 est déjà activé, mettre à jour :
`supabase functions deploy dispatch-voucher --no-verify-jwt`
Vérifier ensuite le secret du webhook, le fournisseur email et les modèles sur la base de test.

## Étape 4 — interface
Installer les dépendances : `npm install`. Tester le frontend : `npm run build`, `npm run check:dist`, `npm run check:v12-2`.
Importer tous les fichiers à la racine du dépôt `ATLASB2B` ; conserver les variables GitHub Actions et le workflow publiant **dist**.
Contrôler le nouveau nom d’agence, la fiche hôtel, le changement de dates, les crédits, l’export Excel et les accès de chaque rôle.

## Règle de crédit
`credit_limit_eur` est la valeur positive du découvert maximal autorisé. Si elle vaut 500 €, le solde disponible peut descendre jusqu’à -500 €, mais une réservation qui ferait passer au-dessous est refusée.
0 € = l’agence doit avoir un solde non négatif après réservation.
Le client reçoit une explication pour demander un rechargement et déclarer la référence du virement ; seul l’admin valide ensuite la demande.

## Tests bloquants avant déploiement réel
Voir `QA_V12_2.md`. La V12.2 n’est pas déclarée prête pour la production sans ces essais.
