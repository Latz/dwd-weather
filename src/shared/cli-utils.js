/**
 * Shared CLI utilities for geolocation argument parsing
 */

import geocode from './geocode.js';

/**
 * Parse geolocation from CLI arguments (--lat/--lon or location name)
 * Returns {lat, lon, displayName} or exits on error
 */
async function parseGeoArgs(argv) {
  let lat, lon, displayName;

  if (argv.lat !== undefined && argv.lon !== undefined) {
    lat = parseFloat(argv.lat);
    lon = parseFloat(argv.lon);
    displayName = `${lat.toFixed(2)}°N ${lon.toFixed(2)}°E`;

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      console.error('Error: Invalid latitude/longitude');
      process.exit(1);
    }
  } else if (argv._[0]) {
    const location = argv._[0];
    console.error(`Geocoding "${location}"...`);
    try {
      const result = await geocode(location);
      lat = result.lat;
      lon = result.lon;
      displayName = result.displayName;
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
  } else {
    console.error('Error: Provide a location name or --lat/--lon coordinates');
    process.exit(1);
  }

  return { lat, lon, displayName };
}

export {
  parseGeoArgs
};
