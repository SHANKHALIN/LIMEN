import { computeMean, twoTailedPFromZ } from './statistics';
import type {
  ChirpsObservation,
  CorrelationPair,
  CrossIndicatorResult,
  Era5Observation,
  ModisObservation,
} from './types';

function rankWithTies(values: number[]): number[] {
  const indexed = values.map((v, idx) => ({ v, idx })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].idx] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function pearsonCorrelation(
  xs: number[],
  ys: number[],
): { r: number; p: number; ciLow: number; ciHigh: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 4) return { r: 0, p: 1, ciLow: -1, ciHigh: 1 };

  const mx = computeMean(xs);
  const my = computeMean(ys);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom === 0) return { r: 0, p: 1, ciLow: 0, ciHigh: 0 };

  const r = Math.max(-0.999999, Math.min(0.999999, num / denom));
  const t = r * Math.sqrt((n - 2) / Math.max(1e-9, 1 - r * r));
  const p = twoTailedPFromZ(t);

  // Fisher z 95% confidence interval
  const z = 0.5 * Math.log((1 + r) / (1 - r));
  const se = 1 / Math.sqrt(Math.max(1, n - 3));
  const ciLow = Math.tanh(z - 1.96 * se);
  const ciHigh = Math.tanh(z + 1.96 * se);

  return {
    r: Number(r.toFixed(4)),
    p: Number(p.toFixed(5)),
    ciLow: Number(ciLow.toFixed(4)),
    ciHigh: Number(ciHigh.toFixed(4)),
  };
}

export function spearmanCorrelation(xs: number[], ys: number[]): { rho: number; p: number } {
  if (xs.length < 4 || ys.length < 4) return { rho: 0, p: 1 };
  const rx = rankWithTies(xs);
  const ry = rankWithTies(ys);
  const res = pearsonCorrelation(rx, ry);
  return { rho: res.r, p: res.p };
}

function buildPair(
  xName: string,
  yName: string,
  rows: { x: number | null; y: number | null }[],
): CorrelationPair {
  const valid = rows.filter(
    (r): r is { x: number; y: number } => r.x !== null && r.y !== null && Number.isFinite(r.x) && Number.isFinite(r.y),
  );
  const xs = valid.map((r) => r.x);
  const ys = valid.map((r) => r.y);
  const pRes = pearsonCorrelation(xs, ys);
  const sRes = spearmanCorrelation(xs, ys);

  // Lagged correlation: X(t - lag) vs Y(t)
  const lagCorrelations: { lagMonths: number; r: number; n: number }[] = [];
  for (const lag of [0, 1, 2, 3]) {
    const lx: number[] = [];
    const ly: number[] = [];
    for (let i = lag; i < rows.length; i++) {
      const xv = rows[i - lag].x;
      const yv = rows[i].y;
      if (xv !== null && yv !== null && Number.isFinite(xv) && Number.isFinite(yv)) {
        lx.push(xv);
        ly.push(yv);
      }
    }
    const lc = pearsonCorrelation(lx, ly);
    lagCorrelations.push({ lagMonths: lag, r: lc.r, n: lx.length });
  }

  return {
    xName,
    yName,
    n: valid.length,
    pearsonR: pRes.r,
    pearsonP: pRes.p,
    ci95Low: pRes.ciLow,
    ci95High: pRes.ciHigh,
    spearmanRho: sRes.rho,
    spearmanP: sRes.p,
    lagCorrelations,
    causationDisclaimer:
      'Statistical association only; shared monsoon seasonality and unmeasured salinity/tidal covariates prevent causal inference.',
  };
}

/**
 * Aligns 16-day MODIS NDVI/EVI to monthly means and joins with monthly CHIRPS & ERA5-Land.
 */
export function runCrossIndicatorAnalysis(
  modis: ModisObservation[],
  chirps: ChirpsObservation[],
  era5: Era5Observation[],
): CrossIndicatorResult {
  const modisMonthly = new Map<string, { ndvi: number[]; evi: number[] }>();
  for (const m of modis) {
    if (!m.usable || m.ndvi === null) continue;
    const month = m.date.slice(0, 7);
    const bucket = modisMonthly.get(month) ?? { ndvi: [], evi: [] };
    bucket.ndvi.push(m.ndvi);
    if (m.evi !== null) bucket.evi.push(m.evi);
    modisMonthly.set(month, bucket);
  }

  const chirpsMap = new Map<string, number | null>();
  for (const c of chirps) {
    chirpsMap.set(c.date.slice(0, 7), c.precipMm);
  }

  const era5Monthly = new Map<string, { temps: number[]; moist: number[] }>();
  for (const e of era5) {
    const month = e.date.slice(0, 7);
    const bucket = era5Monthly.get(month) ?? { temps: [], moist: [] };
    if (e.tempMeanC !== null) bucket.temps.push(e.tempMeanC);
    if (e.soilMoistureM3M3 !== null) bucket.moist.push(e.soilMoistureM3M3);
    era5Monthly.set(month, bucket);
  }

  const allMonths = Array.from(
    new Set([...modisMonthly.keys(), ...chirpsMap.keys(), ...era5Monthly.keys()]),
  ).sort();

  const alignedSeries = allMonths.map((month) => {
    const mb = modisMonthly.get(month);
    const eb = era5Monthly.get(month);
    return {
      month,
      ndvi: mb && mb.ndvi.length > 0 ? Number(computeMean(mb.ndvi).toFixed(4)) : null,
      evi: mb && mb.evi.length > 0 ? Number(computeMean(mb.evi).toFixed(4)) : null,
      precipMm: chirpsMap.get(month) ?? null,
      tempC: eb && eb.temps.length > 0 ? Number(computeMean(eb.temps).toFixed(2)) : null,
      soilMoisture: eb && eb.moist.length > 0 ? Number(computeMean(eb.moist).toFixed(4)) : null,
    };
  });

  const pairs: CorrelationPair[] = [
    buildPair(
      'CHIRPS Precipitation (mm/mo)',
      'MODIS NDVI',
      alignedSeries.map((r) => ({ x: r.precipMm, y: r.ndvi })),
    ),
    buildPair(
      'ERA5-Land Temp (°C)',
      'MODIS NDVI',
      alignedSeries.map((r) => ({ x: r.tempC, y: r.ndvi })),
    ),
    buildPair(
      'ERA5-Land Soil Moisture (m³/m³)',
      'MODIS EVI',
      alignedSeries.map((r) => ({ x: r.soilMoisture, y: r.evi })),
    ),
    buildPair(
      'CHIRPS Precipitation (mm/mo)',
      'ERA5-Land Soil Moisture (m³/m³)',
      alignedSeries.map((r) => ({ x: r.precipMm, y: r.soilMoisture })),
    ),
  ];

  const validDates = alignedSeries.filter(
    (r) => r.ndvi !== null && (r.precipMm !== null || r.tempC !== null),
  );

  return {
    alignedMonths: validDates.length,
    dateRange: validDates.length > 0 ? [validDates[0].month, validDates[validDates.length - 1].month] : null,
    pairs,
    alignedSeries,
  };
}
