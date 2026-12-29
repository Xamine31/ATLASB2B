# NATSTAY V12.9.4

- Le module jsPDF est chargé avec le bundle initial dans FinanceReport et VoucherPanel; plus d'import différé de jspdf au clic. Les extensions facultatives internes de jsPDF restent gérées par Vite.
- Fonctionnalités et mises en page des rapports, vouchers et factures inchangées.
- Lockfile inclus pour rendre les installations GitHub Actions reproductibles via npm ci.
- Vite génère un manifeste; le contrôle de publication vérifie la présence des fichiers compilés et des dépendances déclarées dans ce manifeste.
- Nouveau contrôle de génération PDF (2 pages) et contrôles historiques mis à jour.
- Correctif SQL séparé de restauration des droits de réservation d'origine; voir INSTALLATION_V12_9_4.md.
- Identité visuelle, logo, traductions V12.9.3 et fonctions SQL existantes conservés.

## Validation locale
Build Vite pour /ATLASB2B/ réussi; contrôle du manifeste réussi. Tests structurels V10.1, V11, V12, V12.1, V12.8, V12.9 et V12.9.3 réussis, ainsi que le test PDF V12.9.4.
Le bundle initial est plus volumineux et Vite émet un avertissement de taille; le build aboutit.
Les tests ne couvrent pas les comptes réels Supabase, l'envoi d'emails, les factures réelles ou le nouveau déploiement GitHub.
