# Installation NATBEDS V10.3 — depuis V10.2

1. Sauvegarder le dépôt GitHub et la base Supabase (privilégier une base de test).
2. Extraire le ZIP et déposer tous les fichiers à la **racine** du dépôt `ATLASB2B` sans sous-dossier supplémentaire.
3. **Si la V10.2 et ses migrations sont déjà installées**, n'exécuter aucun SQL nouveau pour la V10.3.
4. Vérifier les variables du dépôt GitHub → Settings → Secrets and variables → Actions → Variables : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique/publishable seulement, pas de service_role).
5. Dans GitHub → Settings → Pages, sélectionner **GitHub Actions** comme source.
6. Vérifier dans Actions que toutes les étapes sont vertes, surtout **Build** et **Validate built files and paths**.
7. Ouvrir `https://xamine31.github.io/ATLASB2B/`, vider le cache si nécessaire et tester le parcours ci-dessous.

## Parcours de validation

- **Agence approuvée** : chercher un hôtel publié, ouvrir sa fiche, choisir une chambre (sans prix démultipliés), puis une pension. Vérifier que le total évolue et que la page n'envoie pas de demande tant qu'aucune pension n'est choisie.
- **Promotions** : vérifier qu'elles ne sont proposées que si publiques et dans la plage saisonnière. Choisir une promotion : le récapitulatif la nomme mais le prix reste sans remise, avec avertissement explicite.
- **Réservation** : saisir les informations voyageurs, soumettre en crédit fictif et vérifier le blocage exactement une fois.
- **Admin** : confirmer/refuser et vérifier la libération ou le débit en centre financier. Vérifier `booking_requests` et la visibilité par rôle.
- **Finance** : sélectionner une agence, vérifier les soldes ; sélectionner une DMC et contrôler la liste des règlements, sans affichage erroné d'un portefeuille DMC.
- **Excel** : exporter une grille, vérifier les onglets, importer un tarif de test sur une saison, vérifier le compteur, exporter de nouveau ; s'assurer qu'une autre pension/chambre n'a pas été effacée.
- **Responsive** : examiner logo petit et menu à 390 px et à largeur bureau, FR et arabe RTL.

## Limitations

L'application demeure une démonstration. La connexion RateHawk, les mouvements bancaires et les remises automatiques ne sont pas activés. Les tests de migration SQL sur un Supabase connecté restent obligatoires avant exploitation.
