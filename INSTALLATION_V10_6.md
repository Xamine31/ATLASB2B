# Installer NATBEDS Premium V10.6

1. Sauvegarder les sources GitHub et la base Supabase de démonstration.
2. Décompresser l'archive et copier **le contenu** à la racine du dépôt `ATLASB2B` (pas dans un sous-dossier).
3. Conserver les variables GitHub Actions `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique uniquement).
4. Dans GitHub : Settings → Pages → Source = GitHub Actions.
5. Dans Actions, contrôler tous les tests, le build et l'upload de `dist`.
6. Ouvrir `https://xamine31.github.io/ATLASB2B/`, recharger sans cache et vérifier que le fichier JS vient de `/ATLASB2B/assets/`.
7. Avec un DMC, ouvrir un hôtel puis une chambre, faire défiler ses images, changer sa photo principale, puis supprimer une image non principale.
8. Avec une agence approuvée, rechercher un hôtel, utiliser les flèches des photos, ouvrir l'hôtel et la fiche chambre puis revenir à la réservation.
9. Tester à 390 px et sur ordinateur, ainsi que l'orientation RTL si la langue arabe est sélectionnée.

**Aucune migration Supabase nouvelle pour V10.6** : elle nécessite cependant que les migrations V10.4 et V10.5 précédemment fournies aient bien été appliquées.

En cas de blocage au démarrage : ouvrir `/ATLASB2B/diagnostic.html`, puis F12 → Console et Network. Si `/src/main.jsx` renvoie un 404, vérifier que GitHub Pages publie `dist` et non la branche source.

La plateforme reste en mode test : aucune transaction bancaire ou réservation RateHawk réelle.
