# NATBEDS V12.3 — Correctifs tarifs, réservation, vouchers et collaborateurs

## Interface agence
- Barre **Affiner la recherche** maintenue visible au défilement, avec limitation de hauteur selon l'écran.
- Flèches de toutes les galeries fixes au survol : seule leur couleur et leur ombre changent.
- Récapitulatif tarifaire dérivé de la chambre, de la pension et de la variante sélectionnées ; indication visible du nombre de chambres et de nuits.
- Le tarif sélectionné est affiché avant confirmation ; le prix de référence reste calculé côté serveur.

## Politique d'annulation et horaires
- Délai de gratuité des tarifs remboursables : 48 heures par défaut ; modifiable **par hôtel** dans « Tarifs et conditions d'annulation » (0 à 720 h).
- Plages horaires de check-in et check-out, et fuseau horaire, modifiables dans la fiche d'établissement.
- À la création de chaque réservation, le délai et la date limite UTC sont **figés dans son price_snapshot** ; les modifications futures n'affectent pas les dossiers passés.
- Conditions visibles pendant la sélection et sur le voucher. La réalisation effective d'une annulation ou d'un remboursement **n'est pas ajoutée** par ce correctif, car le parcours d'annulation automatique doit être développé et testé séparément.
- Pour des établissements avec exceptions (fêtes, différents tarifs, règles propres au fournisseur), des politiques supplémentaires seront nécessaires avant exploitation réelle.

## Vouchers
- Document affiché en français et anglais : voucher téléchargeable dans l'espace Agence, et PDF généré par `dispatch-voucher` pour l'email transactionnel.
- Horaires locaux de check-in/check-out, adresse de l'hôtel, nom d'agence, référence, voyageurs et règles principales.
- Mention de la date limite de remboursement enregistrée lors de la réservation lorsque cette information est disponible.

## Création des collaborateurs
- Correction CORS de la fonction `create-agency-collaborator-v12-2` (en-têtes Supabase et prévol OPTIONS).
- Message d'erreur plus clair côté interface. **Il faut redéployer la Edge Function** : remplacer les fichiers du frontend seul ne corrige pas une fonction distante.

## Limites de validation
Contrôles statiques réussis ; pas de connexion à la base réelle ni de test Resend. Le build complet nécessite les dépendances npm et est à réaliser dans Codespaces/GitHub Actions.
