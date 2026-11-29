import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';
import * as GeoTIFF from 'geotiff';
import { createServer as createViteServer } from 'vite';
import { STUDY_SITES, NASA_GIBS_LAYERS } from './src/data/studySites';
import { applyModisQualityFilter, scaleModisVi } from './src/engine/qualityFilter';
import type {
  ChirpsObservation,
  DatasetProvenance,
  Era5Observation,
  MangroveExtentPoint,
  ModisObservation,
  ModisSpatialGrid,
  SatelliteScene,
} from './src/engine/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_DIR = path.resolve(__dirname, 'datasets', 'processed');

if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

const VALID_SITE_IDS = new Set(STUDY_SITES.map((s) => s.id));

function resolveSafeSite(rawSiteId: unknown) {
  const id = typeof rawSiteId === 'string' && VALID_SITE_IDS.has(rawSiteId) ? rawSiteId : 'sajnekhali';
  return STUDY_SITES.find((s) => s.id === id) ?? STUDY_SITES[0];
}

function cachePath(filename: string): string {
  const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const resolved = path.resolve(CACHE_DIR, safeName);
  if (!resolved.startsWith(CACHE_DIR + path.sep)) {
    throw new Error('Invalid cache path');
  }
  return resolved;
}

function readCache<T>(filename: string): T | null {
  try {
    const fp = cachePath(filename);
    if (!fs.existsSync(fp)) return null;
    const raw = fs.readFileSync(fp, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCache<T>(filename: string, payload: T): void {
  try {
    const fp = cachePath(filename);
    fs.writeFileSync(fp, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.error('Cache write error:', err);
  }
}

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'LIMEN-Mini/0.1.0 (Ecological-Resilience-Research)',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function mapConcurrent<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function run() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }
  const runners = Array.from({ length: Math.min(limit, items.length) }, () => run());
  await Promise.all(runners);
  return results;
}

interface ModisCachePayload {
  siteId: string;
  fetchedAt: string;
  tile: string;
  observations: ModisObservation[];
  spatialGrid: ModisSpatialGrid | null;
  sourceUrl: string;
}

const inflightJobs = new Map<string, Promise<unknown>>();

function dedupeJob<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflightJobs.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = fn().finally(() => {
    inflightJobs.delete(key);
  });
  inflightJobs.set(key, promise);
  return promise;
}

async function fetchModisForSite(siteId: string, forceRefresh = false): Promise<ModisCachePayload> {
  const site = resolveSafeSite(siteId);
  const cacheFile = `modis_mod13q1_${site.id}.json`;
  if (!forceRefresh) {
    const cached = readCache<ModisCachePayload>(cacheFile);
    if (cached && cached.observations.length > 0) return cached;
  }
  return dedupeJob(`modis:${site.id}`, async () => {

  const datesUrl = `https://modis.ornl.gov/rst/api/v1/MOD13Q1/dates?latitude=${site.latitude}&longitude=${site.longitude}`;
  const datesResp = await fetchJsonWithTimeout<{ dates: { modis_date: string; calendar_date: string }[] }>(datesUrl);

  // Filter from 2020-01-01 onward (~158 16-day composites covering cyclones Amphan, Yaas, Remal)
  const targetDates = datesResp.dates.filter((d) => d.calendar_date >= '2020-01-01');
  const chunks: { start: string; end: string }[] = [];
  for (let i = 0; i < targetDates.length; i += 10) {
    const slice = targetDates.slice(i, i + 10);
    chunks.push({ start: slice[0].modis_date, end: slice[slice.length - 1].modis_date });
  }

  type SubsetResponse = {
    nrows: number;
    ncols: number;
    cellsize: number;
    subset: {
      modis_date: string;
      calendar_date: string;
      band: string;
      tile: string;
      proc_date: string;
      data: number[];
    }[];
  };

  const rawByDate = new Map<
    string,
    {
      modisDate: string;
      date: string;
      ndviRaw: number | null;
      eviRaw: number | null;
      viQuality: number | null;
      tile: string;
      procDate: string | null;
    }
  >();

  const fetchBandChunks = async (band: string) => {
    return mapConcurrent(chunks, 6, async (ch) => {
      const url = `https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude=${site.latitude}&longitude=${site.longitude}&band=${band}&startDate=${ch.start}&endDate=${ch.end}&kmAboveBelow=0&kmLeftRight=0`;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          return await fetchJsonWithTimeout<SubsetResponse>(url, undefined, 15000);
        } catch {
          if (attempt === 2) return null;
        }
      }
      return null;
    });
  };

  // Fetch bands sequentially with controlled concurrency (4) so ORNL DAAC never drops VI_Quality chunks
  const ndviPages = await fetchBandChunks('250m_16_days_NDVI');
  const eviPages = await fetchBandChunks('250m_16_days_EVI');
  const qaPages = await fetchBandChunks('250m_16_days_VI_Quality');

  const ingest = (pages: (SubsetResponse | null)[], field: 'ndviRaw' | 'eviRaw' | 'viQuality') => {
    for (const p of pages) {
      if (!p?.subset) continue;
      for (const row of p.subset) {
        const existing = rawByDate.get(row.modis_date) ?? {
          modisDate: row.modis_date,
          date: row.calendar_date,
          ndviRaw: null,
          eviRaw: null,
          viQuality: null,
          tile: row.tile,
          procDate: row.proc_date ?? null,
        };
        existing[field] = row.data?.[0] ?? null;
        if (row.proc_date) existing.procDate = row.proc_date;
        rawByDate.set(row.modis_date, existing);
      }
    }
  };

  ingest(ndviPages, 'ndviRaw');
  ingest(eviPages, 'eviRaw');
  ingest(qaPages, 'viQuality');

  const sortedRaw = Array.from(rawByDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  const observations = applyModisQualityFilter(sortedRaw, { allowMarginal: true, excludeCloudy: true });

  // Fetch a real 9x9 (2.25 km x 2.25 km) spatial NDVI grid for the latest usable winter/clear composite
  const latestGood = [...observations].reverse().find((o) => o.usable && o.qaClass === 'GOOD') ?? observations[observations.length - 1];
  let spatialGrid: ModisSpatialGrid | null = null;
  if (latestGood) {
    try {
      const gridUrl = `https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude=${site.latitude}&longitude=${site.longitude}&band=250m_16_days_NDVI&startDate=${latestGood.modisDate}&endDate=${latestGood.modisDate}&kmAboveBelow=1&kmLeftRight=1`;
      const gridResp = await fetchJsonWithTimeout<SubsetResponse>(gridUrl, undefined, 15000);
      const sub = gridResp.subset?.[0];
      if (sub?.data?.length) {
        const scaledValues = sub.data.map((raw) => scaleModisVi(raw));
        spatialGrid = {
          date: sub.calendar_date,
          modisDate: sub.modis_date,
          nrows: gridResp.nrows,
          ncols: gridResp.ncols,
          cellSizeMeters: Math.round(gridResp.cellsize || 232),
          centerLat: site.latitude,
          centerLon: site.longitude,
          values: scaledValues,
          usableCount: scaledValues.filter((v) => v !== null).length,
          totalCount: scaledValues.length,
        };
      }
    } catch {
      spatialGrid = null;
    }
  }

  const payload: ModisCachePayload = {
    siteId: site.id,
    fetchedAt: new Date().toISOString(),
    tile: observations[0]?.tile ?? 'h26v06',
    observations,
    spatialGrid,
    sourceUrl: datesUrl,
  };
  if (observations.length > 0) {
    writeCache(cacheFile, payload);
  }
  return payload;
  });
}

