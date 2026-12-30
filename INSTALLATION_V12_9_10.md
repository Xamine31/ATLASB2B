# Installation
1. Garder V12.9.9 en sauvegarde. Extraire ce ZIP à la racine du dépôt ATLASB2B, remplacer les fichiers existants, inclure .github et package-lock.json.
2. Commit/push sur main, vérifier le workflow Deploy NATSTAY V12.9.10 to GitHub Pages et attendre build/deploy verts.
3. Ne pas modifier les variables VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY ni les réglages GitHub Pages. Adresse : https://xamine31.github.io/ATLASB2B/
4. Ouvrir dans un nouvel onglet. Si les anciennes ressources sont en cache, tester en navigation privée.
5. Contrôler la recette QA_V12_9_10.md.
Si V12.9.9 est en production, aucun SQL ni redéploiement de dispatch-voucher nécessaire. La catégorie de chambre s'appuie sur le catalogue visible pour l'agence et les offres autorisées. Si elle reste vide, vérifier que les chambres et hôtels sont publiés et que la lecture de room_types est bien autorisée par les droits existants.
