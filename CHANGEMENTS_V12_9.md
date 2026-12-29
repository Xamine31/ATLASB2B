# NATSTAY Premium V12.9 — Équipements et rapports financiers

## Nouveau thème, logo et mise en page
- Palette affinée à partir du logo officiel NATSTAY : bleu nuit, or doux et fonds ivoire discrets.
- Espace du logo latéral agrandi à 112 px en mode standard, 76 px en mode compact. Image conservée en `object-fit: contain` pour afficher la couronne, la signature et l'intégralité du nom.
- Boutons, sélections et interactions harmonisés ; style global conservé.
- Responsive conservé sur ordinateur, tablette et mobile.

## Points forts et équipements
- Dans Gestion des hôtels > Établissement : liste standard de 28 équipements avec cases à cocher.
- Sélections stockées dans la colonne `hotels.highlights` déjà utilisée.
- Les équipements anciens non standards restent visibles et peuvent être désélectionnés (aucune suppression automatique).
- Le filtre Agence > Affiner la recherche utilise la même liste de valeurs. Il affiche les équipements présents dans les hôtels trouvés.
- Sans migration SQL.

## Rapports financiers PDF — 3 vues par rôle
- Administration > Centre financier : volume des dossiers, ventes confirmées, net fournisseur, marge brute indicative, mouvements de portefeuille, rechargements, règlements et détails par hôtel.
- Agence > Mon portefeuille : nombre de dossiers et réservations confirmées, total des séjours, mouvements de crédit, remboursements et détails par hôtel.
- DMC / Partenaire > Mes règlements : volume des réservations de ses hôtels, net fournisseur contractuel, états et montants des règlements et détails par hôtel.
- Périodes : année civile en cours, 12 derniers mois ou toutes les dates accessibles.
- Tableau des réservations par hôtel, répartition des états, mouvements par type et notes méthodologiques.
- Téléchargement PDF depuis l'interface, sans nouvelle migration ni Edge Function.
- Les fonctions de lecture parcourent les résultats par pages de 500 lignes et refusent les volumes trop importants plutôt que présenter des totaux tronqués.
- Les requêtes d'agence et de DMC sont explicitement limitées à leur agence / DMC ; la sécurité SQL RLS reste obligatoire.

## Important : portée des calculs
- Le chiffre d'affaires repose uniquement sur les réservations confirmées, jamais les dossiers en attente.
- La marge Admin est **indicative** (total agence - net fournisseur), hors corrections, taxes, frais éventuels, avoirs et autres écritures comptables.
- Le total financier ne doit pas être additionné une deuxième fois au total des réservations.
- Le PDF est un rapport de pilotage et ne remplace ni une facture ni la comptabilité officielle.
- Les statistiques par hôtel sont classées sur la date de création du dossier et les opérations sur leur date d'écriture.

## Points restant à tester dans Supabase
- Droits RLS sur les réservations et règlements des trois types de comptes.
- Rapport PDF avec nombres importants de dossiers, caractères accentués, chiffres négatifs et plusieurs pages.
- Cohérence des soldes et du rapprochement bancaire sur une base d'essai.
- Affichage mobile/tablette du formulaire d'équipements et du bouton de rapport.
