# Installation NATBEDS Premium V10.5

## Prérequis

- NATBEDS V10.4 ou V10.4.1 installé, avec les migrations SQL V5, V6, V7, V8, V9, V10, V10.1 et V10.4 **déjà appliquées**.
- Dépôt GitHub existant (`ATLASB2B` si le nom n'a pas changé).
- Variables publiques GitHub Actions : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Comptes de test : 1 admin, 1 DMC/Partenaire, 1 agence.

## Étapes

1. Sauvegarder la base Supabase et le dépôt GitHub. Utiliser de préférence une **copie Supabase de développement**.
2. Dans Supabase → SQL Editor, exécuter **uniquement** `supabase/migration_v10_5_roles_profit.sql`. Ne pas relancer les anciens schémas ou migrations.
3. Vérifier la réussite de la transaction SQL. Si une erreur SQL apparaît, **ne pas déployer le frontend** et ne pas désactiver la sécurité RLS.
4. Décompresser les fichiers du ZIP **à la racine** du dépôt GitHub, sans sous-dossier supplémentaire.
5. Vérifier dans GitHub Settings → Pages que la source est **GitHub Actions**. Le workflow publie `dist`, jamais `/src/main.jsx`.
6. Dans GitHub → Actions, confirmer les contrôles V6, V7, V10, V10.1, V10.3, V10.4, V10.5, le build et le déploiement.
7. Ouvrir la page NATBEDS et actualiser avec `Ctrl + F5`.

## Scénarios de test prioritaires

1. **Admin** : accéder à « Agences & DMC/Partenaires », observer qu'un compte déjà approuvé **ne présente plus le bouton Valider**. Un compte admin n'est pas proposé comme partenaire à valider.
2. **Admin** : ouvrir un hôtel dont `dmc_id` est défini. Les champs et les photos doivent être en lecture seule. La publication/dépublication reste accessible à l'admin.
3. **DMC actif** : ouvrir **son** hôtel, modifier la description, enregistrer une photo, modifier une chambre, importer/exporter une grille Excel. Les modifications doivent persister après rechargement. Impossible de modifier l'hôtel d'une autre DMC.
4. **Admin** : vérifier « Bénéfice brut estimé » dans la vue d'ensemble et le centre financier. Seules les réservations confirmées doivent contribuer à ce calcul.
5. **Admin** : tester l'archivage d'un compte partenaire **sans demande en attente**. Vérifier que l'accès commercial est désactivé et que les historiques demeurent visibles. Un partenaire avec réservation en attente doit être refusé par Supabase.
6. **Agence** : rechercher un hôtel, ouvrir sa fiche, agrandir ses photos, choisir chambre → pension → promotion, renseigner un voyageur principal par chambre et l'âge des enfants. La réservation reste une **demande** soumise à contrôle.
7. **FR / EN / AR** : tester le sélecteur de langue sous le logo et les mises en page bureau/mobile (l'arabe reste à relire par un locuteur natif sur l'ensemble des formulaires métier).

## Signification de « supprimer »

Par sécurité, la nouvelle commande **Supprimer / archiver** retire les accès professionnels et masque le partenaire dans la liste active, **sans effacer le compte `auth.users` ou ses réservations et écritures financières**. Une suppression physique demanderait un processus distinct de clôture et de conservation réglementaire.

## À ne pas faire

- Ne pas ajouter de secret fournisseur à un nom de variable GitHub `VITE_*`.
- Ne pas considérer le montant « Bénéfice brut estimé » comme un bénéfice net ou un état comptable certifié.
- Ne pas mettre en production des réservations RateHawk, elles ne sont pas connectées ici.
- Ne pas manipuler de fonds réels depuis les portefeuilles de démonstration.

## Si une page ne s'ouvre pas

Ouvrir `/ATLASB2B/diagnostic.html`, puis F12 → Console. Contrôler que `npm run build` a produit un fichier `dist/index.html` qui charge des scripts sous `/ATLASB2B/assets/`.
