import { useMemo, useState } from 'react';
import { motion } from 'motion/react';

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: {
    date: string;
    value: number | null;
    lower?: number | null;
    upper?: number | null;
    note?: string;
  }[];
}

export interface ChartReferenceMarker {
  date: string;
  label: string;
  color?: string;
}

interface ScientificChartProps {
  title: string;
  subtitle?: string;
  units: string;
  sourceAttribution: string;
  series: ChartSeries[];
  markers?: ChartReferenceMarker[];
  height?: number;
  zeroLine?: boolean;
  onExportCsv?: () => void;
}

export function ScientificChart({
  title,
  subtitle,
  units,
  sourceAttribution,
  series,
  markers = [],
  height = 280,
  zeroLine = false,
  onExportCsv,
}: ScientificChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const primary = series[0];
  const dates = useMemo(() => primary?.points.map((p) => p.date) ?? [], [primary]);

  const { minY, maxY, validCount, missingCount } = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    let valid = 0;
    let missing = 0;
    for (const s of series) {
      for (const p of s.points) {
        if (p.value !== null && Number.isFinite(p.value)) {
          mn = Math.min(mn, p.value);
          mx = Math.max(mx, p.value);
          if (s === primary) valid += 1;
        } else if (s === primary) {
          missing += 1;
        }
        if (p.lower !== null && p.lower !== undefined && Number.isFinite(p.lower)) {
          mn = Math.min(mn, p.lower);
        }
        if (p.upper !== null && p.upper !== undefined && Number.isFinite(p.upper)) {
          mx = Math.max(mx, p.upper);
        }
      }
    }
    if (!Number.isFinite(mn) || !Number.isFinite(mx)) {
      return { minY: 0, maxY: 1, validCount: 0, missingCount: dates.length };
    }
    if (zeroLine) {
      mn = Math.min(mn, 0);
      mx = Math.max(mx, 0);
    }
    const pad = (mx - mn) * 0.1 || 0.1;
    return { minY: mn - pad, maxY: mx + pad, validCount: valid, missingCount: missing };
  }, [series, primary, dates.length, zeroLine]);

  const width = 820;
  const padL = 58;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xAt = (idx: number) => {
    if (dates.length <= 1) return padL + plotW / 2;
    return padL + (idx / (dates.length - 1)) * plotW;
  };

  const yAt = (v: number) => {
    const ratio = (v - minY) / Math.max(1e-9, maxY - minY);
    return padT + plotH - ratio * plotH;
  };

  const yTicks = useMemo(() => {
    return Array.from({ length: 5 }, (_, i) => {
      const val = minY + (i / 4) * (maxY - minY);
      return { val, y: yAt(val) };
    });
  }, [minY, maxY]);

  const xTickIndices = useMemo(() => {
    if (dates.length <= 1) return [0];
    const step = Math.max(1, Math.floor((dates.length - 1) / 5));
    const idxs: number[] = [];
    for (let i = 0; i < dates.length; i += step) idxs.push(i);
    const lastIdx = idxs[idxs.length - 1];
    if (lastIdx !== dates.length - 1 && xAt(dates.length - 1) - xAt(lastIdx) >= 72) {
      idxs.push(dates.length - 1);
    }
    return idxs;
  }, [dates.length]);

  const buildSegments = (pts: ChartSeries['points']) => {
    const segments: string[] = [];
    let current = '';
    pts.forEach((p, i) => {
      if (p.value === null || !Number.isFinite(p.value)) {
        if (current) {
          segments.push(current);
          current = '';
        }
        return;
      }
      const x = xAt(i).toFixed(1);
      const y = yAt(p.value).toFixed(1);
      current += current ? ` L ${x} ${y}` : `M ${x} ${y}`;
    });
    if (current) segments.push(current);
    return segments;
  };

  const buildConfidencePath = (pts: ChartSeries['points']) => {
    const valid = pts
      .map((p, i) => ({ ...p, i }))
      .filter((p) => p.lower !== null && p.lower !== undefined && p.upper !== null && p.upper !== undefined);
    if (valid.length < 2) return '';
    const top = valid.map((p) => `${xAt(p.i).toFixed(1)},${yAt(p.upper as number).toFixed(1)}`).join(' L ');
    const bot = [...valid]
      .reverse()
      .map((p) => `${xAt(p.i).toFixed(1)},${yAt(p.lower as number).toFixed(1)}`)
      .join(' L ');
    return `M ${top} L ${bot} Z`;
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dates.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const norm = Math.max(0, Math.min(1, (relX - padL) / plotW));
    const idx = Math.round(norm * (dates.length - 1));
    setHoverIdx(idx);
  };

  return (
    <div className="border border-[#1e2d42] bg-[#0b111c] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {subtitle ? `${subtitle} · ` : ''}
            <span>Units: {units}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {validCount} valid / {missingCount} missing
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            {series.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3.5"
                  style={{
                    backgroundColor: s.color,
                    borderBottom: s.dashed ? `1px dashed ${s.color}` : undefined,
                  }}
                />
                <span>{s.label}</span>
              </span>
            ))}
          </div>
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="border border-[#1e2d42] bg-[#111b2b] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 whitespace-nowrap shrink-0"
            >
              Export CSV
            </button>
          )}
        </div>
      </div>

      {validCount === 0 ? (
        <div className="flex h-48 items-center justify-center border border-dashed border-[#1e2d42] text-xs text-slate-400">
          No valid observations available for this date filter or dataset state.
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full cursor-crosshair select-none overflow-visible"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={`${title} time series chart`}
          >
            {/* Horizontal grid lines & Y ticks */}
            {yTicks.map((t, i) => (
              <g key={i}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={t.y}
                  y2={t.y}
                  stroke="#182436"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={t.y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {Math.abs(t.val) >= 100 ? t.val.toFixed(0) : t.val.toFixed(2)}
                </text>
              </g>
            ))}

            {/* Zero baseline */}
            {zeroLine && minY < 0 && maxY > 0 && (
              <line
                x1={padL}
                x2={width - padR}
                y1={yAt(0)}
                y2={yAt(0)}
                stroke="#334155"
                strokeDasharray="4 3"
                strokeWidth="1"
              />
            )}

            {/* Missing observation shading for primary series */}
            {primary?.points.map((p, i) => {
              if (p.value !== null && Number.isFinite(p.value)) return null;
              const bw = Math.max(2, plotW / Math.max(1, dates.length));
              return (
                <rect
                  key={`miss-${i}`}
                  x={xAt(i) - bw / 2}
                  y={padT}
                  width={bw}
                  height={plotH}
                  fill="rgba(245, 158, 11, 0.08)"
                />
              );
            })}

            {/* Reference markers (cyclones / change-points) */}
            {markers.map((m, i) => {
              const idx = dates.findIndex((d) => d >= m.date);
              if (idx < 0) return null;
              const x = xAt(idx);
              const col = m.color ?? '#f59e0b';
              return (
                <g key={`mk-${i}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={padT}
                    y2={padT + plotH}
                    stroke={col}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    opacity={0.75}
                  />
                  <text
                    x={x + 3}
                    y={padT + 10 + (i % 2) * 11}
                    fill={col}
                    className="font-mono text-[9px]"
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}

            {/* Confidence bands */}
            {series.map((s) => {
              const ciPath = buildConfidencePath(s.points);
              if (!ciPath) return null;
              return <path key={`ci-${s.id}`} d={ciPath} fill={s.color} opacity={0.14} />;
            })}

            {/* Animated progressive line paths */}
            {series.map((s) =>
              buildSegments(s.points).map((d, segIdx) => (
                <motion.path
                  key={`${s.id}-${segIdx}-${dates.length}`}
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.id === primary.id ? 2 : 1.5}
                  strokeDasharray={s.dashed ? '5 4' : undefined}
                  initial={{ pathLength: 0, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                />
              )),
            )}

            {/* X-axis labels */}
            {xTickIndices.map((idx) => (
              <text
                key={`x-${idx}`}
                x={xAt(idx)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {dates[idx]?.slice(0, 7)}
              </text>
            ))}

            {/* Interactive crosshair */}
            {hoverIdx !== null && dates[hoverIdx] && (
              <g>
                <line
                  x1={xAt(hoverIdx)}
                  x2={xAt(hoverIdx)}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                {series.map((s) => {
                  const pt = s.points[hoverIdx];
                  if (!pt || pt.value === null || !Number.isFinite(pt.value)) return null;
                  return (
                    <circle
                      key={`dot-${s.id}`}
                      cx={xAt(hoverIdx)}
                      cy={yAt(pt.value)}
                      r="3.5"
                      fill={s.color}
                      stroke="#070b12"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </g>
            )}
          </svg>

          {/* Compact monospace readout bar */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#182436] pt-2 text-[11px] text-slate-400">
            <span className="truncate">{sourceAttribution}</span>
            <div className="font-mono tabular-nums text-slate-200">
              {hoverIdx !== null && dates[hoverIdx] ? (
                <span>
                  {dates[hoverIdx]} ·{' '}
                  {series
                    .map((s) => {
                      const pt = s.points[hoverIdx];
                      const valStr =
                        pt && pt.value !== null && Number.isFinite(pt.value)
                          ? pt.value.toFixed(3)
                          : 'MISSING/QA';
                      return `${s.label}: ${valStr}`;
                    })
                    .join(' · ')}
                  {primary?.points[hoverIdx]?.note ? ` (${primary.points[hoverIdx].note})` : ''}
                </span>
              ) : (
                <span className="text-slate-500">Hover chart to inspect exact observations · Amber shading = missing/QA-masked</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
