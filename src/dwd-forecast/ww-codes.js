const WW_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  4: 'Smoke/haze',
  5: 'Drizzle',
  6: 'Rain',
  7: 'Snow/rain',
  8: 'Showers',
  9: 'Thunderstorm',
  10: 'Mist',
  11: 'Shallow fog',
  12: 'Fog',
  13: 'Freezing fog',
  20: 'Recent drizzle',
  21: 'Recent rain',
  22: 'Recent snow',
  40: 'Fog',
  45: 'Fog',
  48: 'Rime fog',
  50: 'Drizzle, light',
  51: 'Drizzle, light continuous',
  52: 'Drizzle, moderate',
  53: 'Drizzle, moderate continuous',
  54: 'Drizzle, heavy',
  55: 'Drizzle, heavy continuous',
  60: 'Rain, light intermittent',
  61: 'Rain, continuous light',
  62: 'Rain, moderate intermittent',
  63: 'Rain, continuous moderate',
  64: 'Rain, heavy intermittent',
  65: 'Rain, continuous heavy',
  70: 'Snow, light intermittent',
  71: 'Snow, continuous light',
  72: 'Snow, moderate intermittent',
  73: 'Snow, continuous moderate',
  74: 'Snow, heavy intermittent',
  75: 'Snow, continuous heavy',
  80: 'Rain showers, light',
  81: 'Rain showers, moderate',
  82: 'Rain showers, heavy',
  85: 'Snow showers',
  90: 'Thunderstorm, weak',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Severe thunderstorm'
};

function getWeatherDescription(code) {
  if (!Number.isFinite(code)) {
    return '—';
  }
  const c = Math.floor(code);
  return WW_CODES[c] || `Unknown (${c})`;
}

export {
  WW_CODES,
  getWeatherDescription
};
