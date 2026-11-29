import type {
  ChangePointResult,
  RollingSeriesPoint,
  SeasonalDecompositionPoint,
  TemporalAnalysisResult,
  TimeSeriesPoint,
} from './types';

/**
 * Standard Normal CDF approximation (Abramowitz & Stegun 7.1.26)
 * Accurate to |error| < 1.5e-7.
 */
export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

export function twoTailedPFromZ(z: number): number {
  if (!Number.isFinite(z)) return 1;
  return Math.max(0, Math.min(1, 2 * (1 - normalCdf(Math.abs(z)))));
}

export function computeMean(values: number[]): number {
  if (values.length === 0) return NaN;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function computeSampleStd(values: number[]): number {
  if (values.length < 2) return 0;
  const m = computeMean(values);
  const ss = values.reduce((acc, v) => acc + (v - m) ** 2, 0);
  return Math.sqrt(ss / (values.length - 1));
}

export function computeMedian(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function lag1Autocorrelation(values: number[]): number {
  if (values.length < 4) return NaN;
  const x = values.slice(0, -1);
  const y = values.slice(1);
  const mx = computeMean(x);
  const my = computeMean(y);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom === 0 ? 0 : num / denom;
}

/**
 * Mann-Kendall non-parametric trend test with tie correction,
 * paired with Theil-Sen median slope (in units per year).
 */
export function mannKendallAndTheilSen(
  timesYears: number[],
  values: number[],
): {
  s: number;
  tau: number;
  z: number;
  pValue: number;
  theilSenSlope: number;
} {
  const n = values.length;
  if (n < 4) {
    return { s: 0, tau: 0, z: 0, pValue: 1, theilSenSlope: 0 };
  }

  let s = 0;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const diff = values[j] - values[i];
      if (diff > 0) s += 1;
      else if (diff < 0) s -= 1;

      const dt = timesYears[j] - timesYears[i];
      if (dt > 0) {
        slopes.push(diff / dt);
      }
    }
  }

  // Tie groups for variance correction
  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  let tieTerm = 0;
  for (const tp of counts.values()) {
    if (tp > 1) {
      tieTerm += tp * (tp - 1) * (2 * tp + 5);
    }
  }

  const varS = (n * (n - 1) * (2 * n + 5) - tieTerm) / 18;
  let z = 0;
  if (varS > 0) {
    if (s > 0) z = (s - 1) / Math.sqrt(varS);
    else if (s < 0) z = (s + 1) / Math.sqrt(varS);
  }

  const totalPairs = (n * (n - 1)) / 2;
  const tau = totalPairs > 0 ? s / totalPairs : 0;
  const pValue = twoTailedPFromZ(z);
  const theilSenSlope = slopes.length > 0 ? computeMedian(slopes) : 0;

  return { s, tau, z, pValue, theilSenSlope };
}

/**
 * Ordinary Least Squares linear regression with normal approximation p-value.
 */
export function olsRegression(
  timesYears: number[],
  values: number[],
): { slope: number; intercept: number; pValue: number } {
  const n = values.length;
  if (n < 3) return { slope: 0, intercept: values[0] ?? 0, pValue: 1 };

  const t0 = timesYears[0];
  const x = timesYears.map((t) => t - t0);
  const mx = computeMean(x);
  const my = computeMean(values);

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    sxx += dx * dx;
    sxy += dx * (values[i] - my);
  }
  if (sxx === 0) return { slope: 0, intercept: my, pValue: 1 };

  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const err = values[i] - (intercept + slope * x[i]);
    sse += err * err;
  }
  const seSlope = Math.sqrt(sse / Math.max(1, n - 2) / sxx);
  const tStat = seSlope > 0 ? slope / seSlope : 0;
  const pValue = twoTailedPFromZ(tStat);
  return { slope, intercept, pValue };
}

/**
 * Rolling variance and lag-1 autocorrelation over a trailing window.
 * Preserves index alignment and marks windows with < 60% valid points as null.
 */
