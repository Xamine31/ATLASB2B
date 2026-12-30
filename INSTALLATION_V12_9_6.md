# NATSTAY V12.9.6 — révision ciblée, base V12.9.5

1. Sauvegarder le dépôt Xamine31/ATLASB2B.
2. Décompresser le ZIP et remplacer les fichiers à la racine du dépôt, en conservant l'arborescence et le dossier .github.
3. Conserver les variables GitHub Actions et les paramètres Pages existants.
4. Commit sur main, vérifier le workflow Deploy NATSTAY V12.9.6 to GitHub Pages et actualiser https://xamine31.github.io/ATLASB2B/.
5. Aucun nouveau SQL : les migrations historiques sont inchangées. Ne pas les rejouer sur une base déjà configurée.

La version est reconstruite depuis V12.9.5, et non depuis le premier ZIP V12.9.6. Le parseur de tarifs est inchangé ; seul le compteur des tarifs en base est supprimé. La présentation de la navigation sur PC reste celle de V12.9.5. Le logo identique est empaqueté par Vite, les nouveaux boutons et règles de navigation sont réservés au mobile.

## Disponibilités sur l'année

Méthode recommandée : télécharger le calendrier V12 vierge et créer douze copies, une par mois. Le nom du fichier est libre. Conserver les onglets CALENDRIER et STOP SALE, les noms de chambres et les lignes du modèle. En ligne 4, inscrire les dates au format texte AAAA-MM-JJ dans les deux onglets. Effacer les dates et valeurs excédentaires (février, avril, juin, septembre et novembre). Renseigner les quantités restantes à vendre et les fermetures OUI/NON ; les cellules vides sont ignorées pour le champ correspondant. Le maximum par import est de 2 000 lignes chambre-date ; un mois de 31 jours pour 10 chambres en produit 310 au maximum.

Sélectionner l'hôtel, importer le fichier, contrôler le nombre de lignes renseignées, l'hôtel et la période. Cliquer sur Valider l'import ou Annuler. Les valeurs sont enregistrées seulement après validation. Les données existantes nécessaires aux Stop Sale seuls sont relues à la validation.

Si le même stock s'applique à toute l'année, choisir directement une chambre et les dates du 1er janvier au 31 décembre dans l'écran, saisir le stock restant et enregistrer. Répéter par chambre. Cette opération remplace le stock restant et le statut Stop Sale sur cette période : tenir compte des réservations et fermetures préexistantes.

Les deux classeurs de test existants se trouvent dans qa/excel-tests/. Tester exclusivement dans un hôtel fictif.
