import { USER_AGENT } from './config.js';
import { readCache, writeCache } from './cache.js';
import os from 'os';
import path from 'path';

const CACHE_DIR = path.join(os.homedir(), '.cache', 'dwd-weather');
const GEOCODE_CACHE_FILE = path.join(CACHE_DIR, 'geocode.json');
const GEOCODE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;  // 30 days

/**
 * Geocode a location name using OpenStreetMap Nominatim.
 * Respects rate limits: 1 second delay between requests.
 * Returns {lat, lon, displayName}
 */
async function geocode(locationName) {
  if (!locationName || typeof locationName !== 'string') {
    throw new Error('Location name must be a non-empty string');
  }

  const cacheKey = locationName.toLowerCase().trim();
  const cached = readCache(GEOCODE_CACHE_FILE) || {};

  if (cached[cacheKey] && cached[cacheKey].cachedAt) {
    const age = Date.now() - cached[cacheKey].cachedAt;
    if (age < GEOCODE_CACHE_TTL_MS) {
      const { lat, lon, displayName } = cached[cacheKey];
      return { lat, lon, displayName };
    }
  }

  // Retry with exponential backoff for rate limiting
  let delay = 2000;  // Start with 2 second delay
  let lastError;

  for (let attempt = 0; attempt < 3; attempt++) {
    // Wait before each attempt to respect rate limit
    await new Promise(resolve => setTimeout(resolve, delay));

    const url = 'https://nominatim.openstreetmap.org/search?' +
                `q=${encodeURIComponent(locationName)}&format=json&limit=1`;

    // Nominatim ToS requires User-Agent header
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT
      }
    });

    if (response.status === 429) {
      lastError = new Error(`Rate limited (attempt ${attempt + 1}/3). Retrying...`);
      delay *= 2;  // Double the delay for next attempt
      continue;
    }

    if (!response.ok) {
      throw new Error(`Nominatim request failed: ${response.status} ${response.statusText}`);
    }

    const results = await response.json();

    if (!results || results.length === 0) {
      throw new Error(`Location not found: "${locationName}". Try a more specific name.`);
    }

    const result = results[0];
    const geocoded = {
      lat: parseFloat(result.lat),
      lon: parseFloat(result.lon),
      displayName: result.display_name
    };

    // Cache the result with a timestamp for per-entry TTL
    cached[cacheKey] = { ...geocoded, cachedAt: Date.now() };
    writeCache(GEOCODE_CACHE_FILE, cached);

    return geocoded;
  }

  // All retries exhausted
  throw lastError || new Error('Nominatim rate limit exceeded. Please try again later.');
}

export default geocode;