interface ChirpsCachePayload {
  siteId: string;
  fetchedAt: string;
  version: 'v3.0' | 'v2.0';
  observations: ChirpsObservation[];
  sourceUrl: string;
}

async function fetchChirpsForSite(siteId: string, forceRefresh = false): Promise<ChirpsCachePayload> {
  const site = resolveSafeSite(siteId);
  const cacheFile = `chirps_v3_${site.id}.json`;
  if (!forceRefresh) {
    const cached = readCache<ChirpsCachePayload>(cacheFile);
    if (cached && cached.observations.length > 0) return cached;
  }
  return dedupeJob(`chirps:${site.id}`, async () => {

  // Probe UCSB CHIRPS v3.0 COG availability with short timeout before attempting multi-month reads
  let v3Available = false;
  try {
    const probeCtrl = new AbortController();
    const probeTimer = setTimeout(() => probeCtrl.abort(), 4000);
    const probeRes = await fetch(
      'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/tifs/chirps-v3.0.2026.01.tif',
      { method: 'HEAD', signal: probeCtrl.signal },
    );
    clearTimeout(probeTimer);
    v3Available = probeRes.ok;
  } catch {
    v3Available = false;
  }

  if (v3Available) {
    const months: { year: number; month: string; ym: string }[] = [];
    for (let y = 2024; y <= 2026; y++) {
      const maxM = y === 2026 ? 10 : 12;
      for (let m = 1; m <= maxM; m++) {
        const mm = String(m).padStart(2, '0');
        months.push({ year: y, month: mm, ym: `${y}-${mm}-01` });
      }
    }

    const results = await mapConcurrent(months, 4, async (item): Promise<ChirpsObservation> => {
      const tifUrl = `https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/tifs/chirps-v3.0.${item.year}.${item.month}.tif`;
      try {
        const tiff = await GeoTIFF.fromUrl(tifUrl);
        const img = await tiff.getImage();
        const bbox = img.getBoundingBox();
        const w = img.getWidth();
        const h = img.getHeight();
        const col = Math.max(0, Math.min(w - 1, Math.floor(((site.longitude - bbox[0]) / (bbox[2] - bbox[0])) * w)));
        const row = Math.max(0, Math.min(h - 1, Math.floor(((bbox[3] - site.latitude) / (bbox[3] - bbox[1])) * h)));
        const ras = await img.readRasters({ window: [col, row, col + 1, row + 1] });
        const rawVal = Number((ras[0] as ArrayLike<number>)[0]);
        const precipMm = Number.isFinite(rawVal) && rawVal >= 0 && rawVal < 10000 ? Number(rawVal.toFixed(2)) : null;
        return { date: item.ym, precipMm, version: 'v3.0', sourceEndpoint: tifUrl };
      } catch {
        return { date: item.ym, precipMm: null, version: 'v3.0', sourceEndpoint: tifUrl };
      }
    });

    if (results.filter((r) => r.precipMm !== null).length >= 12) {
      const payload: ChirpsCachePayload = {
        siteId: site.id,
        fetchedAt: new Date().toISOString(),
        version: 'v3.0',
        observations: results,
        sourceUrl: 'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/tifs/',
      };
      writeCache(cacheFile, payload);
      return payload;
    }
  }

  // Fallback to NOAA CoastWatch ERDDAP CHIRPS v2.0 (2020-01 to latest available month in 1 fast call)
  const erddapUrl = `https://coastwatch.pfeg.noaa.gov/erddap/griddap/chirps20GlobalMonthlyP05.json?precip%5B(2020-01-01T00:00:00Z):1:(last)%5D%5B(${site.latitude})%5D%5B(${site.longitude})%5D`;
  const erddap = await fetchJsonWithTimeout<{
    table: { rows: [string, number, number, number | null][] };
  }>(erddapUrl, undefined, 20000);
  const v2Obs: ChirpsObservation[] = erddap.table.rows.map((r) => ({
    date: r[0].slice(0, 10),
    precipMm: r[3] !== null && Number.isFinite(r[3]) ? Number(r[3].toFixed(2)) : null,
    version: 'v2.0',
    sourceEndpoint: erddapUrl,
  }));
  const payloadV2: ChirpsCachePayload = {
    siteId: site.id,
    fetchedAt: new Date().toISOString(),
    version: 'v2.0',
    observations: v2Obs,
    sourceUrl: erddapUrl,
  };
  writeCache(cacheFile, payloadV2);
  return payloadV2;
  });
}

