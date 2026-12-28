# NATBEDS V12.6 — modèles Excel et affichage ciblé des tarifs

- Modèles de référence fournis par le client repris tels quels pour les tarifs (3 onglets).
- Modèle disponibilités : suppression de l’onglet `Donnees` vide, conservation de `CALENDRIER`, `STOP SALE`, `GUIDE V12`.
- Suppression des 310 valeurs `NON` préremplies dans STOP SALE pour éviter des changements involontaires.
- Sélecteurs de chambre et de période prédéfinies avant affichage des tarifs enregistrés. Les lignes sont limitées à la sélection.
- Export de disponibilité basé sur le classeur de référence, en conservant la mise en forme et sans réintroduire `Donnees`.
- Import de calendrier : valeurs vides ignorées ; STOP SALE seul préserve le stock existant ; changement de quantité seul préserve l’état Stop Sale.
- Les règles SQL financières, le moteur tarifaire et les réservations ne sont pas modifiés.
