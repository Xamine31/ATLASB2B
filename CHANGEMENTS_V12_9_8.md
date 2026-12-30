# V12.9.8 — Rivage
- L'écran Rechercher un hôtel de l'agence utilise toute la largeur de la zone disponible, comme le tableau de bord. Bandeau, barre de recherche et résultats alignés ; sur grand écran, photos plus larges, disposition à trois colonnes et tarif avec bouton à droite. Les autres pages et le détail/réservation gardent leur structure.
- Mobile : menu latéral avec en-tête fixe, zone de navigation défilante et pied indépendant avec Déconnexion toujours visible. Le pied tient compte de la zone système du téléphone ; la hauteur du menu suit la fenêtre visible (100dvh avec repli 100vh).
- Bouton de déconnexion dans l'en-tête de page conservé. Même action authentifiée pour les trois points de sortie (ordinateur, menu mobile, en-tête mobile). Menu refermable via X, arrière-plan ou Échap.
- Paysage compact pris en charge ; menu mobile dans ce cas pour les écrans jusqu'à 1100 px de largeur et 500 px de hauteur.
- Le logo, la charte Rivage, le catalogue, les imports Excel/images et les fonctionnalités V12.9.7 sont conservés sans changement. Aucune migration SQL et aucun changement des fonctions Supabase.
