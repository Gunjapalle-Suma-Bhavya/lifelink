function extractLngLat(loc) {
  if (!loc) return null;
  if (Array.isArray(loc.coordinates) && loc.coordinates.length === 2) {
    return { lng: Number(loc.coordinates[0]), lat: Number(loc.coordinates[1]) };
  }
  if (typeof loc.lat === 'number' && typeof loc.lng === 'number') {
    return { lng: loc.lng, lat: loc.lat };
  }
  return null;
}

function calculateDistanceKm(loc1, loc2) {
  const p1 = extractLngLat(loc1);
  const p2 = extractLngLat(loc2);
  if (!p1 || !p2) return null;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(p2.lat - p1.lat);
  const dLng = toRad(p2.lng - p1.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(p1.lat)) *
      Math.cos(toRad(p2.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

function isValidLngLat(lng, lat) {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

function toGeoPoint(input, fallback = [77.5946, 12.9716]) {
  if (input?.type === 'Point' && Array.isArray(input.coordinates) && input.coordinates.length === 2) {
    const lng = Number(input.coordinates[0]);
    const lat = Number(input.coordinates[1]);
    if (isValidLngLat(lng, lat)) {
      return { type: 'Point', coordinates: [lng, lat] };
    }
  }
  if (input?.lng !== undefined && input?.lat !== undefined && input?.lng !== '' && input?.lat !== '') {
    const lng = Number(input.lng);
    const lat = Number(input.lat);
    if (isValidLngLat(lng, lat)) {
      return { type: 'Point', coordinates: [lng, lat] };
    }
  }
  return { type: 'Point', coordinates: fallback };
}

function maskContactNumber(phone) {
  if (!phone) return 'Protected';
  const clean = String(phone).trim();
  if (clean.length <= 4) return '••••';
  return `${clean.slice(0, 6)} •••• ${clean.slice(-2)}`;
}

module.exports = { calculateDistanceKm, toGeoPoint, maskContactNumber };
