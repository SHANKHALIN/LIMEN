/**
 * LIMEN Mini v0.1.0 — Core Scientific Domain & Provenance Types
 * Strictly distinguishes observed environmental data, derived statistics,
 * experimental composite assessments, and labelled SYNTHETIC TEST DATA.
 */

export type DataAvailabilityStatus = 'CONNECTED' | 'PARTIAL' | 'UNAVAILABLE';

export type DataOriginKind =
  | 'OBSERVED_SATELLITE'
  | 'REANALYSIS_MODEL'
  | 'GRIDDED_GAUGE_SATELLITE'
  | 'USER_IMPORTED'
  | 'SYNTHETIC_TEST_DATA';

export interface DatasetProvenance {
  id: string;
  datasetName: string;
  provider: string;
  productIdentifier: string;
  version: string;
  spatialResolution: string;
  temporalCoverage: string;
  acquisitionDate: string | null;
  processingDate: string | null;
  sourceReference: string;
  sourceUrl: string;
  licence: string;
  processingMethodology: string;
  status: DataAvailabilityStatus;
  statusDetail: string;
  originKind: DataOriginKind;
  recordCount: number;
  uncertaintyNote: string;
}

export interface StudySite {
  id: string;
  name: string;
  sector: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  description: string;
  ecologicalZone: string;
}

export interface ModisObservation {
  modisDate: string; // e.g. A2024001
  date: string; // YYYY-MM-DD
  ndviRaw: number | null;
  eviRaw: number | null;
  ndvi: number | null; // scaled 0.0001
  evi: number | null; // scaled 0.0001
  viQuality: number | null;
  qaClass: 'GOOD' | 'MARGINAL' | 'CLOUDY' | 'MISSING';
  usable: boolean;
  tile: string;
  procDate: string | null;
}

export interface ModisSpatialGrid {
  date: string;
  modisDate: string;
  nrows: number;
  ncols: number;
  cellSizeMeters: number;
  centerLat: number;
  centerLon: number;
  values: (number | null)[]; // scaled NDVI row-major
  usableCount: number;
  totalCount: number;
}

export interface ChirpsObservation {
  date: string; // YYYY-MM-01
  precipMm: number | null; // mm/month
  version: 'v3.0' | 'v2.0';
  sourceEndpoint: string;
}

export interface Era5Observation {
  date: string; // YYYY-MM-01 or YYYY-MM-DD
  tempMeanC: number | null;
  soilMoistureM3M3: number | null;
  precipSumMm: number | null;
  gridLat: number;
  gridLon: number;
}

export interface MangroveExtentPoint {
  year: number;
  extentHa: number;
  lower95Ha: number | null;
  upper95Ha: number | null;
  scope: 'INDIA_NATIONAL_GMW' | 'SUNDARBANS_USER_IMPORT';
  version: string;
}

export interface SatelliteScene {
  id: string;
  collection: 'sentinel-2-l2a' | 'landsat-c2-l2' | 'nasa-gibs';
  platform: string;
  datetime: string;
  date: string;
  cloudCoverPct: number | null;
  bbox: [number, number, number, number];
  previewUrl: string | null;
  stacSelfUrl: string | null;
  productNote: string;
  isVisualOnly: boolean;
}

export interface GibsLayerSpec {
  id: string;
  title: string;
  layerId: string;
  satellite: string;
  product: string;
  resolution: string;
  format: 'jpg' | 'png';
  tileMatrixSet: string;
  startDate: string;
  endDate: string;
  isQuantitative: boolean;
  note: string;
}

export interface TimeSeriesPoint {
  date: string;
  value: number | null;
  usable?: boolean;
  qaLabel?: string;
}

export interface RollingSeriesPoint {
  date: string;
  value: number | null;
  rollingVariance: number | null;
  rollingAr1: number | null;
}

export interface SeasonalDecompositionPoint {
  date: string;
  observed: number | null;
  trend: number | null;
  seasonal: number | null;
  residual: number | null;
}

export interface ChangePointResult {
  index: number;
  date: string;
  pettittK: number;
  pValue: number;
  significant: boolean;
  meanBefore: number;
  meanAfter: number;
  cusumSeries: { date: string; cusum: number }[];
}

