// Modèle d'affichage fournisseur indépendant de l'origine de l'offre.
// Aucun appel réseau ni identifiant fournisseur sensible dans le navigateur.
const amount = value => Number.isFinite(Number(value)) ? Number(value) : null;

export function normalizedHotelCard(input, source='local') {
  const data = input || {};
  return {
    ...data,
    hotel_id: String(data.hotel_id || data.id || ''),
    hotel_name: String(data.hotel_name || data.name || ''),
    city: String(data.city || ''),
    country: String(data.country || ''),
    stars: Number(data.stars || 0),
    description: String(data.description || ''),
    cover_url: data.cover_url || data.image_url || null,
    from_price: amount(data.from_price ?? data.starting_price),
    source_type: source,
    // Les données de disponibilité doivent être vérifiées côté serveur avant réservation.
    availability_state: data.availability_state || 'request',
    cancellation_policy: data.cancellation_policy || null,
    meal_plan: data.meal_plan || null,
  };
}

// Ce contrat est destiné à une réponse *déjà validée et normalisée* par
// une Edge Function serveur, et non au JSON brut de l'API RateHawk.
export function normalizedSupplierHotel(serverModel) {
  if (!serverModel?.hotel_id || !serverModel?.supplier_hotel_id) {
    throw new Error('Résultat fournisseur invalide');
  }
  return normalizedHotelCard(serverModel, 'ratehawk');
}
