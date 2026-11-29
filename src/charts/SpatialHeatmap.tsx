import type { SpatialAnalysisResult } from '../engine/types';

interface SpatialHeatmapProps {
  spatial: SpatialAnalysisResult | null;
  rawValues?: (number | null)[];
}

function zToColor(z: number | null): string {
  if (z === null || !Number.isFinite(z)) return '#111827';
  if (z >= 1.5) return '#059669';
  if (z >= 0.5) return '#0891b2';
  if (z >= -0.5) return '#1e3a5f';
  if (z >= -1.5) return '#b45309';
  return '#dc2626';
}

export function SpatialHeatmap({ spatial, rawValues }: SpatialHeatmapProps) {
  if (!spatial || spatial.validPixels === 0) {
    return (
      <div className="flex h-52 items-center justify-center border border-dashed border-[#1e2d42] text-xs text-slate-400">
        No 2D spatial grid retrieved for this site yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className="mx-auto grid gap-[2px] border border-[#1e2d42] bg-[#070b12] p-2"
        style={{
          gridTemplateColumns: `repeat(${spatial.ncols}, minmax(0, 1fr))`,
          maxWidth: '320px',
        }}
      >
        {spatial.anomalyGrid.map((z, idx) => {
          const raw = rawValues?.[idx];
          return (
            <div
              key={idx}
              title={`Pixel ${idx + 1}: NDVI=${raw !== null && raw !== undefined ? raw.toFixed(3) : 'MASKED'}, Z=${z !== null ? z.toFixed(2) : 'N/A'}`}
              className="aspect-square flex items-center justify-center font-mono text-[9px] text-white/90 transition-transform hover:scale-105"
              style={{ backgroundColor: zToColor(z) }}
            >
              {z !== null ? z.toFixed(1) : '×'}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono text-slate-300">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 bg-[#dc2626]" /> Z &lt; -1.5
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 bg-[#b45309]" /> -1.5 to -0.5
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 bg-[#1e3a5f]" /> -0.5 to +0.5
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 bg-[#0891b2]" /> +0.5 to +1.5
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 bg-[#059669]" /> Z &gt; +1.5
        </span>
      </div>
    </div>
  );
}
