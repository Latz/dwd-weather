import { USER_AGENT } from '../shared/config.js';

async function fetchKMZ(stationId) {
  if (!stationId) {
    throw new Error('Station ID is required');
  }

  const url = `https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/${stationId}/kml/MOSMIX_L_LATEST_${stationId}.kmz`;

  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT
    }
  });

  if (response.status === 404) {
    throw new Error(`Station ${stationId} has no MOSMIX data available`);
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch KMZ: ${response.status} ${response.statusText}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

export default fetchKMZ;
