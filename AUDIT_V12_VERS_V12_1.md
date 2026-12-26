# Audit du cahier des charges V12 après revue du code source

| Demande V12 | État vérifié dans les fichiers de V12.1 | Commentaire |
|---|---|---|
| Conserver le modèle Excel prix et ajouter le non remboursable | Présent | `modele_tarifs_natbeds.xlsx`, imports/exports via `excel.js` et `RateVariantsPanel` ; test Supabase réel requis |
| Calendrier Excel disponibilités et Stop Sale | Présent | `AvailabilityPanel`, calendrier V12, RPC V11 ; intégration réelle non testée |
| Prix Excel par nuitée et moteur de calcul cohérent | Présent dans SQL V12 | Requiert les migrations V12 et un test avec périodes chevauchantes |
| Tarifs + disponibilités sous le même hôtel | **Corrigé en V12.1** | Un seul onglet dans la fiche de l'établissement |
| Fiche hôtel et réservation style plateforme moderne | **Réécrit en V12.1** | Interface refaite de zéro, fonctions métier conservées |
| Recherche souple ville, pays, hôtel | Présent dans la migration V12 | Dépend de la migration `migration_v12_coherence.sql` ; non testé sur la base |
| Adresse et points forts de l'hôtel | Présents | Champs en gestion, affichage dans les détails |
| Export règlements approuvés seulement | Présent | Filtre `approved` dans `FinancePanel`, tester sur données réelles |
| États réservation / crédit / règlement fournisseur | Partiel | Plusieurs statuts présents ; audit exhaustif des transitions et annulations encore nécessaire |
| FAQ étendue + WhatsApp flottant paramétrable | Présent | `SupportFAQ`, numéro stocké en configuration ; parcours à valider |
| Vouchers avec logo agence | Présent | `VoucherPanel` et Edge Function, rendu PDF réel à contrôler |
| Emails Resend sur événements de comptes et réservations | Préparés, **non activés** | Outbox + Edge Functions dans la V12 ; secrets, domaine et webhooks à configurer/tester |
| Site entièrement FR/EN/AR | **Partiel** | Dictionnaires étendus ; certains anciens écrans et textes dynamiques restent à auditer |
| Responsive téléphone/tablette/ordinateur | CSS présent | Nouvelle V12.1 couvre les 3 formats ; tests navigateur automatisés non aboutis |
| Logo, dégradé bleu, photo voyage | **Corrigés en V12.1** | La validation visuelle sur l'app réelle reste à faire |
| Nom d'organisme agence | **Corrigé en V12.1** | Lit `agencies.name` depuis la base |
| Retrait des mentions techniques dans l'interface | Amélioré | L'interface courante a été nettoyée ; une revue finale des textes d'erreur reste utile |
| Tests réels SQL/Excel/finances/notifications | **Non validés** | À effectuer sur copie de la base avant exploitation commerciale |

**Important :** un contrôle de présence dans le code ne démontre ni l'absence de bug ni une conformité de production.
