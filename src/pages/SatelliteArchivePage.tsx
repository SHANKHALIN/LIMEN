import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { NASA_GIBS_LAYERS } from '../data/studySites';
import { SundarbansMap } from '../maps/SundarbansMap';
import type { useLimenData } from '../hooks/useLimenData';

interface SatelliteArchivePageProps {
  limen: ReturnType<typeof useLimenData>;
}

export function SatelliteArchivePage({ limen }: SatelliteArchivePageProps) {
  const scenes = useMemo(() => {
    const byDate = new Map<string, (typeof limen.scenes)[number]>();
    for (const s of limen.scenes) {
      const existing = byDate.get(s.date);
      if (!existing || (s.cloudCoverPct ?? 100) < (existing.cloudCoverPct ?? 100)) {
        byDate.set(s.date, s);
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [limen.scenes]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>(NASA_GIBS_LAYERS[0].id);
  const [timelineIdx, setTimelineIdx] = useState<number>(Math.max(0, scenes.length - 1));
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [compareLeftIdx, setCompareLeftIdx] = useState<number>(0);
  const [compareRightIdx, setCompareRightIdx] = useState<number>(Math.max(0, scenes.length - 1));
  const initializedRef = useRef<boolean>(scenes.length > 0);

  useEffect(() => {
    if (!initializedRef.current && scenes.length > 0) {
      initializedRef.current = true;
      setTimelineIdx(scenes.length - 1);
      setCompareRightIdx(scenes.length - 1);
    }
  }, [scenes.length]);

  const activeLayer = useMemo(
    () => NASA_GIBS_LAYERS.find((l) => l.id === selectedLayerId) ?? NASA_GIBS_LAYERS[0],
    [selectedLayerId],
  );

  const safeIdx = scenes.length > 0 ? Math.min(timelineIdx, scenes.length - 1) : 0;
  const activeScene = scenes[safeIdx] ?? null;
  const activeDate = activeScene?.date ?? '2026-01-15';

  const leftScene = scenes[Math.min(compareLeftIdx, Math.max(0, scenes.length - 1))] ?? null;
  const rightScene = scenes[Math.min(compareRightIdx, Math.max(0, scenes.length - 1))] ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2d42] pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-300">
            Section 02 · Multi-Mission Satellite Imagery Archive
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-100">
            Satellite Archive &amp; Historical Observation Comparison
          </h1>
          <p className="mt-1 text-xs text-slate-400 max-w-2xl">
            Browse verified NASA GIBS daily reflectance mosaics, Copernicus Sentinel-2 L2A scenes, and USGS
            Landsat Collection 2 Level-2 metadata over the Indian Sundarbans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select NASA GIBS satellite layer"
            value={selectedLayerId}
            onChange={(e) => setSelectedLayerId(e.target.value)}
            className="border border-[#1e2d42] bg-[#0c131f] px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            {NASA_GIBS_LAYERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} ({l.resolution})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              compareMode
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                : 'border-[#1e2d42] bg-[#0c131f] text-slate-200 hover:border-cyan-500/60'
            }`}
          >
            {compareMode ? 'Exit Side-by-Side Comparison' : 'Compare Historical Dates'}
          </button>
        </div>
      </div>

      {/* Scientific vs Visual Distinction Notice */}
      <div className="border border-[#1e2d42] bg-[#0c131f] px-4 py-3 text-xs text-slate-300">
        <strong className="text-amber-300">Visual vs. Quantitative Distinction:</strong> {activeLayer.note}
      </div>

      {/* Real Observation Date Timeline Slider */}
      <section className="border border-[#1e2d42] bg-[#0b111c] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Verified Observation Timeline ({scenes.length} Low-Cloud STAC Scenes Indexed)
            </h2>
            <p className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
              Selected Observation Date: <span className="text-cyan-300">{activeDate}</span>
              {activeScene && (
                <span>
                  {' '}
                  · {activeScene.platform.toUpperCase()} · Scene ID: {activeScene.id} · Cloud:{' '}
                  {activeScene.cloudCoverPct !== null ? `${activeScene.cloudCoverPct}%` : 'N/A'}
                </span>
              )}
            </p>
          </div>
          {scenes.length > 0 && (
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {scenes[0].date} — {scenes[scenes.length - 1].date}
            </span>
          )}
        </div>

        {scenes.length > 0 ? (
          <div className="mt-4">
            <input
              type="range"
              aria-label="Satellite observation date slider"
              min={0}
              max={scenes.length - 1}
              value={safeIdx}
              onChange={(e) => setTimelineIdx(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {scenes.map((sc, i) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setTimelineIdx(i)}
                  className={`border px-2 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                    i === safeIdx
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-[#182436] bg-[#070b12] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc.date}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-amber-300">
            Awaiting STAC catalog synchronization. Displaying NASA GIBS date {activeDate}.
          </p>
        )}
      </section>

      {/* Main Map View or Side-by-Side Comparison */}
      {!compareMode ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <SundarbansMap
              activeSite={limen.activeSite}
              onSelectSite={(id) => limen.setSiteId(id)}
              gibsLayer={activeLayer}
              gibsDate={activeDate}
              baseStyle="satellite"
              heightClass="h-[460px]"
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="border border-[#1e2d42] bg-[#0c131f] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Scene Acquisition Metadata
              </h3>
              {activeScene ? (
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-2 border-b border-[#182436] pb-1.5">
                    <dt className="text-slate-400">Scene ID</dt>
                    <dd className="font-mono text-slate-100 text-right break-all">{activeScene.id}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#182436] pb-1.5">
                    <dt className="text-slate-400">Collection</dt>
                    <dd className="font-mono text-cyan-300">{activeScene.collection}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#182436] pb-1.5">
                    <dt className="text-slate-400">Platform</dt>
                    <dd className="font-mono text-slate-200">{activeScene.platform}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#182436] pb-1.5">
                    <dt className="text-slate-400">Timestamp (UTC)</dt>
                    <dd className="font-mono tabular-nums text-slate-200">{activeScene.datetime}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#182436] pb-1.5">
                    <dt className="text-slate-400">Cloud Cover</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {activeScene.cloudCoverPct !== null ? `${activeScene.cloudCoverPct}%` : 'Unknown'}
                    </dd>
                  </div>
                  <p className="pt-1 text-[11px] leading-relaxed text-slate-400">{activeScene.productNote}</p>
                </dl>
              ) : (
                <p className="mt-3 text-xs text-slate-400">No STAC scene selected.</p>
              )}
            </div>

            {activeScene?.previewUrl ? (
              <div className="border border-[#1e2d42] bg-[#0c131f] p-3">
                <p className="mb-2 text-xs font-semibold text-slate-300">
                  STAC Scene Browse Preview ({activeScene.platform})
                </p>
                <img
                  src={activeScene.previewUrl}
                  alt={`Satellite preview for ${activeScene.id} on ${activeScene.date}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-cover border border-[#182436]"
                />
              </div>
            ) : (
              <div className="border border-[#1e2d42] bg-[#0c131f] p-4 text-xs text-slate-400">
                Direct HTTPS browse thumbnail is unavailable for this requester-pays Landsat S3 scene;
                NASA GIBS tile overlay on the map provides verified visual coverage for {activeDate}.
              </div>
            )}
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3 border border-[#1e2d42] bg-[#0c131f] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300">Historical Epoch A</span>
              <select
                aria-label="Select Epoch A observation date"
                value={compareLeftIdx}
                onChange={(e) => setCompareLeftIdx(Number(e.target.value))}
                className="border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 font-mono text-xs text-slate-200"
              >
                {scenes.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    {s.date} · {s.platform} ({s.cloudCoverPct ?? '?'}% cloud)
                  </option>
                ))}
              </select>
            </div>
            <SundarbansMap
              activeSite={limen.activeSite}
              gibsLayer={activeLayer}
              gibsDate={leftScene?.date ?? '2020-02-15'}
              baseStyle="satellite"
              heightClass="h-[360px]"
            />
          </div>

          <div className="space-y-3 border border-[#1e2d42] bg-[#0c131f] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-300">Comparison Epoch B</span>
              <select
                aria-label="Select Epoch B observation date"
                value={compareRightIdx}
                onChange={(e) => setCompareRightIdx(Number(e.target.value))}
                className="border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 font-mono text-xs text-slate-200"
              >
                {scenes.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    {s.date} · {s.platform} ({s.cloudCoverPct ?? '?'}% cloud)
                  </option>
                ))}
              </select>
            </div>
            <SundarbansMap
              activeSite={limen.activeSite}
              gibsLayer={activeLayer}
              gibsDate={rightScene?.date ?? '2026-01-15'}
              baseStyle="satellite"
              heightClass="h-[360px]"
            />
          </div>
        </section>
      )}
    </motion.div>
  );
}
