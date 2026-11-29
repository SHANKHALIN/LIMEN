import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import * as GeoTIFF from 'geotiff';
import { NOTABLE_CYCLONE_EPOCHS } from '../data/studySites';
import { ScientificChart } from '../charts/ScientificChart';
import type { useLimenData } from '../hooks/useLimenData';

interface DataLaboratoryPageProps {
  limen: ReturnType<typeof useLimenData>;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const csvContent = [headers.join(','), ...rows.map((r) => r.map((c) => (c === null ? '' : String(c))).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DataLaboratoryPage({ limen }: DataLaboratoryPageProps) {
  const [startDate, setStartDate] = useState<string>('2020-01-01');
  const [endDate, setEndDate] = useState<string>('2026-12-31');
  const [showCloudyRaw, setShowCloudyRaw] = useState<boolean>(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const filteredModis = useMemo(
    () => limen.modis.filter((m) => m.date >= startDate && m.date <= endDate),
    [limen.modis, startDate, endDate],
  );

  const filteredChirps = useMemo(
    () => limen.chirps.filter((c) => c.date >= startDate && c.date <= endDate),
    [limen.chirps, startDate, endDate],
  );

  const filteredEra5 = useMemo(
    () => limen.era5.filter((e) => e.date >= startDate && e.date <= endDate),
    [limen.era5, startDate, endDate],
  );

  const cycloneMarkers = useMemo(
    () =>
      NOTABLE_CYCLONE_EPOCHS.filter((c) => c.date >= startDate && c.date <= endDate).map((c) => ({
        date: c.date,
        label: c.name.replace('Super Cyclone ', '').replace('Cyclone ', ''),
        color: '#f59e0b',
      })),
    [startDate, endDate],
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setImportStatus('File exceeds 5 MB prototype limit.');
      return;
    }

    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.csv')) {
        const text = await file.text();
        const lines = text.trim().split(/\r?\n/).slice(1);
        const records = lines
          .map((line) => {
            const [d, v] = line.split(',');
            const val = Number(v);
            return d && Number.isFinite(val) ? { date: d.trim(), value: val } : null;
          })
          .filter((r): r is { date: string; value: number } => r !== null);
        if (records.length === 0) {
          setImportStatus('CSV must contain "date,value" columns with numeric entries.');
          return;
        }
        await limen.registerImport({ datasetName: file.name, format: 'CSV', records });
        setImportStatus(`Imported ${records.length} CSV records from ${file.name}.`);
      } else if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
        const parsed = JSON.parse(await file.text()) as GeoJSON.GeoJsonObject;
        await limen.registerImport({ datasetName: file.name, format: 'GEOJSON', geojson: parsed });
        setImportStatus(`Imported GeoJSON layer (${file.name}) and overlaid onto Observatory map.`);
      } else if (lower.endsWith('.tif') || lower.endsWith('.tiff')) {
        const buf = await file.arrayBuffer();
        const tiff = await GeoTIFF.fromArrayBuffer(buf);
        const img = await tiff.getImage();
        const bbox = img.getBoundingBox();
        await limen.registerImport({
          datasetName: `${file.name} (${img.getWidth()}x${img.getHeight()} GeoTIFF)`,
          format: 'GEOTIFF',
          records: [{ date: new Date().toISOString().slice(0, 10), value: img.getWidth() * img.getHeight() }],
        });
        setImportStatus(
          `Verified GeoTIFF ${file.name}: ${img.getWidth()}×${img.getHeight()} px, bbox [${bbox.map((b) => b.toFixed(2)).join(', ')}].`,
        );
      } else {
        setImportStatus('Unsupported extension. Upload .csv, .geojson, or .tif/.tiff.');
      }
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Failed to parse uploaded file.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Header & Date Filtering Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2d42] pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-300">
            Section 03 · Empirical Observations &amp; Local Ingestion
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-100">
            Environmental Data Laboratory — {limen.activeSite.name}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Every chart renders verified observations from NASA ORNL DAAC, UCSB CHIRPS, Copernicus
            ERA5-Land, and Zenodo GMW. Missing or cloud-masked gaps are shaded in amber.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="lab-start" className="text-slate-400">From</label>
            <input
              id="lab-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-[#1e2d42] bg-[#0c131f] px-2 py-1 font-mono text-xs text-slate-200"
            />
            <label htmlFor="lab-end" className="text-slate-400">To</label>
            <input
              id="lab-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-[#1e2d42] bg-[#0c131f] px-2 py-1 font-mono text-xs text-slate-200"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCloudyRaw((v) => !v)}
            className={`border px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
              showCloudyRaw
                ? 'border-amber-500/70 bg-amber-500/10 text-amber-200'
                : 'border-[#1e2d42] bg-[#0c131f] text-slate-300'
            }`}
          >
            {showCloudyRaw ? 'Showing Unfiltered Raw NDVI' : 'VI_Quality Cloud Mask: Active'}
          </button>
        </div>
      </div>