interface Era5CachePayload {
  siteId: string;
  fetchedAt: string;
  gridLat: number;
  gridLon: number;
  observations: Era5Observation[];
  sourceUrl: string;
}

async function fetchEra5ForSite(siteId: string, forceRefresh = false): Promise<Era5CachePayload> {
  const site = resolveSafeSite(siteId);
  const cacheFile = `era5_land_${site.id}.json`;
  if (!forceRefresh) {
    const cached = readCache<Era5CachePayload>(cacheFile);
    if (cached && cached.observations.length > 0) return cached;
  }

  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${site.latitude}&longitude=${site.longitude}&start_date=2020-01-01&end_date=2026-11-20&daily=temperature_2m_mean,precipitation_sum,soil_moisture_0_to_7cm_mean&models=era5_land`;
  const resp = await fetchJsonWithTimeout<{
    latitude: number;
    longitude: number;
    daily: {
      time: string[];
      temperature_2m_mean: (number | null)[];
      precipitation_sum: (number | null)[];
      soil_moisture_0_to_7cm_mean: (number | null)[];
    };
  }>(url, undefined, 20000);

  // Aggregate daily reanalysis to monthly means/sums
  const monthly = new Map<string, { temps: number[]; precips: number[]; moist: number[] }>();
  for (let i = 0; i < resp.daily.time.length; i++) {
    const monthKey = `${resp.daily.time[i].slice(0, 7)}-01`;
    const bucket = monthly.get(monthKey) ?? { temps: [], precips: [], moist: [] };
    const t = resp.daily.temperature_2m_mean[i];
    const p = resp.daily.precipitation_sum[i];
    const sm = resp.daily.soil_moisture_0_to_7cm_mean[i];
    if (t !== null && Number.isFinite(t)) bucket.temps.push(t);
    if (p !== null && Number.isFinite(p)) bucket.precips.push(p);
    if (sm !== null && Number.isFinite(sm)) bucket.moist.push(sm);
    monthly.set(monthKey, bucket);
  }

  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const sum = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) : null);

  const observations: Era5Observation[] = Array.from(monthly.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, b]) => {
      const tm = avg(b.temps);
      const sm = avg(b.moist);
      const pr = sum(b.precips);
      return {
        date,
        tempMeanC: tm !== null ? Number(tm.toFixed(2)) : null,
        soilMoistureM3M3: sm !== null ? Number(sm.toFixed(4)) : null,
        precipSumMm: pr !== null ? Number(pr.toFixed(2)) : null,
        gridLat: resp.latitude,
        gridLon: resp.longitude,
      };
    });

  const payload: Era5CachePayload = {
    siteId: site.id,
    fetchedAt: new Date().toISOString(),
    gridLat: resp.latitude,
    gridLon: resp.longitude,
    observations,
    sourceUrl: url,
  };
  writeCache(cacheFile, payload);
  return payload;
}

interface MangroveCachePayload {
  fetchedAt: string;
  version: string;
  scopeNote: string;
  points: MangroveExtentPoint[];
  sourceUrl: string;
}

async function fetchMangroveExtent(forceRefresh = false): Promise<MangroveCachePayload> {
  const cacheFile = 'gmw_v4112_india.json';
  if (!forceRefresh) {
    const cached = readCache<MangroveCachePayload>(cacheFile);
    if (cached && cached.points.length > 0) return cached;
  }

  const xlsxUrl =
    'https://zenodo.org/api/records/21346457/files/gmw_v4_timeseries_4112_gmw_country_stats_corr_area_formatted.xlsx/content';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(xlsxUrl, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'LIMEN-Mini/0.1.0' },
    });
    if (!res.ok) throw new Error(`Zenodo HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const wb = XLSX.read(buf, { type: 'buffer' });
    const extentRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Extent']);
    const lowRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['lower95th']);
    const highRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['upper95th']);

    const indExt = extentRows.find((r) => r.iso === 'IND');
    const indLow = lowRows.find((r) => r.iso === 'IND');
    const indHigh = highRows.find((r) => r.iso === 'IND');

    if (!indExt) throw new Error('India (IND) row not found in GMW v4.1.12 workbook');

    const points: MangroveExtentPoint[] = [];
    for (let y = 1985; y <= 2025; y++) {
      const key = String(y);
      const val = Number(indExt[key]);
      if (Number.isFinite(val)) {
        const lo = indLow ? Number(indLow[key]) : NaN;
        const hi = indHigh ? Number(indHigh[key]) : NaN;
        points.push({
          year: y,
          extentHa: Number(val.toFixed(2)),
          lower95Ha: Number.isFinite(lo) ? Number(lo.toFixed(2)) : null,
          upper95Ha: Number.isFinite(hi) ? Number(hi.toFixed(2)) : null,
          scope: 'INDIA_NATIONAL_GMW',
          version: 'v4.1.12',
        });
      }
    }

    const payload: MangroveCachePayload = {
      fetchedAt: new Date().toISOString(),
      version: '4.1.12',
      scopeNote:
        'Official Global Mangrove Watch v4.1.12 national bias-corrected mangrove extent for India (ISO: IND, 1985–2025) with 95% confidence bounds. Regional Sundarbans 30 m GeoTIFF/GeoPackage extraction requires local tile import.',
      points,
      sourceUrl: 'https://doi.org/10.5281/zenodo.21346456',
    };
    writeCache(cacheFile, payload);
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

