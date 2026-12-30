# V12.9.7 — Rivage
- Charte pétrole, cuivre, ivoire dans les espaces agence, DMC, admin, connexion, recherche, finance et exports. Logo d'origine inchangé, états d'erreur et de succès distincts. La structure des écrans et le visuel hôtelier existant sont conservés.
- Suggestions de saisie (pays, ville, nationalité, catalogue, partenaires, chambres et pensions). Recherche insensible aux accents et à la casse. Les pays sont issus des codes ISO ; les villes sont une sélection initiale complétée par le catalogue accessible, avec saisie libre hors liste. Libellés de pays FR/EN/AR et alias courants.
- Chambres : sélection multiple, tout sélectionner, publier/masquer après confirmation. Seul is_public est écrit sur les chambres sélectionnées de l'hôtel courant. Tarifs et disponibilités intacts.
- Galeries hôtel et chambre : sélection multiple, glisser-déposer, prévisualisation, validation, retrait avant enregistrement, progression, poursuite en cas d'erreur par fichier, choix de la couverture.
- Images par URL HTTPS directe : récupération, aperçu puis copie dans le stockage Supabase existant. Les sites qui refusent CORS, les pages web, liens non directs ou redirections nécessitent un téléchargement manuel de l'image. N'utiliser que des photos autorisées.
- Lot maximal 12 photos ; JPEG, PNG, WebP ; 20 Mo source, 5 Mo après optimisation et dimension maximale 2048 px. Les images déjà assez petites peuvent être conservées sans recompression.
- Excel : palettes adaptées, noms d'onglets et valeurs inchangés. PDF : couleurs harmonisées, y compris le code de la fonction d'envoi voucher.
- Conservation de la navigation mobile et validations d'import de V12.9.6, y compris tarifs non remboursables et disponibilité/stop sale.
