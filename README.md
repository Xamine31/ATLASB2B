# NATBEDS Premium V12

Plateforme B2B hôtelière : Admin, Agence et DMC/Partenaire, frontend React/Vite sur GitHub Pages et backend PostgreSQL/Auth/Storage/Edge Functions sur Supabase.

**Commencez par `INSTALLATION_V12.md`.** Les migrations V12 sont à exécuter dans l'ordre après les migrations existantes ; les envoyer directement à la base de production sans sauvegarde est déconseillé.

- `CHANGEMENTS_V12.md` : liste des fonctionnalités et corrections.
- `QA_V12.md` : tests vérifiés et étapes restant à tester.
- `public/modele_tarifs_natbeds.xlsx` : grilles par nuit, remboursables / non remboursables, à positions identiques.
- `public/NATBEDS_disponibilites_V12.xlsx` : calendrier / Stop Sale.
- `supabase/migration_v12_coherence.sql` et `supabase/migration_v12_notifications.sql` : backend V12.
- `supabase/functions/send-notifications-v12` et `dispatch-voucher` : Resend/vouchers nécessitant des secrets.

**Aucun virement n'est initié par l'application** ; les opérations financières sont enregistrées, approuvées, rapprochées et confirmées dans NATBEDS. Ce ZIP n'a pas été déployé ni testé contre votre base de production.
