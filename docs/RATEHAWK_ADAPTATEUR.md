# Contrat d’interface fournisseur — RateHawk (préparation uniquement)

La V10.5 **n’effectue aucun appel à RateHawk**. Elle prépare un formulaire compatible avec la collecte de noms/prénoms par chambre, âges des enfants, nationalité/résidence, contact et demandes particulières.

Le connecteur futur sera implémenté dans Supabase Edge Functions, jamais dans le navigateur ou GitHub Pages.

## Modèle interne standard

- `supplier`: `direct`, `dmc` ou `ratehawk` ; identifiants fournisseur et hôtel gérés séparément.
- `hotel`: titre, adresse, coordonnées, équipements, galeries, chambres et photos.
- `offer`: occupation, chambre, pension, prix net fournisseur (serveur uniquement), prix commercial, devise, disponibilité, politique d’annulation, identifiant opaque de tarif fournisseur.
- `booking`: identifiant de tentative/idempotence, coordonnées du contact, occupants par chambre, âges des enfants et conditions acceptées.
- `status`: `search`, `prebook`, `pending_supplier`, `confirmed`, `rejected`, `unknown` ; ne jamais confirmer en cas de timeout.

## Séquence RateHawk à implémenter après accès API

1. Rechercher les hôtels/disponibilités par région ou hôtel.
2. Consulter le contenu statique et les offres du détail.
3. Vérifier le tarif par `prebook` avant confirmation de l’agence.
4. Bloquer le crédit fictif dans une transaction Supabase et créer une référence idempotente.
5. Créer le booking form, lancer la réservation **une seule fois**, consulter son statut asynchrone.
6. Si confirmé : débit et dette fournisseur ; si rejet confirmé : libération ; si statut incertain : conserver le blocage jusqu’à rapprochement.
7. Émettre le bon uniquement lorsque la confirmation fournisseur est vérifiée.

**Important :** certains champs de RateHawk varient selon le mode de paiement et l’offre. Les détails d’authentification, les schémas de requête définitifs et les conditions du contrat nécessitent l’accès Sandbox officiel et une certification. Ne pas utiliser de données Sandbox sur la production.

Documentation officielle : https://docs.emergingtravel.com/docs/b2b-api/
