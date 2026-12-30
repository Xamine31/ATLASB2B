# NATSTAY V13.1 — Audit graphique et ergonomique

**Périmètre :** revue des styles et composants de la V13.0 conservés, fiche hôtel agence, formulaire Admin/DMC, nouvelles commandes carte, navigation et principaux écrans des trois rôles.

## Corrections apportées
| Zone | Contrôle effectué / correction |
|---|---|
| Fiche hôtel | La carte est un cadre séparé juste sous « Votre séjour », à largeur identique ; descriptions et points forts restent dans « À propos de l'établissement ». |
| Petits écrans | La fiche passe en une colonne à 1024 px ; carte fluide et boutons sur toute la largeur sur petit écran ; libellés longs autorisés à revenir à la ligne. |
| Formulaire établissement | Bloc facultatif pleine largeur après l'adresse, instructions, état de validité, aperçu et retrait. Champs et actions sont désactivés pour l'édition non autorisée ; aperçu et lecture restent possibles. |
| Accessibilité | Libellés de champs, titre d'iframe, focus visible, retour d'erreur, liens externes sécurisés, boutons tactiles. |
| Recherche et voyageurs | Largeurs minimales, grilles et inputs contraints ; tailles de champs mobiles 16 px. |
| Tarifs, promotions et finance | Conservation du thème et des règles V13, largeur des champs promotions et disposition en une colonne sur petit écran. |
| Sidebar et devise | Pas de modification de la navigation existante ; petits textes et retours de ligne de la devise harmonisés. |
| Logo et couleurs | Assets NATSTAY existants conservés, bleu pétrole, cuivre, fonds crème ; pas de nouveau visuel stock. |
| Traductions | Les nouveaux libellés et aides ont une correspondance FR/EN/AR. Les traductions historiques ne sont pas déclarées exhaustives. |
| Sécurité carte | Le HTML fourni n'est jamais exécuté : extraction de l'URL HTTPS Google Maps spécifique, contrôle de format, contrainte SQL, rejet des sources non autorisées. |

## Vérifications réellement effectuées
- Tests automatiques de toutes les suites du workflow GitHub V12.9.10, V13.0 et V13.1 (voir journal QA_V13_1.log).
- Analyse syntaxique des 10 feuilles CSS, vérification des règles de placement et de responsive, nouveaux libellés.
- Rendu statique React des composants réels : iframe avec URL valide, absence d'iframe si non renseignée/invalide, liens adresse et ville, état de validité du champ, champ désactivé.
- Vérification du ZIP, compilation Vite et chemin GitHub Pages, sans clé Google.
- Correction de la signature historique submit_booking_v13 dans le fichier audit V13.0 embarqué.

## Limites de vérification — à lire
Le rendu interactif écran par écran n'a **pas** pu être réalisé : le lanceur Chromium local est présent mais son exécutable est absent, et le navigateur distant ne peut pas accéder au serveur local (connexion refusée). Les mesures de dépassement, les captures de bureau/mobile, les contrôles tactiles et le rendu réel de Google Maps restent donc non vérifiés. Les vérifications statiques et le rendu HTML React ne remplacent pas une inspection visuelle. Aucun test de production ou accès à des comptes réels n'a été exécuté. La migration SQL n'a pas été exécutée dans une instance Postgres réelle dans cet environnement.

## Checklist finale pour recette visuelle
| Écran | Bureau | Mobile | Points de contrôle |
|---|---|---|---|
| Connexion | ☐ | ☐ | Logo, visibilité mot de passe, centrage |
| Tableau de bord (3 rôles) | ☐ | ☐ | Cartes d'indicateurs, navigation, devise |
| Recherche hôtel | ☐ | ☐ | Dates, voyageurs, filtres, suggestions |
| Fiche hôtel agence | ☐ | ☐ | Galerie, carte sous séjour, adresse/ville et absence d'overflow |
| Réservation | ☐ | ☐ | Chambres, pensions, promo, récapitulatif, crédit |
| Gestion hôtels Admin/DMC | ☐ | ☐ | Code valide/invalide, aperçu, suppression, lecture seule |
| Chambres et galerie | ☐ | ☐ | Sélection groupée, photos |
| Tarifs et disponibilité | ☐ | ☐ | Tableau, formulaire, import Excel |
| Promotions | ☐ | ☐ | Champs, règles, sélecteurs |
| Finance / réservations / compte | ☐ | ☐ | Tables, PDF, devises, boutons et statut |
| FAQ / conditions de vente | ☐ | ☐ | Lisibilité, défilement, langue |
| Navigation | ☐ | ☐ | Déconnexion accessible, portrait et paysage |

Le fichier optionnel qa/visual-v13-1.mjs prépare une recette de navigation avec données fictives et un serveur local ; il exige Playwright/Chromium sur une machine de recette. Ne pas l'utiliser contre la production. La carte tierce y est simulée : vérifier séparément une vraie carte Google intégrée.
