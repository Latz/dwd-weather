/**
 * Calculate great-circle distance between two points on Earth.
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Find the nearest point from a list of points.
 */
function findNearest(targetLat, targetLon, points) {
  if (!points || points.length === 0) {
    throw new Error('Points array must not be empty');
  }

  let best = { dist: Infinity };

  for (const point of points) {
    const dist = haversineKm(targetLat, targetLon, point.lat, point.lon);
    if (dist < best.dist) {
      best = { ...point, dist };
    }
  }

  if (!isFinite(best.dist)) {
    throw new Error('Failed to calculate nearest point');
  }

  return best;
}

export {
  haversineKm,
  findNearest
};
