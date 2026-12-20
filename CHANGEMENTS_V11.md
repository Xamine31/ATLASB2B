# NATBEDS V11 — Modifications principales

## Design
- Nouveau logo utilisateur NATBEDS bleu marine / or, adapté à la barre latérale.
- Grande photo panoramique méditerranéenne intégrée dans les bannières.
- Interface harmonisée bleu marine, doré, fonds clairs, typographie Manrope / DM Sans.
- Responsivité contrôlée à 1 440 px et 390 px sur une maquette locale des styles.

## Catalogue hôtelier
- Catégories 1 à 5 étoiles et types Hôtel / Appart'hôtel / Appartement.
- Recherche avec filtres étoiles, type, chambre, pension.
- Une carte par hôtel, photos en galerie avec flèches ; fiche et configuration progressives.

## Tarifs et disponibilité
- Calendrier de stock par nuit et par type de chambre, modifications manuelles et Stop Sale.
- Import/export Excel des disponibilités.
- Nouvel Excel de prix remboursable et non remboursable : champs vides ignorés, modification manuelle et export.
- Recherche des prix par politique via les fonctions Supabase V11.

## Réservations et finances
- Contrôle atomique des nuits et décrémentation du stock avant confirmation instantanée.
- Si aucun stock complet n'est configuré, demande en attente et blocage du crédit.
- Confirmation manuelle autorisée pour la DMC propriétaire de l'hôtel ou pour l'admin sur un hôtel direct.
- À confirmation, débit du crédit et dette fournisseur ; journal de suivi sans virement bancaire.
- Confirmation de réception du règlement par le partenaire après déclaration de paiement côté NATBEDS.
- Voucher PDF téléchargeable ; envoi email via Edge Function/webhook à configurer séparément.

## Comptes et aide
- Inscription Agence ou DMC / Partenaire, accès grisé avant approbation.
- Invitations de sous-comptes agence dans la limite de 5 utilisateurs, via Edge Function Supabase.
- FAQ par rôle et lien WhatsApp optionnel.
- Remplacement de la page RateHawk par une section d'information sur les futures API de vols / transferts, non actives.

## Limites / non testé
- Build Vite complet impossible à réaliser ici à cause du registre npm indisponible.
- Migration SQL et comportements financiers non exécutés sur une base Supabase réelle.
- Captures visuelles issues d'une maquette de contrôle réutilisant les styles, pas de l'application React connectée.
- Envoi des vouchers par email conditionné à la configuration d'un prestataire et d'un webhook.
- Tarification des promotions toujours informative : aucune remise non validée n'est appliquée automatiquement.
