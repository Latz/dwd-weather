#!/usr/bin/env node

import minimist from 'minimist';
import { parseGeoArgs } from '../shared/cli-utils.js';
import { findNearest } from '../shared/haversine.js';
import { getStationCatalog } from '../shared/station-catalog.js';
import { getForecast } from './forecast-cache.js';
import displayForecast from './display.js';
import { createSpinner } from '../shared/spinner.js';

const argv = minimist(process.argv.slice(2), {
  string: ['lat', 'lon', 'station'],
  number: ['hours', 'days'],
  boolean: ['json', 'color', 'help'],
  default: { hours: 24, days: 7, color: true }
});
// minimist turns --no-color into { color: false }; normalise to a noColor flag
const noColor = argv.color === false;

async function main() {
  try {
    if (argv.help) {
      console.log(`
dwd-forecast — MOSMIX weather forecast for Germany and worldwide

Usage:
  dwd-forecast [location]
  dwd-forecast --lat <deg> --lon <deg>

Arguments:
  location          City or place name

Options:
  --lat <deg>       Latitude
  --lon <deg>       Longitude
  --hours <n>       Hours of hourly forecast (default: 24)
  --days <n>        Days of daily summary (default: 7)
  --station <id>    Force specific MOSMIX station ID
  --json            Output as JSON
  --no-color        Disable ANSI colors
  --help            Show this help

Examples:
  dwd-forecast Berlin
  dwd-forecast "Frankfurt am Main"
  dwd-forecast --lat 48.137 --lon 11.576
      `);
      process.exit(0);
    }

    const { lat, lon, displayName } = await parseGeoArgs(argv);

    const catalogSpinner = createSpinner('Loading station catalog...');
    catalogSpinner.start();
    let stations;
    try {
      stations = await getStationCatalog();
      catalogSpinner.succeed(`Station catalog loaded (${stations.length} stations)`);
    } catch (err) {
      catalogSpinner.fail(`Failed to load station catalog: ${err.message}`);
      process.exit(1);
    }

    let nearestStation;
    if (argv.station) {
      nearestStation = stations.find(s => s.id === argv.station);
      if (!nearestStation) {
        console.error(`Error: Station ID "${argv.station}" not found. Use dwd-forecast without --station to auto-select.`);
        process.exit(1);
      }
    } else {
      nearestStation = findNearest(lat, lon, stations);
    }

    const fetchSpinner = createSpinner(`Fetching forecast for ${nearestStation.name} (${nearestStation.id}, ${nearestStation.dist.toFixed(1)} km away)...`);
    fetchSpinner.start();
    let timeseries;
    try {
      const { timeseries: ts } = await getForecast(nearestStation.id);
      timeseries = ts;
      fetchSpinner.succeed(`Forecast ready — ${nearestStation.name} (${nearestStation.dist.toFixed(1)} km)`);
    } catch (err) {
      fetchSpinner.fail(`Failed to fetch forecast: ${err.message}`);
      process.exit(1);
    }

    if (timeseries.length === 0) {
      console.error('Error: No forecast data found in response. The station may be temporarily unavailable.');
      process.exit(1);
    }

    const forecast = {
      location: { lat, lon, displayName },
      station: nearestStation,
      timeseries
    };

    if (argv.json) {
      console.log(JSON.stringify(forecast, null, 2));
    } else {
      const output = displayForecast(forecast, {
        noColor,
        hours: argv.hours,
        days: argv.days
      });
      console.log(output);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
