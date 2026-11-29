import { X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About LIMEN Mini"
    >
      <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto border border-[#1e2d42] bg-[#070b12] p-6">
        <div className="flex items-start justify-between border-b border-[#1e2d42] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              About LIMEN Mini — Experimental Research Prototype
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Version 0.1.0 · Indian Sundarbans, West Bengal, India · SDG 13, 14 &amp; 15
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About LIMEN modal"
            className="border border-[#1e2d42] p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-slate-300">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Scientific Objective &amp; Central Research Question
            </h3>
            <p className="mt-1.5">
              LIMEN (<em>Observe. Analyse. Understand. Anticipate.</em>) investigates whether integrating
              spatial, temporal, and cross-indicator environmental observations improves the identification
              of potential shifts in ecological resilience compared with conventional single-indicator
              monitoring (such as standalone vegetation greenness).
            </p>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Methodological Integrity &amp; Boundaries
            </h3>
            <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-xs text-slate-300">
              <li>
                <strong>No Fabricated Observations:</strong> All vegetation indices (MODIS MOD13Q1 v6.1),
                precipitation (CHIRPS v3.0/v2.0), reanalysis climate variables (ERA5-Land), mangrove extent
                (GMW v4.1.12), and satellite browse layers (NASA GIBS / Sentinel-2 / Landsat STAC) are fetched
                from verifiable public archives.
              </li>
              <li>
                <strong>Correlation Does Not Imply Causation:</strong> Shared monsoon seasonality drives
                concurrent variation across vegetation and climate variables; cross-indicator metrics report
                statistical association only.
              </li>
              <li>
                <strong>No Collapse Prediction:</strong> Rolling variance, lag-1 autocorrelation, and the
                experimental composite resilience score are exploratory diagnostic indicators, never validated
                probabilities of ecosystem collapse.
              </li>
              <li>
                <strong>Reanalysis &amp; Scale Caveats:</strong> ERA5-Land (~9 km) and CHIRPS (~5.5 km) are
                gridded regional products rather than local Sundarbans tidal-creek meteorological stations.
              </li>
            </ul>
          </section>

          <section className="border border-[#1e2d42] bg-[#0c131f] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Standalone Python Scientific Backend (Local Execution)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              This repository includes a reproducible FastAPI + NumPy/Pandas/SciPy/GeoPandas service under{' '}
              <code className="text-cyan-300">backend/</code> for offline cluster or workstation execution:
            </p>
            <pre className="mt-2 overflow-x-auto bg-[#070b12] p-3 font-mono text-xs text-slate-200">
{`cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000`}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
