# Installation V12.6

1. Sauvegarder la V12.5.
2. Décompresser l’archive et importer le contenu du dossier `NATBEDS_V12_6` à la racine du dépôt `ATLASB2B`.
3. Lancer `npm install` puis `npm run build` (le projet ne fournit pas de `package-lock.json`), et vérifier GitHub Actions.
4. Dans un hôtel, ouvrir « Tarifs & disponibilités » : sélectionner une chambre puis une période.
5. Télécharger les deux modèles Excel dans l’application, compléter une chambre et deux journées de test, importer puis réexporter.
6. Vérifier les lignes `rates` et `room_inventory_v11` sur une base Supabase de test.

Aucune nouvelle migration SQL ni Edge Function n’est requise pour ces modifications.
Important : les cellules vides restent sans effet. Ne pas importer sur la base de production avant vérification des données et permissions.
