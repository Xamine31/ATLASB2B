# Liste des améliorations NATBEDS V10.1

| Partie | Correction | Vérification locale |
|---|---|---|
| Recherche | Palette marine/orange harmonisée sur les cartes, fiche hôtel, formulaire et récapitulatif | CSS parse OK ; navigateur réel non vérifié |
| Finances agence | Solde cumulé, blocage et crédit dépensé calculés depuis le même historique | Contrôle structurel OK ; Supabase réel non vérifié |
| Centre financier | Filtres agence / DMC / période / statut, rechargement régulier | Contrôle structurel OK |
| Export fournisseur | CSV complet des règlements filtrés, avec lien de téléchargement robuste | Contrôle structurel OK |
| Import Excel | SQL transactionnel qui préserve les tarifs hors plage et refuse les doublons saisonniers | Syntaxe SQL non exécutée sur Postgres réel |
| Export Excel | Historique complet, compteur non tronqué, audit du classeur, promotions saisonnières | Contrôle structurel OK ; ExcelJS non exécuté ici |
| Tableau de bord | Rafraîchissement au retour sur la page / au premier plan | Contrôle syntaxique OK |

Le système reste en mode test, sans vraies opérations bancaires ni connexion RateHawk.
