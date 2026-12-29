# Installation NATSTAY V12.9.3

1. Sauvegarder la V12.9.2 du dépôt GitHub.
2. Remplacer les fichiers du projet par ceux de l'archive, sans supprimer les secrets ni les variables d'environnement propres au déploiement.
3. Dans Codespaces : `npm install`, `npm run check:v12-9-3`, puis `npm run build`.
4. Commit et push. Vérifier le succès du workflow GitHub Pages et rafraîchir le site en contournant le cache (`Ctrl+F5`).
5. Vérifier le logo complet en menu normal et le monogramme `NS` en menu réduit (ordinateur), le menu mobile (360–430 px), la tablette (768–1024 px), et les traductions via le sélecteur FR/EN/AR.
6. Contrôler les principales sections : Recherche, Réservations, Tarifs & disponibilités, Mon équipe, Finances, FAQ, Paramètres.

Aucune migration SQL ni redéploiement d'Edge Function pour cette mise à jour. Pour l'erreur antérieure de rapport DMC, les installations nécessaires à V12.9.2 restent obligatoires.
