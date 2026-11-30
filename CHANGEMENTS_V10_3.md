# NATBEDS Premium V10.3 — Stabilisation et parcours hôtel

## Interface et identité
- Utilisation de la deuxième proposition de logo NATBEDS fournie pendant la conversation.
- Pictogramme carré compact (54 × 54 px à l'écran), contenu dans le cadre, plus une signature texte NATBEDS à droite sur barre latérale ouverte.
- Logo complet conservé sur la page de connexion.
- Palette bleu marine, orange et surfaces blanches appliquée au configurateur, avec états sélectionnés lisibles et navigation latérale fixe conservée.
- Vérification visuelle de maquette avec les styles réels aux largeurs 1440 et 390 px ; aucune largeur excédentaire constatée.

## Fiche hôtel et réservation
- Choix progressif en trois écrans dans la même page hôtel : **type de chambre → pension → promotion éventuelle**.
- La liste initiale ne répète plus chaque combinaison chambre/pension ni tous ses prix.
- Affichage des seules pensions disponibles pour la chambre choisie ; récapitulatif unique du séjour.
- Promotions filtrées par visibilité, dates de séjour et présence d'enfants le cas échéant ; toute demande de promotion est mentionnée dans les demandes spéciales du dossier.
- Aucun rabais promotionnel n'est appliqué automatiquement au blocage de crédit, car le calcul serveur et les conditions contractuelles de cumul ne sont pas encore implémentés. Le prix de base reste recalculé par Supabase avant la création de réservation.
- Retours vers la recherche et réinitialisation des choix intermédiaires.

## Finance
- Sur filtre DMC : les règlements du partenaire sont filtrés, mais les soldes du portefeuille **agence** sont affichés « — » afin d'éviter de présenter des agrégats trompeurs.
- Maintien des correctifs V10.1 : actualisation du portefeuille, tableau financier et filtres, export CSV des règlements et lecture paginée des tarifs.

## Excel, SQL et API
- Les deux fichiers XLSX d'origine sont conservés sans modification. Le parseur et l'export restent ceux de V10.2.
- La migration SQL V10.1 de remplacement ciblé des prix reste incluse pour les installations non encore mises à jour.
- Aucune migration V10.3 n'est nécessaire si la V10.2 est déjà installée.
- RateHawk reste non connecté : seul le statut de diagnostic est prévu ; aucune réservation réelle ni transfert bancaire.

## Limites de vérification
- Tests structurels V6, V7, V10, V10.1 et V10.3 exécutés.
- Parsing JS/JSX TypeScript, parsing CSS et contrôle de l'archive.
- Captures de **maquette locale** avec les styles réels, et non de l'application React connectée.
- **Build Vite complet non exécuté** : le registre npm n'a pas répondu pendant `npm install` dans cet environnement.
- Tests RLS et financiers sur un projet Supabase réel **non exécutés** : effectuer les tests Admin, DMC, Agence sur une base de développement avant ouverture aux utilisateurs.
