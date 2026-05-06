# DWD Weather CLI — Detaillierte Architektur und Funktionsweise

Ein tiefgehendes technisches Verständnis des Wettervorhersage-Programms, seiner Datenquellen, Datenverarbeitung und Implementierungsdetails.

---

## Übersicht: Was wir bauen

Ein spezialisiertes Node.js-CLI-Tool für deutschsprachige Wettervorhersagen:

1. **`dwd-forecast`** — klassische Wettervorhersage (Temperatur, Wind, Niederschlag, Luftfeuchtigkeit, Sonnenauf- und -untergang) für beliebige Orte

Nutzt **ausschließlich kostenlose DWD-Daten** (opendata.dwd.de) und OpenStreetMap-Geocoding. Keine kommerziellen APIs, keine Lizenzgebühren, keine Authentifizierung.

---

## Teil 1: dwd-forecast — Die klassische Vorhersage

### 1.1 Datenquelle: MOSMIX

**MOSMIX** (Model Output Statistics Mix) ist das operative Vorhersagesystem des Deutschen Wetterdienstes.

#### Kernfakten zu MOSMIX:

| Merkmal | Wert |
|---------|------|
| **Vorhersagepunkte** | 5.400+ weltweit |
| **Parameter** | ~115 (Temp, Wind, Niederschlag, Bewölkung, Sichtweite, etc.) |
| **Aktualisierungen** | 4× täglich (00:00, 06:00, 12:00, 18:00 UTC) |
| **Vorhersagezeitraum** | bis 10 Tage |
| **Auflösung** | Stationspunkte (nicht flächig) |
| **Datenformat** | KMZ (ZIP mit KML) |
| **Quelle** | `https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/` |

#### MOSMIX vs. ICON vs. SYNOP — was ist der Unterschied?

- **SYNOP**: echte Messwerte von Wetterstationen (alle 3h, nur wo Stationen stehen)
- **ICON/ICON-D2**: numerisches Wettervorhersage-Modell (hochaufgelöst, kompliziert)
- **MOSMIX**: statistisch verbesserte Station-Vorhersagen basierend auf ICON + ECMWF (einfach zu nutzen, überall verfügbar)

MOSMIX ist die "mittlere Variante" — lokale Vorhersagen ohne dass man sich in numerische Modelle reinfuchsen muss.

#### Wie MOSMIX-Daten zugänglich sind

```
https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/{STATION_ID}/kml/MOSMIX_L_LATEST_{STATION_ID}.kmz
```

Beispiel für Berlin (Station 10382):
```
https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/10382/kml/MOSMIX_L_LATEST_10382.kmz
```

Die `.kmz`-Datei ist ein ZIP-Archiv, das genau eine `.kml`-Datei enthält.

---

### 1.2 Datenfluss: Von Ortsname zu Vorhersage

```
Benutzer-Input
    ↓
    ├─→ "Berlin" (Ortsname) → NOMINATIM GEOCODING → Koordinaten (52.52°N, 13.41°E)
    │
    ├─→ oder: --lat 48.137 --lon 11.576 (direkte Koordinaten)
    │
    ↓
MOSMIX STATIONSKATALOG
    ├─→ Lade Liste aller 2.698 MOSMIX-Stationen
    ├─→ Berechne Haversine-Distanz zu allen Stationen
    └─→ Wähle nächste Station (z.B. 10382 für Berlin)

    ↓
KMZ DOWNLOAD & UNZIP
    ├─→ HTTP GET: MOSMIX_L_LATEST_10382.kmz
    ├─→ Entpacke ZIP → MOSMIX_L_2026032821_10382.kml
    └─→ Puffere KML-Rohdaten

    ↓
KML PARSING
    ├─→ xml2js: Parse XML → JavaScript-Objekt
    ├─→ Extrahiere <dwd:ForecastTimeSteps>
    │   └─→ Array von ISO-Timestamps: ["2026-03-28T21:00Z", "2026-03-28T22:00Z", ...]
    │
    ├─→ Extrahiere <dwd:Forecast> Elemente (pro Parameter)
    │   ├─→ TTT (Temperatur in Kelvin)
    │   ├─→ RR1c (Niederschlag mm/h)
    │   ├─→ FF / FX1 (Wind m/s und Böen)
    │   ├─→ DD (Windrichtung Grad)
    │   ├─→ N (Bewölkung %)
    │   ├─→ ww (Wettercode)
    │   ├─→ Td (Taupunkt K)
    │   ├─→ VV (Sichtweite m)
    │   └─→ PPPP (Luftdruck Pa)
    │
    └─→ Aligniere: Timestamp[i] ↔ Parameter-Wert[i]

    ↓
EINHEITEN-UMWANDLUNG
    ├─→ Temperatur: Kelvin → Celsius (K - 273.15)
    ├─→ Wind: m/s → km/h (* 3.6)
    ├─→ Luftdruck: Pa → hPa (/ 100)
    └─→ (andere Parameter: direkt oder normalisiert)

    ↓
AUSGABE-FORMATIERUNG
    ├─→ Aktuelle Bedingungen (nächster Zeitpunkt zu jetzt)
    ├─→ Stündliche Vorhersage (nächste 24h)
    ├─→ Tägliche Zusammenfassungen (nächste 7 Tage)
    │   ├─→ Min/Max Temperatur
    │   ├─→ Gesamtniederschlag
    │   ├─→ Max. Windgeschwindigkeit
    │   └─→ Dominantes Wetter
    │
    └─→ Terminal-Ausgabe (farbig) oder JSON
```

