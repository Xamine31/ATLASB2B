# NATSTAY V12.9.1 — Rapports financiers sur 30 jours

- Les rapports PDF Admin, Agence et DMC/Partenaire portent exclusivement sur les **30 derniers jours glissants** au moment de la génération.
- Suppression du choix « Année en cours / 12 derniers mois / Toutes les dates » dans l’interface des rapports.
- Affichage des dates et heures exactes de début et fin de période dans le PDF.
- Les réservations sont comptées selon leur **date de création** et les mouvements financiers selon leur **date d’écriture**. Une réservation ancienne confirmée durant la période n'entre pas dans les réservations créées durant les 30 jours : c’est la convention actuelle du rapport.
- La portée par rôle et tous les autres modules de la V12.9 restent inchangés.

## Installation

Remplacer les fichiers du projet V12.9 par ceux de cette archive. Dans GitHub Codespaces, exécuter `npm install`, `npm run check:v12-9-1` puis `npm run build`. Aucune migration SQL et aucun redéploiement d’Edge Function ne sont nécessaires.

## Tests

Le contrôle `check:v12-9-1` vérifie la fenêtre et l'absence des anciens choix ; `check:v12-9` reste disponible. La génération PDF complète et les données de Supabase sont à valider dans l'application avec les trois profils.
