# NATBEDS Premium V10.5 — Gestion partenaires et préparation RateHawk

**Version de démonstration : GitHub Pages + Supabase, sans réservation fournisseur ni virement bancaire réel.**

Pour installer V10.5 sur une base **déjà migrée jusqu'en V10.4**, lire d'abord [`INSTALLATION_V10_5.md`](INSTALLATION_V10_5.md). Appliquer uniquement `supabase/migration_v10_5_roles_profit.sql` après sauvegarde de la base de test, puis publier le frontend.

Consulter [`AMELIORATIONS_V10_5.md`](AMELIORATIONS_V10_5.md) pour les changements, [`QA_V10_5.md`](QA_V10_5.md) pour les vérifications et limites, et [`docs/RATEHAWK_ADAPTATEUR.md`](docs/RATEHAWK_ADAPTATEUR.md) pour la préparation RateHawk.

---

# NATBEDS Premium V10.4 — Galeries photos et fiches chambres

**Nouvelle migration requise :** `supabase/migration_v10_4_galeries.sql`. Lire `INSTALLATION_V10_4.md`.

Les hôtels et chambres peuvent maintenant comporter plusieurs photos et chaque type de chambre possède sa propre fiche. Les champs photo existants et l’import/export Excel sont conservés. Une correction CSS limite les débordements du formulaire de réservation sur mobile.

---

# NATBEDS Premium V10.3 — Stabilisation

Voir **INSTALLATION_V10_3.md** pour la mise à jour depuis V10.2 et **CHANGEMENTS_V10_3.md** pour les changements.

**Aucune nouvelle migration SQL requise** si V10.2 est déjà installée. Les modèles Excel, le workflow GitHub Pages et Supabase sont conservés.

---

# NATBEDS Premium V10.1 — Correctifs finances, recherche et tarifs

**Ce ZIP est un projet complet de mise à jour depuis NATBEDS V10.**

Lire **`INSTALLATION_V10_1.md` avant de modifier GitHub ou Supabase**.

La migration à exécuter sur une base ayant déjà la V10 est **`supabase/migration_v10_1_rates.sql` UNIQUEMENT**. Ne pas réexécuter `schema.sql` ni les migrations V5 à V10 existantes.

Les tarifs et les portefeuilles sont des données de test ; aucune réservation fournisseur ou opération bancaire réelle n'est disponible.

---

# NATBEDS Premium V10 — B2B Travel Solutions

React/Vite frontend hosted on GitHub Pages; Supabase Postgres/Auth/Storage for data. **TEST / DEMONSTRATION ONLY. No actual RateHawk credentials or banking integration is supplied.**

## Upgrade from Netbeds V9.1

1. Back up the GitHub project and Supabase database. Use a separate test database first.
2. Apply **only** `supabase/migration_v10_natbeds.sql` after the already applied V5–V9 migrations. Do not rerun `schema.sql`.
3. Replace root repository files with the contents of this ZIP (not inside a nested folder).
4. Check GitHub repository **Settings > Secrets and variables > Actions > Variables**:
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` must refer to the public Supabase URL and publishable/anon key, never the `service_role` key.
5. In **Settings > Pages**, choose **Source: GitHub Actions**. The workflow publishes Vite `dist` rather than the raw `index.html`.
6. Confirm the full GitHub Actions build and deployment, then check `https://xamine31.github.io/ATLASB2B/` if the repo remains `ATLASB2B`.

## Key pages and workflows

- Admin: overview with agency/DMC filters, hotels, contracts, partners, agency conditions, booking review, financial centre, API diagnostic, profile.
- DMC: its own hotels and booking requests; its own financial settlement overview via the restricted SQL function.
- Agency: its own financial KPIs and reservations, hotel search with room/meal filters, one page per hotel, booking request with credit hold, profile.
- RateHawk: **no simulator interface** and **no real API connection**. `Admin → État de connexion API` calls `supabase/functions/ratehawk-status/index.ts`. Deploy this Edge Function separately from Supabase; it requires logged-in admin privileges and reports "not configured" until authorised RateHawk keys and an approved read-only health URL are set. Credentials must remain exclusively in Supabase secrets.
- Excel tariff import/export: same NATBEDS spreadsheet templates and SQL function as V6/V8. Original Excel files are preserved.
- FR/EN/AR: language selector under NATBEDS logo, right-to-left Arabic layout, local preference and (after applying migration) `profiles.preferred_language`. Common labels are translated; specialist long-form content requires native language review.

## Testing

`npm install --no-audit --no-fund`
`npm run check:v10`
`npm run build`
`npm run check:dist`

Refer to `CHANGEMENTS_V10.md` for the acceptance checklist and limitations.

## Warning

The data migration does not remove historical simulated RateHawk hotels or booking rows from Supabase. Evaluate any old records before disabling archived catalogue data, especially if previous fake bookings refer to them. Financial values are illustrative; never treat test ledger entries as bank-confirmed transfers.

## RateHawk health check deployment (optional)

Deploy the included `supabase/functions/ratehawk-status` Edge Function using the Supabase CLI or dashboard. The standard Supabase function environment provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` server-side. Optionally add secrets `RATEHAWK_KEY_ID`, `RATEHAWK_KEY_SECRET`, `RATEHAWK_ENV`, and the **safe, official read-only GET URL** `RATEHAWK_HEALTH_URL`, provided by the RateHawk partnership team. Without a verified health endpoint the diagnostic returns **not connected**. Never invent or point it at booking/cancellation endpoints.

**Never add these supplier secrets as GitHub `VITE_` variables.**