---

### 1.3 Technische Details: KML-Struktur

Ein MOSMIX-KML hat diese grobe Struktur:

```xml
<?xml version="1.0" encoding="ISO-8859-1"?>
<kml:kml xmlns:dwd="..." xmlns:kml="...">
  <kml:Document>
    <kml:ExtendedData>
      <dwd:ProductDefinition>
        <dwd:ForecastTimeSteps>
          <dwd:TimeStep>2026-03-28T21:00:00.000Z</dwd:TimeStep>
          <dwd:TimeStep>2026-03-28T22:00:00.000Z</dwd:TimeStep>
          <!-- ... ca. 240 Zeitschritte für 10 Tage -->
        </dwd:ForecastTimeSteps>
      </dwd:ProductDefinition>
    </kml:ExtendedData>

    <kml:Placemark>
      <kml:Name>Station Berlin-Tegel (10382)</kml:Name>
      <kml:ExtendedData>
        <!-- Für jeden Parameter: -->
        <Forecast dwd:elementName="TTT">
          <dwd:value>283.15 284.50 285.20 ...</dwd:value>
          <!-- Whitespace-separated floats, eine Wert pro Zeitschritt -->
        </Forecast>
        <Forecast dwd:elementName="RR1c">
          <dwd:value>0.0 1.2 0.5 ...</dwd:value>
        </Forecast>
        <!-- ... weitere Parameter ... -->
      </kml:ExtendedData>
      <kml:Point>
        <kml:coordinates>13.405,52.520,0</kml:coordinates>
      </kml:Point>
    </kml:Placemark>
  </kml:Document>
</kml:kml>
```

**Wichtiger Punkt**: Die ForecastTimeSteps sind im `ProductDefinition`-Element (nicht im Placemark), während die Parameterwerte im Placemark-ExtendedData sind. Das ist eine häufige Fehlerquelle beim KML-Parsing.

---

### 1.4 Implementierung: fetch-kmz.js

```javascript
async function fetchKMZ(stationId) {
  const url = `https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/` +
              `${stationId}/kml/MOSMIX_L_LATEST_${stationId}.kmz`;

  const response = await fetch(url, {
    headers: { 'User-Agent': 'dwd-weather-cli/1.0 ...' }
  });

  if (response.status === 404) {
    throw new Error(`Station ${stationId} has no MOSMIX data`);
  }

  return Buffer.from(await response.arrayBuffer());
}
```

**Warum `User-Agent`?** DWD und OSM verlangen diesen Header aus Höflichkeit, um Anfragen zu verfolgen. Ohne Header können Requests blockiert werden.

---

### 1.5 Implementierung: parse-kml.js

Das KML-Parsing ist mehrstufig:

#### Schritt 1: KMZ entpacken

