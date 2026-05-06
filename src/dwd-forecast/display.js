import { getWeatherDescription } from './ww-codes.js';
import { getColors } from '../shared/colors.js';
import { relativeHumidity } from '../shared/humidity.js';
import { sunriseSunset } from '../shared/solar.js';

function displayForecast(forecast, options = {}) {
  const { noColor = false, hours = 24, days = 7 } = options;

  const c = getColors(noColor);
  const cyan = c.cyan;
  const reset = c.reset;
  const bold = c.bold;

  const lines = [];

  lines.push(`${bold}${cyan}Location:${reset} ${forecast.location.displayName}`);
  lines.push(`  Coordinates: ${forecast.location.lat.toFixed(4)}°N ${forecast.location.lon.toFixed(4)}°E`);
  lines.push(`${bold}${cyan}Nearest MOSMIX station:${reset} ${forecast.station.name} (${forecast.station.id}) — ${forecast.station.dist.toFixed(1)} km`);
  lines.push('');

  const now = Date.now();
  let currentIdx = 0;
  let minDiff = Math.abs(forecast.timeseries[0].time.getTime() - now);

  for (let i = 1; i < forecast.timeseries.length; i++) {
    const diff = Math.abs(forecast.timeseries[i].time.getTime() - now);
    if (diff < minDiff) {
      minDiff = diff;
      currentIdx = i;
    }
  }

  // DWD sometimes leaves the current timestep empty — advance to first point with data
  while (currentIdx < forecast.timeseries.length - 1 &&
         !Number.isFinite(forecast.timeseries[currentIdx].temp)) {
    currentIdx++;
  }

  const current = forecast.timeseries[currentIdx];
  lines.push(`${bold}${cyan}CURRENT CONDITIONS${reset}  (${formatTime(current.time)})`);
  const humidity = relativeHumidity(current.temp, current.dewpoint);
  lines.push(`  Temperature:    ${formatTemp(current.temp)}°C  (Dew point: ${formatTemp(current.dewpoint)}°C, Humidity: ${humidity !== null ? humidity + '%' : '—'})`);
  lines.push(`  Weather:        ${getWeatherDescription(current.weatherCode)}`);
  const windDirLabel = degreesToCompass(current.windDir);
  lines.push(`  Wind:           ${windDirLabel} ${formatWind(current.windSpeed)} km/h (gusts ${formatWind(current.windGust)} km/h)`);
  lines.push(`  Cloud cover:    ${formatPercent(current.cloudCover)}`);
  lines.push(`  Visibility:     ${formatDistance(current.visibility)}`);
  lines.push(`  Pressure:       ${formatPressure(current.pressure)} hPa`);
  lines.push('');

  const { sunrise, sunset } = sunriseSunset(forecast.location.lat, forecast.location.lon, current.time);
  if (sunrise && sunset) {
    lines.push(`  Sunrise: ${formatTime(sunrise)}  Sunset: ${formatTime(sunset)}`);
    lines.push('');
  }

  const hourlyEnd = Math.min(currentIdx + hours, forecast.timeseries.length);
  lines.push(`${bold}${cyan}HOURLY FORECAST${reset} — next ${hours} hours`);
  lines.push(`${'Time'.padEnd(10)} ${'Temp'.padEnd(8)} ${'Rain'.padEnd(8)} ${'Dir'.padEnd(6)} ${'Wind'.padEnd(14)} ${'Cloud'.padEnd(8)} Weather`);
  lines.push('─'.repeat(80));

  for (let i = currentIdx; i < hourlyEnd; i++) {
    const pt = forecast.timeseries[i];
    const timeStr = formatTime(pt.time).padEnd(10);
    const tempStr = formatTemp(pt.temp).padEnd(8);
    const rainStr = formatRain(pt.precipitation).padEnd(8);
    const dirStr = degreesToCompass(pt.windDir).padEnd(6);
    const windStr = `${formatWind(pt.windSpeed)}(${formatWind(pt.windGust)})`.padEnd(14);
    const cloudStr = formatPercent(pt.cloudCover).padEnd(8);
    const weatherStr = getWeatherDescription(pt.weatherCode);

    lines.push(`${timeStr} ${tempStr} ${rainStr} ${dirStr} ${windStr} ${cloudStr} ${weatherStr}`);
  }
  lines.push('');

  lines.push(`${bold}${cyan}DAILY SUMMARY${reset}`);
  const dailySummaries = computeDailySummaries(forecast.timeseries);
  const dailyEnd = Math.min(days, dailySummaries.length);

  lines.push(`${'Date'.padEnd(14)} ${'Min'.padEnd(8)} ${'Max'.padEnd(8)} ${'Rain'.padEnd(8)} ${'Wind'.padEnd(8)} Weather`);
  lines.push('─'.repeat(80));

  for (let i = 0; i < dailyEnd; i++) {
    const day = dailySummaries[i];
    const dateStr = day.dateStr.padEnd(14);
    const minStr = formatTemp(day.minTemp).padEnd(8);
    const maxStr = formatTemp(day.maxTemp).padEnd(8);
    const rainStr = formatRain(day.totalRain).padEnd(8);
    const windStr = formatWind(day.maxWind).padEnd(8);
    const weatherStr = getWeatherDescription(day.dominantWeather);

    lines.push(`${dateStr} ${minStr} ${maxStr} ${rainStr} ${windStr} ${weatherStr}`);
  }
  lines.push('');

  return lines.join('\n');
}