      {/* 1. MODIS NDVI & EVI */}
      <div className="grid grid-cols-1 gap-6">
        <ScientificChart
          title="MODIS MOD13Q1 v6.1 Vegetation Indices (NDVI & EVI)"
          subtitle={`Tile ${limen.modis[0]?.tile ?? 'h26v06'} · 250 m 16-day composite`}
          units="Dimensionless ratio [-0.2, 1.0]"
          sourceAttribution="Source: NASA LP DAAC / ORNL DAAC MOD13Q1 v6.1 (DOI: 10.5067/MODIS/MOD13Q1.061)"
          markers={cycloneMarkers}
          series={[
            {
              id: 'ndvi',
              label: showCloudyRaw ? 'NDVI (Unfiltered Raw)' : 'NDVI (QA-Filtered)',
              color: '#22d3ee',
              points: filteredModis.map((m) => ({
                date: m.date,
                value: showCloudyRaw
                  ? m.ndviRaw !== null && m.ndviRaw > -2500
                    ? Number((m.ndviRaw * 0.0001).toFixed(4))
                    : null
                  : m.ndvi,
                note: `QA: ${m.qaClass}`,
              })),
            },
            {
              id: 'evi',
              label: 'EVI (QA-Filtered)',
              color: '#10b981',
              points: filteredModis.map((m) => ({
                date: m.date,
                value: m.evi,
              })),
            },
          ]}
          onExportCsv={() =>
            downloadCsv(
              `limen_modis_${limen.siteId}.csv`,
              ['date', 'modis_date', 'ndvi', 'evi', 'vi_quality', 'qa_class', 'usable'],
              filteredModis.map((m) => [m.date, m.modisDate, m.ndvi, m.evi, m.viQuality, m.qaClass, String(m.usable)]),
            )
          }
        />

        {/* 2. CHIRPS Precipitation */}
        <ScientificChart
          title={`CHIRPS ${limen.chirpsVersion} Monthly Precipitation`}
          subtitle="0.05° (~5.5 km) infrared-station blended precipitation"
          units="mm / month"
          sourceAttribution={`Source: UCSB Climate Hazards Center CHIRPS ${limen.chirpsVersion}`}
          markers={cycloneMarkers}
          series={[
            {
              id: 'chirps',
              label: `Precipitation (${limen.chirpsVersion})`,
              color: '#38bdf8',
              points: filteredChirps.map((c) => ({
                date: c.date,
                value: c.precipMm,
              })),
            },
          ]}
          onExportCsv={() =>
            downloadCsv(
              `limen_chirps_${limen.chirpsVersion}_${limen.siteId}.csv`,
              ['date', 'precip_mm_month', 'version'],
              filteredChirps.map((c) => [c.date, c.precipMm, c.version]),
            )
          }
        />

