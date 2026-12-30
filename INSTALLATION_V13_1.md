# NATSTAY V13.1 — Carte Google Maps sans clé API

Version basée sur la V13.0. Ne pas réexécuter la migration V13.0 si elle est déjà installée.

## 1. Supabase
1. Sauvegarder la base et exécuter `supabase/migration_v13_1_google_maps.sql` dans SQL Editor. Cette transaction ajoute un champ facultatif aux hôtels et une contrainte de sécurité. Aucun hôtel ni aucune réservation n'est supprimé ou modifié.
2. Exécuter `supabase/audit_v13_1.sql` : map_column_present, map_constraint_validated, hotels_rls_enabled, read_map, insert_map, update_map, submit_auth doivent être true ; read_net, read_snapshot, direct_insert_booking, direct_update_booking doivent être false. Les trois droits colonne sur la carte ne contournent pas les règles RLS des hôtels.
3. Le script historique audit_v13_0.sql présent dans le ZIP contient également la correction de signature transmise précédemment.
4. Aucune Edge Function supplémentaire à déployer, aucun secret Google et aucune modification du domaine.

## 2. GitHub
Extraire le contenu du ZIP à la racine du dépôt ATLASB2B, conserver les variables Supabase déjà en place. Déclencher Actions > Deploy NATSTAY V13.1 to GitHub Pages. La variable VITE_GOOGLE_MAPS_KEY n'est plus utilisée et peut être supprimée. Les modèles Excel, le logo, les règles de réservation et fonctions V13.0 sont conservés.

## 3. Renseigner une carte
Dans l'espace Admin/DMC, ouvrir la fiche d'un établissement que le compte peut modifier (les hôtels partenaires restent soumis aux droits actuels). Dans Identité de l'établissement, après l'adresse, section Localisation Google Maps :
- Dans Google Maps, chercher l'hôtel, cliquer Partager, Intégrer une carte, Copier le contenu HTML.
- Coller le code iframe complet ou l'URL de carte intégrée dans le champ.
- Prévisualiser éventuellement, puis enregistrer l'hôtel. Pour supprimer une carte, Retirer la carte, puis enregistrer.
- Un lien de partage classique maps.app.goo.gl ou une autre URL n'est pas un code d'intégration. Le formulaire ne stocke que l'URL HTTPS Google Maps /maps/embed?pb= valide. Aucun HTML du partenaire n'est exécuté.

## 4. Fiche agence
Dans « À propos de l'établissement », la nouvelle carte se trouve en dessous du cadre « VOTRE SÉJOUR ». Les deux cadres ont la même largeur. Si aucune carte n'est renseignée, un lien ouvre la recherche Google Maps sur l'adresse ; si l'adresse est absente, la ville est utilisée. Un lien de recherche ville est aussi disponible lorsque l'adresse existe. Le repli sans carte est un lien externe, pas une carte générée automatiquement.

## 5. Recette
- Admin/DMC : création et modification d'une carte valide, sauvegarde et suppression ; code malveillant refusé ; compte en lecture seule non capable d'enregistrer.
- Agence : hôtel avec carte, adresse sans carte, ville sans adresse ; test lien Google Maps et lecture des offres.
- Mobile : menu, déconnexion, carte après Votre séjour, formulaire, tarifs, promotions, finance, conditions de vente et FAQ.
- Vérification visuelle réelle et test SQL Supabase requis avant exploitation. Le rapport AUDIT_GRAPHIQUE_V13_1.md détaille la couverture effectivement réalisée et ses limites.