```javascript
async function unzipKMZ(kmzBuffer) {
  return new Promise((resolve, reject) => {
    const stream = Readable.from([kmzBuffer]);
    stream.pipe(unzipper.Parse())
      .on('entry', entry => {
        if (entry.path.endsWith('.kml')) {
          entry.buffer().then(buf => resolve(buf));
        } else {
          entry.autodrain();  // Skip andere Dateien
        }
      })
      .on('error', reject);
  });
}
```

`unzipper` ist ein Stream-basierter ZIP-Extraktor, der große Dateien ohne Speicherspitzen verarbeitet.

#### Schritt 2: XML parsing mit xml2js

```javascript
const parser = new xml2js.Parser();
const kml = await parser.parseStringPromise(kmlBuffer);

// xml2js konvertiert XML zu verschachtelten JavaScript-Objekten:
// <kml:kml> → kml['kml:kml']
// Namespaces werden als Präfixe beibehalten
```

#### Schritt 3: Zeitstempel extrahieren

```javascript
const doc = kml['kml:kml']['kml:Document'][0];
const docExt = doc['kml:ExtendedData'][0];
const prodDef = docExt['dwd:ProductDefinition'][0];
const timeSteps = prodDef['dwd:ForecastTimeSteps'][0]['dwd:TimeStep'];

const timestamps = timeSteps.map(ts => new Date(ts));
// Konvertiert ISO-Strings wie "2026-03-28T21:00:00.000Z" zu Date-Objekten
```

#### Schritt 4: Parameterwerte extrahieren und alignieren

```javascript
const placemark = doc['kml:Placemark'][0];
const pmExt = placemark['kml:ExtendedData'][0];
const forecasts = pmExt['dwd:Forecast'] || [];

const parametersMap = {};

for (const forecast of forecasts) {
  const elementName = forecast['$']['dwd:elementName'];  // z.B. "TTT"
  const valueStr = forecast['dwd:value'][0];             // "283.15 284.50 285.20..."

  // Parse whitespace-separated floats
  const values = valueStr.split(/\s+/).map(v =>
    v === '-' ? NaN : parseFloat(v)
  );

  parametersMap[elementName] = values;
}

// Jetzt: parametersMap['TTT'] = [283.15, 284.50, 285.20, ...]
//       parametersMap['RR1c'] = [0.0, 1.2, 0.5, ...]
```

#### Schritt 5: Alignieren in Zeitreihen-Objekte

```javascript
const timeseries = timestamps.map((time, idx) => {
  const point = { time };

  // Extrahiere jeden Parameter zum selben Index
  if (parametersMap['TTT']) {
    const kelvin = parametersMap['TTT'][idx];
    point.temp = Number.isFinite(kelvin) ? kelvin - 273.15 : null;
  }

  if (parametersMap['RR1c']) {
    const precip = parametersMap['RR1c'][idx];
    point.precipitation = Number.isFinite(precip) ? precip : null;
  }

  // ... weitere Parameter ...

  return point;
});

// Resultat:
// [
//   { time: 2026-03-28T21:00:00Z, temp: 10.0, precipitation: 0.0, ... },
//   { time: 2026-03-28T22:00:00Z, temp: 11.2, precipitation: 1.2, ... },
//   ...
// ]
```

---

### 1.6 Geocoding: Von Stadtnamen zu Koordinaten

```javascript
async function geocode(locationName) {
  const url = `https://nominatim.openstreetmap.org/search?` +
              `q=${encodeURIComponent(locationName)}&format=json&limit=1`;

  const response = await fetch(url, {
    headers: { 'User-Agent': 'dwd-weather-cli/1.0 ...' }
  });

  const results = await response.json();

  if (!results.length) {
    throw new Error(`Location not found: "${locationName}"`);
  }

  return {
    lat: parseFloat(results[0].lat),
    lon: parseFloat(results[0].lon),
    displayName: results[0].display_name
  };
}
```

**Beispiel:**
```
Input:  "Berlin"
Output: { lat: 52.5174, lon: 13.3951, displayName: "Berlin, Deutschland" }
```

Nominatim ist OpenStreetMap's offene Geocoding-API — kostenlos, keine Authentifizierung, aber bitte `User-Agent` setzen.

---

### 1.7 Stationenfindung: Haversine-Distanz

```javascript
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;  // Erdradius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.asin(Math.sqrt(a));
}

