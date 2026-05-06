/**
 * Compute relative humidity (%) from temperature and dewpoint (both °C).
 * Uses the Magnus approximation, accurate to ±0.35% for typical conditions.
 */
function relativeHumidity(tempC, dewpointC) {
  if (!Number.isFinite(tempC) || !Number.isFinite(dewpointC)) return null;
  // Magnus constants (August-Roche-Magnus)
  const b = 17.625;
  const c = 243.04;
  const gamma = (b * dewpointC) / (c + dewpointC);
  const gammaNorm = (b * tempC) / (c + tempC);
  return Math.round(100 * Math.exp(gamma - gammaNorm));
}

export { relativeHumidity };