export function computeRollingMetrics(
  points: TimeSeriesPoint[],
  windowSize: number,
): RollingSeriesPoint[] {
  const minValid = Math.max(4, Math.ceil(windowSize * 0.6));
  return points.map((pt, idx) => {
    if (idx < windowSize - 1) {
      return {
        date: pt.date,
        value: pt.value,
        rollingVariance: null,
        rollingAr1: null,
      };
    }
    const slice = points.slice(idx - windowSize + 1, idx + 1);
    const valid = slice.map((p) => p.value).filter((v): v is number => v !== null && Number.isFinite(v));
    if (valid.length < minValid) {
      return {
        date: pt.date,
        value: pt.value,
        rollingVariance: null,
        rollingAr1: null,
      };
    }
    const sd = computeSampleStd(valid);
    const ar1 = lag1Autocorrelation(valid);
    return {
      date: pt.date,
      value: pt.value,
      rollingVariance: Number((sd * sd).toFixed(6)),
      rollingAr1: Number.isFinite(ar1) ? Number(ar1.toFixed(4)) : null,
    };
  });
}

/**
 * Additive seasonal decomposition: Y_t = Trend_t + Seasonal_t + Residual_t
 * Uses centered moving average of length `period` (e.g. 12 for monthly, 23 for 16-day MODIS)
 * and averages detrended values per seasonal phase.
 */
export function decomposeSeasonalAdditive(
  points: TimeSeriesPoint[],
  period: number,
): SeasonalDecompositionPoint[] {
  const n = points.length;
  if (n < period * 2) {
    return points.map((p) => ({
      date: p.date,
      observed: p.value,
      trend: null,
      seasonal: null,
      residual: null,
    }));
  }

  const half = Math.floor(period / 2);
  const trend: (number | null)[] = new Array(n).fill(null);

  for (let i = half; i < n - half; i++) {
    const start = i - half;
    const end = period % 2 === 0 ? i + half : i + half + 1;
    const win = points
      .slice(start, end)
      .map((p) => p.value)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (win.length >= Math.ceil(period * 0.6)) {
      trend[i] = computeMean(win);
    }
  }

  // Average detrended seasonal component per cycle position
  const phaseBuckets: number[][] = Array.from({ length: period }, () => []);
  for (let i = 0; i < n; i++) {
    const val = points[i].value;
    const tr = trend[i];
    if (val !== null && tr !== null) {
      phaseBuckets[i % period].push(val - tr);
    }
  }

  const rawSeasonal = phaseBuckets.map((b) => (b.length > 0 ? computeMean(b) : 0));
  const seasonalMean = computeMean(rawSeasonal);
  const centeredSeasonal = rawSeasonal.map((s) => s - seasonalMean);

  return points.map((p, i) => {
    const tr = trend[i];
    const seas = centeredSeasonal[i % period];
    const res = p.value !== null && tr !== null ? p.value - tr - seas : null;
    return {
      date: p.date,
      observed: p.value,
      trend: tr !== null ? Number(tr.toFixed(4)) : null,
      seasonal: Number(seas.toFixed(4)),
      residual: res !== null ? Number(res.toFixed(4)) : null,
    };
  });
}

/**
 * Pettitt (1979) non-parametric change-point test + CUSUM trajectory.
 */
