# NATBEDS Premium V12.1 — refonte de l'expérience et audit V12

## Refonte réelle de la recherche et des fiches hôtels

- La présentation commerciale de `src/SearchJourney.jsx` a été réécrite, sans reprendre les cartes ni les formulaires visuels V7. Les fonctions de réservation et de prix côté serveur de V12 sont préservées.
- Grand bandeau voyage, formulaire de recherche compact, filtres séparés, cartes hôtels avec galeries, prix de séjour et bouton explicite « Voir l'hôtel ».
- Fiche d'établissement entièrement réorganisée : nom/étoiles/localisation, grande galerie, photos complémentaires, description, adresse, points forts et séjour recherché.
- Fiches chambres avec photos, description et capacité ; sélection parmi les catégories disponibles, puis tarifs par pension et conditions remboursables/non remboursables.
- Nouveau formulaire de réservation **en 3 étapes** : chambre et tarif → voyageurs → vérification. La demande continue d'utiliser l'appel SQL `submit_booking_v11`; aucun prix n'est défini par le navigateur.
- La sélection d'une promotion reste une **demande soumise à vérification** ; aucune remise non calculée par le serveur n'est affichée comme acquise.

## Gestion hôtelière

- Les **tarifs et disponibilités** sont maintenant intégrés dans un **même onglet « Tarifs & disponibilités »**, après sélection de l'établissement dans la gestion des hôtels.
- Les composants existants `RateVariantsPanel` et `AvailabilityPanel` sont embarqués dans la fiche de l'hôtel concerné : édition des prix par nuitée, import/export Excel, calendrier de stock, Stop Sale et modifications manuelles.
- Les anciens raccourcis « Tarifs » et « Disponibilités » ont été retirés du menu principal Admin et DMC afin d'éviter le double parcours.
- Un administrateur consultant un hôtel appartenant à un DMC n'a pas accès à ces formulaires de modification. Les autorisations en base restent l'autorité finale.

## Identité et ergonomie

- Nouvelle feuille de styles `src/nat-v12-1.css` indépendante des anciennes classes de réservation ; thème bleu dégradé et touches dorées.
- Reprise du logo original NATBEDS V11 avec `object-fit: contain` et dimensionnement contrôlé, y compris sidebar compacte ; affichage d'un monogramme NB en navigation compacte.
- Photo de fond voyage incluse directement dans les assets Vite pour corriger ses chemins sur GitHub Pages.
- Nouveau traitement des boutons, flèches des galeries, cartes, états sélectionnés, champs, effets de survol et focus clavier.
- Règles CSS responsive téléphone, tablette, ordinateur et support RTL.
- L'en-tête latéral et les paramètres de l'agence affichent le **nom réel de la fiche `agencies.name`**, plutôt que la partie avant `@` de l'email. Ce nom reste distinct du nom de l'utilisateur.
- Plusieurs mentions « Supabase » et instructions techniques ont été retirées des écrans utilisateur ; les informations de diagnostic et les identifiants de configuration restent dans les guides destinés aux développeurs.
- Dictionnaires EN/AR enrichis pour les nouveaux textes de recherche/réservation. Un audit de traduction exhaustif reste nécessaire.

## Base, tarifs et finance

- **Pas de nouvelle migration SQL** : cette livraison conserve les migrations V12 et les mécanismes transactionnels existants.
- Les prix de l'Excel sont toujours des prix **nets par chambre et par nuitée**. La recherche et la réservation utilisent les fonctions SQL de V12 ; la nouvelle interface ne modifie pas les règles métier.
- Les corrections de V12 sur les chevauchements de périodes, l'export des règlements approuvés, la recherche souple et les notifications restent dans les fichiers de migration V12.

## Non livré / non garanti par la V12.1

- Mise en production ou test sur la base de l'utilisateur.
- Exécution du build Vite (le registre npm n'est pas accessible dans cet environnement).
- Test graphique Chromium : lancement possible, mais ouverture des pages bloquée par la politique de l'environnement.
- Confirmation de l'envoi réel Resend et du PDF sur tous destinataires.
- Calcul automatique complet des remises enfants et promotions, taxes, annulations : pas encore couvert de manière exhaustive.
- Traduction intégrale des anciens écrans FR/EN/AR : incomplète.
- Audit RLS, contention de stock et portefeuille sur Supabase réel : à réaliser en préproduction.
