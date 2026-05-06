import path from 'path';
import os from 'os';
import fetchKMZ from './fetch-kmz.js';
import parseKML from './parse-kml.js';
import { ensureCacheDir, isCacheValid, readCache, writeCache } from '../shared/cache.js';

const CACHE_DIR = path.join(os.homedir(), '.cache', 'dwd-weather');
const FORECAST_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours — MOSMIX updates 4× daily

/**
 * Revive ISO-string timestamps back to Date objects after JSON.parse.
 * Called on the raw array read from disk.
 */
function reviveTimeseries(timeseries) {
  return timeseries.map(pt => ({ ...pt, time: new Date(pt.time) }));
}

/**
 * Fetch and parse the MOSMIX forecast for a station, using a 6-hour disk cache.
 * Returns { timeseries } — same shape as parseKML().
 */
async function getForecast(stationId) {
  ensureCacheDir(CACHE_DIR);

  const cacheFile = path.join(CACHE_DIR, `forecast-${stationId}.json`);

  if (isCacheValid(cacheFile, FORECAST_CACHE_TTL_MS)) {
    const cached = readCache(cacheFile);
    if (cached && Array.isArray(cached)) {
      return { timeseries: reviveTimeseries(cached) };
    }
  }

  const kmzBuffer = await fetchKMZ(stationId);
  const { timeseries } = await parseKML(kmzBuffer);

  // Serialise: Date objects become ISO strings via JSON.stringify automatically
  writeCache(cacheFile, timeseries);

  return { timeseries };
}

export { getForecast };
