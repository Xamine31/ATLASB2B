# NATBEDS V10.1 — Correctifs Recherche, Finances, Tarifs

## Installation sans supprimer les données

1. Sauvegarder la base Supabase de **test** et le dépôt GitHub.
2. Dans **Supabase → SQL Editor**, exécuter **seulement** `supabase/migration_v10_1_rates.sql`, après la migration V10 déjà installée. Cette migration remplace la fonction d'import et ne vide aucune table. **Elle ne restaure pas les tarifs potentiellement supprimés lors d'anciens imports.** Vérifier les tarifs existants avant de réimporter.
3. Décompresser ce ZIP à la **racine** du dépôt `ATLASB2B` (ne pas créer de dossier NATBEDS_V10_1 dans le dépôt). Remplacer les anciens fichiers.
4. Conserver les variables de GitHub Actions `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
5. Vérifier le pipeline `Actions → Deploy NATBEDS V10.1 to GitHub Pages` et tester les rôles dans Supabase.

## Correctifs ciblés

- **Recherche hôtelière :** styles navy/orange/blanc uniformisés pour les résultats, la fiche hôtel, les sélecteurs de chambre, la pension et le récapitulatif. L'ordre des feuilles CSS est corrigé : la feuille de thème est chargée en dernier.
- **Finances :** l'historique de crédit est chargé par pages plutôt que limité à 1 000 lignes. Les totaux, blocages, dépenses et listes utilisent les mêmes données et respectent les filtres par agence. L'interface recharge à l'ouverture, au retour dans l'onglet, à l'activation de la fenêtre et toutes les 30 secondes ; bouton d'actualisation manuel également. Les filtres DMC s'appliquent aux règlements fournisseur. Les KPIs de solde restent des soldes cumulés depuis la création ; le filtre de période porte sur les mouvements, pas sur le solde de vie.
- **Export fournisseur :** export CSV à partir des lignes visibles et filtrées, pas seulement des règlements au statut `approved`. Encodage UTF-8 BOM, champs entre guillemets, neutralisation de formules dans les textes, et lien temporaire attaché au DOM avant clic. **Jamais un ordre bancaire SEPA.**
- **Tarifs Excel :** suppression de la limite silencieuse à 2 500 lignes, calcul du compteur à partir des lignes réellement lues, contrôle d'année et onglets d'export « Historique des tarifs » et « Contrôle export ». Promotion exportée uniquement pour les saisons auxquelles elle s'applique.
- **Import SQL :** l'ancien import supprimait tous les tarifs entre les dates extrêmes de la grille, même pour d'autres chambres ou pensions. La nouvelle fonction remplace uniquement les plages de la **même chambre et pension** ; elle conserve les segments hors période importée. Elle rejette un fichier avec chevauchements de périodes incompatibles et fonctionne dans une transaction atomique.

## Parcours de vérification obligatoire sur ta base de test

1. Ouvrir un compte Agence avec un solde fictif. Valider un rechargement comme Admin. Vérifier dans **Mon portefeuille** puis **Centre financier**, et sur le **Tableau de bord**, que les soldes sont identiques. Retourner à l'onglet après quelques secondes et vérifier l'actualisation.
2. Soumettre une demande hôtelière fictive : vérifier blocage du crédit, confirmer ou refuser dans l'administration, et comparer le solde, le montant dépensé et le remboursement/libération. Ne pas déclencher deux confirmations.
3. Filtrer par une agence dans Centre financier ; vérifier que l'historique, le blocage, les rechargements et le solde correspondent à celle-ci.
4. Créer un règlement fictif, changer de statut, filtrer par DMC et statut, exporter CSV ; comparer le nombre de lignes exportées au tableau filtré.
5. Préparer deux périodes pour **DBL / BB** et conserver **SGL / RO** d'une autre période. Importer une nouvelle grille qui chevauche partiellement DBL / BB. Contrôler que les segments hors période et SGL / RO subsistent. Rechercher un hôtel avec les nouvelles dates.
6. Exporter le fichier XLSX, ouvrir les onglets « Historique des tarifs » et « Contrôle export » ; vérifier le nombre de lignes et les promotions. Réimporter uniquement après vérification des saisons et des montants.
7. Vérifier les écrans de recherche sur PC et téléphone : arrière-plan bleu marine/orange, textes suffisamment contrastés, champ de recherche, cartes, récapitulatif.

## Limites de vérification

- Tests syntaxiques React/JavaScript et CSS, tests structurels des anciens modules et du correctif : **exécutés localement**.
- `npm install` / build Vite : **non exécutables dans cet environnement (cache npm absent)** ; GitHub Actions exécutera la compilation.
- Les appels SQL et le parcours complet avec ta base Supabase ne peuvent pas être confirmés ici ; exécuter les essais décrits ci-dessus.
- Un test de capture navigateur avec Chromium a dépassé le délai ; **aucune validation visuelle en navigateur complet n'est revendiquée**.
- Aucun paiement réel et aucune réservation RateHawk réelle.
