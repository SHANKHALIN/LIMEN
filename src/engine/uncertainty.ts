import type {
  ChirpsObservation,
  CrossIndicatorResult,
  Era5Observation,
  ModisObservation,
  UncertaintySummary,
} from './types';

export function computeUncertaintySummary(
  modis: ModisObservation[],
  chirps: ChirpsObservation[],
  era5: Era5Observation[],
  crossData: CrossIndicatorResult,
): UncertaintySummary {
  const modisMissing = modis.filter((m) => !m.usable).length;
  const modisCloudMarginal = modis.filter((m) => m.qaClass === 'CLOUDY' || m.qaClass === 'MARGINAL').length;
  const chirpsMissing = chirps.filter((c) => c.precipMm === null).length;
  const era5Missing = era5.filter((e) => e.tempMeanC === null).length;

  const modisMissingPct = modis.length > 0 ? Number(((modisMissing / modis.length) * 100).toFixed(1)) : 100;
  const modisCloudOrMarginalPct =
    modis.length > 0 ? Number(((modisCloudMarginal / modis.length) * 100).toFixed(1)) : 100;
  const chirpsMissingPct = chirps.length > 0 ? Number(((chirpsMissing / chirps.length) * 100).toFixed(1)) : 100;
  const era5MissingPct = era5.length > 0 ? Number(((era5Missing / era5.length) * 100).toFixed(1)) : 100;

  const totalMonths = crossData.alignedSeries.length;
  const incompleteMonths = crossData.alignedSeries.filter(
    (r) => r.ndvi === null || r.precipMm === null || r.tempC === null,
  ).length;

  return {
    overallConfidenceNote:
      'Analytical outputs combine 250 m optical reflectance composites, ~5.5 km blended infrared-gauge precipitation, and ~9 km atmospheric reanalysis. Monsoon cloud cover introduces systematic seasonal gaps in optical MODIS observations.',
    modisMissingPct,
    modisCloudOrMarginalPct,
    chirpsMissingPct,
    era5MissingPct,
    spatialScaleMismatch:
      'MODIS MOD13Q1 (250 m pixel) vs. CHIRPS (0.05° ≈ 5.5 km) vs. ERA5-Land (~9 km grid) vs. GMW (30 m national aggregate). Point-to-grid comparisons do not resolve sub-kilometer tidal creek microclimates.',
    reanalysisUncertaintyNote:
      'ERA5-Land values represent 9 km model-assimilated reanalysis grid averages rather than in-situ Sundarbans meteorological station measurements.',
    temporalAlignmentLossCount: totalMonths > 0 ? incompleteMonths : 0,
  };
}
