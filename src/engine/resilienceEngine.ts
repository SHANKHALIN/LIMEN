import { computeMean, computeRollingMetrics, computeSampleStd } from './statistics';
import type {
  CrossIndicatorResult,
  ExperimentalResilienceResult,
  IndicatorBaselineStatus,
  SensitivitySchemeResult,
} from './types';

export interface ResilienceWeights {
  ndvi: number;
  precipStability: number;
  thermalStability: number;
  ar1Stability: number;
}

export const DEFAULT_EQUAL_WEIGHTS: ResilienceWeights = {
  ndvi: 0.25,
  precipStability: 0.25,
  thermalStability: 0.25,
  ar1Stability: 0.25,
};

function normalizeWeights(w: ResilienceWeights): ResilienceWeights {
  const sum = w.ndvi + w.precipStability + w.thermalStability + w.ar1Stability;
  if (sum <= 0) return DEFAULT_EQUAL_WEIGHTS;
  return {
    ndvi: w.ndvi / sum,
    precipStability: w.precipStability / sum,
    thermalStability: w.thermalStability / sum,
    ar1Stability: w.ar1Stability / sum,
  };
}

/**
 * EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT
 * Combines standardized z-scores of vegetation vigor (NDVI), hydro-climatic stability
 * (-|z_precip|), thermal stress inverse (-max(0, z_temp)), and lag-1 recovery stability
 * (-z_AR1) after displaying each indicator independently.
 * Never claims to predict ecosystem collapse.
 */
