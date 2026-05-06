import fs from 'fs';

/**
 * Cache utility functions for DWD data
 */

function ensureCacheDir(cacheDir) {
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
}

function isCacheValid(cacheFile, ttlMs) {
  try {
    const mtime = fs.statSync(cacheFile).mtime.getTime();
    const age = Date.now() - mtime;
    return age < ttlMs;
  } catch (err) {
    // ENOENT or any other stat error means cache is invalid
    return false;
  }
}

function readCache(cacheFile) {
  try {
    return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  } catch (err) {
    return null;
  }
}

function writeCache(cacheFile, data) {
  try {
    fs.writeFileSync(cacheFile, JSON.stringify(data));
  } catch (err) {
    console.warn(`Warning: Could not write cache: ${err.message}`);
  }
}

export {
  ensureCacheDir,
  isCacheValid,
  readCache,
  writeCache
};