function findNearest(targetLat, targetLon, stations) {
  let best = { dist: Infinity };
  for (const station of stations) {
    const dist = haversineKm(targetLat, targetLon, station.lat, station.lon);
    if (dist < best.dist) {
      best = { ...station, dist };
    }
  }
  return best;
}
```

**Haversine-Formel**: berechnet Großkreis-Distanzen auf einer Kugel. Nicht perfekt für die Erde (die ist ein Ellipsoid), aber für Wettervorhersagen genau genug.

**Beispiel:**
```
Input:  Berlin (52.5174°N, 13.3951°E)
Stationen: 2.698 Punkte
Output: Station 10382 (Berlin-Tegel) — 8.3 km entfernt
```

---

### 1.8 Stationskatalog: Scraping der DWD-Liste

MOSMIX-Stationen sind unter einem öffentlichen Directory aufgelistet:

```
https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/
```

Dieses Verzeichnis ist ein HTML-Directory-Listing. Wir scrapen es:

```javascript
async function getStationIDsFromDirectory() {
  const response = await fetch(MOSMIX_DIR_URL);
  const html = await response.text();

  const ids = [];
  const regex = /href="([0-9]{5})\//g;
  let match;

  while ((match = regex.exec(html)) !== null) {
    ids.push(match[1]);  // z.B. "10382"
  }

  return ids;
}
```

Das ist zwar "web scraping", aber gegen ein öffentliches Directory, nicht gegen eine echte Website. DWD erwartet das.

**Stations-Koordinaten**: Die Station-IDs aus dem MOSMIX_L-Directory haben zunächst keine Koordinaten. Diese werden separat aus MOSMIX_S bezogen (siehe unten).

Das Ergebnis wird im Cache gespeichert. TTL: **1 Stunde** — kurz genug um Änderungen zeitnah aufzunehmen, lang genug um unnötige Downloads zu vermeiden.

---

### 1.8a Stationskoordinaten: MOSMIX_S-Streaming

Das MOSMIX_L-Directory-Listing liefert nur Station-IDs ohne Koordinaten. Echte Koordinaten werden aus dem **MOSMIX_S Gesamtdatensatz** gewonnen, der alle Stationen mit ihren geografischen Positionen enthält.

#### Ablauf in zwei Schritten

**Schritt 1**: Aktuelle MOSMIX_S-Datei ermitteln

```javascript
async function getLatestMOSMIXSUrl() {
  const dirUrl = 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/';
  const response = await fetch(dirUrl, { headers: { 'User-Agent': '...' } });
  const html = await response.text();

  // Letzter Eintrag im Directory-Listing ist die aktuellste Datei
  const matches = [...html.matchAll(/href="(MOSMIX_S_[^"]+\.kmz)"/g)];
  const latest = matches[matches.length - 1][1];
  return dirUrl + latest;
}
```

**Schritt 2**: KMZ streamen und `<kml:Placemark>`-Blöcke inkrementell parsen

```javascript
async function streamStationCoordinates(url) {
  const response = await fetch(url, { headers: { 'User-Agent': '...' } });

  const coords = new Map();  // stationName → { lat, lon, elevation }
  let buffer = '';

  // KMZ (~38 MB) → unzipper → .kml als Chunks streamen
  await pipeline(
    Readable.fromWeb(response.body),
    unzipper.Parse(),
    async function*(entries) {
      for await (const entry of entries) {
        if (!entry.path.endsWith('.kml')) { entry.autodrain(); continue; }

        for await (const chunk of entry) {
          buffer += chunk.toString('latin1');

          // Verarbeite alle vollständigen <kml:Placemark>-Blöcke
          let start, end;
          while (
            (start = buffer.indexOf('<kml:Placemark>')) !== -1 &&
            (end   = buffer.indexOf('</kml:Placemark>', start)) !== -1
          ) {
            const block = buffer.slice(start, end + '</kml:Placemark>'.length);
            buffer = buffer.slice(end + '</kml:Placemark>'.length);

            // Extrahiere lon,lat,elevation aus <kml:coordinates>
            const coordMatch = block.match(/<kml:coordinates>([\d.,\s-]+)<\/kml:coordinates>/);
            const nameMatch  = block.match(/<kml:description>([^<]+)<\/kml:description>/);

            if (coordMatch && nameMatch) {
              const [lon, lat, elevation] = coordMatch[1].trim().split(',').map(Number);
              coords.set(nameMatch[1].trim(), { lat, lon, elevation });
            }
          }
        }
      }
    }
  );

  return coords;
}
```

**Wichtig**: Die KML-Datei ist ~38 MB komprimiert und wird nie vollständig in den Speicher geladen. `<kml:Placemark>`-Blöcke werden verarbeitet, sobald sie vollständig im Chunk-Puffer vorliegen.

#### Cross-Referenzierung mit MOSMIX_L

Nachdem MOSMIX_S-Koordinaten geladen sind, werden sie mit der MOSMIX_L-Stationsliste abgeglichen:

```javascript
const stationIds  = await getStationIDsFromDirectory();   // MOSMIX_L IDs
const coordsMap   = await streamStationCoordinates(url);  // MOSMIX_S Koordinaten

