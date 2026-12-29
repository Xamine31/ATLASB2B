# NATSTAY Premium V12.8 — Changements

Cette version est basée sur NATBEDS V12.7. **Le nom commercial devient NATSTAY**, en conservant la charte graphique bleu marine, doré et blanc. L'image de marque provient de la photographie/logo fourni par le propriétaire du projet, et non d'une autre variante.

## 1. Recherche par équipements
- Un bouton **Affiner la recherche** ouvre ou referme les filtres détaillés au sein du bandeau de recherche.
- Ajout des **cases à cocher « Points forts et équipements »**, alimentées par les équipements effectivement déclarés dans les fiches hôtels visibles dans les résultats.
- Plusieurs équipements peuvent être sélectionnés en même temps (intersection des critères).
- Le bouton « Effacer les filtres » réinitialise également les équipements.
- Disposition adaptée ordinateur/tablette/mobile ; les filtres masqués ne gênent pas la lecture des résultats.

## 2. Publication des hôtels par leur propriétaire
- DMC/Partenaire : publication/dépublication depuis sa propre fiche hôtel.
- Admin : publication/dépublication de ses hôtels **directs uniquement** (`dmc_id IS NULL`).
- L'administrateur n'obtient aucun droit d'édition sur le contenu d'un hôtel appartenant à un DMC.
- Nouvelle fonction sécurisée `natstay_publish_own_hotel`, nouvelles règles RLS alignées et mise à jour du garde-fou PostgreSQL existant.

## 3. Documents des demandes confirmées
- Onglet « Réservations → Dossier confirmé » : **Voucher PDF** et **Facture PDF** côte à côte.
- Facture numérotée, une seule émission par réservation, avec photographie immuable du montant, émetteur, agence, TVA et référence.
- Données accessibles à l'agence concernée, à l'admin et au DMC propriétaire **uniquement si le dossier est confirmé**. Contrôle côté SQL/RLS et RPC, pas seulement dans React.
- Configuration de la facturation côté admin (raison sociale, adresse légale, immatriculation, numéro fiscal, TVA, email). L'agence peut renseigner son adresse de facturation dans les paramètres.
- La fonction `dispatch-voucher` joint **deux PDF** aux emails : voucher + facture ; les messages sont adressés à l'agence, aux DMC/Partenaires de l'hôtel et à l'admin, sans divulguer leurs adresses réciproques.
- Les factures ne sont pas créées pour les réservations en attente ou refusées.

## 4. Nouveau nom et logo
- Nouveau logo fourni, intégré à l'accueil, à la connexion, au menu et comme favicon.
- Appellation NATSTAY dans le titre, les notifications, les vouchers, les factures, les modèles Excel, le guide et les fichiers exportés.
- Les onglets internes du modèle tarifaire portent également le nom NATSTAY.
- Maintien intentionnel des **identifiants techniques historiques** de base, des anciennes fonctions et des noms des secrets (`NATBEDS_WEBHOOK_SECRET`, `NATBEDS_EMAIL_FROM`, `natbeds-vouchers`) pour ne pas casser les installations existantes. Ces noms ne sont pas des éléments de marque affichés au client.

## À vérifier avant production
- `npm run build` doit réussir sur Codespaces/GitHub Actions.
- Exécuter `supabase/migration_v12_8_natstay.sql` sur une base de test, après les migrations V12.7.
- Renseigner les données réelles de l'émetteur et faire confirmer le bon traitement fiscal/TVA avant d'émettre des factures commerciales.
- Déployer la nouvelle `dispatch-voucher` et vérifier la configuration Resend et du webhook existant.
- Vérifier les tests de sécurité en s'authentifiant comme agence A, agence B, DMC A, DMC B et admin, notamment le refus des accès croisés et la publication des hôtels.
