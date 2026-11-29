import { X, RefreshCw, ExternalLink } from 'lucide-react';
import type { DataAvailabilityStatus, DatasetProvenance } from '../engine/types';

interface ProvenanceDrawerProps {
  open: boolean;
  onClose: () => void;
  provenance: DatasetProvenance[];
  onRefreshAll: () => void;
  loading: boolean;
}

export function statusGlyphAndColor(status: DataAvailabilityStatus): { glyph: string; textClass: string } {
  if (status === 'CONNECTED') return { glyph: '●', textClass: 'text-emerald-400' };
  if (status === 'PARTIAL') return { glyph: '▲', textClass: 'text-amber-400' };
  return { glyph: '✕', textClass: 'text-rose-400' };
}

export function ProvenanceDrawer({
  open,
  onClose,
  provenance,
  onRefreshAll,
  loading,
}: ProvenanceDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Data Provenance and Integrity Registry"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#1e2d42] bg-[#070b12]">
        <div className="flex items-center justify-between border-b border-[#1e2d42] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Data Provenance &amp; Integrity Registry
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Traceable scientific metadata, acquisition timestamps, and connection verification.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onRefreshAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 border border-[#1e2d42] bg-[#111b2b] px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:border-cyan-500/60 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing...' : 'Re-verify Live Sources'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Data Provenance panel"
              className="border border-[#1e2d42] p-1.5 text-slate-400 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {provenance.map((ds) => {
            const st = statusGlyphAndColor(ds.status);
            return (
              <article
                key={ds.id}
                className="border border-[#1e2d42] bg-[#0c131f] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">{ds.datasetName}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {ds.provider} · {ds.productIdentifier} · {ds.version}
                    </p>
                  </div>
                  <span className={`font-mono text-xs font-semibold ${st.textClass} whitespace-nowrap`}>
                    {st.glyph} {ds.status}
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{ds.statusDetail}</p>

                <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 border-t border-[#182436] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Spatial Resolution</dt>
                    <dd className="font-mono text-slate-200">{ds.spatialResolution}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Temporal Coverage</dt>
                    <dd className="font-mono text-slate-200">{ds.temporalCoverage}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Acquisition Timestamp</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {ds.acquisitionDate ? ds.acquisitionDate.replace('T', ' ').slice(0, 19) + ' UTC' : 'Not yet retrieved'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Records / Licence</dt>
                    <dd className="font-mono text-slate-200">
                      {ds.recordCount} · {ds.licence}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 border-t border-[#182436] pt-2.5 text-xs text-slate-400">
                  <p>
                    <strong className="text-slate-300">Methodology:</strong> {ds.processingMethodology}
                  </p>
                  <p className="mt-1 text-amber-300/90">
                    <strong className="text-amber-300">Uncertainty &amp; Scope:</strong> {ds.uncertaintyNote}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">{ds.sourceReference}</span>
                    {ds.sourceUrl.startsWith('http') && (
                      <a
                        href={ds.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                      >
                        <span>Source</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