export function detectPettittChangePoint(points: TimeSeriesPoint[]): ChangePointResult | null {
  const valid = points
    .map((p, i) => ({ date: p.date, value: p.value, origIdx: i }))
    .filter((p): p is { date: string; value: number; origIdx: number } => p.value !== null && Number.isFinite(p.value));

  const n = valid.length;
  if (n < 12) return null;

  const meanAll = computeMean(valid.map((v) => v.value));
  let cum = 0;
  const cusumSeries = valid.map((v) => {
    cum += v.value - meanAll;
    return { date: v.date, cusum: Number(cum.toFixed(4)) };
  });

  let maxAbsU = -1;
  let bestIdx = 0;
  for (let t = 0; t < n - 1; t++) {
    let u = 0;
    for (let i = 0; i <= t; i++) {
      for (let j = t + 1; j < n; j++) {
        if (valid[j].value > valid[i].value) u += 1;
        else if (valid[j].value < valid[i].value) u -= 1;
      }
    }
    if (Math.abs(u) > maxAbsU) {
      maxAbsU = Math.abs(u);
      bestIdx = t;
    }
  }

  // Approximate p-value: p ≈ 2 * exp((-6 * K^2) / (n^3 + n^2))
  const pValue = Math.min(1, 2 * Math.exp((-6 * maxAbsU * maxAbsU) / (n ** 3 + n ** 2)));
  const before = valid.slice(0, bestIdx + 1).map((v) => v.value);
  const after = valid.slice(bestIdx + 1).map((v) => v.value);

  return {
    index: valid[bestIdx].origIdx,
    date: valid[bestIdx].date,
    pettittK: maxAbsU,
    pValue: Number(pValue.toFixed(5)),
    significant: pValue < 0.05,
    meanBefore: Number(computeMean(before).toFixed(4)),
    meanAfter: Number(computeMean(after).toFixed(4)),
    cusumSeries,
  };
}

function dateToDecimalYear(dateStr: string): number {
  const ms = Date.parse(dateStr);
  if (Number.isNaN(ms)) return 2000;
  return 1970 + ms / (365.2425 * 24 * 3600 * 1000);
}

/**
 * Runs complete temporal analysis pipeline on an observed time series.
 */
export function runTemporalAnalysis(
  points: TimeSeriesPoint[],
  options: { indicatorName: string; units: string; period: number; rollingWindow: number },
): TemporalAnalysisResult {
  const validPairs = points
    .map((p) => ({ date: p.date, t: dateToDecimalYear(p.date), v: p.value }))
    .filter((p): p is { date: string; t: number; v: number } => p.v !== null && Number.isFinite(p.v));

  const values = validPairs.map((p) => p.v);
  const times = validPairs.map((p) => p.t);

  const mean = values.length > 0 ? computeMean(values) : 0;
  const stdDev = values.length > 1 ? computeSampleStd(values) : 0;
  const min = values.length > 0 ? Math.min(...values) : 0;
  const max = values.length > 0 ? Math.max(...values) : 0;

  const ols = olsRegression(times, values);
  const mk = mannKendallAndTheilSen(times, values);
  const overallAr1 = lag1Autocorrelation(values);
  const rollingSeries = computeRollingMetrics(points, options.rollingWindow);
  const seasonalDecomposition = decomposeSeasonalAdditive(points, options.period);
  const changePoint = detectPettittChangePoint(points);

  return {
    indicatorName: options.indicatorName,
    units: options.units,
    totalObservations: points.length,
    validObservations: values.length,
    missingRate: points.length > 0 ? Number(((points.length - values.length) / points.length).toFixed(4)) : 1,
    mean: Number(mean.toFixed(4)),
    stdDev: Number(stdDev.toFixed(4)),
    min: Number(min.toFixed(4)),
    max: Number(max.toFixed(4)),
    olsSlopePerYear: Number(ols.slope.toFixed(5)),
    olsIntercept: Number(ols.intercept.toFixed(4)),
    olsPValue: Number(ols.pValue.toFixed(5)),
    theilSenSlopePerYear: Number(mk.theilSenSlope.toFixed(5)),
    mannKendallTau: Number(mk.tau.toFixed(4)),
    mannKendallS: mk.s,
    mannKendallZ: Number(mk.z.toFixed(4)),
    mannKendallPValue: Number(mk.pValue.toFixed(5)),
    overallLag1Autocorr: Number.isFinite(overallAr1) ? Number(overallAr1.toFixed(4)) : 0,
    rollingWindowSize: options.rollingWindow,
    rollingSeries,
    seasonalDecomposition,
    changePoint,
  };
}
