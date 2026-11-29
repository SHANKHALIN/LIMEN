import { useState } from 'react';
import { motion } from 'motion/react';
import { NASA_GIBS_LAYERS, STUDY_SITES } from '../data/studySites';
import { SundarbansMap } from '../maps/SundarbansMap';
import { AnimatedCounter } from '../charts/AnimatedCounter';
import { statusGlyphAndColor } from '../components/ProvenanceDrawer';
import type { useLimenData } from '../hooks/useLimenData';

interface ObservatoryPageProps {
  limen: ReturnType<typeof useLimenData>;
  onNavigate: (section: 'satellite' | 'laboratory' | 'analysis' | 'reports') => void;
  onOpenProvenance: () => void;
}

export function ObservatoryPage({ limen, onNavigate, onOpenProvenance }: ObservatoryPageProps) {
  const [mapStyle, setMapStyle] = useState<'dark' | 'satellite'>('dark');
  const [selectedGibsId, setSelectedGibsId] = useState<string>('none');

  const activeGibs = NASA_GIBS_LAYERS.find((l) => l.id === selectedGibsId) ?? null;
  const latestNdvi = [...limen.modis].reverse().find((m) => m.usable && m.ndvi !== null)?.ndvi ?? null;
  const latestPrecip = [...limen.chirps].reverse().find((c) => c.precipMm !== null)?.precipMm ?? null;
  const latestTemp = [...limen.era5].reverse().find((e) => e.tempMeanC !== null)?.tempMeanC ?? null;
  const latestMangrove = limen.mangrove[limen.mangrove.length - 1]?.extentHa ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      {/* Identity & Central Research Question */}
      <section className="grid grid-cols-1 gap-6 border-b border-[#1e2d42] pb-7 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-mono tracking-wider text-cyan-300">
            LIMEN Mini v0.1.0 · Experimental Ecological Observatory · Indian Sundarbans, West Bengal
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
            Ecological Resilience Intelligence &amp; Multidimensional Environmental Analysis
          </h1>
          <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">
            Observe. Analyse. Understand. Anticipate. Investigating potential shifts in coastal mangrove
            ecological resilience by integrating multi-sensor satellite observations, hydro-climatic
            records, and spatial-temporal statistical modelling.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-400">
            <span>SDG 13: Climate Action</span>
            <span aria-hidden="true">·</span>
            <span>SDG 14: Life Below Water</span>
            <span aria-hidden="true">·</span>
            <span>SDG 15: Life on Land</span>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#1e2d42] bg-[#0c131f] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Central Research Question
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              Can integrating spatial, temporal, and cross-indicator environmental observations improve the
              identification of potential changes in ecological resilience compared with conventional
              single-indicator monitoring?
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-[#182436] pt-4">
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              Open Analysis Centre
            </button>
            <button
              type="button"
              onClick={() => onNavigate('laboratory')}
              className="border border-[#1e2d42] bg-[#111b2b] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 whitespace-nowrap shrink-0"
            >
              Inspect Raw Observations
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Telemetry Row (live retrieved data) */}
      <section aria-label="Latest Environmental Observations">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#1e2d42] bg-[#0b111c] p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">MODIS MOD13Q1 NDVI</p>
            <div className="mt-2 flex items-baseline">
              <AnimatedCounter value={latestNdvi} decimals={3} className="text-2xl font-semibold text-cyan-300" />
              <span className="ml-1.5 font-mono text-xs text-slate-400">ratio</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              250 m 16-day QA-filtered · {limen.analytics.ndviTemporal.validObservations} usable obs
            </p>
          </div>

          <div className="border border-[#1e2d42] bg-[#0b111c] p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              CHIRPS {limen.chirpsVersion} Precipitation
            </p>
            <div className="mt-2 flex items-baseline">
              <AnimatedCounter value={latestPrecip} decimals={1} className="text-2xl font-semibold text-slate-100" />
              <span className="ml-1.5 font-mono text-xs text-slate-400">mm/mo</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              0.05° (~5.5 km) monthly · {limen.chirps.filter((c) => c.precipMm !== null).length} months
            </p>
          </div>

          <div className="border border-[#1e2d42] bg-[#0b111c] p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">ERA5-Land 2m Temp</p>
            <div className="mt-2 flex items-baseline">
              <AnimatedCounter value={latestTemp} decimals={2} className="text-2xl font-semibold text-slate-100" />
              <span className="ml-1.5 font-mono text-xs text-slate-400">°C</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              ~9 km ECMWF reanalysis grid (modelled)
            </p>
          </div>

          <div className="border border-[#1e2d42] bg-[#0b111c] p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">GMW v4.1.12 Extent (IND)</p>
            <div className="mt-2 flex items-baseline">
              <AnimatedCounter
                value={latestMangrove !== null ? latestMangrove / 1000 : null}
                decimals={1}
                className="text-2xl font-semibold text-emerald-300"
              />
              <span className="ml-1.5 font-mono text-xs text-slate-400">k ha</span>
            </div>
            <p className="mt-1.5 text-xs text-amber-300/90">
              National India scope (1985–2025) · Partial local
            </p>
          </div>
        </div>
      </section>

      {/* Main Split: Geospatial Map + Study Site & Provenance Panel */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Indian Sundarbans Geospatial Observatory
              </h2>
              <p className="text-xs text-slate-400">
                Click any estuarine station marker to inspect site observations and compute statistics.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex border border-[#1e2d42] bg-[#0c131f] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMapStyle('dark')}
                  className={`px-2.5 py-1 transition-colors whitespace-nowrap ${
                    mapStyle === 'dark' ? 'bg-[#1a283d] text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Dark Base
                </button>
                <button
                  type="button"
                  onClick={() => setMapStyle('satellite')}
                  className={`px-2.5 py-1 transition-colors whitespace-nowrap ${
                    mapStyle === 'satellite' ? 'bg-[#1a283d] text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Satellite Base
                </button>
              </div>

              <select
                aria-label="Select NASA GIBS overlay layer"
                value={selectedGibsId}
                onChange={(e) => setSelectedGibsId(e.target.value)}
                className="border border-[#1e2d42] bg-[#0c131f] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="none">GIBS Overlay: Off</option>
                {NASA_GIBS_LAYERS.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    GIBS: {layer.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <SundarbansMap
            activeSite={limen.activeSite}
            onSelectSite={(id) => limen.setSiteId(id)}
            gibsLayer={activeGibs}
            gibsDate="2026-01-15"
            baseStyle={mapStyle}
            userGeoJson={limen.userGeoJson}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col justify-between gap-4">
          {/* Site Inspector */}
          <div className="border border-[#1e2d42] bg-[#0c131f] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Monitoring Transect &amp; Study Sites
            </h3>
            <div className="mt-3 space-y-2">
              {STUDY_SITES.map((s) => {
                const active = s.id === limen.activeSite.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => limen.setSiteId(s.id)}
                    className={`w-full text-left border px-3 py-2 transition-colors ${
                      active
                        ? 'border-cyan-500/70 bg-[#111e30] text-slate-100'
                        : 'border-[#182436] bg-[#090f19] text-slate-300 hover:border-[#2a3f5c]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{s.name}</span>
                      <span className="font-mono text-[11px] tabular-nums text-cyan-300">
                        {s.latitude.toFixed(2)}°N, {s.longitude.toFixed(2)}°E
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{s.ecologicalZone}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 border-t border-[#182436] pt-3 text-xs leading-relaxed text-slate-300">
              {limen.activeSite.description}
            </p>
          </div>

          {/* Dataset Availability Summary */}
          <div className="border border-[#1e2d42] bg-[#0c131f] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Dataset Availability
              </h3>
              <button
                type="button"
                onClick={onOpenProvenance}
                className="text-xs text-cyan-300 hover:underline whitespace-nowrap"
              >
                Inspect Provenance
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {limen.provenance.map((ds) => {
                const st = statusGlyphAndColor(ds.status);
                return (
                  <div
                    key={ds.id}
                    className="flex items-center justify-between gap-2 border-b border-[#182436] pb-1.5 text-xs last:border-b-0 last:pb-0"
                  >
                    <span className="truncate text-slate-300">{ds.productIdentifier}</span>
                    <span className={`font-mono text-[11px] font-semibold ${st.textClass} whitespace-nowrap shrink-0`}>
                      {st.glyph} {ds.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
