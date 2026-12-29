# Installation NATSTAY V12.9

1. Sauvegarder la V12.8 et la base Supabase (ne pas écraser directement un environnement commercial sans test).
2. Remplacer les fichiers du dépôt GitHub par ceux du ZIP, puis vérifier que `src/FinanceReport.jsx` et `src/hotelAmenities.js` sont bien présents.
3. Dans Codespaces :
   ```bash
   npm install
   npm run check:v12-9
   npm run build
   ```
4. Commit/push, puis vérifier que GitHub Actions publie `dist` avec la base Vite `/ATLASB2B/`.
5. Tester avec trois comptes approuvés :
   - DMC : sélectionner un hôtel, cocher Wi-Fi gratuit, Parking, Piscine extérieure, enregistrer, actualiser ; vérifier la conservation en base.
   - Agence : lancer une recherche donnant cet hôtel, ouvrir « Affiner la recherche », cocher ces équipements et vérifier le résultat.
   - Agence : Mon portefeuille > Télécharger le rapport PDF ; vérifier noms d'hôtels, compte de dossiers et écritures.
   - DMC : Mes règlements > Télécharger le rapport PDF ; vérifier que seuls ses hôtels et règlements apparaissent.
   - Admin : Centre financier > Télécharger le rapport PDF ; vérifier marges indicatives, transactions et totaux par hôtel.
   - Comparer les données avec les tables correspondantes en base sur une période courte, puis vérifier l'affichage sur téléphone/tablette.

**Aucune nouvelle migration SQL, fonction Edge Function ni variable d'environnement nécessaires pour V12.9.**

**Attention** : l'envoi automatique du rapport par email n'est pas demandé ; il s'agit d'un téléchargement à la demande. Pour un grand volume de données, les rapports devraient à terme être calculés côté serveur. Les vérifications statiques locales ne prouvent pas que les requêtes SQL réussiront dans votre projet Supabase réel.