export function runExperimentalResilienceAssessment(
  crossData: CrossIndicatorResult,
  customWeights: ResilienceWeights = DEFAULT_EQUAL_WEIGHTS,
): ExperimentalResilienceResult {
  const weights = normalizeWeights(customWeights);
  const series = crossData.alignedSeries;

  const ndviVals = series.map((s) => s.ndvi).filter((v): v is number => v !== null);
  const precipVals = series.map((s) => s.precipMm).filter((v): v is number => v !== null);
  const tempVals = series.map((s) => s.tempC).filter((v): v is number => v !== null);

  const ndviMean = computeMean(ndviVals);
  const ndviStd = Math.max(1e-6, computeSampleStd(ndviVals));

  const precipMean = computeMean(precipVals);
  const precipStd = Math.max(1e-6, computeSampleStd(precipVals));

  const tempMean = computeMean(tempVals);
  const tempStd = Math.max(1e-6, computeSampleStd(tempVals));

  // Rolling AR(1) on monthly NDVI (12-month trailing window)
  const rollingNdvi = computeRollingMetrics(
    series.map((s) => ({ date: `${s.month}-01`, value: s.ndvi })),
    12,
  );
  const ar1Vals = rollingNdvi.map((r) => r.rollingAr1).filter((v): v is number => v !== null);
  const ar1Mean = ar1Vals.length > 0 ? computeMean(ar1Vals) : 0;
  const ar1Std = ar1Vals.length > 1 ? Math.max(1e-6, computeSampleStd(ar1Vals)) : 1;

  const findLatestValidRow = <T>(
    arr: T[],
    predicate: (item: T) => boolean,
  ): T | null => {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (predicate(arr[i])) return arr[i];
    }
    return null;
  };

  const latestNdviRow = findLatestValidRow(series, (r) => r.ndvi !== null);
  const latestPrecipRow = findLatestValidRow(series, (r) => r.precipMm !== null);
  const latestTempRow = findLatestValidRow(series, (r) => r.tempC !== null);
  const latestAr1Row = findLatestValidRow(rollingNdvi, (r) => r.rollingAr1 !== null);
  const latestAr1 = latestAr1Row?.rollingAr1 ?? null;
  const latestAr1Month = latestAr1Row ? latestAr1Row.date.slice(0, 7) : null;

  const compositeSeries = series.map((row, idx) => {
    const ndviZ = row.ndvi !== null && Number.isFinite(ndviMean) ? (row.ndvi - ndviMean) / ndviStd : null;

    // Hydro-climatic stability: moderate deviations score near 0; extreme anomalies score negative
    const precipStabilityZ =
      row.precipMm !== null && Number.isFinite(precipMean)
        ? 0.5 - Math.abs((row.precipMm - precipMean) / precipStd)
        : null;

    // Thermal stability: positive heat extremes reduce score; benign temperatures score neutral/positive
    const thermalStabilityZ =
      row.tempC !== null && Number.isFinite(tempMean) ? -((row.tempC - tempMean) / tempStd) : null;

    // Critical slowing down theoretical inverse: lower rolling AR(1) indicates faster recovery
    const rAr1 = rollingNdvi[idx]?.rollingAr1 ?? null;
    const ar1StabilityZ = rAr1 !== null ? -((rAr1 - ar1Mean) / ar1Std) : null;

    const components: { val: number | null; w: number }[] = [
      { val: ndviZ, w: weights.ndvi },
      { val: precipStabilityZ, w: weights.precipStability },
      { val: thermalStabilityZ, w: weights.thermalStability },
      { val: ar1StabilityZ, w: weights.ar1Stability },
    ].filter((c) => c.val !== null);

    const wSum = components.reduce((acc, c) => acc + c.w, 0);
    const compositeScore =
      components.length >= 2 && wSum > 0
        ? Number((components.reduce((acc, c) => acc + (c.val as number) * c.w, 0) / wSum).toFixed(4))
        : null;

    return {
      month: row.month,
      compositeScore,
      ndviZ: ndviZ !== null ? Number(ndviZ.toFixed(4)) : null,
      precipStabilityZ: precipStabilityZ !== null ? Number(precipStabilityZ.toFixed(4)) : null,
      thermalStabilityZ: thermalStabilityZ !== null ? Number(thermalStabilityZ.toFixed(4)) : null,
      ar1StabilityZ: ar1StabilityZ !== null ? Number(ar1StabilityZ.toFixed(4)) : null,
    };
  });

  const lastComp = findLatestValidRow(compositeSeries, (c) => c.compositeScore !== null);

  const ndviLatestZ =
    latestNdviRow?.ndvi !== null && latestNdviRow?.ndvi !== undefined && Number.isFinite(ndviMean)
      ? Number(((latestNdviRow.ndvi - ndviMean) / ndviStd).toFixed(4))
      : null;

  const precipLatestZ =
    latestPrecipRow?.precipMm !== null && latestPrecipRow?.precipMm !== undefined && Number.isFinite(precipMean)
      ? Number(((latestPrecipRow.precipMm - precipMean) / precipStd).toFixed(4))
      : null;
  const precipLatestStabilityZ =
    precipLatestZ !== null ? Number((0.5 - Math.abs(precipLatestZ)).toFixed(4)) : null;

  const tempLatestZ =
    latestTempRow?.tempC !== null && latestTempRow?.tempC !== undefined && Number.isFinite(tempMean)
      ? Number(((latestTempRow.tempC - tempMean) / tempStd).toFixed(4))
      : null;
  const tempLatestStabilityZ = tempLatestZ !== null ? Number((-tempLatestZ).toFixed(4)) : null;

  const ar1LatestZ =
    latestAr1 !== null ? Number(((latestAr1 - ar1Mean) / ar1Std).toFixed(4)) : null;
  const ar1LatestStabilityZ = ar1LatestZ !== null ? Number((-ar1LatestZ).toFixed(4)) : null;

  const independentIndicators: IndicatorBaselineStatus[] = [
    {
      id: 'ndvi',
      label: 'MODIS Vegetation Vigor (NDVI)',
      units: 'ratio',
      latestValue: latestNdviRow?.ndvi ?? null,
      latestMonth: latestNdviRow?.month ?? null,
      baselineMean: Number.isFinite(ndviMean) ? Number(ndviMean.toFixed(4)) : 0,
      baselineStd: Number(ndviStd.toFixed(4)),
      latestZScore: ndviLatestZ,
      normalizedScore: ndviLatestZ,
      weight: Number(weights.ndvi.toFixed(3)),
      sourceDatasetId: 'modis-mod13q1',
    },
    {
      id: 'precipStability',
      label: 'CHIRPS Precipitation Anomaly Stability',
      units: 'mm/mo',
      latestValue: latestPrecipRow?.precipMm ?? null,
      latestMonth: latestPrecipRow?.month ?? null,
      baselineMean: Number.isFinite(precipMean) ? Number(precipMean.toFixed(2)) : 0,
      baselineStd: Number(precipStd.toFixed(2)),
      latestZScore: precipLatestZ,
      normalizedScore: precipLatestStabilityZ,
      weight: Number(weights.precipStability.toFixed(3)),
      sourceDatasetId: 'chirps-precip',
    },
    {
      id: 'thermalStability',
      label: 'ERA5-Land Thermal Anomaly Inverse',
      units: '°C',
      latestValue: latestTempRow?.tempC ?? null,
      latestMonth: latestTempRow?.month ?? null,
      baselineMean: Number.isFinite(tempMean) ? Number(tempMean.toFixed(2)) : 0,
      baselineStd: Number(tempStd.toFixed(2)),
      latestZScore: tempLatestZ,
      normalizedScore: tempLatestStabilityZ,
      weight: Number(weights.thermalStability.toFixed(3)),
      sourceDatasetId: 'era5-land',
    },
    {
      id: 'ar1Stability',
      label: 'Rolling Lag-1 Autocorrelation Inverse',
      units: 'AR(1)',
      latestValue: latestAr1,
      latestMonth: latestAr1Month,
      baselineMean: Number(ar1Mean.toFixed(4)),
      baselineStd: Number(ar1Std.toFixed(4)),
      latestZScore: ar1LatestZ,
      normalizedScore: ar1LatestStabilityZ,
      weight: Number(weights.ar1Stability.toFixed(3)),
      sourceDatasetId: 'modis-mod13q1',
    },
  ];

  // Sensitivity testing across 5 weighting regimes on a shared reference month
  const schemes: { name: string; desc: string; w: ResilienceWeights }[] = [
    {
      name: 'Equal-Weight Baseline',
      desc: 'Unbiased 0.25 uniform allocation across all four independent dimensions.',
      w: DEFAULT_EQUAL_WEIGHTS,
    },
    {
      name: 'Vegetation-Dominant (+25%)',
      desc: 'Prioritizes canopy NDVI vigor (0.40) with 0.20 across hydro-climatic & AR(1) metrics.',
      w: { ndvi: 0.4, precipStability: 0.2, thermalStability: 0.2, ar1Stability: 0.2 },
    },
    {
      name: 'Hydro-Climatic Perturbed',
      desc: 'Prioritizes precipitation and thermal forcing stability (0.35 each).',
      w: { ndvi: 0.15, precipStability: 0.35, thermalStability: 0.35, ar1Stability: 0.15 },
    },
    {
      name: 'Dynamical Recovery (AR1-Heavy)',
      desc: 'Tests sensitivity to rolling autocorrelation lag-1 (0.45 weight).',
      w: { ndvi: 0.2, precipStability: 0.15, thermalStability: 0.2, ar1Stability: 0.45 },
    },
    {
      name: 'Leave-AR1-Out Baseline',
      desc: 'Excludes dynamical AR(1) term to isolate pure state-level environmental departures.',
      w: { ndvi: 0.34, precipStability: 0.33, thermalStability: 0.33, ar1Stability: 0 },
    },
  ];

  // Prefer the latest month where all 4 dimensions exist so all 5 weighting schemes compare on the exact same month
  const refRow =
    findLatestValidRow(
      compositeSeries,
      (r) =>
        r.ndviZ !== null &&
        r.precipStabilityZ !== null &&
        r.thermalStabilityZ !== null &&
        r.ar1StabilityZ !== null,
    ) ?? lastComp;

  const evalScheme = (w: ResilienceWeights): { latest: number | null; mean: number } => {
    const nw = normalizeWeights(w);
    const vals: number[] = [];
    for (const row of compositeSeries) {
      const parts = [
        { v: row.ndviZ, w: nw.ndvi },
        { v: row.precipStabilityZ, w: nw.precipStability },
        { v: row.thermalStabilityZ, w: nw.thermalStability },
        { v: row.ar1StabilityZ, w: nw.ar1Stability },
      ].filter((p) => p.v !== null && p.w > 0);
      const ws = parts.reduce((a, b) => a + b.w, 0);
      if (parts.length >= 2 && ws > 0) {
        vals.push(parts.reduce((a, b) => a + (b.v as number) * b.w, 0) / ws);
      }
    }

    let refScore: number | null = null;
    if (refRow) {
      const refParts = [
        { v: refRow.ndviZ, w: nw.ndvi },
        { v: refRow.precipStabilityZ, w: nw.precipStability },
        { v: refRow.thermalStabilityZ, w: nw.thermalStability },
        { v: refRow.ar1StabilityZ, w: nw.ar1Stability },
      ].filter((p) => p.v !== null && p.w > 0);
      const refWs = refParts.reduce((a, b) => a + b.w, 0);
      if (refParts.length >= 2 && refWs > 0) {
        refScore = Number(
          (refParts.reduce((a, b) => a + (b.v as number) * b.w, 0) / refWs).toFixed(4),
        );
      }
    }

    return {
      latest: refScore,
      mean: vals.length > 0 ? Number(computeMean(vals).toFixed(4)) : 0,
    };
  };

  const eqEval = evalScheme(DEFAULT_EQUAL_WEIGHTS);
  const sensitivityAnalysis: SensitivitySchemeResult[] = schemes.map((sc) => {
    const res = evalScheme(sc.w);
    return {
      schemeName: sc.name,
      description: sc.desc,
      weights: { ...sc.w },
      latestComposite: res.latest,
      seriesMean: res.mean,
      deltaFromEqualWeight:
        res.latest !== null && eqEval.latest !== null
          ? Number((res.latest - eqEval.latest).toFixed(4))
          : null,
    };
  });

  return {
    label: 'EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT',
    methodologySummary:
      'Linear weighted sum of standardized baseline departures across independent satellite vegetation, precipitation, reanalysis thermal, and rolling AR(1) recovery dimensions.',
    normalizationMethod: 'Full-record z-score standardization (x - μ) / σ relative to site historical baseline.',
    disclaimer:
      'EXPERIMENTAL RESEARCH OUTPUT ONLY: This composite index summarizes multidimensional statistical departures across observed and reanalysis indicators. It is NOT a validated probability of ecosystem collapse and must be interpreted alongside individual indicator baselines.',
    independentIndicators,
    compositeSeries,
    latestCompositeScore: lastComp?.compositeScore ?? null,
    latestCompositeMonth: lastComp?.month ?? null,
    sensitivityReferenceMonth: refRow?.month ?? null,
    sensitivityAnalysis,
    baselineComparisonNote:
      'Compare the multidimensional composite trajectory against standalone NDVI: periods where NDVI appears stable while AR(1) or hydro-climatic variance diverges illustrate potential blind spots of single-indicator monitoring.',
  };
}
