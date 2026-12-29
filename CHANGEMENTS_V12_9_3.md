# NATSTAY V12.9.3 — Design et langues

## Interface
- Dégradé bleu nuit → bleu profond → bleu moyen sur le menu latéral, décliné dans les trois espaces (Admin, Agence, DMC/Partenaire).
- Nouveau cadrage du logo NATSTAY fourni, avec couronne, nom et signature conservés. Le fichier d'origine reste intact ; une variante recadrée `public/natstay-sidebar-logo.webp` est utilisée pour le menu.
- Logo entier affiché dans le menu normal et dans le tiroir mobile. Sur bureau, le menu réduit affiche désormais `NS`, et non `NB`.
- Taille, marges et alignements de l'espace logo unifiés avec priorité CSS finale ; amélioration des états focus/survol préexistants sans modification du design métier.

## Langues
- Ajout d'environ 224 équivalences anglais/arabe pour les libellés de l'administration, des finances, du catalogue, des tarifs, des collaborateurs, de l'inventaire et de l'assistance.
- La préférence linguistique est désormais conservée sous `natstay-lang`, en relisant l'ancienne préférence `natbeds-lang` en cas de migration.
- Les contenus des hôtels saisis par les partenaires ne sont pas traduits automatiquement et restent leur responsabilité.
- Vérification complémentaire à faire dans les trois langues : les textes dynamiques (erreurs serveur, descriptions, PDF, emails et données métier) ne sont pas intégralement couverts par ce patch d'interface.

## Périmètre
Aucun changement SQL, Edge Function, réservations, tarifs ou finances. La V12.9.2 reste la base des corrections de permissions du rapport DMC.
