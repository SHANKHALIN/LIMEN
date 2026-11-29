import test from 'node:test';
import assert from 'node:assert/strict';
import { applyModisQualityFilter, decodeModisViQuality, scaleModisVi } from './qualityFilter';
import {
  computeRollingMetrics,
  lag1Autocorrelation,
  mannKendallAndTheilSen,
  olsRegression,
  runTemporalAnalysis,
} from './statistics';
import { pearsonCorrelation, spearmanCorrelation } from './crossIndicator';
import { runSpatialAnalysis } from './spatialAnalysis';
import { runSyntheticValidationSuite } from './validation';
import { runExperimentalResilienceAssessment } from './resilienceEngine';

test('MODIS VI_Quality bitmask decoding and scaling', () => {
  assert.equal(decodeModisViQuality(0), 'GOOD');
  assert.equal(decodeModisViQuality(1), 'MARGINAL');
  assert.equal(decodeModisViQuality(2), 'CLOUDY');
  assert.equal(decodeModisViQuality(3), 'MISSING');
  assert.equal(decodeModisViQuality(null), 'MISSING');

  assert.equal(scaleModisVi(8002), 0.8002);
  assert.equal(scaleModisVi(-3000), null);
  assert.equal(scaleModisVi(12000), null);

  const filtered = applyModisQualityFilter([
    { modisDate: 'A2024001', date: '2024-01-01', ndviRaw: 7500, eviRaw: 4100, viQuality: 0, tile: 'h26v06', procDate: null },
    { modisDate: 'A2024017', date: '2024-01-17', ndviRaw: 6200, eviRaw: 3500, viQuality: 2, tile: 'h26v06', procDate: null },
  ]);
  assert.equal(filtered[0].usable, true);
  assert.equal(filtered[0].ndvi, 0.75);
  assert.equal(filtered[1].usable, false);
  assert.equal(filtered[1].ndvi, null);
});

test('Mann-Kendall, Theil-Sen, and OLS recover exact synthetic slope', () => {
  const times = Array.from({ length: 24 }, (_, i) => 2020 + i / 12);
  const values = times.map((t) => 0.5 + 0.03 * (t - 2020));
  const mk = mannKendallAndTheilSen(times, values);
  const ols = olsRegression(times, values);

  assert.ok(Math.abs(mk.theilSenSlope - 0.03) < 1e-4);
  assert.equal(mk.tau, 1);
  assert.ok(mk.pValue < 1e-4);
  assert.ok(Math.abs(ols.slope - 0.03) < 1e-4);
});

test('Lag-1 autocorrelation and rolling metrics handle missing gaps', () => {
  const ar1 = lag1Autocorrelation([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(ar1 > 0.99);

  const pts = Array.from({ length: 15 }, (_, i) => ({
    date: `2024-${String((i % 12) + 1).padStart(2, '0')}-01`,
    value: i === 5 ? null : 0.6 + 0.01 * i,
  }));
  const rolling = computeRollingMetrics(pts, 10);
  assert.equal(rolling.length, 15);
  assert.equal(rolling[0].rollingVariance, null);
  assert.ok(rolling[14].rollingVariance !== null);
  assert.ok(rolling[14].rollingAr1 !== null);
});

test('Pearson and Spearman correlation metrics', () => {
  const xs = [1, 2, 3, 4, 5, 6, 7, 8];
  const ys = [2, 4, 6, 8, 10, 12, 14, 16];
  const p = pearsonCorrelation(xs, ys);
  const s = spearmanCorrelation(xs, ys);
  assert.ok(p.r > 0.999);
  assert.ok(s.rho > 0.999);
  assert.ok(p.p < 0.001);
});

test('Spatial analysis detects clustering vs dispersion with Moran I', () => {
  const clustered = runSpatialAnalysis({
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
  });
  assert.ok(clustered.moransI > 0.4);
  assert.ok(clustered.moransPValue < 0.05);
  assert.equal(clustered.anomalyGrid.length, 16);
});

test('Full synthetic validation suite passes 100%', () => {
  const report = runSyntheticValidationSuite();
  assert.equal(report.dataTag, 'SYNTHETIC TEST DATA');
  assert.equal(report.passedTests, report.totalTests);
});

test('Temporal analysis handles mostly-missing series safely', () => {
  const sparse = [
    { date: '2024-01-01', value: null },
    { date: '2024-02-01', value: 0.5 },
    { date: '2024-03-01', value: null },
  ];
  const res = runTemporalAnalysis(sparse, {
    indicatorName: 'SPARSE',
    units: 'ratio',
    period: 12,
    rollingWindow: 6,
  });
  assert.equal(res.validObservations, 1);
  assert.equal(res.changePoint, null);
});

test('Resilience assessment resolves latest valid composite despite trailing incomplete months', () => {
  const alignedSeries = Array.from({ length: 18 }, (_, i) => {
    const year = 2024 + Math.floor(i / 12);
    const monthNum = (i % 12) + 1;
    const month = `${year}-${String(monthNum).padStart(2, '0')}`;
    const isTrailingNoModis = i >= 16;
    return {
      month,
      ndvi: isTrailingNoModis ? null : 0.42 + 0.05 * Math.sin(i),
      evi: isTrailingNoModis ? null : 0.28 + 0.03 * Math.sin(i),
      precipMm: i >= 14 ? null : 180 + 90 * Math.cos(i),
      tempC: i === 17 ? null : 25 + 4 * Math.sin(i * 0.5),
      soilMoisture: 0.35,
    };
  });

  const res = runExperimentalResilienceAssessment({
    alignedMonths: alignedSeries.length,
    dateRange: [alignedSeries[0].month, alignedSeries[alignedSeries.length - 1].month],
    pairs: [],
    alignedSeries,
  });

  assert.equal(res.compositeSeries[17].compositeScore, null);
  assert.ok(res.latestCompositeScore !== null);
  assert.equal(res.latestCompositeMonth, '2025-05');
  assert.equal(res.sensitivityReferenceMonth, '2025-02');
  for (const ind of res.independentIndicators) {
    assert.ok(ind.latestValue !== null);
    assert.ok(ind.normalizedScore !== null);
  }
  const vegScheme = res.sensitivityAnalysis.find((s) => s.schemeName.includes('Vegetation'));
  assert.ok(vegScheme && vegScheme.latestComposite !== null);
});
