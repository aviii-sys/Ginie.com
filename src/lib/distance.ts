/**
 * Haversine formula to calculate distance between two lat/lng points in km
 */
export function getDistanceKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Calculate credit adjustment based on distance
 * Base credits stay the same for 0-10km, then increase for farther distances
 */
export function adjustCreditsForDistance(baseCredits: number, distanceKm: number): number {
  if (distanceKm <= 10) return baseCredits;
  if (distanceKm <= 20) return baseCredits + Math.ceil(baseCredits * 0.2);
  if (distanceKm <= 30) return baseCredits + Math.ceil(baseCredits * 0.4);
  return baseCredits + Math.ceil(baseCredits * 0.6);
}

/**
 * Physical vs online category detection
 */
const ONLINE_CATEGORIES = [
  "Professional Guidance",
  "Online Services",
];

export function isOnlineCategory(category: string): boolean {
  return ONLINE_CATEGORIES.some(c => category.startsWith(c));
}

/**
 * Get distance label
 */
export function getDistanceLabel(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)}m`;
  return `${km.toFixed(1)} km`;
}
