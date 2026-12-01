# NATBEDS Premium V10.4 — Galeries et fiches des chambres

## Installation sur une base V10.3 existante

1. Sauvegarder la base Supabase et le dépôt GitHub.
2. Ouvrir **Supabase → SQL Editor** et exécuter **uniquement** `supabase/migration_v10_4_galeries.sql`. Ce SQL crée une nouvelle table, de nouvelles politiques RLS et une politique de suppression ciblée des photos ; il ne touche pas aux tarifs ni aux portefeuilles.
3. Importer à la racine du dépôt les fichiers du ZIP V10.4, puis commit sur `main`.
4. Dans GitHub Actions, vérifier les scripts `check:v10-3`, `check:v10-4`, le build Vite et `check:dist`.
5. Tester avec trois comptes : Admin, DMC, Agence approuvée.

## Utilisation

- **Admin / DMC → Hôtels → Fiche hôtel** : galerie de l'hôtel, ajout simultané de plusieurs JPEG/PNG/WebP (5 Mo par image, 12 images par sélection), photo principale, suppression.
- **Admin / DMC → Hôtels → Chambres** : cliquer une catégorie pour ouvrir une page dédiée contenant ses informations, sa photo principale et sa galerie.
- **Agence → Rechercher → Hôtel → Type de chambre → Voir les détails et les photos** : ouvre une page de chambre, avec retour au configurateur sans perdre les dates.
- Les formulaires de réservation ont des contraintes de largeur et de retour à la ligne renforcées sur mobile.

## Limites et sécurité

- Le bucket Supabase existant `hotel-photos` est public. Les URLs déjà publiées ne sont pas privées, même si les listes de galeries sont protégées par RLS.
- L'enregistrement d'une galerie ne modifie pas les tarifs ou la disponibilité des chambres.
- Les anciens champs `cover_url` et `photo_url` sont conservés pour ne pas casser les fiches existantes.
- Une photo principale présente dans la galerie doit être remplacée avant suppression de l'image associée.
- Les galeries nouvellement ajoutées nécessitent la migration V10.4. Sans celle-ci l'ajout et la consultation des galeries échoueront avec une erreur Supabase.
- Les vraies réservations fournisseurs et les virements ne sont toujours pas activés.

## Recette minimale après déploiement

1. Ajouter 3 photos à un hôtel et les retrouver après actualisation.
2. Définir une photo de couverture et vérifier l'affichage dans la recherche.
3. Ouvrir une chambre, enregistrer sa description et ajouter 2 photos.
4. Se connecter avec une agence approuvée, ouvrir l'hôtel et la page de chambre, puis revenir au configurateur.
5. Vérifier la lisibilité du formulaire de réservation à 320, 390 et 1440 px, avec un texte de conditions long.
6. Vérifier qu'une DMC ne peut pas ajouter d'images à l'hôtel d'une autre DMC.
