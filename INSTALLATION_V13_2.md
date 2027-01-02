# NATSTAY V13.2 — mise à jour depuis V13.1

**Important :** ne pas réinitialiser Supabase, ne pas réexécuter schema.sql. Les migrations précédentes sont conservées dans le ZIP uniquement comme historique. Faire une sauvegarde et tester sur un projet de développement avant la production. Ne pas modifier les DNS du site, qui fonctionne déjà à https://natstay.com.

1. Sauvegarder la branche GitHub actuelle et la base Supabase. Vérifier que V13.0 et V13.1 sont installées (audit_v13_1.sql). Si notification_outbox_v12 est absente, installer d'abord migration_v12_notifications.sql.
2. SQL Editor → New query : exécuter supabase/migration_v13_2.sql. Puis exécuter supabase/migration_v13_2_notifications.sql. Chaque fichier contient sa propre transaction.
3. Exécuter supabase/audit_v13_2.sql. Les booléens attendus sont true, y compris les suffixes _denied (signifiant que l'accès dangereux est bien refusé).
4. Décompresser le ZIP, remplacer les fichiers du dépôt, garder .github/workflows/deploy.yml et les variables VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY existantes. Commit sur main. GitHub Actions publie dist, avec base / et domaine natstay.com. Ne pas créer de variable GITHUB_ dans les Settings ; le domaine est fixé au workflow.
5. Pour la résolution des liens Maps courts et les mails : suivre GUIDE_MAILS_AUTOMATIQUES_V13_2.md. La fonction de résolution est facultative ; l'iframe d'adresse reste possible sans clé.
6. Tester la checklist d'AUDIT_V13_2.md avant d'ouvrir aux agences.

## Tarifs
Télécharger le nouveau modèle depuis l'onglet Tarifs & disponibilités. Il comporte Tarifs RO : chambre, date début, date fin incluse, prix remboursable et prix non remboursable. Par exemple DBL, 2027-01-01, 2027-01-31, 100, 90. Les deux prix sont nets EUR par chambre/nuit. Les périodes ne doivent pas se chevaucher ; les dates de départ des séjours sont exclues du calcul. Les cellules de prix vides ne créent pas de variante. L'ancien import reste accepté. Le nouveau modèle ne requiert pas de millésime de saisons.

Dans la fiche hôtel, Suppléments de pension : saisir un montant fixe par chambre/nuit pour chaque pension proposée. Exemple RO 100 €, BB +10 €, HB +20 € : pour 3 nuits, BB = 330 € net et HB = 360 € net (avant promotion et marge). Une valeur 0 inclut la pension. Laisser vide conserve le fonctionnement antérieur (tarifs pension explicites). Un supplément configuré remplace le calcul de l'ancien tarif de cette pension, sans supprimer les données. Retirer le supplément rétablit les anciens tarifs. Supabase calcule le prix pour chaque nuit et réapplique la marge agence. Le supplément n'est pas encore différencié adultes/enfants ou saisons.

Promotions : pourcentage existant ou montant fixe positif en euros par nuit (saisir 10, pas -10). Le moteur soustrait ce montant par chambre/nuit ; pour promotion enfant / troisième adulte, par occupant éligible/nuit. Les règles existantes (minimum de nuits, anticipation, âge, sélection manuelle, validation, etc.) restent en vigueur. Les promotions avec périodes historiques conservent leur pourcentage saisonnier et n'utilisent pas la remise fixe ; pas de cumul, meilleure remise automatique, comme V13.1.

## Visualisation
Admin : choisir une agence approuvée pour appliquer sa marge et les majorations spécifiques ; DMC : uniquement ses propres établissements publiés, prix net. Sélection des dates, catégorie, pension, variante de tarif, chambres, adultes et jusqu'à 3 enfants avec âges. Calcul sans réservation, sans mouvement financier ni blocage de stock. La simulation ne garantit pas la confirmation instantanée ; la réservation agence reste le seul parcours de réservation. Elle utilise le même moteur de devis V13 que la réservation.

## Carte
Un lien court maps.app.goo.gl est accepté, conservé et ouvrable. Après déploiement resolve-map-v13-2, cliquer Localiser le lien pour tenter de développer l'URL. Selon le résultat, coordonnées ou nom du lieu sont utilisés. Si Google bloque/masque la destination, la carte de l'adresse/ville sert de secours. L'intégration sans clé via q et output=embed est une solution pratique non contractuelle : pour une épingle fiable, copier le code officiel Partager > Intégrer une carte. Le lien Google Maps d'origine reste accessible pour le lien court non résolu.
