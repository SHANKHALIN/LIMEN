import { runCrossIndicatorAnalysis } from './crossIndicator';
import { applyModisQualityFilter, decodeModisViQuality } from './qualityFilter';
import { DEFAULT_EQUAL_WEIGHTS, runExperimentalResilienceAssessment } from './resilienceEngine';
import { runSpatialAnalysis } from './spatialAnalysis';
import { runTemporalAnalysis } from './statistics';
import type { ModisSpatialGrid, TimeSeriesPoint, ValidationReport, ValidationTestCaseResult } from './types';

/**
 * Controlled Synthetic Validation Suite.
 * STRICTLY ISOLATED from real observations and explicitly labelled SYNTHETIC TEST DATA.
 */
export function runSyntheticValidationSuite(): ValidationReport {
  const cases: ValidationTestCaseResult[] = [];

  // 1. Controlled Linear Trend + Noise (Mann-Kendall & Theil-Sen)
  const linearSeries: TimeSeriesPoint[] = Array.from({ length: 60 }, (_, i) => {
    const year = 2015 + Math.floor(i / 12);
    const month = String((i % 12) + 1).padStart(2, '0');
    // Exact +0.02/year upward trend
    return { date: `${year}-${month}-01`, value: 0.4 + (i / 12) * 0.02 };
  });
  const trendRes = runTemporalAnalysis(linearSeries, {
    indicatorName: 'SYNTHETIC_LINEAR',
    units: 'ratio',
    period: 12,
    rollingWindow: 12,
  });
  cases.push({
    id: 'val-linear-trend',
    name: 'Monotonic Trend Recovery (Theil-Sen & Mann-Kendall)',
    category: 'STATISTICS',
    dataTag: 'SYNTHETIC TEST DATA',
    passed: Math.abs(trendRes.theilSenSlopePerYear - 0.02) < 0.001 && trendRes.mannKendallPValue < 0.001,
    expected: 'Slope ≈ +0.0200/yr, MK p < 0.001',
    actual: `Slope = ${trendRes.theilSenSlopePerYear.toFixed(4)}/yr, MK p = ${trendRes.mannKendallPValue}`,
    detail: 'Verifies non-parametric slope estimator and significance test on noise-free linear ramp.',
  });

  // 2. Missing-Value Handling
  const missingSeries: TimeSeriesPoint[] = linearSeries.map((pt, i) =>
    i % 5 === 0 ? { ...pt, value: null } : pt,
  );
  const missRes = runTemporalAnalysis(missingSeries, {
    indicatorName: 'SYNTHETIC_MISSING',
    units: 'ratio',
    period: 12,
    rollingWindow: 12,
  });
  cases.push({
    id: 'val-missing-values',
    name: 'Missing-Value Exclusion Without Zero Imputation',
    category: 'STATISTICS',
    dataTag: 'SYNTHETIC TEST DATA',
    passed: missRes.validObservations === 48 && Math.abs(missRes.theilSenSlopePerYear - 0.02) < 0.0015,
    expected: '48 valid of 60, Slope ≈ +0.0200/yr',
    actual: `${missRes.validObservations} valid of ${missRes.totalObservations}, Slope = ${missRes.theilSenSlopePerYear.toFixed(4)}/yr`,
    detail: 'Ensures null gaps are excluded pairwise without corrupting trend estimates.',
  });

  // 3. MODIS VI_Quality Bitmask Filtering
  const qaDecodedGood = decodeModisViQuality(0b00000000);
  const qaDecodedCloud = decodeModisViQuality(0b00001010);
  const qaFiltered = applyModisQualityFilter(
    [
      { modisDate: 'A2024001', date: '2024-01-01', ndviRaw: 7500, eviRaw: 4200, viQuality: 0, tile: 'h26v06', procDate: null },
      { modisDate: 'A2024017', date: '2024-01-17', ndviRaw: 1200, eviRaw: 900, viQuality: 2, tile: 'h26v06', procDate: null },
      { modisDate: 'A2024033', date: '2024-02-02', ndviRaw: -3000, eviRaw: -3000, viQuality: 0, tile: 'h26v06', procDate: null },
    ],
    { allowMarginal: true, excludeCloudy: true },
  );
  cases.push({
    id: 'val-qa-mask',
    name: 'MODIS MOD13Q1 VI_Quality Bitmask & Fill Filtering',
    category: 'QUALITY_FILTER',
    dataTag: 'SYNTHETIC TEST DATA',
    passed:
      qaDecodedGood === 'GOOD' &&
      qaDecodedCloud === 'CLOUDY' &&
      qaFiltered[0].usable === true &&
      qaFiltered[0].ndvi === 0.75 &&
      qaFiltered[1].usable === false &&
      qaFiltered[2].usable === false,
    expected: 'Good=0.75 usable; Cloudy & -3000 fill excluded',
    actual: `Good=${qaFiltered[0].ndvi} (${qaFiltered[0].usable}), Cloudy=${qaFiltered[1].usable}, Fill=${qaFiltered[2].usable}`,
    detail: 'Validates MODLAND bits 0-1 bitmask decoding and fill value -3000 rejection.',
  });

  // 4. Seasonal Sinusoid Decomposition
  const seasonalSeries: TimeSeriesPoint[] = Array.from({ length: 48 }, (_, i) => {
    const year = 2020 + Math.floor(i / 12);
    const month = String((i % 12) + 1).padStart(2, '0');
    const seasonalSignal = 0.2 * Math.sin((2 * Math.PI * (i % 12)) / 12);
    return { date: `${year}-${month}-01`, value: 0.6 + seasonalSignal };
  });
  const seasRes = runTemporalAnalysis(seasonalSeries, {
    indicatorName: 'SYNTHETIC_SEASONAL',
    units: 'ratio',
    period: 12,
    rollingWindow: 12,
  });
  const peakSeas = Math.max(...seasRes.seasonalDecomposition.map((d) => d.seasonal ?? 0));
  cases.push({
    id: 'val-seasonal-decomp',
    name: 'Periodic Seasonal Component Extraction',
    category: 'SEASONALITY',
    dataTag: 'SYNTHETIC TEST DATA',
    passed: Math.abs(peakSeas - 0.2) < 0.03,
    expected: 'Seasonal amplitude ≈ 0.20',
    actual: `Peak seasonal component = ${peakSeas.toFixed(4)}`,
    detail: 'Verifies additive centered moving-average seasonal decomposition recovers sinusoidal amplitude.',
  });

  // 5. Step Change-Point Detection (Pettitt)
  const stepSeries: TimeSeriesPoint[] = Array.from({ length: 40 }, (_, i) => {
    const year = 2020 + Math.floor(i / 12);
    const month = String((i % 12) + 1).padStart(2, '0');
    return { date: `${year}-${month}-01`, value: i < 20 ? 0.72 : 0.48 };
  });
  const stepRes = runTemporalAnalysis(stepSeries, {
    indicatorName: 'SYNTHETIC_STEP',
    units: 'ratio',
    period: 12,
    rollingWindow: 8,
  });
  cases.push({
    id: 'val-change-point',
    name: 'Pettitt Structural Step Change-Point Localization',
    category: 'CHANGE_POINT',
    dataTag: 'SYNTHETIC TEST DATA',
    passed: stepRes.changePoint !== null && Math.abs(stepRes.changePoint.index - 19) <= 1 && stepRes.changePoint.significant,
    expected: 'Change-point at index 19, p < 0.05',
    actual: `Index=${stepRes.changePoint?.index}, p=${stepRes.changePoint?.pValue}`,
    detail: 'Tests non-parametric Pettitt change-point detection on known 0.72 → 0.48 regime step.',
  });

  // 6. Spatial Autocorrelation (Checkerboard vs Clustered Grid)
  const clusteredGrid: ModisSpatialGrid = {
    date: '2024-01-01',
    modisDate: 'A2024001',
    nrows: 4,
    ncols: 4,
    cellSizeMeters: 250,
    centerLat: 21.95,
    centerLon: 88.85,
    values: [
      0.8, 0.8, 0.2, 0.2,
      0.8, 0.8, 0.2, 0.2,
      0.8, 0.8, 0.2, 0.2,
      0.8, 0.8, 0.2, 0.2,
    ],
    usableCount: 16,
    totalCount: 16,
  };
  const spatialRes = runSpatialAnalysis(clusteredGrid);
  cases.push({
    id: 'val-morans-i',
    name: 'Spatial Autocorrelation (Moran’s I Positive Clustering)',
    category: 'STATISTICS',
    dataTag: 'SYNTHETIC TEST DATA',
    passed: spatialRes.moransI > 0.45 && spatialRes.moransPValue < 0.05,
    expected: 'Moran’s I > 0.45, p < 0.05',
    actual: `Moran’s I = ${spatialRes.moransI.toFixed(4)}, p = ${spatialRes.moransPValue}`,
    detail: 'Confirms Queen-contiguity Moran’s I detects strong spatial clustering on a synthetic split matrix.',
  });

  // 7. Composite Sensitivity & Reproducibility
  const synthCross = runCrossIndicatorAnalysis(
    Array.from({ length: 24 }, (_, i) => ({
      modisDate: `A2023${String(i * 15 + 1).padStart(3, '0')}`,
      date: `${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
      ndviRaw: 7000 - i * 40,
      eviRaw: 4000 - i * 20,
      ndvi: Number(((7000 - i * 40) * 0.0001).toFixed(4)),
      evi: Number(((4000 - i * 20) * 0.0001).toFixed(4)),
      viQuality: 0,
      qaClass: 'GOOD' as const,
      usable: true,
      tile: 'SYNTH',
      procDate: null,
    })),
    Array.from({ length: 24 }, (_, i) => ({
      date: `${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
      precipMm: 120 + (i % 6) * 40,
      version: 'v3.0' as const,
      sourceEndpoint: 'SYNTHETIC',
    })),
    Array.from({ length: 24 }, (_, i) => ({
      date: `${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
      tempMeanC: 25 + (i % 12) * 0.5,
      soilMoistureM3M3: 0.35,
      precipSumMm: 120,
      gridLat: 21.9,
      gridLon: 88.9,
    })),
  );
  const resRun1 = runExperimentalResilienceAssessment(synthCross, DEFAULT_EQUAL_WEIGHTS);
  const resRun2 = runExperimentalResilienceAssessment(synthCross, DEFAULT_EQUAL_WEIGHTS);
  cases.push({
    id: 'val-resilience-repro',
    name: 'Composite Resilience Reproducibility & Sensitivity Perturbation',
    category: 'RESILIENCE_SENSITIVITY',
    dataTag: 'SYNTHETIC TEST DATA',
    passed:
      resRun1.latestCompositeScore !== null &&
      resRun1.latestCompositeScore === resRun2.latestCompositeScore &&
      resRun1.sensitivityAnalysis.length === 5,
    expected: 'Deterministic replay + 5 sensitivity weighting schemes',
    actual: `Run1=${resRun1.latestCompositeScore}, Run2=${resRun2.latestCompositeScore}, Schemes=${resRun1.sensitivityAnalysis.length}`,
    detail: 'Verifies exact deterministic reproducibility and multi-scheme weight sensitivity comparison.',
  });

  return {
    executedAt: new Date().toISOString(),
    dataTag: 'SYNTHETIC TEST DATA',
    totalTests: cases.length,
    passedTests: cases.filter((c) => c.passed).length,
    cases,
  };
}
