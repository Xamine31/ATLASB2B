# NATSTAY Premium V12.9.1

Rapports financiers PDF : 30 derniers jours glissants pour Admin, Agence et DMC/Partenaire.

Voir `CHANGEMENTS_V12_9_1.md` pour les instructions.

# NATSTAY Premium V12.9

Voir `CHANGEMENTS_V12_9.md`, `INSTALLATION_V12_9.md` et `QA_V12_9.md`.

# NATSTAY — B2B Hotel & Travel Platform

NATSTAY Premium V12.8 (issue de la V12.7). Interface React/Vite sur GitHub Pages ; backend Auth, base PostgreSQL, Storage et Edge Functions sur Supabase.

## Installer
1. **Lire `INSTALLATION_V12_8.md` en entier.**
2. Sauvegarder la base et le dépôt, travailler d'abord sur un environnement de test.
3. Exécuter `supabase/migration_v12_8_natstay.sql` puis configurer la facturation.
4. Redéployer la fonction `dispatch-voucher` pour ajouter le PDF de facture aux emails.
5. Déployer le frontend depuis GitHub Actions et exécuter les tests.

## Documents utiles
- `CHANGEMENTS_V12_8.md` — périmètre et corrections.
- `QA_V12_8.md` — tests effectués, limites et tests à réaliser.
- `public/modele_tarifs_natstay.xlsx` — modèle saisonnier, prix remboursables et non remboursables par nuitée.
- `public/NATSTAY_disponibilites_V12.xlsx` — modèle calendrier et Stop Sale.

## Compatibilité
Les anciens noms SQL/Edge Function/Storage et les secrets contenant « NATBEDS » sont conservés **en interne** afin de ne pas perdre l'historique des réservations et des utilisateurs. L'identité affichée aux partenaires est NATSTAY.

Ne considérez pas cette version comme prête pour une exploitation commerciale avant validation des réservations, de l'envoi des deux PDF et des mentions obligatoires de facturation.


V12.9.3 : dégradé latéral, logo recadré et monogramme NS, audit des traductions. Voir CHANGEMENTS_V12_9_3.md.

V12.9.4 : correctif chargement PDF, vérification des assets et restauration optionnelle des permissions. Voir INSTALLATION_V12_9_4.md.

V12.9.5 : identité NATSTAY, affichage/masquage des mots de passe et guide domaine natstay.com. Voir INSTALLATION_V12_9_5_NATSTAY_COM.md.