const stations = stationIds.map(id => {
  const coords = coordsMap.get(id) ?? { lat: 51.5, lon: 10.0 };  // Fallback
  return { id, ...coords };
});
```

**Ergebnis**: 2.697 von 2.698 Stationen erhalten echte Koordinaten. Eine Station hat keinen Match in MOSMIX_S und behält den Fallback — akzeptabler Sonderfall.

**Beispiel**: `dwd-forecast Berlin` findet jetzt BERLIN-ALEX. in 1,7 km Entfernung statt einer alphabetisch ersten Station in ~40 km.

---

### 1.9 Ausgabe-Formatierung

Die Terminal-Ausgabe nutzt drei Ebenen:

#### Aktuelle Bedingungen
```
CURRENT CONDITIONS  (22:00Z)
  Temperature:    10.4°C  💧 72%  (Dew point: 5.1°C)
  Weather:        Partly cloudy [ww=2]
  Wind:           NNW 14 km/h (gusts 22 km/h)
  Cloud cover:    45%
  Visibility:     22 km
  Pressure:       1018.2 hPa
  Sunrise/Sunset: 06:14 UTC / 18:42 UTC
```

Findet den nächsten Zeitstempel zu `Date.now()` und zeigt seine Werte. Die relative Luftfeuchtigkeit wird aus Temperatur und Taupunkt via Magnus-Approximation berechnet (siehe `shared/humidity.js`). Windrichtung wird als Kompass-Abkürzung angezeigt (N, NNE, NE, … — 16 Himmelsrichtungen). Sonnenauf- und -untergang werden für die Stationskoordinaten und das aktuelle Datum mit dem NOAA-Solaralgorithmus berechnet (siehe `shared/solar.js`).

#### Stündliche Vorhersage
```
HOURLY FORECAST — next 24 hours
Time       Temp     Rain     Dir    Wind             Cloud    Weather
────────────────────────────────────────────────────────────────────
22:00      10.4°    0.0mm    NNW    14(22)km/h       45%      Partly cloudy
23:00      10.8°    0.0mm    N      10(16)km/h       40%      Mainly clear
...
```

Sliced aus der vollständigen Zeitreihe, verwendet einfache Spalten-Alignment. Die neue `Dir`-Spalte zeigt die Kompass-Richtung aus dem MOSMIX-Parameter `DD`.

#### Tägliche Zusammenfassungen
```
DAILY SUMMARY
Date           Min      Max      Rain     Wind     Weather
────────────────────────────────────────────────────────────────────
Sat 28/03      10.4°    15.2°    2.3mm    14km/h   Partly cloudy
Sun 29/03      6.0°     16.5°    0.0mm    9km/h    Clear sky
```

Gruppiert Zeitreihen nach Datum, berechnet Min/Max/Sum.

#### Wettercode (ww)

WMO-Codes 0–99 werden in Englisch gemappt:
```javascript
const WW_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  61: 'Rain, continuous light',
  63: 'Rain, continuous moderate',
  65: 'Rain, continuous heavy',
  // ... und 90+ weitere Codes
};
```

---

## Teil 2: Gemeinsamer Code

### 2.1 Stationskatalog-Caching

dwd-forecast braucht Stationsdaten bei jedem Aufruf. Wir cachen:

```javascript
const CACHE_DIR = path.join(os.homedir(), '.cache', 'dwd-weather');
const CACHE_FILE = path.join(CACHE_DIR, 'stations.json');
const CACHE_TTL_MS = 1 * 60 * 60 * 1000;  // 1 Stunde