export interface TemporalAnalysisResult {
  indicatorName: string;
  units: string;
  totalObservations: number;
  validObservations: number;
  missingRate: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  olsSlopePerYear: number;
  olsIntercept: number;
  olsPValue: number;
  theilSenSlopePerYear: number;
  mannKendallTau: number;
  mannKendallS: number;
  mannKendallZ: number;
  mannKendallPValue: number;
  overallLag1Autocorr: number;
  rollingWindowSize: number;
  rollingSeries: RollingSeriesPoint[];
  seasonalDecomposition: SeasonalDecompositionPoint[];
  changePoint: ChangePointResult | null;
}

export interface SpatialAnalysisResult {
  date: string;
  nrows: number;
  ncols: number;
  cellSizeMeters: number;
  validPixels: number;
  totalPixels: number;
  spatialMean: number;
  spatialStd: number;
  coefficientOfVariation: number;
  minVal: number;
  maxVal: number;
  moransI: number;
  expectedMoransI: number;
  moransZScore: number;
  moransPValue: number;
  anomalyGrid: (number | null)[]; // Z-score anomaly per pixel
}

export interface CorrelationPair {
  xName: string;
  yName: string;
  n: number;
  pearsonR: number;
  pearsonP: number;
  ci95Low: number;
  ci95High: number;
  spearmanRho: number;
  spearmanP: number;
  lagCorrelations: { lagMonths: number; r: number; n: number }[];
  causationDisclaimer: string;
}

export interface CrossIndicatorResult {
  alignedMonths: number;
  dateRange: [string, string] | null;
  pairs: CorrelationPair[];
  alignedSeries: {
    month: string;
    ndvi: number | null;
    evi: number | null;
    precipMm: number | null;
    tempC: number | null;
    soilMoisture: number | null;
  }[];
}

export interface IndicatorBaselineStatus {
  id: string;
  label: string;
  units: string;
  latestValue: number | null;
  latestMonth?: string | null;
  baselineMean: number;
  baselineStd: number;
  latestZScore: number | null;
  normalizedScore: number | null; // oriented so higher = higher relative vigor/stability
  weight: number;
  sourceDatasetId: string;
}

export interface SensitivitySchemeResult {
  schemeName: string;
  description: string;
  weights: Record<string, number>;
  latestComposite: number | null;
  seriesMean: number;
  deltaFromEqualWeight: number | null;
}

export interface ExperimentalResilienceResult {
  label: 'EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT';
  methodologySummary: string;
  normalizationMethod: string;
  disclaimer: string;
  independentIndicators: IndicatorBaselineStatus[];
  compositeSeries: {
    month: string;
    compositeScore: number | null;
    ndviZ: number | null;
    precipStabilityZ: number | null;
    thermalStabilityZ: number | null;
    ar1StabilityZ: number | null;
  }[];
  latestCompositeScore: number | null;
  latestCompositeMonth?: string | null;
  sensitivityReferenceMonth?: string | null;
  sensitivityAnalysis: SensitivitySchemeResult[];
  baselineComparisonNote: string;
}

export interface UncertaintySummary {
  overallConfidenceNote: string;
  modisMissingPct: number;
  modisCloudOrMarginalPct: number;
  chirpsMissingPct: number;
  era5MissingPct: number;
  spatialScaleMismatch: string;
  reanalysisUncertaintyNote: string;
  temporalAlignmentLossCount: number;
}

export interface ValidationTestCaseResult {
  id: string;
  name: string;
  category: 'STATISTICS' | 'QUALITY_FILTER' | 'SEASONALITY' | 'CHANGE_POINT' | 'RESILIENCE_SENSITIVITY' | 'REPRODUCIBILITY';
  dataTag: 'SYNTHETIC TEST DATA';
  passed: boolean;
  expected: string;
  actual: string;
  detail: string;
}

export interface ValidationReport {
  executedAt: string;
  dataTag: 'SYNTHETIC TEST DATA';
  totalTests: number;
  passedTests: number;
  cases: ValidationTestCaseResult[];
}
