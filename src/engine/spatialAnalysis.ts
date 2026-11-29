import { computeMean, computeSampleStd, twoTailedPFromZ } from './statistics';
import type { ModisSpatialGrid, SpatialAnalysisResult } from './types';

/**
 * Spatial analysis on a real 2D MODIS 250m grid subset.
 * Computes spatial distribution, heterogeneity (CV), Global Moran's I
 * using Queen contiguity weights (8-neighbor), and per-pixel Z-score anomalies.
 */
export function runSpatialAnalysis(grid: ModisSpatialGrid): SpatialAnalysisResult {
  const { nrows, ncols, values } = grid;
  const validValues = values.filter((v): v is number => v !== null && Number.isFinite(v));

  if (validValues.length < 4) {
    return {
      date: grid.date,
      nrows,
      ncols,
      cellSizeMeters: grid.cellSizeMeters,
      validPixels: validValues.length,
      totalPixels: values.length,
      spatialMean: validValues[0] ?? 0,
      spatialStd: 0,
      coefficientOfVariation: 0,
      minVal: validValues[0] ?? 0,
      maxVal: validValues[0] ?? 0,
      moransI: 0,
      expectedMoransI: 0,
      moransZScore: 0,
      moransPValue: 1,
      anomalyGrid: values.map(() => null),
    };
  }

  const mean = computeMean(validValues);
  const std = computeSampleStd(validValues);
  const cv = mean !== 0 ? std / Math.abs(mean) : 0;
  const minVal = Math.min(...validValues);
  const maxVal = Math.max(...validValues);

  // Queen contiguity Global Moran's I across valid pixels
  const n = validValues.length;
  let S0 = 0;
  let numerator = 0;
  let denom = 0;

  for (let i = 0; i < nrows * ncols; i++) {
    const xi = values[i];
    if (xi === null || !Number.isFinite(xi)) continue;
    const di = xi - mean;
    denom += di * di;

    const r1 = Math.floor(i / ncols);
    const c1 = i % ncols;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r2 = r1 + dr;
        const c2 = c1 + dc;
        if (r2 < 0 || r2 >= nrows || c2 < 0 || c2 >= ncols) continue;
        const j = r2 * ncols + c2;
        const xj = values[j];
        if (xj === null || !Number.isFinite(xj)) continue;
        S0 += 1;
        numerator += di * (xj - mean);
      }
    }
  }

  const moransI = S0 > 0 && denom > 0 ? (n / S0) * (numerator / denom) : 0;
  const expectedI = n > 1 ? -1 / (n - 1) : 0;

  // Approximate variance under normality assumption for regular grid
  let S1 = 0;
  let S2 = 0;
  for (let i = 0; i < nrows * ncols; i++) {
    const xi = values[i];
    if (xi === null || !Number.isFinite(xi)) continue;
    const r1 = Math.floor(i / ncols);
    const c1 = i % ncols;
    let rowSum = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r2 = r1 + dr;
        const c2 = c1 + dc;
        if (r2 >= 0 && r2 < nrows && c2 >= 0 && c2 < ncols) {
          const xj = values[r2 * ncols + c2];
          if (xj !== null && Number.isFinite(xj)) {
            rowSum += 1;
            S1 += 2; // symmetric weights w_ij = w_ji = 1 -> 0.5*(1+1)^2 = 2
          }
        }
      }
    }
    S2 += (2 * rowSum) ** 2;
  }

  const varI =
    S0 > 0 && n > 2
      ? (n * n * S1 - n * S2 + 3 * S0 * S0) / ((n * n - 1) * S0 * S0) - expectedI * expectedI
      : 0.01;
  const zScore = varI > 0 ? (moransI - expectedI) / Math.sqrt(varI) : 0;
  const pValue = twoTailedPFromZ(zScore);

  const anomalyGrid = values.map((v) => {
    if (v === null || !Number.isFinite(v) || std === 0) return null;
    return Number(((v - mean) / std).toFixed(3));
  });

  return {
    date: grid.date,
    nrows,
    ncols,
    cellSizeMeters: grid.cellSizeMeters,
    validPixels: n,
    totalPixels: values.length,
    spatialMean: Number(mean.toFixed(4)),
    spatialStd: Number(std.toFixed(4)),
    coefficientOfVariation: Number(cv.toFixed(4)),
    minVal: Number(minVal.toFixed(4)),
    maxVal: Number(maxVal.toFixed(4)),
    moransI: Number(moransI.toFixed(4)),
    expectedMoransI: Number(expectedI.toFixed(4)),
    moransZScore: Number(zScore.toFixed(3)),
    moransPValue: Number(pValue.toFixed(5)),
    anomalyGrid,
  };
}
