# NATSTAY V12.9.2 — Rapport financier DMC

## Diagnostic

- `booking_requests : permission denied for table booking_requests` : le composant V12.9.1 demandait `net_total_eur`, volontairement interdit en lecture directe.
- Les règlements fournisseurs sont également filtrés en lecture directe à l’admin ; un DMC ne peut pas les obtenir via une requête libre.

## Correctif

- Admin et DMC utilisent désormais des RPC `SECURITY DEFINER` avec vérification explicite de rôle et de propriété d'hôtel.
- Les agences continuent d'accéder uniquement à leurs dossiers sans la colonne de prix fournisseur.
- Le rapport conserve la période de 30 jours glissants.
- Les droits SELECT globaux des tables `booking_requests` et `supplier_payables` restent inchangés.

## Installation

1. Sauvegarder la base et exécuter `supabase/migration_v12_9_2_rapport_financier_dmc.sql` dans le SQL Editor Supabase (base de test d'abord).
2. Remplacer le code GitHub par la V12.9.2 et exécuter `npm run build`.
3. Se connecter avec un compte DMC approuvé, générer le PDF, puis vérifier qu'il ne contient que les hôtels du DMC.
4. Tester Admin et Agence également, et vérifier qu'une agence ne reçoit jamais les montants nets fournisseurs.

**Pas de redéploiement d'Edge Function nécessaire.**

## Limites

La migration n'a pas été exécutée dans le projet Supabase réel. Les tests de permissions et de génération PDF doivent être faits sur une base de test. L'édition actuelle de `FinanceReport.jsx` utilise des requêtes globales pour certains autres rôles et certaines opérations ; une pagination et un filtrage serveur systématiques restent recommandés pour les gros volumes.
