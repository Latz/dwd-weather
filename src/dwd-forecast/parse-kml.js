import unzipper from 'unzipper';
import xml2js from 'xml2js';
import { Readable } from 'stream';

async function parseKML(kmzBuffer) {
  const kmlBuffer = await unzipKMZ(kmzBuffer);
  const parser = new xml2js.Parser();
  const kml = await parser.parseStringPromise(kmlBuffer);

  const doc = kml['kml:kml']['kml:Document'][0];
  const docExt = doc['kml:ExtendedData'] && doc['kml:ExtendedData'][0];
  const placemark = doc['kml:Placemark'][0];
  const pmExt = placemark['kml:ExtendedData'] && placemark['kml:ExtendedData'][0];

  // Find TimeSteps: can be in doc.ExtendedData.ProductDefinition or directly in ExtendedData
  let timeSteps;
  if (docExt && docExt['dwd:ProductDefinition']) {
    const prodDef = docExt['dwd:ProductDefinition'][0];
    if (prodDef['dwd:ForecastTimeSteps']) {
      timeSteps = prodDef['dwd:ForecastTimeSteps'][0]['dwd:TimeStep'];
    }
  }
  if (!timeSteps && docExt && docExt['dwd:ForecastTimeSteps']) {
    timeSteps = docExt['dwd:ForecastTimeSteps'][0]['dwd:TimeStep'];
  }
  if (!timeSteps && pmExt && pmExt['dwd:ForecastTimeSteps']) {
    timeSteps = pmExt['dwd:ForecastTimeSteps'][0]['dwd:TimeStep'];
  }

  if (!timeSteps) {
    throw new Error('No ForecastTimeSteps found in KML');
  }

  const timestamps = timeSteps.map(ts => new Date(ts));

  // Get parameters from placemark ExtendedData
  const forecasts = pmExt && pmExt['dwd:Forecast'] || [];
  const parametersMap = {};

  for (const forecast of forecasts) {
    const elementName = forecast['$']['dwd:elementName'];
    const valueStr = forecast['dwd:value'][0];
    const values = valueStr.split(/\s+/).map(v => v === '-' ? NaN : parseFloat(v));
    parametersMap[elementName] = values;
  }

  const timeseries = timestamps.map((time, idx) => {
    const point = { time };

    if (parametersMap['TTT']) {
      const kelvin = parametersMap['TTT'][idx];
      point.temp = Number.isFinite(kelvin) ? kelvin - 273.15 : null;
    }

    if (parametersMap['RR1c']) {
      const precip = parametersMap['RR1c'][idx];
      point.precipitation = Number.isFinite(precip) ? precip : null;
    }

    if (parametersMap['FF']) {
      const windMs = parametersMap['FF'][idx];
      point.windSpeed = Number.isFinite(windMs) ? windMs * 3.6 : null;
    }

    if (parametersMap['FX1']) {
      const gustMs = parametersMap['FX1'][idx];
      point.windGust = Number.isFinite(gustMs) ? gustMs * 3.6 : null;
    }

    if (parametersMap['N']) {
      const cloud = parametersMap['N'][idx];
      point.cloudCover = Number.isFinite(cloud) ? cloud : null;
    }

    if (parametersMap['ww']) {
      const code = parametersMap['ww'][idx];
      point.weatherCode = Number.isFinite(code) ? Math.floor(code) : null;
    }

    if (parametersMap['Td']) {
      const dewK = parametersMap['Td'][idx];
      point.dewpoint = Number.isFinite(dewK) ? dewK - 273.15 : null;
    }

    if (parametersMap['VV']) {
      const vis = parametersMap['VV'][idx];
      point.visibility = Number.isFinite(vis) ? vis : null;
    }

    if (parametersMap['PPPP']) {
      const pa = parametersMap['PPPP'][idx];
      point.pressure = Number.isFinite(pa) ? pa / 100 : null;
    }

    if (parametersMap['DD']) {
      const deg = parametersMap['DD'][idx];
      point.windDir = Number.isFinite(deg) ? deg : null;
    }

    return point;
  });

  return { timestamps, timeseries };
}

async function unzipKMZ(kmzBuffer) {
  return new Promise((resolve, reject) => {
    const stream = Readable.from([kmzBuffer]);

    stream.pipe(unzipper.Parse())
      .on('entry', entry => {
        if (entry.path.endsWith('.kml')) {
          entry.buffer().then(buf => {
            resolve(buf);
          }).catch(reject);
        } else {
          entry.autodrain();
        }
      })
      .on('error', reject);
  });
}

export default parseKML;
