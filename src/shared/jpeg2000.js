/**
 * GRIB2 data extraction for complex packing (templates 192/193/195).
 * Uses eccodes grib_get_data tool which handles unpacking.
 *
 * NOTE: DWD ICON-D2 uses complex packing + JPEG2000, requiring eccodes,
 * not just opj_decompress. The grib_get_data tool automates extraction.
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import os from 'os';
import path from 'path';

const execFileAsync = promisify(execFile);

/**
 * Check if grib_get_data (from eccodes) is available
 */
async function hasEccodes() {
  try {
    await execFileAsync('which', ['grib_get_data']);
    return true;
  } catch {
    return false;
  }
}

/**
 * Extract values from GRIB2 file using eccodes grib_get_data.
 * This handles complex packing (templates 192/193/195) automatically.
 *
 * @param {Buffer} grib2Buffer - Full GRIB2 message
 * @param {number} targetLat - Target latitude
 * @param {number} targetLon - Target longitude
 * @returns {Promise<number>} Extracted value
 */
async function extractGRIB2Value(grib2Buffer, targetLat, targetLon) {
  const hasEcc = await hasEccodes();
  if (!hasEcc) {
    throw new Error(
      'eccodes not found. Install with: sudo apt install eccodes\n' +
      'eccodes provides grib_get_data which handles DWD ICON-D2 JPEG2000+complex packing'
    );
  }

  const tmpDir = os.tmpdir();
  const gribFile = path.join(tmpDir, `grib-${Date.now()}-${Math.random().toString(36).slice(2)}.grib2`);

  try {
    // Write GRIB2 message to temp file
    fs.writeFileSync(gribFile, grib2Buffer);

    // Extract grid values using eccodes
    // grib_get_data outputs: lat lon value (space-separated, newline-separated)
    const { stdout } = await execFileAsync('grib_get_data', [gribFile]);

    // Parse output and find nearest grid point
    const lines = stdout.trim().split('\n');
    let bestDist = Infinity;
    let bestValue = null;

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 3) continue;

      const lat = parseFloat(parts[0]);
      const lon = parseFloat(parts[1]);
      const val = parseFloat(parts[2]);

      // Skip invalid values
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(val)) continue;

      // Calculate distance to target
      const dlat = lat - targetLat;
      const dlon = lon - targetLon;
      const dist = Math.sqrt(dlat * dlat + dlon * dlon);

      if (dist < bestDist) {
        bestDist = dist;
        bestValue = val;
      }
    }

    return bestValue;
  } catch (err) {
    // Silently fail - let calling code handle missing data
    return null;
  } finally {
    // Clean up
    try {
      if (fs.existsSync(gribFile)) fs.unlinkSync(gribFile);
    } catch (e) {
      // Ignore cleanup errors
    }
  }
}

export { extractGRIB2Value };
