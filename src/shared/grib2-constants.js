/**
 * GRIB2 parameter codes and threshold constants for DWD data
 * Sources: WMO GRIB2 standard, DWD documentation
 */

export const PARAMS = {
  DBZ_CTMAX: 'dbz_ctmax',      // Max radar reflectivity (composite)
  UH_MAX_LOW: 'uh_max_low',    // Max updraft helicity 0-1 km
  UH_MAX_MED: 'uh_max_med',    // Max updraft helicity 2-5 km
  VIS: 'vis'                    // Horizontal visibility
};

// Reflectivity thresholds (dBZ) — from WMO severe weather guidelines
export const DBZ_THRESHOLDS = {
  WEAK: 20,        // Weak reflectivity
  MODERATE: 35,    // Moderate
  HEAVY: 45,       // Heavy
  VERY_HEAVY: 50,  // Very heavy
  HAIL: 60         // Hail / severe hail threshold
};

// Updraft helicity thresholds (m²/s²) — tornado potential
export const UH_LOW_THRESHOLDS = {
  WEAK: 25,        // Weak rotation
  MODERATE: 75,    // Moderate rotation (supercell possible)
  STRONG: 150      // Strong rotation (tornado risk)
};

export const UH_MED_THRESHOLDS = {
  WEAK: 50,        // Weak
  MODERATE: 100,   // Moderate
  STRONG: 180,     // Strong
  EXTREME: 300     // Extreme
};

// Visibility thresholds (meters)
export const VIS_THRESHOLDS = {
  EXCELLENT: 10000,  // > 10 km
  GOOD: 5000,        // 5-10 km
  MODERATE: 1000,    // 1-5 km
  POOR: 500           // 0.5-1 km
  // < 500 m = fog / very poor
};
