# NATSTAY V13.2 — Configuration des e-mails automatiques

## 1. Architecture recommandée (une adresse NATSTAY, deux canaux)
- Adresse d'expédition : NATSTAY <noreply@natstay.com> (exemple à créer chez OVH).
- Authentification (confirmation, invitation, réinitialisation, changement d'email, lien magique) : Supabase Auth avec SMTP personnalisé.
- Notifications métier (inscription, activation, réservation, annulation/refus, recharge, crédit, règlement, voucher et facture) : fonctions Supabase, API HTTPS Resend. Le même nom de domaine est utilisé sans expéditeur Supabase. Le site GitHub ne reçoit aucun secret SMTP ni clé Resend.
- Les deux canaux sont distincts : configurer seulement SMTP ne déclenche pas les mails de réservation. Les notifications utilisent le domaine autorisé par Resend. Pas de modification des entrées DNS web A/AAAA/CNAME déjà fonctionnelles.
- Les modèles Auth fournis sont trilingues FR / EN / AR par sécurité (pas besoin de connaître la langue d'un visiteur déconnecté). Les notifications métier choisissent la langue du profil, français par défaut. Les images externes peuvent être bloquées par les clients de messagerie ; le nom NATSTAY reste visible.

## 2. OVH : boîte et DNS
Dans OVHcloud → Web Cloud → Emails (selon votre offre, MX Plan / Email Pro / Exchange), créez une boîte noreply@natstay.com ou utilisez une boîte dédiée existante. Pour les réponses, utilisez une adresse de support opérationnelle. Ne partagez jamais le mot de passe dans le dépôt ni en chat.
Pour MX Plan Europe, vérifier dans votre offre : serveur SMTP généralement ssl0.ovh.net, port 465 SSL/TLS, identifiant = adresse complète, mot de passe de la boîte. Les paramètres peuvent différer selon l'offre. Testez d'abord la boîte depuis le webmail.
Conserver les MX OVH, les DKIM OVH et les enregistrements SPF existants. Un seul SPF par nom ; ne pas créer un second SPF au même nom. Pour DMARC, vérifier la politique existante avant tout changement ; un rapport et une politique de surveillance peuvent être configurés avant un durcissement. Ne pas écraser une politique fonctionnelle.
Documentation OVH : https://help.ovhcloud.com/

## 3. Resend : expéditeur métier
1. Ouvrir https://resend.com/domains, ajouter natstay.com si l'adresse souhaitée est noreply@natstay.com. Alternative : sous-domaine transactionnel mail.natstay.com (adresse expéditrice adaptée), utile si vous souhaitez isoler la réputation, mais il ne faut pas réutiliser un nom déjà affecté à OVH.
2. Copier EXACTEMENT les enregistrements DNS fournis par Resend dans la zone OVH (types, sous-domaines, valeurs, priorités). Ne pas copier des valeurs d'exemple d'un autre domaine. Les entrées pour le domaine de retour d'envoi sont généralement sous un nom distinct. Garder les MX du domaine principal pointant sur OVH. Ne pas activer la réception Resend si OVH doit continuer à recevoir.
3. Attendre la validation du domaine. Créer une clé API limitée à l'envoi sur ce domaine si proposé. Vérifier le quota et la tarification du compte.
4. Supabase → Edge Functions → Secrets : ajouter :
   - RESEND_API_KEY : clé privée Resend
   - NATBEDS_EMAIL_FROM : NATSTAY <noreply@natstay.com> (nom historique de variable, à conserver)
   - NATBEDS_WEBHOOK_SECRET : chaîne aléatoire forte, unique (32 octets ou davantage ; générer avec un gestionnaire de mots de passe).
   SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par l'environnement des Edge Functions hébergées. Ne pas les mettre dans GitHub ou dans VITE_*. Ne jamais publier le fichier de secrets.
5. Le nom historique NATBEDS dans les variables, tables et fonctions ne se voit pas pour les clients et ne doit pas être renommé.
Documentation : https://resend.com/docs/dashboard/domains/introduction

## 4. Supabase Auth : mot de passe oublié
Authentication → URL Configuration :
- Site URL : https://natstay.com/
- Redirect URLs : https://natstay.com/?recovery=1 et https://natstay.com/ ; ajouter uniquement les URL de sauvegarde (Netlify) réellement utilisées, avec leur variante ?recovery=1.
Authentication → Email / SMTP Settings → activer Custom SMTP.
Option A, OVH : Sender email noreply@natstay.com ; Sender name NATSTAY ; Host selon votre boîte (MX Plan généralement ssl0.ovh.net) ; port 465 ; Username noreply@natstay.com ; Password de la boîte.
Option B : utiliser les réglages SMTP Resend indiqués dans le dashboard (même domaine vérifié), si vous préférez un seul prestataire d'expédition. Vérifier les quotas. Ne pas mettre la clé serveur dans le site.
Enregistrer. Ajuster les limites d'Auth avec prudence, conserver protection anti-abus et expiration des liens. Désactiver le suivi des clics du prestataire pour éviter que les liens à usage unique soient modifiés.
Authentication → Email Templates : pour chaque catégorie, copier le HTML du fichier correspondant du ZIP (supabase/email-templates), sans modifier les variables de Supabase :
- Reset Password : recovery.html ; objet NATSTAY — Réinitialisation du mot de passe
- Confirm Signup : confirmation.html
- Invite User : invite.html
- Magic Link : magic-link.html
- Change Email Address : email-change.html
- Reauthentication (si disponible) : reauthentication.html
Les modèles de liens utilisent {{ .ConfirmationURL }} et celui de réauthentification {{ .Token }}. Pour un lien à usage unique, ne pas envoyer le lien à quelqu'un d'autre.
Docs : https://supabase.com/docs/guides/auth/auth-smtp ; https://supabase.com/docs/guides/auth/redirect-urls ; https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail

Test : ouvrir natstay.com en navigation privée, cliquer Mot de passe oublié ?, renseigner un compte de test, attendre le mail, cliquer le lien, saisir 10 caractères minimum avec lettre/chiffre, confirmer, puis se connecter avec le nouveau mot de passe. Ne pas tester sur le seul compte admin. Un lien expiré doit être redemandé. Vérifier sur Gmail/Outlook et mobile. En cas de « Email address not authorized », le SMTP personnalisé n'est pas actif ou le domaine n'est pas autorisé.

## 5. Déployer les fonctions
Après migration SQL et depuis la racine du dossier décompressé (PowerShell ou terminal) :
```bash
npx supabase login
npx supabase link --project-ref VOTRE_REFERENCE_PROJET
npx supabase functions deploy send-notifications-v12 --no-verify-jwt
npx supabase functions deploy dispatch-voucher --no-verify-jwt
npx supabase functions deploy retry-notifications-v13-2 --no-verify-jwt
npx supabase functions deploy resolve-map-v13-2
```
La référence projet est le sous-domaine de l'URL Supabase. Les trois fonctions mail contrôlent leur propre secret x-natbeds-webhook-token ; n'enlevez jamais ce contrôle. La fonction Maps vérifie la session et le rôle admin/DMC. Les fonctions d'invitation existantes gardent leur fonctionnement Supabase Auth. Si elles ne sont pas déjà installées : déployer invite-agency-user et create-agency-collaborator-v12-2 (JWT actif).

## 6. Webhooks automatiques
Supabase → Database → Webhooks. Réutiliser/modifier les webhooks existants s'ils sont déjà présents : ne pas multiplier les webhooks.
- Nom natstay_notifications : table public.notification_outbox_v12, événement INSERT uniquement, méthode POST, URL https://VOTRE_REF.supabase.co/functions/v1/send-notifications-v12
- Nom natstay_vouchers : table public.voucher_outbox_v11, événement INSERT uniquement, méthode POST, URL https://VOTRE_REF.supabase.co/functions/v1/dispatch-voucher
Pour chacun : Content-Type = application/json, x-natbeds-webhook-token = valeur exacte du secret de l'étape 3. Ne pas sélectionner UPDATE : un envoi modifie le statut et pourrait provoquer des boucles. Choisir un timeout suffisant pour les PDF ; privilégier un test avec une réservation factice.
Le voucher est créé lors de la confirmation (automatique ou manuelle). Le calcul de facture exige les réglages émetteur légaux/fiscaux du module facturation. Si la facture ne peut pas être émise, l'envoi du voucher reste en échec jusqu'à correction. Le DMC reçoit uniquement le voucher, pas la facture agence ; l'agence est responsable du transfert au voyageur.

## 7. Relance contrôlée
La fonction retry-notifications-v13-2 traite les lignes pending/failed des dernières 23 heures, dans la limite de 6 tentatives avec un lot maximal de 12. Elle est protégée par le même secret et peut être invoquée depuis Supabase/Cron (requête POST HTTP toutes les 15 minutes). Dans Cron, utiliser Vault ou le gestionnaire de secrets pour le header ; ne jamais publier le secret. Vérifier d'abord les files existantes pour ne pas envoyer de vieux messages par surprise. Ne pas réinitialiser toutes les lignes sent.
Un statut sending bloqué doit être investigué : vérifier les logs et l'historique du fournisseur avant toute relance manuelle. L'idempotence fournisseur réduit les doublons, mais une livraison exactement une fois ne peut pas être garantie après une panne. Les lignes plus anciennes nécessitent une décision manuelle.
Docs : https://supabase.com/docs/guides/database/webhooks

## 8. Test de bout en bout
Faire les tests avec des adresses et établissements fictifs avant production :
- inscription → agence et administrateur ;
- approbation → agence/DMC ;
- demande de réservation manuelle → destinataires autorisés ;
- confirmation → voucher/facture à l'agence et aux admins, voucher au DMC ;
- refus/annulation → agence et partenaire autorisé ;
- recharge créée et décision → responsable agence/admin ;
- changement crédit → responsable agence ;
- règlement fournisseur → admin et DMC si rattaché à un dossier.
Vérifier Logs Edge Functions et Resend. Dans SQL Editor (sans données personnelles) :
```sql
select event_type,status,count(*) from public.notification_outbox_v12 group by event_type,status;
select status,count(*) from public.voucher_outbox_v11 group by status;
```
sent = accepté par le prestataire, pas une preuve de réception finale. failed = lire last_error dans le dashboard (sans le publier), puis corriger secret, domaine, quota, configuration de facturation, etc. Vérifier les spams, SPF/DKIM/DMARC et rebonds. Un HTTP 401/403 indique généralement un problème de secret/header ou JWT ; 503 une configuration de fournisseur manquante. Les notifications n'envoient pas de mots de passe en clair.
