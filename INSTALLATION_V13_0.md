# NATSTAY V13.0 — Installation et recette
Version basée sur V12.9.10. Candidat à tester avant production. Pas de changement de domaine, logo ou hébergement.

## 1. Supabase
- Sauvegarder la base. Tester d'abord dans un projet de développement ou une copie de la base.
- Vérifier que les migrations V12.9.10 et antérieures ont déjà été installées, en particulier V12.3, V12.9.4 (droits des réservations), V12.9.4 RPC anon.
- SQL Editor > New query : exécuter entièrement `supabase/migration_v13_0.sql` (transaction unique).
- Exécuter `supabase/audit_v13_0.sql`. Attendus : quote_auth, submit_auth, review_auth, read_id, read_promo_review, terms_present = true ; quote_anon, submit_anon, review_anon, internal_calc_auth, read_net, read_snapshot, direct_insert, direct_update = false. RLS true sur les trois tables. hotels_missing_new_categories = 0.
- Si l'audit révèle un accès aux prix nets ou au snapshot, corriger les permissions avant de publier.
- Aucun nouveau déploiement Edge Function nécessaire. Conserver dispatch-voucher et les autres fonctions existantes.

## 2. GitHub
- Extraire le ZIP. Mettre son contenu à la racine du dépôt Xamine31/ATLASB2B, y compris .github, .env.example et .gitignore.
- Garder les variables existantes VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (jamais de clé service_role).
- Optionnel : VITE_GOOGLE_MAPS_KEY dans Settings > Secrets and variables > Actions > Variables. Créer une clé Google Maps Embed API, restreinte aux domaines du site et à cette API. Sans clé, le lien Google Maps fonctionne et le bouton ville est disponible ; pas d'iframe.
- Commit puis Actions > Deploy NATSTAY V13.0 to GitHub Pages > Run workflow si nécessaire. URL historique : https://xamine31.github.io/ATLASB2B/
- Le workflow vérifie les anciens tests et les nouveaux, puis publie dist.

## 3. Recette
- Agence : 2 adultes + 2 enfants de 2 et 7 ans ; plusieurs chambres, un adulte minimum par chambre. Répartition équilibrée automatique par chambre, affichée au parcours voyageurs ; capacité vérifiée côté SQL. Les prix de liste sont avant remise ; le prix de l'offre sélectionnée est recalculé par le serveur.
- DMC / admin pour ses propres hôtels : créer prix EUR d'une chambre sans importer de grille ; saisir une variante ou les deux. Vérifier dates cohérentes, rejet des chevauchements, puis résultat dans l'agence.
- Les 8 catégories supplémentaires sont masquées par défaut. Publier celles réellement disponibles. Le bouton de téléchargement du site produit les grilles V13 à partir des modèles V12 conservés. Prix: 8 nouvelles lignes 26–33 dans les deux feuilles. Disponibilités: 8 nouvelles lignes 15–22 dans CALENDRIER et STOP SALE. Les anciens fichiers restent lisibles. Un fichier par mois, les cellules vides ne modifient pas les données.
- Promotions (onglet hôtel) : anciennes règles inactives par défaut même si publiques. Configurer le mode et les critères, contrôler le pourcentage et publier. Exemples : enfant 0–1, 2–5, 6–11 ; 3e adulte dans une même chambre ; anticipation (jours avant arrivée obligatoires). Mode automatique : meilleure remise éligible. Mode manuel : sélectionner l'offre, le serveur vérifie ses critères. Mode demande à vérifier : prix actuel bloqué, dossier en attente, partenaire approuve/refuse la promotion après contrôle externe des justificatifs ; l'approbation réduit le blocage et le prix avant confirmation. Voyage de noces et senior toujours sur demande à vérifier. Aucun justificatif fichier n'est stocké.
- Une seule remise, la plus avantageuse, non cumulable. Remises enfants / 3e adulte calculées sur la part proportionnelle du tarif chambre par occupant (pas de prix individuel fictif). Séjour totalement gratuit non pris en charge par les écritures actuelles ; le serveur le refuse explicitement.
- Tester rejet promo, approbation promo, confirmation, refus dossier et vérification du portefeuille. Tester accès inter-agences et inter-DMC. Les RPC ne renvoient ni net ni marge aux agences. Les anciennes réservations restent inchangées.
- Conditions de vente : modèle générique modifiable par l'admin. Faire valider juridiquement le texte avant usage commercial.
- Devises : EUR, USD, GBP ; taux de référence journaliers Frankfurter, dernier taux connu marqué en cas d'échec. Pas de taux inventé. Conversion indicative des affichages utilisant le formateur commun ; saisies, écritures, factures et exports contractuels en EUR. Quelques libellés historiques sont encore en EUR. Contrôler les montants sur toutes les pages avant publication.
- Traductions : ajouts FR/EN/AR notamment FAQ et finance, mais couverture complète non garantie (textes dynamiques et rapports PDF contractuels notamment). Vérifier sur chaque rôle.
- Google Maps : recherche d'adresse avec repli ville si adresse absente, bouton manuel ville si Google ne trouve pas. Pas de détection automatique d'échec de géocodage dans l'iframe.
- Test mobile réel et test transactionnel SQL Supabase indispensables : la compilation locale et les tests statiques ne valident pas les transactions de production.

## 4. Retour arrière
Le frontend V12.9.10 reste compatible avec ses anciens RPC. En cas de problème, redéployer le commit V12.9.10 sans supprimer les colonnes/règles et sans annuler les nouvelles réservations. Ne pas supprimer la migration sur une base ayant reçu des réservations V13. Les promotions V13 ne doivent pas être laissées en attente sans processus de traitement.