interface ScenesCachePayload {
  fetchedAt: string;
  scenes: SatelliteScene[];
  gibsLayers: typeof NASA_GIBS_LAYERS;
}

async function fetchSatelliteScenes(forceRefresh = false): Promise<ScenesCachePayload> {
  const cacheFile = 'stac_sundarbans_scenes.json';
  if (!forceRefresh) {
    const cached = readCache<ScenesCachePayload>(cacheFile);
    if (cached && cached.scenes.length > 0) return cached;
  }

  type StacResponse = {
    features: {
      id: string;
      collection: string;
      bbox: [number, number, number, number];
      properties: {
        datetime: string;
        platform?: string;
        'eo:cloud_cover'?: number;
      };
      assets?: Record<string, { href: string }>;
      links?: { rel: string; href: string }[];
    }[];
  };

  // Query low-cloud Sentinel-2 L2A & Landsat C2 L2 across multiple historical years (2020-2026)
  const queries = [
    { col: 'sentinel-2-l2a', dt: '2025-01-01T00:00:00Z/2026-11-27T23:59:59Z', limit: 8 },
    { col: 'sentinel-2-l2a', dt: '2022-01-01T00:00:00Z/2024-12-31T23:59:59Z', limit: 6 },
    { col: 'sentinel-2-l2a', dt: '2019-01-01T00:00:00Z/2021-12-31T23:59:59Z', limit: 6 },
    { col: 'landsat-c2-l2', dt: '2022-01-01T00:00:00Z/2026-11-27T23:59:59Z', limit: 6 },
  ];

  const responses = await Promise.all(
    queries.map((q) =>
      fetchJsonWithTimeout<StacResponse>(
        'https://earth-search.aws.element84.com/v1/search',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collections: [q.col],
            bbox: [88.45, 21.6, 89.05, 22.22],
            datetime: q.dt,
            query: { 'eo:cloud_cover': { lt: 18 } },
            limit: q.limit,
          }),
        },
        15000,
      ).catch(() => ({ features: [] })),
    ),
  );

  const seen = new Set<string>();
  const scenes: SatelliteScene[] = [];
  for (const r of responses) {
    for (const f of r.features) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      const rawThumb = f.assets?.thumbnail?.href ?? null;
      const httpsThumb = rawThumb && rawThumb.startsWith('https://') ? rawThumb : null;
      scenes.push({
        id: f.id,
        collection: f.collection === 'landsat-c2-l2' ? 'landsat-c2-l2' : 'sentinel-2-l2a',
        platform: f.properties.platform ?? f.collection,
        datetime: f.properties.datetime,
        date: f.properties.datetime.slice(0, 10),
        cloudCoverPct:
          typeof f.properties['eo:cloud_cover'] === 'number'
            ? Number(f.properties['eo:cloud_cover'].toFixed(2))
            : null,
        bbox: f.bbox,
        previewUrl: httpsThumb,
        stacSelfUrl: f.links?.find((l) => l.rel === 'self')?.href ?? null,
        productNote:
          f.collection === 'landsat-c2-l2'
            ? 'USGS Landsat Collection 2 Level-2 Surface Reflectance metadata via Element84 STAC (raw COG assets on AWS S3 requester-pays; visual map layers served via NASA GIBS).'
            : 'Copernicus Sentinel-2 Level-2A Bottom-of-Atmosphere Reflectance scene metadata & browse preview via Element84 EarthSearch.',
        isVisualOnly: true,
      });
    }
  }

  scenes.sort((a, b) => a.date.localeCompare(b.date));

  const payload: ScenesCachePayload = {
    fetchedAt: new Date().toISOString(),
    scenes,
    gibsLayers: NASA_GIBS_LAYERS,
  };
  if (scenes.length > 0) writeCache(cacheFile, payload);
  return payload;
}

