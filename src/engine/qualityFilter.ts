import type { ModisObservation } from './types';

/**
 * Decodes MODIS MOD13Q1 v6.1 16-bit VI_Quality integer bitmask.
 * Bits 0-1 (MODLAND_QA):
 *   00 (0) = VI produced, good quality
 *   01 (1) = VI produced, check other QA (marginal)
 *   10 (2) = Pixel produced, but most probably cloudy
 *   11 (3) = Pixel not produced due to other reasons than clouds
 */
export function decodeModisViQuality(
  viQuality: number | null | undefined,
): 'GOOD' | 'MARGINAL' | 'CLOUDY' | 'MISSING' {
  if (viQuality === null || viQuality === undefined || Number.isNaN(viQuality) || viQuality < 0) {
    return 'MISSING';
  }
  const modland = viQuality & 0b11;
  if (modland === 0) return 'GOOD';
  if (modland === 1) return 'MARGINAL';
  if (modland === 2) return 'CLOUDY';
  return 'MISSING';
}

/**
 * Validates and scales MODIS MOD13Q1 NDVI/EVI integer values.
 * Valid raw range in MOD13Q1 v6.1 is [-2000, 10000] with fill value -3000 and scale 0.0001.
 */
export function scaleModisVi(rawValue: number | null | undefined): number | null {
  if (rawValue === null || rawValue === undefined || Number.isNaN(rawValue)) return null;
  if (rawValue <= -2500 || rawValue > 10000) return null;
  const scaled = rawValue * 0.0001;
  if (scaled < -0.2 || scaled > 1.0) return null;
  return Number(scaled.toFixed(4));
}

export interface QualityFilterOptions {
  allowMarginal: boolean;
  excludeCloudy: boolean;
}

export function applyModisQualityFilter(
  observations: Omit<ModisObservation, 'ndvi' | 'evi' | 'qaClass' | 'usable'>[],
  options: QualityFilterOptions = { allowMarginal: true, excludeCloudy: true },
): ModisObservation[] {
  return observations.map((obs) => {
    const qaClass = decodeModisViQuality(obs.viQuality);
    const ndviScaled = scaleModisVi(obs.ndviRaw);
    const eviScaled = scaleModisVi(obs.eviRaw);

    let qaUsable = false;
    if (qaClass === 'GOOD') qaUsable = true;
    else if (qaClass === 'MARGINAL' && options.allowMarginal) qaUsable = true;
    else if (qaClass === 'CLOUDY' && !options.excludeCloudy) qaUsable = true;

    const usable = qaUsable && ndviScaled !== null;

    return {
      ...obs,
      ndvi: usable ? ndviScaled : null,
      evi: usable ? eviScaled : null,
      qaClass,
      usable,
    };
  });
}
