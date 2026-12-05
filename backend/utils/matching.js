const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function hasCoordinates(entity) {
  return (
    entity &&
    typeof entity.latitude === 'number' &&
    Number.isFinite(entity.latitude) &&
    typeof entity.longitude === 'number' &&
    Number.isFinite(entity.longitude)
  );
}

/**
 * Compute Haversine distance in kilometres, rounded to 2 decimal places.
 * Returns null if either entity lacks coordinates.
 */
function computeDistanceKm(fromEntity, toEntity) {
  if (!hasCoordinates(fromEntity) || !hasCoordinates(toEntity)) {
    return null;
  }

  const dLat = toRadians(toEntity.latitude - fromEntity.latitude);
  const dLon = toRadians(toEntity.longitude - fromEntity.longitude);
  const lat1 = toRadians(fromEntity.latitude);
  const lat2 = toRadians(toEntity.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Fallback text-location similarity score when coordinates are unavailable.
 */
function textLocationScore(canteenLocation, centreLocation) {
  if (!canteenLocation || !centreLocation) return 0;
  const normA = String(canteenLocation).toLowerCase();
  const normB = String(centreLocation).toLowerCase();
  if (normA === normB) return 2;

  const tokensA = normA
    .split(/[\s,.-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);
  const tokensB = new Set(
    normB
      .split(/[\s,.-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3)
  );

  for (const token of tokensA) {
    if (tokensB.has(token)) return 1;
  }
  return 0;
}

/**
 * Rank candidate distribution centres by Haversine distance (nearest first),
 * falling back to text-location match when coordinates are missing, and
 * breaking ties by highest available capacity.
 */
function rankCentres(canteen, centres) {
  const enriched = centres.map((centre) => ({
    ...centre,
    distance_km: computeDistanceKm(canteen, centre),
    _textScore: textLocationScore(canteen?.location, centre.location),
  }));

  enriched.sort((a, b) => {
    const aHasDist = a.distance_km !== null;
    const bHasDist = b.distance_km !== null;

    if (aHasDist && bHasDist) {
      if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
    } else if (aHasDist !== bHasDist) {
      return aHasDist ? -1 : 1;
    } else if (a._textScore !== b._textScore) {
      return b._textScore - a._textScore;
    }

    if (b.capacity !== a.capacity) return b.capacity - a.capacity;
    return a.centre_id - b.centre_id;
  });

  return enriched.map(({ _textScore, ...rest }) => rest);
}

function matchBestCentre(canteen, candidateCentres) {
  const ranked = rankCentres(canteen, candidateCentres);
  return ranked.length > 0 ? ranked[0] : null;
}

module.exports = {
  computeDistanceKm,
  rankCentres,
  matchBestCentre,
};
