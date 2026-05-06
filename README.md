# DWD Weather CLI Tools

Two command-line tools for German weather forecasts using only DWD OpenData and OpenStreetMap Nominatim.

- **dwd-forecast** — MOSMIX-based weather forecast (1–10 days)
- **dwd-storm** — ICON-D2 severe weather potential (48h, under development)

## Installation

```bash
npm install
```

## Usage

### dwd-forecast

```bash
# By city name
node src/dwd-forecast/cli.js Berlin

# By coordinates
node src/dwd-forecast/cli.js --lat 48.137 --lon 11.576

# With options
node src/dwd-forecast/cli.js Berlin --days 5 --hours 12 --no-color

# JSON output
node src/dwd-forecast/cli.js Berlin --json | jq '.timeseries[0]'
```

### dwd-storm (experimental)

```bash
node src/dwd-storm/cli.js --lat 51.5 --lon 7.5 --hours 24
```

**Note:** GRIB2 decoding uses templates 0 (simple packing) only. DWD's ICON-D2 data uses advanced compression templates (192, 193, 195, etc.) which require either:
- Native GRIB2 libraries (e.g., eccodes)
- The `wgrib2` command-line tool
- Complete reimplementation of GRIB2 decoding

Currently displays placeholder output for these parameters.

## Architecture

### Shared (`src/shared/`)
- **geocode.js** — OSM Nominatim location lookup
- **haversine.js** — Distance calculations and nearest-station finding
- **station-catalog.js** — MOSMIX station listing (scraped from DWD directory)

### dwd-forecast (`src/dwd-forecast/`)
- **fetch-kmz.js** — Download KMZ from MOSMIX latest endpoint
- **parse-kml.js** — Unzip KMZ, parse KML, extract forecasts
- **ww-codes.js** — WMO weather code (0–99) mappings
- **display.js** — Formatted terminal output with ANSI colors
- **cli.js** — Entry point

### dwd-storm (`src/dwd-storm/`)
- **grib-decode.js** — Pure-JS GRIB2 decoder (templates 0 only, grid type 3.0)
- **fetch-grib.js** — Download and decompress ICON-D2 GRIB2.BZ2 files
- **thresholds.js** — Classifies DBZ, UH, visibility into severity levels
- **display.js** — Formatted output with colors by threat level
- **cli.js** — Entry point

## Data Sources

- **MOSMIX** — `https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/`
  - 5,400+ worldwide forecast points
  - 115 parameters, 4× daily, up to 10-day forecast
  - KMZ/KML format

- **ICON-D2** — `https://opendata.dwd.de/weather/nwp/icon-d2/`
  - High-resolution NWP (2.2 km grid)
  - Germany + surrounding regions
  - 48-hour forecast, 3-hourly updates
  - GRIB2 (BZ2-compressed)

- **Nominatim** — `https://nominatim.openstreetmap.org/`
  - Free geocoding (with User-Agent requirement)
  - No API key needed

## Known Limitations

1. **Station coordinates:** MOSMIX stations currently use placeholder coordinates since DWD's JSON catalog is not accessible. Distance calculations may not reflect actual nearest station until a proper coordinate source is integrated.

2. **GRIB2 templates:** Only simple packing (template 0) is supported in pure JavaScript. DWD's ICON-D2 data uses templates 192, 193, 195, etc., which require external libraries.

3. **ICON-D2 coverage:** Limited to Germany and immediate surroundings (~46–56°N, 5–16°E).

## Future Improvements

- Integrate proper MOSMIX station coordinates (e.g., from NOAA or other source)
- Add wgrib2 as optional fallback for GRIB2 decoding
- Cache decoded GRIB2 values locally
- Add hourly ICON-D2 output option
- Support for other DWD data (CAP warnings, radar, etc.)

## Dependencies

- `unzipper` — ZIP extraction (for KMZ)
- `xml2js` — KML parsing
- `bz2` — GRIB2 decompression
- `minimist` — CLI argument parsing
- (No external weather APIs)

## License

MIT
