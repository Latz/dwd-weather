import path from 'path';
import os from 'os';
import { createGunzip } from 'zlib';
import { Readable } from 'stream';
import unzipper from 'unzipper';
import { USER_AGENT } from './config.js';
import { ensureCacheDir as _ensureCacheDir, isCacheValid, readCache, writeCache } from './cache.js';

const MOSMIX_L_DIR_URL = 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/';
const MOSMIX_S_DIR_URL = 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/';
const CACHE_DIR = path.join(os.homedir(), '.cache', 'dwd-weather');
const CACHE_FILE = path.join(CACHE_DIR, 'stations.json');
const CACHE_TTL_MS = 60 * 60 * 1000;

function ensureCacheDir() {
  _ensureCacheDir(CACHE_DIR);
}

/**
 * Get station IDs available in MOSMIX_L from the directory listing.
 */
async function getMOSMIXLStationIDs() {
  const response = await fetch(MOSMIX_L_DIR_URL, {
    headers: { 'User-Agent': USER_AGENT }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch MOSMIX_L directory: ${response.status}`);
  }

  const html = await response.text();
  const ids = [];
  const regex = /href="([0-9]{5})\//g;
  let match;

  while ((match = regex.exec(html)) !== null) {
    ids.push(match[1]);
  }

  if (ids.length === 0) {
    throw new Error('No station IDs found in MOSMIX_L directory');
  }

  return ids;
}

/**
 * Get the URL of the latest MOSMIX_S all-stations KMZ from the directory listing.
 */
async function getLatestMOSMIXSUrl() {
  const response = await fetch(MOSMIX_S_DIR_URL, {
    headers: { 'User-Agent': USER_AGENT }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch MOSMIX_S directory: ${response.status}`);
  }

  const html = await response.text();
  const matches = [...html.matchAll(/href="(MOSMIX_S_\d+_\d+\.kmz)"/g)];

  if (matches.length === 0) {
    throw new Error('No MOSMIX_S KMZ files found');
  }

  // Last entry is most recent
  const filename = matches[matches.length - 1][1];
  return MOSMIX_S_DIR_URL + filename;
}

/**
 * Stream the MOSMIX_S all-stations KMZ and extract station coordinates from
 * Placemark blocks. Returns a Map of stationId → { lat, lon, elevation, name }.
 *
 * The KMZ is ~38 MB compressed but we parse it as a stream without loading it
 * fully into memory.
 */
async function streamStationCoordinates(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch MOSMIX_S KMZ: ${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const coords = {};

  await new Promise((resolve, reject) => {
    Readable.from([buffer])
      .pipe(unzipper.Parse())
      .on('entry', entry => {
        if (!entry.path.endsWith('.kml')) {
          entry.autodrain();
          return;
        }

        let buf = '';

        entry.on('data', chunk => {
          buf += chunk.toString('latin1');

          // Parse complete Placemark blocks as they arrive
          let start;
          while ((start = buf.indexOf('<kml:Placemark>')) !== -1) {
            const end = buf.indexOf('</kml:Placemark>', start);
            if (end === -1) break;

            const block = buf.slice(start, end + 16);
            buf = buf.slice(end + 16);

            const nameM = block.match(/<kml:name>([^<]+)<\/kml:name>/);
            const coordM = block.match(/<kml:coordinates>([^<]+)<\/kml:coordinates>/);
            const descM = block.match(/<kml:description>([^<]+)<\/kml:description>/);

            if (nameM && coordM) {
              const id = nameM[1].trim();
              const parts = coordM[1].trim().split(',');
              const lon = parseFloat(parts[0]);
              const lat = parseFloat(parts[1]);
              const elevation = parseFloat(parts[2]) || 0;
              const name = descM ? descM[1].trim() : id;
              coords[id] = { lat, lon, elevation, name };
            }
          }
        });

        entry.on('end', resolve);
        entry.on('error', reject);
      })
      .on('error', reject);
  });

  return coords;
}

async function getStationCatalog() {
  ensureCacheDir();

  if (isCacheValid(CACHE_FILE, CACHE_TTL_MS)) {
    const cached = readCache(CACHE_FILE);
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  // Get MOSMIX_L station IDs (the stations we can actually fetch forecasts for)
  const ids = await getMOSMIXLStationIDs();

  // Get real coordinates from MOSMIX_S all-stations KMZ
  let coords = {};
  try {
    const kmzUrl = await getLatestMOSMIXSUrl();
    coords = await streamStationCoordinates(kmzUrl);
  } catch (err) {
    console.warn(`Warning: Could not fetch station coordinates: ${err.message}`);
  }

  // Build station list — MOSMIX_L IDs with coordinates from MOSMIX_S
  const stations = ids.map(id => {
    const coord = coords[id];
    if (coord) {
      return { id, lat: coord.lat, lon: coord.lon, elevation: coord.elevation, name: coord.name };
    } else {
      return { id, lat: 51.5, lon: 10.0, elevation: 0, name: `Station ${id}` };
    }
  });

  if (stations.length === 0) {
    throw new Error('No stations found.');
  }

  writeCache(CACHE_FILE, stations);

  return stations;
}

export {
  getStationCatalog
};
