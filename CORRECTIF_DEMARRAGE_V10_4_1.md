# NATBEDS V10.4.1 — Diagnostic de démarrage

## Symptôme
La page reste sur « Ouverture de votre espace professionnel… ».

Ce texte provient du `index.html` initial et non de l'écran d'attente React. Le code React possède déjà son propre timeout de connexion Supabase de 12 secondes. Le symptôme oriente donc en priorité vers une erreur de chargement des assets JavaScript ou d’exécution d’un module.

## Correction
- `index.html` affiche désormais un diagnostic après 9 secondes si React n’a toujours pas remplacé le contenu initial.
- Bouton « Actualiser » et lien `diagnostic.html`.
- L’interface de connexion et la base Supabase ne sont pas modifiées.

## Installation
Remplacez `index.html` à la racine du dépôt puis commit. Vérifiez que `Settings → Pages → Source = GitHub Actions` et que la dernière exécution de `Deploy NATBEDS` réussit. GitHub Pages doit publier le contenu compilé de `dist` et non le dépôt source. La page `https://xamine31.github.io/ATLASB2B/diagnostic.html` identifie les fichiers JS inaccessibles ou un HTML source publié.

## Important
Si l’erreur persiste, copier les messages F12 Console et la sortie de diagnostic. Ce correctif rend l’échec visible, mais ne peut pas garantir le rétablissement de l'application sans connaître l'erreur de chargement réelle.
