import { useCallback, useEffect, useMemo, useState } from 'react';
import { STUDY_SITES } from '../data/studySites';
import { runCrossIndicatorAnalysis } from '../engine/crossIndicator';
import { runExperimentalResilienceAssessment, DEFAULT_EQUAL_WEIGHTS, type ResilienceWeights } from '../engine/resilienceEngine';
import { runSpatialAnalysis } from '../engine/spatialAnalysis';
import { runTemporalAnalysis } from '../engine/statistics';
import { computeUncertaintySummary } from '../engine/uncertainty';
import type {
  ChirpsObservation,
  DatasetProvenance,
  Era5Observation,
  MangroveExtentPoint,
  ModisObservation,
  ModisSpatialGrid,
  SatelliteScene,
  StudySite,
} from '../engine/types';

export function useLimenData() {
  const [siteId, setSiteId] = useState<string>('sajnekhali');
  const [provenance, setProvenance] = useState<DatasetProvenance[]>([]);
  const [modis, setModis] = useState<ModisObservation[]>([]);
  const [modisGrid, setModisGrid] = useState<ModisSpatialGrid | null>(null);
  const [chirps, setChirps] = useState<ChirpsObservation[]>([]);
  const [chirpsVersion, setChirpsVersion] = useState<'v3.0' | 'v2.0'>('v3.0');
  const [era5, setEra5] = useState<Era5Observation[]>([]);
  const [era5GridCoords, setEra5GridCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [mangrove, setMangrove] = useState<MangroveExtentPoint[]>([]);
  const [mangroveScopeNote, setMangroveScopeNote] = useState<string>('');
  const [scenes, setScenes] = useState<SatelliteScene[]>([]);
  const [userGeoJson, setUserGeoJson] = useState<GeoJSON.GeoJsonObject | null>(null);
  const [userImportedSeries, setUserImportedSeries] = useState<{
    name: string;
    points: { date: string; value: number }[];
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [weights, setWeights] = useState<ResilienceWeights>(DEFAULT_EQUAL_WEIGHTS);
  const [compareSplitYear, setCompareSplitYear] = useState<number>(2023);

  const activeSite = useMemo(
    () => STUDY_SITES.find((s) => s.id === siteId) ?? STUDY_SITES[0],
    [siteId],
  );

  const refreshProvenance = useCallback(async (targetSiteId: string) => {
    try {
      const pRes = await fetch(`/api/datasets/provenance?siteId=${encodeURIComponent(targetSiteId)}`);
      if (pRes.ok) {
        const pJson = await pRes.json();
        if (Array.isArray(pJson.provenance)) setProvenance(pJson.provenance);
      }
    } catch {
      // ignore provenance poll failure
    }
  }, []);

  const syncAll = useCallback(
    async (targetSiteId = siteId, forceRefresh = false) => {
      setLoading(true);
      setSyncError(null);
      const qs = `siteId=${encodeURIComponent(targetSiteId)}${forceRefresh ? '&refresh=1' : ''}`;

      const fetchAndApply = async (url: string, apply: (data: any) => void) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        apply(json);
        await refreshProvenance(targetSiteId);
      };

      const jobs = await Promise.allSettled([
        fetchAndApply(`/api/datasets/era5?${qs}`, (d) => {
          setEra5(d.observations ?? []);
          if (typeof d.gridLat === 'number') setEra5GridCoords({ lat: d.gridLat, lon: d.gridLon });
        }),
        fetchAndApply(`/api/datasets/mangrove${forceRefresh ? '?refresh=1' : ''}`, (d) => {
          setMangrove(d.points ?? []);
          setMangroveScopeNote(d.scopeNote ?? '');
        }),
        fetchAndApply(`/api/datasets/satellite-scenes${forceRefresh ? '?refresh=1' : ''}`, (d) => {
          setScenes(d.scenes ?? []);
        }),
        fetchAndApply(`/api/datasets/modis?${qs}`, (d) => {
          setModis(d.observations ?? []);
          setModisGrid(d.spatialGrid ?? null);
        }),
        fetchAndApply(`/api/datasets/chirps?${qs}`, (d) => {
          setChirps(d.observations ?? []);
          setChirpsVersion(d.version ?? 'v3.0');
        }),
      ]);

      const failures = jobs.filter((j) => j.status === 'rejected');
      if (failures.length > 0) {
        setSyncError(`${failures.length} dataset source(s) could not be reached`);
      }
      await refreshProvenance(targetSiteId);
      setLastSyncedAt(new Date().toISOString());
      setLoading(false);
    },
    [siteId, refreshProvenance],
  );

  useEffect(() => {
    syncAll(siteId, false);
  }, [siteId, syncAll]);

  const registerImport = useCallback(
    async (payload: {
      datasetName: string;
      format: 'CSV' | 'GEOJSON' | 'GEOTIFF';
      records?: { date: string; value: number }[];
      geojson?: GeoJSON.GeoJsonObject;
    }) => {
      if (payload.geojson) setUserGeoJson(payload.geojson);
      if (payload.records && payload.records.length > 0) {
        setUserImportedSeries({ name: payload.datasetName, points: payload.records });
      }
      const res = await fetch('/api/datasets/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteId, ...payload }),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.provenance)) setProvenance(json.provenance);
      }
    },
    [siteId],
  );

  const ndviTemporal = useMemo(
    () =>
      runTemporalAnalysis(
        modis.map((m) => ({ date: m.date, value: m.usable ? m.ndvi : null })),
        { indicatorName: 'MODIS MOD13Q1 NDVI', units: 'NDVI ratio', period: 23, rollingWindow: 12 },
      ),
    [modis],
  );

  const eviTemporal = useMemo(
    () =>
      runTemporalAnalysis(
        modis.map((m) => ({ date: m.date, value: m.usable ? m.evi : null })),
        { indicatorName: 'MODIS MOD13Q1 EVI', units: 'EVI ratio', period: 23, rollingWindow: 12 },
      ),
    [modis],
  );

  const chirpsTemporal = useMemo(
    () =>
      runTemporalAnalysis(
        chirps.map((c) => ({ date: c.date, value: c.precipMm })),
        { indicatorName: `CHIRPS ${chirpsVersion} Precipitation`, units: 'mm/month', period: 12, rollingWindow: 12 },
      ),
    [chirps, chirpsVersion],
  );

  const era5TempTemporal = useMemo(
    () =>
      runTemporalAnalysis(
        era5.map((e) => ({ date: e.date, value: e.tempMeanC })),
        { indicatorName: 'ERA5-Land Mean 2m Temperature', units: '°C', period: 12, rollingWindow: 12 },
      ),
    [era5],
  );

  const spatialAnalysis = useMemo(
    () => (modisGrid ? runSpatialAnalysis(modisGrid) : null),
    [modisGrid],
  );

  const crossIndicator = useMemo(
    () => runCrossIndicatorAnalysis(modis, chirps, era5),
    [modis, chirps, era5],
  );

  const resilience = useMemo(
    () => runExperimentalResilienceAssessment(crossIndicator, weights),
    [crossIndicator, weights],
  );

  const uncertainty = useMemo(
    () => computeUncertaintySummary(modis, chirps, era5, crossIndicator),
    [modis, chirps, era5, crossIndicator],
  );

  const periodComparison = useMemo(() => {
    const splitStr = `${compareSplitYear}-01-01`;
    const beforePts = modis.filter((m) => m.date < splitStr).map((m) => ({ date: m.date, value: m.usable ? m.ndvi : null }));
    const afterPts = modis.filter((m) => m.date >= splitStr).map((m) => ({ date: m.date, value: m.usable ? m.ndvi : null }));
    return {
      splitYear: compareSplitYear,
      before: runTemporalAnalysis(beforePts, {
        indicatorName: `NDVI (< ${compareSplitYear})`,
        units: 'ratio',
        period: 23,
        rollingWindow: 12,
      }),
      after: runTemporalAnalysis(afterPts, {
        indicatorName: `NDVI (>= ${compareSplitYear})`,
        units: 'ratio',
        period: 23,
        rollingWindow: 12,
      }),
    };
  }, [modis, compareSplitYear]);

  return {
    siteId,
    setSiteId,
    activeSite,
    provenance,
    modis,
    modisGrid,
    chirps,
    chirpsVersion,
    era5,
    era5GridCoords,
    mangrove,
    mangroveScopeNote,
    scenes,
    userGeoJson,
    userImportedSeries,
    loading,
    syncError,
    lastSyncedAt,
    syncAll,
    registerImport,
    weights,
    setWeights,
    compareSplitYear,
    setCompareSplitYear,
    analytics: {
      ndviTemporal,
      eviTemporal,
      chirpsTemporal,
      era5TempTemporal,
      spatialAnalysis,
      crossIndicator,
      resilience,
      uncertainty,
      periodComparison,
    },
  };
}
