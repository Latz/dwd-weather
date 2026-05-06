/**
 * Number formatting and validation utilities
 */

function isValidNumber(value) {
  return Number.isFinite(value);
}

function formatCoords(lat, lon, decimals = 4) {
  return `${lat.toFixed(decimals)}°N ${lon.toFixed(decimals)}°E`;
}

function roundTo(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function clamp(min, max, value) {
  return Math.max(min, Math.min(max, value));
}

export {
  isValidNumber,
  formatCoords,
  roundTo,
  clamp
};
