# NATSTAY V13.2 — rapport de validation

## Vérifications réalisées localement
- Build Vite de production terminé ; configuration GitHub Pages natstay.com, base '/', vérification du manifeste et des chemins des scripts/ressources. Aucun chemin /ATLASB2B/assets dans index.html.
- Tests structurels précédents (V10.1, V11, V12, V12.1, V12.8 à V12.9.10, V13, V13.1) passés ; assertions adaptées aux nouveaux comportements (lien Google et pièces jointes par rôle).
- Tests V13.2 : lecture Excel RO et variantes remboursable/non remboursable, tarifs vides, détection de périodes chevauchantes dans le fichier, lien court Google et validation de domaine, fallback d'adresse/coordonnées, accès des RPC contrôlés statiquement, présence de PASSWORD_RECOVERY, absence d'écriture dans la simulation.
- Vérification syntaxique TypeScript des Edge Functions par transpilation, pas de test d'envoi réel.
- Analyse syntaxique des feuilles CSS, rendu statique React de la carte et de l'éditeur (URL de carte, adresse, état invalide, lien de secours, lecture seule), règles responsives et thème existant conservés. La vérification visuelle Chromium a été tentée mais l'exécutable réel n'est pas installé dans l'environnement : pas de capture d'écran ni de parcours interactif complet.
- Révision des libellés FR/EN/AR des nouvelles fonctionnalités et du dictionnaire existant. Les textes institutionnels libres, traductions dynamiques, anciens rapports PDF et l'ensemble des pages authentifiées n'ont pas fait l'objet d'une vérification exhaustive par navigateur.
- Les documents, ressources, logos et migrations historiques de la V13.1 sont conservés. Le ZIP ne contient ni node_modules, ni dist compilé avec des valeurs de test, ni fichier .env privé.

## À confirmer sur une base de développement
Les migrations n'ont pas été exécutées sur la base de production ; aucun accès administrateur Supabase, serveur PostgreSQL de test ni identifiant SMTP/Resend n'était disponible. Les tests de droits sont des contrôles statiques, pas des preuves d'isolation effective sur les comptes.

1. Exécuter les deux migrations V13.2 puis audit_v13_2.sql ; confirmer tous les booléens attendus true.
2. DMC A : configurer BB +10 € avec une chambre RO 100 € et 3 nuits. Simulation DMC 330 € net ; vérifier que DMC B ne peut ni voir ni modifier les données. Agence avec marge 10 % : 363 € ; admin simulant cette agence : net 330 €, vente 363 €. Tester un prix non remboursable distinct et un supplément nul. Exemple sans promo ni arrondi particulier. Tester remise fixe 10 €/chambre/nuit : net 300 €, vente 330 €.
3. Vérifier la concordance entre devis V13 et réservation, après ajout des suppléments. Tester au moins deux chambres et les âges enfants. Tester les périodes chevauchantes en base (aucune offre ambiguë). Les prix legacy de pensions restent utilisables si aucun supplément n'est configuré.
4. Mot de passe : réinitialisation de test, ancien et nouveau mot de passe, lien expiré, confirmation différente, touche d'affichage, mobile. Vérifier les redirections Netlify si utilisées. En cas d'échec, consulter Auth Logs.
5. Cartes : adresse correcte, absence d'adresse, lien court développé, lien non résolu, code iframe officiel ; dessiner le contrôle visuellement sur desktop et mobile. Google peut bloquer la carte de secours sans clé.
6. Emails : suivre le guide, ne pas pointer de webhooks vers un environnement non testé. Vérifier identité expéditeur, langue du profil, pièces jointes, absence de facture agence chez DMC, statut de la file et traitement des erreurs.
7. Interface : tester toutes les pages en FR / EN / AR à 390px, 768px, 1280px, ouverture du menu et déconnexion au mobile, tabulation, contraste, longs textes et RTL ; vérifier les PDF et les exports existants.
8. GitHub : build vert et HTTPS sur https://natstay.com/ ; vérifier en navigation privée après déploiement ; ne pas toucher à la zone DNS du site.

## Choix / limites
- Suppléments V13.2 = montant fixe net EUR par chambre et par nuit. Pas encore de grille âge/saison/personne pour les pensions ; les promotions existantes par âge restent configurables.
- La simulation est un écran dédié reprenant les données du catalogue et le moteur V13, pas une copie intégrale du parcours agence. Seulement les hôtels/chambres publiés, sans création d'une demande.
- Les promotions fixes utilisent une valeur positive à soustraire ; si une promotion comporte des périodes de l'ancien Excel, ses réductions en % saisonnières restent prioritaires.
- Le logo actuel est utilisé dans les mails ; le logo de l'agence sur le voucher est conservé. Un client de messagerie peut afficher les images uniquement sur autorisation.
- Les e-mails Auth sont trilingues ; les e-mails métier sont localisés selon le profil. Le règlement sans réservation liée n'est notifié qu'à l'administration pour éviter de divulguer des données à un partenaire mal identifié.
- Les mails automatiques sont préparés, mais ne sont pas actifs avant déploiement, SMTP, Resend, vérification DNS et webhooks. Les retraits et envois des queues demandent une validation réelle.
- Le build produit un avertissement non bloquant sur la taille du bundle JS. L'optimisation de poids et l'audit visuel intégral restent à faire.
