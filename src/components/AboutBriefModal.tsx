import { X, Satellite, Layers, Compass, UserCheck } from 'lucide-react';

interface AboutBriefModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutBriefModal({ open, onClose }: AboutBriefModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About — LIMEN Research Credits, Resources & Architecture"
    >
      <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto border border-[#1e2d42] bg-[#070b12] p-6">
        <div className="flex items-start justify-between border-b border-[#1e2d42] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              LIMEN Mini v0.1.0 · Ecological Intelligence Observatory
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-100">
              About LIMEN
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="border border-[#1e2d42] p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs leading-relaxed text-slate-300">
          {/* Founder & Research Attribution */}
          <section className="border border-[#1e2d42] bg-[#0b111c] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <UserCheck className="h-3.5 w-3.5" />
              <span>Founded &amp; Researched By</span>
            </div>
            <p className="mt-1.5 font-display text-base font-semibold tracking-wide text-slate-100">
              Shankhalin Ghosh
            </p>
            <p className="mt-1 text-slate-400">
              Experimental ecological intelligence initiative investigating multidimensional environmental
              resilience across the Indian Sundarbans, West Bengal, India (SDGs 13, 14 &amp; 15).
            </p>
          </section>

          {/* Insights Into What LIMEN Does */}
          <section>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <Compass className="h-3.5 w-3.5" />
              <span>What LIMEN Does — Core Research Insights</span>
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-300">
              <li>
                <strong>Multidimensional Resilience Investigation:</strong> Evaluates whether combining
                250 m optical vegetation signals, hydro-climatic variability, and spatial texture uncovers
                ecological shifts obscured by conventional single-indicator greenness monitoring.
              </li>
              <li>
                <strong>Quality-Screened Time-Series Diagnostics:</strong> Filters MODIS composites using
                MODLAND <span className="font-mono text-slate-200">VI_Quality</span> bitmasks, then
                computes Mann-Kendall / Theil-Sen slopes, additive seasonal decomposition, Pettitt
                change-points, rolling variance, and lag-1 autocorrelation (<span className="font-mono text-slate-200">AR(1)</span>).
              </li>
              <li>
                <strong>Spatial &amp; Cross-Indicator Rigor:</strong> Quantifies local canopy clustering via
                Queen-contiguity Global Moran’s I, aligns monthly satellite and climate series with Fisher
                confidence intervals and lag offsets, and runs 5-regime sensitivity checks while explicitly
                preventing correlation-as-causation or collapse-prediction claims.
              </li>
            </ul>
          </section>

          {/* Resources: Satellites & Public Information Sources */}
          <section>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <Satellite className="h-3.5 w-3.5" />
              <span>Resources — Satellites &amp; Public Information Sources</span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="border border-[#182436] bg-[#0b111c] p-3">
                <p className="font-semibold text-slate-100">Satellite &amp; Earth Observation Archives</p>
                <ul className="mt-1.5 space-y-1 text-slate-400">
                  <li>
                    <span className="text-slate-200">NASA MODIS MOD13Q1 v6.1:</span> 250 m 16-day NDVI/EVI
                    and QA tiles via ORNL DAAC REST API.
                  </li>
                  <li>
                    <span className="text-slate-200">NASA GIBS WMTS:</span> Daily Terra/Aqua &amp; VIIRS
                    reflectance layers for visual historical inspection.
                  </li>
                  <li>
                    <span className="text-slate-200">Copernicus Sentinel-2 L2A &amp; Landsat C2 L2:</span>{' '}
                    Low-cloud scene indexing via Element84 EarthSearch STAC.
                  </li>
                  <li>
                    <span className="text-slate-200">Global Mangrove Watch v4.1.12 (JAXA/GMW):</span>{' '}
                    1985–2025 extent benchmarks via Zenodo (with v3.0 documented reference).
                  </li>
                </ul>
              </div>

              <div className="border border-[#182436] bg-[#0b111c] p-3">
                <p className="font-semibold text-slate-100">Climate, Reanalysis &amp; Public Records</p>
                <ul className="mt-1.5 space-y-1 text-slate-400">
                  <li>
                    <span className="text-slate-200">UCSB CHIRPS Precipitation:</span> 0.05° gridded rainfall
                    (v3.0 COG probe &amp; NOAA CoastWatch ERDDAP v2.0 archive).
                  </li>
                  <li>
                    <span className="text-slate-200">Copernicus ERA5-Land (ECMWF):</span> ~9 km 2 m air
                    temperature, soil moisture, and precipitation reanalysis via Open-Meteo.
                  </li>
                  <li>
                    <span className="text-slate-200">Peer-Reviewed &amp; Conservation Literature:</span>{' '}
                    Verifiable DOIs covering critical slowing down, Pettitt/Moran statistics, and IUCN
                    Sundarbans assessments.
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* Heightened Architectural Overview */}
          <section className="border border-[#1e2d42] bg-[#0c131f] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <Layers className="h-3.5 w-3.5" />
              <span>Architectural Overview</span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="border border-[#182436] bg-[#070b12] p-3">
                <p className="font-mono text-[11px] text-cyan-300">01 · Ingestion &amp; Provenance Proxy</p>
                <p className="mt-1 text-slate-400">
                  Express server orchestrates allowlisted site queries, in-flight job deduplication,
                  rate-safe chunked fetching, local JSON caching, and strict{' '}
                  <span className="font-mono text-slate-200">CONNECTED / PARTIAL / UNAVAILABLE</span>{' '}
                  provenance states.
                </p>
              </div>
              <div className="border border-[#182436] bg-[#070b12] p-3">
                <p className="font-mono text-[11px] text-cyan-300">02 · Decoupled Scientific Engine</p>
                <p className="mt-1 text-slate-400">
                  Pure TypeScript analytical modules (mirrored by a reproducible FastAPI + SciPy/GeoPandas{' '}
                  <span className="font-mono text-slate-200">backend/</span>) separate statistical,
                  spatial, sensitivity, and synthetic validation logic from UI rendering.
                </p>
              </div>
              <div className="border border-[#182436] bg-[#070b12] p-3">
                <p className="font-mono text-[11px] text-cyan-300">03 · Observatory &amp; Reporting UI</p>
                <p className="mt-1 text-slate-400">
                  Interactive Leaflet + GIBS geospatial stage, progressive SVG telemetry charts with
                  missing-data shading, custom CSV/GeoJSON/GeoTIFF ingestion, and live 17-section
                  Markdown/PDF report synthesis.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