function formatTime(date) {
  if (!date) return '—';
  const h = String(date.getUTCHours()).padStart(2, '0');
  const m = String(date.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}Z`;
}

function formatTemp(celsius) {
  if (!Number.isFinite(celsius)) return '—';
  return celsius.toFixed(1);
}

function formatWind(kmh) {
  if (!Number.isFinite(kmh)) return '—';
  return Math.round(kmh).toString();
}

function formatPercent(percent) {
  if (!Number.isFinite(percent)) return '—';
  return Math.round(percent).toString() + '%';
}

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—';
  if (meters >= 10000) return (meters / 1000).toFixed(0) + ' km';
  return Math.round(meters / 100) * 100 + ' m';
}

function formatRain(mm) {
  if (!Number.isFinite(mm)) return '—';
  if (mm < 0.1) return '0.0';
  return mm.toFixed(1);
}

function formatPressure(hpa) {
  if (!Number.isFinite(hpa)) return '—';
  return hpa.toFixed(1);
}

function computeDailySummaries(timeseries) {
  const dayGroups = {};

  for (const point of timeseries) {
    const dateKey = point.time.toISOString().split('T')[0];
    if (!dayGroups[dateKey]) {
      dayGroups[dateKey] = [];
    }
    dayGroups[dateKey].push(point);
  }

  const summaries = [];
  for (const [dateKey, points] of Object.entries(dayGroups).sort()) {
    const temps = points.map(p => p.temp).filter(Number.isFinite);
    const precips = points.map(p => p.precipitation).filter(Number.isFinite);
    const winds = points.map(p => p.windSpeed).filter(Number.isFinite);
    const codes = points.map(p => p.weatherCode).filter(Number.isFinite);

    // Find min/max without spread operator to avoid array allocation
    let minTemp = null, maxTemp = null, maxWind = null;
    if (temps.length > 0) {
      minTemp = temps[0];
      maxTemp = temps[0];
      for (let i = 1; i < temps.length; i++) {
        if (temps[i] < minTemp) minTemp = temps[i];
        if (temps[i] > maxTemp) maxTemp = temps[i];
      }
    }
    if (winds.length > 0) {
      maxWind = winds[0];
      for (let i = 1; i < winds.length; i++) {
        if (winds[i] > maxWind) maxWind = winds[i];
      }
    }

    summaries.push({
      dateStr: formatDateKey(dateKey),
      minTemp,
      maxTemp,
      totalRain: precips.reduce((a, b) => a + b, 0),
      maxWind,
      dominantWeather: codes.length > 0 ? Math.round(codes[Math.floor(codes.length / 2)]) : null
    });
  }

  return summaries;
}

function formatDateKey(dateKey) {
  const date = new Date(dateKey + 'T00:00:00Z');
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const day = days[date.getUTCDay()];
  const month = String(date.getUTCDate()).padStart(2, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day} ${month}/${m}`;
}

function degreesToCompass(deg) {
  if (!Number.isFinite(deg)) return '—';
  const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

export default displayForecast;
