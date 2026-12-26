# Rapport QA NATBEDS V12 — 26 décembre 2026

## PASS vérifiés dans cet environnement
- `node scripts/check-v12.mjs` : syntaxe analysée sur tous les modules JS/JSX et les 3 Edge Functions TypeScript, fichiers requis, HTML/Vite et publication du `dist` : PASS.
- `node scripts/check-v11.mjs` : contrôles de rétrocompatibilité V11 : PASS.
- `node scripts/check-v10-1.mjs` : contrôle structurel financier et import Excel historique : PASS.
- Classeur tarifaire V12 importé après génération : trois onglets (`Tarifs NATBEDS`, `NON REMBOURSABLE`, `GUIDE V12`), coordonnées initiales préservées.
- Classeur disponibilités V12 importé après génération : `CALENDRIER`, `STOP SALE`, `Donnees`, `GUIDE V12`.
- Contrôle source : export fournisseur limité aux statuts `approved`; suppression des messages de démonstration visibles dans les écrans principaux ; lien fiche hôtel → tarifs/disponibilités ; colonnes remboursable et non remboursable présentes.
- Vérification source de la migration : pas d'appel à la fonction V6 qui effaçait des périodes ; base de calcul nuitée et arrondi cohérente entre devis et réservation ; nouveau contrôle d'import des chevauchements.

## NON VÉRIFIÉS — obligatoires avant exploitation
- `npm install` / `npm run build` : échec réseau `EAI_AGAIN` en tentant de joindre le registre npm ; pas de build `dist` disponible ici.
- Exécution réelle des deux migrations SQL sur PostgreSQL / Supabase.
- Scénarios de réservation simultanés et mouvements du portefeuille sur une base de test.
- Déploiement des Edge Functions, webhook et envoi réel des emails Resend (pièce jointe incluse).
- Vérification du PDF imprimé depuis le navigateur et depuis l'Edge Function avec des logos d'agences réels.
- Revue de traduction intégrale FR/EN/AR, sens RTL, et tests visuels automatisés sur appareils réels.
- Cas limites des politiques d'annulation/remboursement, commissions/promotions, taxes locales, paiement partenaire.

## Tests métiers à réaliser en préproduction
1. **Tarifs** : prix nets de 100 €, 130 € sur deux saisons (par nuit), marge 15 %, plusieurs chambres et 3 nuits. Vérifier l'arrondi au centime et le total identique de la recherche à l'écriture du portefeuille.
2. **Chevauchement** : créer deux périodes qui recouvrent une nuit ; constater qu'une offre ambiguë n'est pas vendue, et qu'un nouvel import chevauchant est refusé.
3. **Stock** : importer 2 chambres disponibles sur plusieurs nuits ; réserver 2 fois puis vérifier 0 restant et 3e réservation en attente.
4. **Excel** : exporter → réimporter sans modifier → comparer tarifs/stocks et vérifier qu'une cellule vide ne supprime pas une autre période.
5. **Finances** : approuver certains dossiers, en laisser d'autres en brouillon ou payés ; exporter et vérifier les références approuvées seulement.
6. **Notifications** : envoyer tous les événements, vérifier la file, les destinataires, les codes de confirmation et les pièces jointes PDF.
7. **Rôles/langues/appareils** : passer en français/anglais/arabe et ouvrir toutes les pages importantes en mobile/tablette/ordinateur.

**Conclusion QA :** contrôles structurels réussis ; la conformité de production et le fonctionnement de bout en bout ne peuvent pas être certifiés sans tests réels Supabase/Resend/build.
