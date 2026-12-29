# NATSTAY V12.9.5
- Affichage/masquage des mots de passe à la connexion, inscription, paramètres et mot de passe provisoire. Masquage par défaut, boutons accessibles et FR/EN/AR.
- Renommage des ressources visibles historiques, métadonnées NATSTAY des nouveaux fichiers PDF et exports XLSX; modèles existants vérifiés sans réécriture.
- Configuration d'hébergement à la racine pour natstay.com et compatibilité avec le chemin existant de démonstration.
- Configuration Netlify prête à importer depuis GitHub, avec contrôle du build.
- Migration facultative pour les libellés système des futures réservations. Les identifiants techniques, données et permissions Supabase existants sont préservés.
- Les précédents correctifs, le logo NS, le dégradé et les traductions restent en place.

## Tests effectués
- Contrôles historiques V10.1/V11/V12/V12.1/V12.8/V12.9/V12.9.3/V12.9.4 et V12.9.5 réussis.
- Builds Vite racine, chemin GitHub /ATLASB2B/ et domaine personnalisé : vérification des assets et du manifeste réussie.
- Tests DOM : affichage/masquage des champs indépendants, valeur conservée, masquage au vidage, champ temporaire en lecture seule.
- Matrices Excel d'origine examinées, ancienne marque absente, archives XLSX valides. Aucune réécriture des modèles.
- Migration facultative testée sur PostgreSQL simulé, droits conservés et réexécution réussie.
- Le build conserve l'avertissement de taille du bundle initial. Aucun test sur les comptes Supabase réels, le DNS, le certificat ou les emails de production n'a été exécuté.
