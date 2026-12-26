# NATBEDS Premium V12 — Journal des modifications

## Interface
- Conservation du logo NATBEDS V11 transmis et de la photo de voyage en arrière-plan.
- Suppression des bandeaux et textes d'interface « environnement de démonstration ».
- Fiche hôtel : adresse complète et points forts personnalisables ; galerie existante et parcours agence enrichi.
- Liens directs de la fiche hôtel vers tarifs et disponibilités de cet établissement.
- Récapitulatif de réservation en étapes, avec saisie des voyageurs uniquement après sélection d'un tarif.
- Responsive renforcé sur téléphone et tablette ; défilement horizontal uniquement dans les tableaux volumineux.
- FAQ enrichie, bouton WhatsApp flottant sur la FAQ et numéro modifiable par l'admin via Supabase.
- Dictionnaires EN/AR étendus, affichage RTL maintenu ; voir limites dans QA_V12.

## Excel et stocks
- **Modèle originel de tarifs conservé** : colonnes, pensions, saisons, styles et coordonnées inchangés.
- Onglet « NON REMBOURSABLE » aux mêmes positions et guide V12.
- Une cellule = un prix net **par chambre ET PAR NUITÉE** ; vide = ne pas écraser la variante correspondante.
- Import transactionnel non destructif via `import_hotel_excel_v12`; refus des chevauchements tarifaires nouveaux.
- Export tarifaire V12 au format d'origine avec les deux variantes ; historique des lignes détaillées.
- Calendrier Excel de disponibilités et Stop Sale avec couleurs bleu marine/orange, plus onglet « Donnees » de compatibilité.
- Import calendrier, modification manuelle et export de la période depuis le module déjà existant.
- Attention : une grille de disponibilités est une **quantité restante**, pas la capacité physique contractuelle totale.

## Recherche et calculs
- Fuzzy search par nom d'hôtel, ville, pays (`pg_trgm`), en complément de la recherche partielle.
- Prix de chaque nuit calculé par une même fonction SQL pour recherche et réservation.
- Périodes chevauchantes non commercialisées, et nouvel import chevauchant rejeté.
- Total agence = somme des prix de chaque nuit × nombre de chambres, puis marge avec arrondi compatible avec le devis affiché.
- Stock décompté transactionnellement par réservation automatique (conservé de V11).
- Promotions et remises enfants restent soumises au comportement prudent V11 : elles ne sont pas automatiquement déduites du devis tant qu'une règle serveur validée ne le permet pas.

## Finances
- Export CSV des règlements **uniquement** au statut `approved`.
- Les états de paiements déclarés, réception partenaire et crédit agence restent des événements distincts.
- Le site n'ordonne **aucun virement bancaire** ; les opérations réelles se font en dehors de la plateforme.

## Emails et vouchers
- File sécurisée `notification_outbox_v12` et Edge Function `send-notifications-v12` pour création de compte, alerte admin, validation, réservation en attente et annulation/refus ; traduction de l'email selon la langue du destinataire FR/EN/AR.
- Voucher PDF après confirmation : **logo de l'agence** en en-tête, mention NATBEDS discrète en bas, conditions génériques et spécificités du tarif.
- Extension du `dispatch-voucher` V11 : envoi de voucher à l'agence et au partenaire/admin concerné, en emails distincts.
- Les workflows d'emails nécessitent **Resend, secrets Supabase et webhooks** avant de pouvoir expédier réellement.

## Fichiers principaux
- `supabase/migration_v12_coherence.sql`
- `supabase/migration_v12_notifications.sql`
- `supabase/functions/send-notifications-v12/index.ts`
- `supabase/functions/dispatch-voucher/index.ts` (mis à jour)
- `public/modele_tarifs_natbeds.xlsx`
- `public/NATBEDS_disponibilites_V12.xlsx`
- `src/{excel,SearchJourney,HotelWorkspace,AvailabilityPanel,RateVariantsPanel,SupportFAQ,VoucherPanel,i18n}.jsx|js`
- `scripts/check-v12.mjs`