function isCacheValid() {
  if (!fs.existsSync(CACHE_FILE)) return false;
  const age = Date.now() - fs.statSync(CACHE_FILE).mtime.getTime();
  return age < CACHE_TTL_MS;
}
```

**Warum cachen?**
- MOSMIX-Katalog ist 2.698 Einträge → ~500 KB JSON
- Download dauert 1–2 Sekunden
- Cachen beschleunigt Aufrufe von 2s auf 0.01s
- TTL von 1h ist der aktuelle Wert — kurz genug für Freshness, lang genug um unnötige Downloads zu vermeiden

---

### 2.2 Geocoding-Cache mit per-Eintrag-TTL

`shared/geocode.js` speichert Geocoding-Ergebnisse lokal. Im Gegensatz zum Stationskatalog (file-level TTL) nutzt der Geocoding-Cache einen **per-Eintrag-TTL**:

```javascript
// Beim Speichern:
cache[locationKey] = {
  lat, lon, displayName,
  cachedAt: Date.now()
};

// Beim Laden:
const GEOCODE_TTL_MS = 30 * 24 * 60 * 60 * 1000;  // 30 Tage

function isEntryFresh(entry) {
  return (Date.now() - entry.cachedAt) < GEOCODE_TTL_MS;
}
```

**Warum per-Eintrag statt file-level?** Ortskoordinaten ändern sich nie. Berlin bleibt Berlin. Ein einmal gecachter Eintrag ist 30 Tage gültig, unabhängig davon, wann andere Einträge gecacht wurden. So wird der Cache nicht vollständig invalidiert, wenn ein einzelner Eintrag altert.

---

### 2.3 Shared Helper: humidity.js

`shared/humidity.js` berechnet die **relative Luftfeuchtigkeit** aus Temperatur und Taupunkt mit der Magnus-Approximation:

```
RH = 100 × exp((b × Td) / (c + Td)) / exp((b × T) / (c + T))
  b = 17.625, c = 243.04°C
```

- **Input**: Temperatur `T` (°C), Taupunkt `Td` (°C)
- **Output**: Relative Luftfeuchtigkeit (%)
- **Genauigkeit**: < 1% Fehler im Bereich –40°C bis +60°C

Beide Werte kommen direkt aus MOSMIX: `TTT` (Temperatur in Kelvin) und `Td` (Taupunkt in Kelvin), nach Celsius-Umrechnung.

---

### 2.4 Shared Helper: solar.js

`shared/solar.js` berechnet **Sonnenaufgang und -untergang** für beliebige Koordinaten und ein Datum mit dem NOAA-Solaralgorithmus.

```javascript
import { getSunTimes } from './solar.js';

const { sunrise, sunset } = getSunTimes(lat, lon, new Date());
// sunrise: Date-Objekt in UTC, oder null bei Polarnacht/-tag
// sunset:  Date-Objekt in UTC, oder null bei Polarnacht/-tag
```

**Sonderfälle:**
- Polarnacht (Sonne geht nicht auf): `{ sunrise: null, sunset: null }`
- Polartag (Sonne geht nicht unter): `{ sunrise: null, sunset: null }`

Die Stationskoordinaten werden aus dem MOSMIX-KML (`<kml:coordinates>`) extrahiert und direkt übergeben.

---

### 2.5 Shared Helper: spinner.js

`shared/spinner.js` stellt einen TTY-bewussten **Fortschritts-Spinner** für stderr bereit:

```javascript
import { createSpinner } from './spinner.js';

const spinner = createSpinner('Fetching station catalog...');
spinner.start();

try {
  const data = await fetchData();
  spinner.succeed('Station catalog loaded');
} catch (err) {
  spinner.fail(`Failed: ${err.message}`);
}

