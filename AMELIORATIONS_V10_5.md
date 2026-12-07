# NATBEDS Premium V10.5 — Modifications

## Administration et rentabilité

- Indicateur **Bénéfice brut estimé** sur la vue d'ensemble administrateur et le centre financier.
- Nouveau calcul sécurisé `admin_booking_profit_v10_5()` : **prix agence – prix net fournisseur**, sur les **réservations confirmées seulement**.
- Les détails du coût fournisseur sont visibles uniquement au moyen d'une fonction réservée aux administrateurs. Les marges affichées n'incluent pas toutes les taxes, frais bancaires, annulations, remboursements ni corrections ; ce n'est pas un bénéfice net comptable.
- Filtres agence et DMC dans la vue d'ensemble ; le centre financier n'affiche pas un chiffre faux sous filtre DMC.

## Agences et DMC/Partenaires

- Libellé **DMC/Partenaire** dans la navigation et la gestion des comptes.
- Un partenaire approuvé ne voit plus de bouton « Valider » sur sa fiche ; il peut être suspendu.
- L'administrateur n'est pas affiché comme un partenaire en attente de validation.
- Action « Supprimer / archiver » sécurisée, conservant les historiques et bloquant l'archivage si des réservations restent en attente.
- Colonnes Supabase `archived_at` et RPC `admin_archive_partner_v10_5`, avec contrôle contre la réactivation involontaire.

## Gestion hôtelière

- **Le partenaire propriétaire est seul autorisé à modifier ses fiches, chambres, galeries, promotions et tarifs**, y compris lorsque l'hôtel est publié.
- L'administrateur conserve la lecture et la décision de publication/dépublication via la RPC sécurisée `admin_publish_hotel_v10_5`.
- La migration remplace les politiques RLS trop permissives des versions antérieures et corrige l'accès aux RPC d'import/suppression.
- Les hôtels directement créés par l'administration restent administrables par celle-ci.

## Recherche et réservation

- Une fiche par hôtel avec aperçu/agrandissement des galeries.
- Formulaire de configuration progressif avec **listes déroulantes** : type de chambre → pension → promotion.
- Page séparée détaillée du type de chambre, avec photos et description et retour au configurateur.
- Formulaire de réservation avec prénom et nom **par chambre**, âges des enfants, email, téléphone, nationalité/résidence et demandes spéciales.
- Le prix « À partir de » reste sans promotion ; une promotion sélectionnée n'est pas déduite automatiquement du crédit.
- Mise en page responsive renforcée pour les champs et textes longs.

## Futur RateHawk

- `src/catalogModel.js` introduit un format d'affichage commun pour les établissements locaux et les réponses **déjà normalisées côté serveur**.
- `docs/RATEHAWK_ADAPTATEUR.md` documente le parcours `search → prebook → booking form → booking finish → status` et la gestion des erreurs.
- **Aucun appel API RateHawk réel, aucun booking fournisseur réel.** La connexion ne peut pas être testée sans compte partenaire et identifiants Sandbox.

## Conservé

- Import/export Excel NATBEDS, galeries V10.4, architecture GitHub Pages et Supabase, portefeuille et validations administratives de démonstration.
