# NATBEDS V10 — Journal des modifications et limites

## Inclus dans le code
1. Nouvelle identité NATBEDS B2B Travel Solutions et logo fourni par le porteur du projet ; thème harmonisé bleu marine, orange et blanc.
2. Navigation fixe et adaptative par rôle, avec une sélection de langue FR/EN/AR directement sous le logo, direction RTL en arabe.
3. Nouvelle vue d'ensemble avec données financières adaptées aux rôles. L'agence ne voit plus de compteurs hôtels/partenaires ; le DMC ne voit que ses hôtels et réservations autorisées ; l'admin dispose de filtres agence et DMC.
4. Correction de la requête des réservations qui demandait un champ fournisseur interdit (`net_total_eur`). Migration SQL accordant uniquement des droits SELECT explicites et limitant la lecture par RLS.
5. Vérification du statut de l'agence par une fonction Supabase unique et suppression du faux message « non approuvée » systématique.
6. Suppression des pages Fournisseurs API et RateHawk simulé. Nouvelle page administrateur de diagnostic API (aucun secret exposé).
7. Fiche hôtel accessible par URL interne distincte, retour vers la recherche et filtres sur les catégories de chambres et les pensions proposées pour les dates.
8. Crédit dépensé dans la vue financière et la page Finance ; soldes, blocages, remboursements et dettes séparés. DMC : les règlements sont limités aux réservations de ses hôtels via une fonction sécurisée.
9. Conservation des formulaires par pages séparées V9 et de l'import/export Excel NATBEDS.
10. Ajout du fichier SQL `supabase/migration_v10_natbeds.sql` à exécuter après V9.

## Non garanti sans environnement Supabase actif
- Aucun test de connexion réel à la base de l'utilisateur n'a été exécuté.
- Aucun accès RateHawk API officiel n'est disponible. Le diagnostic contient une Edge Function sécurisée à déployer séparément ; sans autorisation ou endpoint non destructif officiel elle affiche « non configuré ». Elle ne valide aucune réservation fournisseur réelle.
- L'intégration FR/EN/AR couvre le menu et de nombreux libellés de l'interface mais les textes longs, descriptions hôtelières, messages techniques non prévus et contenus métiers spécifiques nécessitent une révision complète des traductions avant une diffusion internationale.
- Les mouvements financiers restent des opérations fictives et ne constituent pas une intégration bancaire.
- Les anciens fournisseurs fictifs V8 déjà insérés en base ne sont pas supprimés automatiquement pour protéger les réservations et historiques ; ils doivent être examinés sur une base de test avant purge.

## Installation
1. Sauvegarder la base Supabase et les fichiers du dépôt, préférablement cloner Supabase en environnement de développement.
2. Appliquer `supabase/migration_v10_natbeds.sql` dans le SQL Editor **après** V5/V6/V7/V8/V9, sans relancer les migrations antérieures.
3. Remplacer les fichiers de l'application à la racine du dépôt. Le dépôt GitHub peut conserver le nom ATLASB2B.
4. Confirmer les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les Variables GitHub Actions.
5. Vérifier le pipeline Actions (installation, validation, compilation, contrôle `dist`, déploiement), puis les trois comptes séparément.

## Tests fonctionnels à exécuter dans la vraie base
- Admin: lire toutes les réservations, filtrer les finances, ouvrir un compte agence et vérifier son approbation.
- Agence: accéder aux tarifs seulement si approuvée, rechercher avec filtres chambre/pension, ouvrir une fiche hôtel puis revenir, soumettre une réservation fictive, consulter « Mes réservations », vérifier le crédit bloqué.
- DMC: vérifier que ses hôtels et leurs réservations sont les seuls visibles, et que ses règlements ne montrent aucun autre partenaire.
- Finances: confirmer/refuser une demande et vérifier l'unicité des débits et déblocages.
- Interface: vérifier desktop, tablette, mobile, FR/EN/AR et navigation au clavier.
