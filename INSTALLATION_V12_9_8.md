# Installation
1. Garder une copie de la V12.9.7. Décompresser le ZIP V12.9.8, remplacer les fichiers du dépôt ATLASB2B à la racine (inclure .github et package-lock.json ; ne pas créer un sous-dossier V12.9.8).
2. Commit/push sur main. Ouvrir Actions et attendre les étapes build/deploy vertes du workflow Deploy NATSTAY V12.9.8 to GitHub Pages.
3. Conserver les variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY et les réglages GitHub Pages existants.
4. Ouvrir https://xamine31.github.io/ATLASB2B/ après le déploiement. Sur téléphone, fermer l'ancien onglet puis rouvrir ; si le site semble encore ancien, essayer un onglet privé ou vider le cache du site.
5. Contrôler les trois rôles et les tailles d'écran de QA_V12_9_8.md.
Aucun SQL à exécuter. Ne pas redéployer dispatch-voucher pour cette mise à jour si la V12.9.7 a déjà été déployée côté Supabase ; son code est identique.