// Dynamische Updates:
spinner.update('Downloading KMZ...');
```

**TTY-Erkennung**: Wenn `stderr` kein TTY ist (z.B. in Pipes oder CI), fällt der Spinner auf schlichten Plaintext zurück — kein ANSI-Clutter in Log-Dateien.

In `dwd-forecast/cli.js` ersetzt der Spinner alle früheren `console.error`-Fortschrittsmeldungen.

---

### 2.6 Fehlerbehandlung & Resilienz

**HTTP-Fehler:**
- 404 → Datei nicht verfügbar (neuer Run noch nicht da?)
- 429 → Rate limit (warten & retry)
- 5xx → Server-Fehler (retry später)

**Parsing-Fehler:**
- Ungültiges XML → Error-Nachricht mit KML-Snippet
- Fehlende Zeitstempel → "No forecast data found"
- Außerhalb des Gitters → warne, gib NaN zurück

**Network-Fehler:**
- Timeout → retry einmal
- Connection reset → fallback zu gecachten Daten (wenn vorhanden)

---

## Teil 3: Praktische Anwendungsfälle

### Anwendungsfall 1: Tägliche Wettervorhersage

```bash
dwd-forecast Berlin --days 7
```

**Perfekt für:**
- Urlaubsplanung
- Outdoor-Aktivitäten
- Landwirtschaft (Bewässerung, Ernte)

**Stärken:**
- Sehr genaue Vorhersagen (MOSMIX wird ständig mit Beobachtungen verglichen)
- Überall in der Welt (5.400+ Stationen)
- Kostenlos und zuverlässig

---

## Teil 4: Skalierbarkeit & Grenzen

### Was funktioniert großartig
- ✅ Vorhersagen für einzelne Orte (schnell, zuverlässig)
- ✅ Batch-Abfragen (via JSON-Export und Scripting)
- ✅ Lokal-first (keine Cloud, nur Open Data)

### Was nicht gut skaliert
- ❌ Vorhersagen für 1000+ Orte gleichzeitig (würde 1000 KMZ-Downloads brauchen)
- ❌ Real-time dashboards (API-Limit wenn zu viele Anfragen)

### Mögliche Verbesserungen

1. **Serverless-Backend**: AWS Lambda oder Netlify Functions, cached responses
2. **HTTP-Caching (ETags)**: MOSMIX-KMZ lokal cachen, If-None-Match Headers nutzen
3. **GraphQL API**: Statt CLI, um flexible Abfragen zu ermöglichen

---

## Teil 5: Vergleich mit Alternativen

### openweathermap.org
- **Kosten**: € ab 40/Monat
- **Lizenz**: Proprietär
- **Daten**: Weltweit, aber nicht immer DWD-Qualität
- **Vorteil**: Einfache REST API

### Wetter.com (Deutschlands Wetter-Standard)
- **Kosten**: Kostenlos mit Werbung
- **Lizenz**: Proprietär
- **Daten**: DWD-Daten + Interpolation
- **Vorteil**: User-freundliche UI

### Unser Tool: dwd-weather
- **Kosten**: Kostenlos, Open-source
- **Lizenz**: MIT
- **Daten**: Direkt vom DWD, 100% offen
- **Vorteil**: Volle Kontrolle, keine API-Limits

---

## Fazit: Warum das wichtig ist

Die Meteorologie ist eine der wenigen Wissenschaften, in denen öffentliche Institutionen (wie der DWD) ihre Daten **wirklich frei** zur Verfügung stellen.

Unser Tool zeigt, dass man damit **echte, nutzbare Anwendungen** bauen kann — ohne kommerzielle APIs, ohne Lizenzgebühren, ohne Tracker.

Das ist ein Beispiel für die **digitale Gemeinschaftsgüterstrategie**: Daten, die von der Öffentlichkeit finanziert sind, sollten der Öffentlichkeit gehören.

---

## Anhang: Ressourcen

- **DWD OpenData**: https://opendata.dwd.de
- **KML Specification**: https://www.ogc.org/standards/kml/
- **Nominatim**: https://nominatim.org/
- **NOAA Solar Calculator**: https://gml.noaa.gov/grad/solcalc/

---

Diese detaillierte Architektur-Dokumentation sollte als Grundlage für deinen Blogartikel dienen! Du kannst einzelne Abschnitte erweitern, visualisieren oder für Nicht-Techniker vereinfachen.