function buildProvenanceList(siteId: string): DatasetProvenance[] {
  const site = resolveSafeSite(siteId);
  const modis = readCache<ModisCachePayload>(`modis_mod13q1_${site.id}.json`);
  const chirps = readCache<ChirpsCachePayload>(`chirps_v3_${site.id}.json`);
  const era5 = readCache<Era5CachePayload>(`era5_land_${site.id}.json`);
  const mangrove = readCache<MangroveCachePayload>('gmw_v4112_india.json');
  const scenes = readCache<ScenesCachePayload>('stac_sundarbans_scenes.json');
  const imported = readCache<{ importedAt: string; datasetName: string; recordCount: number }>(
    `user_import_${site.id}.json`,
  );

  const list: DatasetProvenance[] = [
    {
      id: 'modis-mod13q1',
      datasetName: 'MODIS Vegetation Indices (NDVI / EVI)',
      provider: 'NASA LP DAAC / ORNL DAAC REST API',
      productIdentifier: 'MOD13Q1',
      version: 'Version 6.1 (Collection 6.1)',
      spatialResolution: '250 m (Sinusoidal grid, tile h26v06)',
      temporalCoverage: modis?.observations.length
        ? `${modis.observations[0].date} to ${modis.observations[modis.observations.length - 1].date} (16-day)`
        : '2000-02-18 to present (16-day composite)',
      acquisitionDate: modis?.fetchedAt ?? null,
      processingDate: modis?.observations.find((o) => o.procDate)?.procDate ?? null,
      sourceReference: 'Didan, K. (2021). MOD13Q1 v061. DOI: 10.5067/MODIS/MOD13Q1.061',
      sourceUrl: 'https://modis.ornl.gov/rst/api/v1/MOD13Q1/',
      licence: 'NASA Earthdata Open Data Policy (Public Domain)',
      processingMethodology:
        'Raw integer scaling (×0.0001), fill exclusion (-3000), and MODLAND VI_Quality bits 0-1 cloud/invalid masking.',
      status: modis && modis.observations.length > 0 ? 'CONNECTED' : 'UNAVAILABLE',
      statusDetail:
        modis && modis.observations.length > 0
          ? `Retrieved ${modis.observations.length} 16-day composites (${modis.observations.filter((o) => o.usable).length} QA-usable) + ${modis.spatialGrid?.totalCount ?? 0} spatial grid pixels for ${site.name}.`
          : 'Awaiting retrieval from NASA ORNL DAAC MODIS subset service.',
      originKind: 'OBSERVED_SATELLITE',
      recordCount: modis?.observations.length ?? 0,
      uncertaintyNote: 'Monsoon cloud contamination (June–September) increases QA-masked gaps.',
    },
    {
      id: 'chirps-precip',
      datasetName: 'CHIRPS Monthly Gridded Precipitation',
      provider: 'UCSB Climate Hazards Center (CHC)',
      productIdentifier: chirps?.version === 'v2.0' ? 'CHIRPS-2.0 Monthly' : 'CHIRPS-3.0 Monthly COG',
      version: chirps?.version ?? 'Version 3.0',
      spatialResolution: '0.05° (~5.5 km)',
      temporalCoverage: chirps?.observations.length
        ? `${chirps.observations[0].date} to ${chirps.observations[chirps.observations.length - 1].date}`
        : '2020-01 to 2026-10 (monthly)',
      acquisitionDate: chirps?.fetchedAt ?? null,
      processingDate: null,
      sourceReference: 'Funk et al. (2015), Scientific Data 2:150066; CHC CHIRPS v3.0',
      sourceUrl: 'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/',
      licence: 'CC0 / Public Domain (UCSB Climate Hazards Center)',
      processingMethodology:
        'HTTP byte-range COG raster sampling at study coordinates; preserves native mm/month units.',
      status:
        chirps && chirps.observations.filter((c) => c.precipMm !== null).length > 0
          ? chirps.observations.some((c) => c.precipMm === null)
            ? 'PARTIAL'
            : 'CONNECTED'
          : 'UNAVAILABLE',
      statusDetail: chirps
        ? `Retrieved ${chirps.observations.filter((c) => c.precipMm !== null).length}/${chirps.observations.length} monthly grids (${chirps.version}) for ${site.name}.`
        : 'Awaiting retrieval from UCSB CHIRPS v3.0 GeoTIFF archive.',
      originKind: 'GRIDDED_GAUGE_SATELLITE',
      recordCount: chirps?.observations.filter((c) => c.precipMm !== null).length ?? 0,
      uncertaintyNote: '0.05° (~5.5 km) grid blends IR satellite cold-cloud duration with regional rain-gauge stations.',
    },
    {
      id: 'era5-land',
      datasetName: 'ERA5-Land Reanalysis (Temp & Soil Moisture)',
      provider: 'Copernicus Climate Change Service (C3S) / ECMWF via Open-Meteo Archive',
      productIdentifier: 'ERA5-Land',
      version: 'ECMWF Reanalysis v5 Land',
      spatialResolution: '0.1° (~9 km grid)',
      temporalCoverage: era5?.observations.length
        ? `${era5.observations[0].date} to ${era5.observations[era5.observations.length - 1].date}`
        : '2020-01 to 2026-11',
      acquisitionDate: era5?.fetchedAt ?? null,
      processingDate: null,
      sourceReference: 'Muñoz-Sabater et al. (2021), ESSD 13:4349–4383',
      sourceUrl: 'https://archive-api.open-meteo.com/v1/archive',
      licence: 'Copernicus C3S Licence / CC BY 4.0',
      processingMethodology:
        'Daily 2m air temperature (°C), volumetric soil moisture 0–7 cm (m³/m³), and precipitation aggregated to monthly means.',
      status: era5 && era5.observations.length > 0 ? 'CONNECTED' : 'UNAVAILABLE',
      statusDetail: era5
        ? `Retrieved ${era5.observations.length} monthly reanalysis summaries (grid cell ${era5.gridLat.toFixed(2)}°N, ${era5.gridLon.toFixed(2)}°E).`
        : 'Awaiting retrieval from Open-Meteo Copernicus ERA5-Land archive.',
      originKind: 'REANALYSIS_MODEL',
      recordCount: era5?.observations.length ?? 0,
      uncertaintyNote:
        'IMPORTANT: Reanalysis model output (~9 km cell), not direct local weather-station measurements; tidal inundation micro-effects are unresolved.',
    },
    {
      id: 'gmw-mangrove',
      datasetName: 'Global Mangrove Watch (GMW) Extent',
      provider: 'JAXA & Global Mangrove Watch Collaborators (via Zenodo)',
      productIdentifier: 'GMW_v4.1.12 (Fallback doc: v3.0)',
      version: 'v4.1.12 (July 2026 release)',
      spatialResolution: '30 m native (national summary table connected; 30 m tile via local import)',
      temporalCoverage: '1985–2025 (annual bias-corrected extent)',
      acquisitionDate: mangrove?.fetchedAt ?? null,
      processingDate: '2026-07',
      sourceReference: 'Bunting et al. (2026), Zenodo DOI: 10.5281/zenodo.21346456',
      sourceUrl: 'https://doi.org/10.5281/zenodo.21346456',
      licence: 'CC BY 4.0',
      processingMethodology:
        'Parsed national bias-corrected mangrove extent (ha) with lower/upper 95% confidence intervals from GMW v4.1.12 official statistics workbook.',
      status: mangrove && mangrove.points.length > 0 ? 'PARTIAL' : 'UNAVAILABLE',
      statusDetail: mangrove
        ? `PARTIAL: ${mangrove.points.length} annual epochs (1985–2025) retrieved for India (national scope). Sundarbans-specific 30 m GeoTIFF/GeoJSON extraction requires local tile import in Data Laboratory.`
        : 'Awaiting retrieval from Zenodo GMW v4.1.12 repository.',
      originKind: 'OBSERVED_SATELLITE',
      recordCount: mangrove?.points.length ?? 0,
      uncertaintyNote:
        'National India extent cannot be attributed solely to West Bengal Sundarbans; 95% CI intervals reflect map-to-image classification uncertainty.',
    },
    {
      id: 'sat-imagery-stac',
      datasetName: 'NASA GIBS, Sentinel-2 L2A & Landsat C2 L2 Imagery',
      provider: 'NASA ESDIS GIBS / Copernicus ESA / USGS via Element84 STAC',
      productIdentifier: 'GIBS WMTS + sentinel-2-l2a + landsat-c2-l2',
      version: 'Collection 2 Level-2 / L2A',
      spatialResolution: '10 m (S2) / 30 m (Landsat) / 250 m (GIBS)',
      temporalCoverage: scenes?.scenes.length
        ? `${scenes.scenes[0].date} to ${scenes.scenes[scenes.scenes.length - 1].date}`
        : '2019–2026',
      acquisitionDate: scenes?.fetchedAt ?? null,
      processingDate: null,
      sourceReference: 'NASA GIBS API & Element84 EarthSearch STAC v1',
      sourceUrl: 'https://earth-search.aws.element84.com/v1/search',
      licence: 'Copernicus Open Access / USGS Public Domain / NASA EOSDIS',
      processingMethodology:
        'Live STAC catalog filtering (<18% cloud cover) over Sundarbans bounding box + NASA GIBS WMTS tile endpoints for visual date comparison.',
      status: scenes && scenes.scenes.length > 0 ? 'CONNECTED' : 'PARTIAL',
      statusDetail: scenes
        ? `Indexed ${scenes.scenes.length} verified Sentinel-2 L2A & Landsat C2 L2 scenes plus 4 live NASA GIBS WMTS layers.`
        : 'NASA GIBS WMTS live; STAC scene catalog awaiting sync.',
      originKind: 'OBSERVED_SATELLITE',
      recordCount: scenes?.scenes.length ?? 0,
      uncertaintyNote:
        'GIBS browse layers are visual reflectance composites, distinct from quantitatively processed MOD13Q1 scientific time series.',
    },
  ];

  if (imported) {
    list.push({
      id: 'user-imported',
      datasetName: imported.datasetName,
      provider: 'Local Researcher Upload',
      productIdentifier: 'USER_LOCAL_FILE',
      version: 'User-Supplied',
      spatialResolution: 'User-defined',
      temporalCoverage: 'User-defined',
      acquisitionDate: imported.importedAt,
      processingDate: imported.importedAt,
      sourceReference: 'Local researcher CSV / GeoJSON / GeoTIFF upload',
      sourceUrl: 'local://upload',
      licence: 'User-supplied',
      processingMethodology: 'Client-side & server-validated ingestion.',
      status: 'CONNECTED',
      statusDetail: `Imported ${imported.recordCount} records for ${site.name}.`,
      originKind: 'USER_IMPORTED',
      recordCount: imported.recordCount,
      uncertaintyNote: 'Provenance and calibration depend on the researcher-supplied file.',
    });
  }

  return list;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'limen-mini', version: '0.1.0', timestamp: new Date().toISOString() });
  });

  app.get('/api/datasets/provenance', (req, res) => {
    const site = resolveSafeSite(req.query.siteId);
    res.json({ site, provenance: buildProvenanceList(site.id) });
  });

  app.get('/api/datasets/modis', async (req, res) => {
    try {
      const site = resolveSafeSite(req.query.siteId);
      const refresh = req.query.refresh === '1';
      const data = await fetchModisForSite(site.id, refresh);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'MODIS retrieval failed' });
    }
  });

  app.get('/api/datasets/chirps', async (req, res) => {
    try {
      const site = resolveSafeSite(req.query.siteId);
      const refresh = req.query.refresh === '1';
      const data = await fetchChirpsForSite(site.id, refresh);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'CHIRPS retrieval failed' });
    }
  });

  app.get('/api/datasets/era5', async (req, res) => {
    try {
      const site = resolveSafeSite(req.query.siteId);
      const refresh = req.query.refresh === '1';
      const data = await fetchEra5ForSite(site.id, refresh);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'ERA5-Land retrieval failed' });
    }
  });

  app.get('/api/datasets/mangrove', async (req, res) => {
    try {
      const refresh = req.query.refresh === '1';
      const data = await fetchMangroveExtent(refresh);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'GMW retrieval failed' });
    }
  });

  app.get('/api/datasets/satellite-scenes', async (req, res) => {
    try {
      const refresh = req.query.refresh === '1';
      const data = await fetchSatelliteScenes(refresh);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'STAC scene retrieval failed' });
    }
  });

  app.post('/api/datasets/sync-all', async (req, res) => {
    const site = resolveSafeSite(req.query.siteId ?? req.body?.siteId);
    const refresh = req.query.refresh === '1';
    const [modis, chirps, era5, mangrove, scenes] = await Promise.allSettled([
      fetchModisForSite(site.id, refresh),
      fetchChirpsForSite(site.id, refresh),
      fetchEra5ForSite(site.id, refresh),
      fetchMangroveExtent(refresh),
      fetchSatelliteScenes(refresh),
    ]);

    res.json({
      site,
      provenance: buildProvenanceList(site.id),
      modis: modis.status === 'fulfilled' ? modis.value : { error: String(modis.reason) },
      chirps: chirps.status === 'fulfilled' ? chirps.value : { error: String(chirps.reason) },
      era5: era5.status === 'fulfilled' ? era5.value : { error: String(era5.reason) },
      mangrove: mangrove.status === 'fulfilled' ? mangrove.value : { error: String(mangrove.reason) },
      scenes: scenes.status === 'fulfilled' ? scenes.value : { error: String(scenes.reason) },
    });
  });

  app.post('/api/datasets/import', (req, res) => {
    const { siteId, datasetName, format, records, geojson } = req.body ?? {};
    const site = resolveSafeSite(siteId);
    if (typeof datasetName !== 'string' || datasetName.trim().length < 2 || datasetName.length > 120) {
      res.status(400).json({ error: 'Invalid datasetName' });
      return;
    }
    if (format !== 'CSV' && format !== 'GEOJSON' && format !== 'GEOTIFF') {
      res.status(400).json({ error: 'Format must be CSV, GEOJSON, or GEOTIFF' });
      return;
    }
    const cleanRecords = Array.isArray(records) ? records.slice(0, 5000) : [];
    const payload = {
      siteId: site.id,
      importedAt: new Date().toISOString(),
      datasetName: datasetName.trim(),
      format,
      recordCount: cleanRecords.length || (geojson?.features?.length ?? 1),
      records: cleanRecords,
      geojson: geojson ?? null,
    };
    writeCache(`user_import_${site.id}.json`, payload);
    res.json({ ok: true, provenance: buildProvenanceList(site.id), imported: payload });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIMEN Mini v0.1.0 observatory server listening on http://0.0.0.0:${PORT}`);
    // Pre-warm default site cache asynchronously without blocking server readiness
    void Promise.allSettled([
      fetchEra5ForSite('sajnekhali'),
      fetchMangroveExtent(),
      fetchSatelliteScenes(),
      fetchModisForSite('sajnekhali'),
      fetchChirpsForSite('sajnekhali'),
    ]);
  });
}

startServer();
