# NATSTAY V12.9.5 — installation et connexion de natstay.com

## 1. Déployer l'archive
Sauvegarder le dépôt. Remplacer les fichiers par cette archive (y compris les fichiers cachés et package-lock.json), en conservant les variables d'environnement propres au projet.
Exécuter en local :
- npm ci
- npm run check:v12-9-5
- npm run build
- npm run check:dist

La V12.9.5 conserve la compatibilité avec le chemin GitHub de test /ATLASB2B/ et le chemin racine / du domaine natstay.com. L'application utilise les routes avec # ; aucune réécriture de routes n'est nécessaire.
N'utiliser GitHub Pages que dans un cadre compatible avec ses conditions. GitHub Pages n'est pas destiné à héberger une plateforme de réservation commerciale ni à recevoir des mots de passe. Conserver GitHub comme dépôt de source, déployer la production chez un hébergeur adapté.

## 2. Option recommandée : Netlify, dépôt GitHub inchangé
- Créer un projet Netlify en important le dépôt GitHub xamine31/ATLASB2B, branche main.
- Configuration : commande node scripts/check-host-env.mjs && npm run check:v12-9-5 && npm run build && npm run check:dist ; répertoire publié dist. Le fichier netlify.toml inclut ces paramètres.
- Dans les variables d'environnement de Netlify, recopier VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (uniquement clé publishable/anon, jamais secret/service_role) et VITE_SUPPORT_WHATSAPP si utilisé.
- Déployer et vérifier sur le domaine temporaire attribué par Netlify.
- Domain management > Production domains : ajouter natstay.com et www.natstay.com. Choisir le domaine principal.
- Chez le fournisseur DNS actuel, utiliser les valeurs personnalisées affichées par Netlify (Pending DNS verification). En configuration standard : @ en ALIAS/ANAME vers apex-loadbalancer.netlify.com ou à défaut A vers 75.2.60.5; www en CNAME vers le nom de projet .netlify.app attribué. Ne pas configurer un CNAME fictif.
- Supprimer uniquement les enregistrements web @/www conflictuels après vérification; préserver MX, SPF, DKIM, DMARC et tous les autres enregistrements email. Éviter les wildcards.
- Attendre la propagation et le certificat HTTPS avant de basculer les liens Auth.
Documentation : https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/

## 3. Supabase : redirections et emails
Authentication > URL Configuration :
- Site URL : https://natstay.com (ou https://www.natstay.com si c'est le domaine principal choisi)
- Redirect URLs : ajouter l'URL de production exacte (avec /), et URLs effectivement utilisées par les liens Auth. Conserver l'ancienne URL uniquement pendant la transition, puis la retirer si inutilisée.
- Si l'invitation par email est utilisée, mettre le secret Edge Function existant NATBEDS_SITE_URL à https://natstay.com. Le nom interne est conservé pour compatibilité. Ne pas partager les valeurs de secrets. Si l'adresse expéditeur change, vérifier dans Resend le domaine d'envoi et modifier la valeur du secret NATBEDS_EMAIL_FROM.
- Tester email de confirmation, invitation et récupération du mot de passe; vérifier les modèles Email Templates pour les anciennes marques et liens.

Aucun changement des clés, tables, historiques de réservation ou permissions validées n'est nécessaire pour le domaine. Les comptes existants demeurent dans Supabase; les utilisateurs devront probablement se reconnecter sur le nouveau domaine.

## 4. Si tu utilises un domaine personnalisé sur GitHub Pages pour une démonstration autorisée
Le dépôt peut toujours générer un build racine si tu ajoutes la variable GitHub Actions GITHUB_PAGES_CUSTOM_DOMAIN = natstay.com. Dans Settings > Pages, définir le domaine et vérifier sa propriété, configurer les DNS d'après GitHub Docs (ne pas les mélanger avec les DNS Netlify), puis activer Enforce HTTPS. Avec GitHub Actions, aucun fichier CNAME n'est nécessaire.
Pour une plateforme commerciale, utiliser la solution de la section 2.
Documentation : https://docs.github.com/fr/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site

## 5. Identité NATSTAY et sécurité des mots de passe
Le site, les nouveaux PDF (rapports/vouchers/factures, métadonnées comprises), les exports Excel et les modèles sont NATSTAY. Les fichiers Excel existants sont déjà libellés NATSTAY ; leurs données et formules sont conservées.
Les mots de passe sont masqués par défaut. L'œil permet de révéler le champ en cours, pas de récupérer un mot de passe enregistré. Les contrôles sont indépendants et traduits en FR, EN et AR. Le mot de passe provisoire peut toujours être copié.
Optionnel : appliquer supabase/migration_v12_9_5_libelles_natstay.sql pour les seuls libellés futurs de réservation, après sauvegarde. Relancer ensuite l'audit REV2. Aucun historique n'est réécrit.
Pour appliquer les nouvelles métadonnées aux PDF envoyés par email, redéployer l'Edge Function dispatch-voucher (sans modifier sa configuration ni ses secrets). Les PDF déjà émis ne sont pas modifiés.
Les anciens noms techniques de tables, buckets et secrets NATBEDS restent volontairement inchangés.

Les correctifs SQL déjà appliqués et validés lors de l'audit 136/136 sont inclus pour référence : migration_v12_9_4_booking_permissions.sql et migration_v12_9_4_rpc_anon.sql. Ne pas les réappliquer s'ils sont déjà en place. Le script d'audit en lecture seule figure dans qa/AUDIT_SUPABASE_NATSTAY_V12_9_5.sql.
