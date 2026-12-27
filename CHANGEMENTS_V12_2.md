# NATBEDS V12.2 — évolutions agence

## Recherche et réservation
- Barre de recherche fixe sur les résultats ; filtres fixes sur ordinateur, repliables sur smartphone.
- Catégorie de chambre sélectionnable dans une liste issue des offres de chambres renvoyées par le serveur.
- Galeries modernisées : flèches accessibles, compteur de photos, commandes tactiles et clavier.
- Fiche d’hôtel sans barre de recherche complète ; formulaire local pour modifier dates de séjour et recharger les offres.
- Récapitulatif affichant soit le total de l’offre sélectionnée, soit l’estimation « à partir de » avant sélection. **Le montant définitif est recalculé par Supabase à la validation.**

## Portefeuille
- Filtres retirés de la vue financière et de la vue d’ensemble.
- Rechargements à valider exclusivement dans le bloc Rechargements de crédit agence ; demandes en cours masquées de l’historique admin afin de ne pas faire doublon.
- L’ancienne action « Écriture manuelle » crée désormais une demande de rechargement, sans crédit immédiat, par RPC dédiée.
- Nouveau `credit_limit_eur` : découvert autorisé, par agence ; zéro signifie aucun découvert.
- Le blocage par crédit est imposé dans la fonction SQL de réservation ; la prévisualisation du crédit ne fait qu’assister l’agence.

## Compte agence et support
- Nom d’agence unique (`agencies.name`) modifiable par le responsable et utilisé sur les vouchers.
- Création d’un collaborateur sans email de confirmation : mot de passe provisoire affiché une fois au responsable, à partager de façon sûre. Limite de cinq comptes conservée.
- FAQ enrichie, avec bouton flottant WhatsApp « Contacter notre équipe » ; bloc de contact redondant retiré.
- Conversion contrôlée DMC/Partenaire vers agence ; conversion refusée si le partenaire possède déjà des hôtels, des collaborateurs ou des règlements.

## Voucher
- Présentation plus professionnelle sur plusieurs pages si nécessaire : agence, établissement, adresse, informations voyageurs et conditions génériques.
- La génération côté Edge Function a également été enrichie pour cohérence avec le PDF téléchargé.
- Les conditions tarifaires individuelles et les conditions du fournisseur restent à extraire et afficher de manière contractuellement exacte avant exploitation réelle.

## Limites de validation
- Contrôle statique et structurels exécutés.
- Build Vite complet indisponible faute de dépendances npm hors ligne.
- Migration SQL et Edge Functions **non appliquées** ni testées sur la base de l’utilisateur.
- Tests navigateur, envoi d’emails, sécurité RLS et gestion des réservations simultanées encore indispensables.