        {/* 3. Copernicus ERA5-Land Temperature & Soil Moisture */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ScientificChart
            title="Copernicus ERA5-Land Mean 2m Air Temperature"
            subtitle={
              limen.era5GridCoords
                ? `Reanalysis grid ${limen.era5GridCoords.lat.toFixed(2)}°N, ${limen.era5GridCoords.lon.toFixed(2)}°E (~9 km)`
                : '~9 km reanalysis grid'
            }
            units="°C"
            sourceAttribution="Source: Copernicus C3S / ECMWF ERA5-Land (Reanalysis model, not local station)"
            series={[
              {
                id: 'era5-temp',
                label: '2m Temp Mean',
                color: '#f59e0b',
                points: filteredEra5.map((e) => ({ date: e.date, value: e.tempMeanC })),
              },
            ]}
            onExportCsv={() =>
              downloadCsv(
                `limen_era5_temp_${limen.siteId}.csv`,
                ['date', 'temp_mean_c', 'soil_moisture_m3_m3'],
                filteredEra5.map((e) => [e.date, e.tempMeanC, e.soilMoistureM3M3]),
              )
            }
          />

          <ScientificChart
            title="Copernicus ERA5-Land Volumetric Soil Moisture (0–7 cm)"
            subtitle="Reanalysis surface layer moisture (~9 km resolution)"
            units="m³ / m³"
            sourceAttribution="Source: Copernicus C3S / ECMWF ERA5-Land"
            series={[
              {
                id: 'era5-sm',
                label: 'Soil Moisture (0–7 cm)',
                color: '#34d399',
                points: filteredEra5.map((e) => ({ date: e.date, value: e.soilMoistureM3M3 })),
              },
            ]}
          />
        </div>

        {/* 4. Global Mangrove Watch v4.1.12 */}
        <ScientificChart
          title="Global Mangrove Watch v4.1.12 Annual Extent (India National Scope, 1985–2025)"
          subtitle="Bias-corrected extent with 95% confidence interval (lower95th–upper95th)"
          units="hectares (ha)"
          sourceAttribution="Source: Bunting et al. (2026) GMW v4.1.12 (Zenodo DOI: 10.5281/zenodo.21346456) · National India aggregate"
          series={[
            {
              id: 'gmw-ind',
              label: 'India Mangrove Extent (ha)',
              color: '#10b981',
              points: limen.mangrove.map((m) => ({
                date: `${m.year}-01-01`,
                value: m.extentHa,
                lower: m.lower95Ha,
                upper: m.upper95Ha,
                note: m.lower95Ha && m.upper95Ha ? `95% CI: ${m.lower95Ha.toFixed(0)}–${m.upper95Ha.toFixed(0)} ha` : undefined,
              })),
            },
          ]}
          onExportCsv={() =>
            downloadCsv(
              'limen_gmw_v4112_india.csv',
              ['year', 'extent_ha', 'lower95_ha', 'upper95_ha', 'scope', 'version'],
              limen.mangrove.map((m) => [m.year, m.extentHa, m.lower95Ha, m.upper95Ha, m.scope, m.version]),
            )
          }
        />
      </div>

      {/* User Imported Series Chart if present */}
      {limen.userImportedSeries && (
        <ScientificChart
          title={`User-Imported Dataset: ${limen.userImportedSeries.name}`}
          subtitle="Local researcher ingestion (CSV)"
          units="User-defined"
          sourceAttribution="Source: Local researcher upload"
          series={[
            {
              id: 'user-csv',
              label: limen.userImportedSeries.name,
              color: '#e879f9',
              points: limen.userImportedSeries.points,
            },
          ]}
        />
      )}

      {/* Manual CSV / GeoJSON / GeoTIFF Importer */}
      <section className="border border-[#1e2d42] bg-[#0c131f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Manual Researcher Data Import (CSV · GeoJSON · GeoTIFF)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Ingest local Sundarbans field transects (<code className="text-cyan-300">date,value</code> CSV),
              regional mangrove boundary GeoJSON polygons, or 30 m GMW GeoTIFF rasters without modifying
              retrieved baseline provenance.
            </p>
          </div>
          <label className="cursor-pointer border border-cyan-500/60 bg-[#111b2b] px-4 py-2 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/15 whitespace-nowrap">
            <span>Select Local File (.csv / .geojson / .tif)</span>
            <input
              type="file"
              accept=".csv,.geojson,.json,.tif,.tiff"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>
        </div>
        {importStatus && (
          <p className="mt-3 font-mono text-xs text-cyan-300">{importStatus}</p>
        )}
      </section>
    </motion.div>
  );
}
