/**
 * Calculate sunrise and sunset UTC times for a given date and location.
 * Uses the NOAA solar calculation algorithm (accurate to ±1 min for latitudes < 72°).
 * Returns { sunrise: Date, sunset: Date } or { sunrise: null, sunset: null } for polar day/night.
 */
function sunriseSunset(lat, lon, date) {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  // Julian day
  const JD = date.getTime() / 86400000 + 2440587.5;
  const n = JD - 2451545.0;

  // Mean longitude and anomaly (degrees)
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = (357.528 + 0.9856003 * n) % 360;

  // Ecliptic longitude
  const lambda = L + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad);

  // Obliquity of ecliptic
  const epsilon = 23.439 - 0.0000004 * n;

  // Right ascension and declination
  const sinDec = Math.sin(epsilon * rad) * Math.sin(lambda * rad);
  const dec = Math.asin(sinDec) * deg;

  // Hour angle for sunrise/sunset (solar zenith = 90.833°)
  const cosH = (Math.cos(90.833 * rad) - Math.sin(lat * rad) * Math.sin(dec * rad))
             / (Math.cos(lat * rad) * Math.cos(dec * rad));

  if (cosH > 1) return { sunrise: null, sunset: null };  // polar night
  if (cosH < -1) return { sunrise: null, sunset: null }; // polar day

  const H = Math.acos(cosH) * deg;

  // Equation of time (minutes)
  const RA = (Math.atan2(Math.cos(epsilon * rad) * Math.sin(lambda * rad), Math.cos(lambda * rad)) * deg + 360) % 360;
  const EqT = 4 * (L - RA);

  // Solar noon (minutes from midnight UTC)
  const solarNoon = 720 - 4 * lon - EqT;

  const sunriseMin = solarNoon - 4 * H;
  const sunsetMin  = solarNoon + 4 * H;

  const base = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

  return {
    sunrise: new Date(base.getTime() + sunriseMin * 60000),
    sunset:  new Date(base.getTime() + sunsetMin  * 60000)
  };
}

export { sunriseSunset };
