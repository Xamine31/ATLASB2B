# Installation NATBEDS Premium V12.1

1. Sauvegarder la V12 actuellement déployée et exporter une sauvegarde de la base de données.
2. Si la base n'a pas encore reçu les migrations V12, **ne pas déployer cette interface en production** : suivre d'abord `INSTALLATION_V12.md` et appliquer les migrations sur un projet de développement.
3. Décompresser ce ZIP **à la racine du dépôt `ATLASB2B`** (ne pas placer le dossier conteneur dans le dépôt). Conserver vos variables publiques de connexion GitHub Actions et les secrets Supabase dans leurs consoles respectives. Ne jamais mettre de clé secrète dans Vite.
4. Effectuer un commit sur `main`. Dans GitHub → Settings → Pages, définir la source sur **GitHub Actions**. La publication doit utiliser `dist` (jamais `src/main.jsx`).
5. Vérifier les logs : `npm install`, `npm run check:v12-1`, `npm run build`, `npm run check:dist`, puis déploiement.
6. Se connecter avec un compte DMC : ouvrir **Mes établissements → hôtel → Tarifs & disponibilités**, modifier un prix et une disponibilité de test, recharger la page et comparer les données exportées.
7. Se connecter en agence : rechercher une destination, ouvrir une fiche avec plusieurs photos, sélectionner une chambre/pension, parcourir les trois étapes, vérifier prix et état réel du dossier.
8. Confirmer le nom d'agence enregistré dans la table `agencies.name`, dans le panneau latéral et dans **Mon compte**.
9. Tester le site en français, anglais et arabe sur ordinateur, tablette et mobile. Corriger toute traduction non couverte avant ouverture commerciale.
10. Tester les fonctions critiques de la V12 : concurrent booking, crédit disponible, vouchers et emails Resend, import/export Excel, gestion des annulations et règlements.

**Aucune nouvelle migration SQL spécifique à V12.1.** Les fonctions SQL V12 sont conservées sans changement.

## Limites de validation

- `npm install` a été tenté ici, mais n'a pas abouti à cause de l'accès au registre npm. Les dépendances restent installables dans GitHub Actions.
- Les vérifications locales de syntaxe, structure, CSS et ZIP passent ; le build Vite complet et les tests en conditions réelles restent obligatoires.
- Les contrôles de rendu Chromium n'ont pas abouti (navigation bloquée par la politique de cet environnement). `qa/visual-v12-1.html` est un aperçu **statique** illustratif et ne remplace pas un test de l'application.
