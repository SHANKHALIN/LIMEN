import { useState } from 'react';
import { MotionConfig } from 'motion/react';
import { RefreshCw, Database, Info, Menu, X } from 'lucide-react';
import { STUDY_SITES } from './data/studySites';
import { useLimenData } from './hooks/useLimenData';
import { ProvenanceDrawer } from './components/ProvenanceDrawer';
import { AboutModal } from './components/AboutModal';
import { AboutBriefModal } from './components/AboutBriefModal';
import { ObservatoryPage } from './pages/ObservatoryPage';
import { SatelliteArchivePage } from './pages/SatelliteArchivePage';
import { DataLaboratoryPage } from './pages/DataLaboratoryPage';
import { ResearchLibraryPage } from './pages/ResearchLibraryPage';
import { AnalysisCentrePage } from './pages/AnalysisCentrePage';
import { ReportsPage } from './pages/ReportsPage';

type SectionId = 'observatory' | 'satellite' | 'laboratory' | 'analysis' | 'library' | 'reports';

const PRIMARY_NAV: { id: Exclude<SectionId, 'reports'>; label: string }[] = [
  { id: 'observatory', label: 'Observatory' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'laboratory', label: 'Laboratory' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'library', label: 'Library' },
];

export default function App() {
  const [section, setSection] = useState<SectionId>('observatory');
  const [provenanceOpen, setProvenanceOpen] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [briefAboutOpen, setBriefAboutOpen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  const limen = useLimenData();

  const connectedCount = limen.provenance.filter((p) => p.status === 'CONNECTED').length;
  const partialCount = limen.provenance.filter((p) => p.status === 'PARTIAL').length;

  const navigate = (target: SectionId) => {
    setSection(target);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#070b12] text-[#e8eef5]">
        {/* Top Navigation Bar — Strict 3-Zone Contract */}
        <header className="no-print sticky top-0 z-40 border-b border-[#1e2d42] bg-[#070b12]/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
            {/* Zone 1: Single-line brand wordmark */}
            <button
              type="button"
              onClick={() => navigate('observatory')}
              className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors"
            >
              LIMEN
            </button>

            {/* Zone 2: 5 single-line navigation links */}
            <nav aria-label="Primary observatory sections" className="hidden md:flex items-center gap-7">
              {PRIMARY_NAV.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-cyan-400 text-cyan-200'
                        : 'border-transparent text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: 1 primary CTA + mobile menu toggle */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('reports')}
                className={`px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  section === 'reports'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                Research Report
              </button>

              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileNavOpen}
                className="border border-[#1e2d42] p-1.5 text-slate-300 md:hidden"
              >
                {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileNavOpen && (
            <nav
              aria-label="Mobile navigation"
              className="border-t border-[#1e2d42] bg-[#0b111c] px-6 py-3 flex flex-col gap-2 md:hidden"
            >
              {PRIMARY_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`py-2 text-left text-sm font-medium ${
                    section === item.id ? 'text-cyan-300' : 'text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </header>

        {/* Secondary Study & Provenance Telemetry Ribbon */}
        <div className="no-print border-b border-[#182436] bg-[#0b111c]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="global-site-select" className="text-slate-400 whitespace-nowrap">
                Study Sector:
              </label>
              <select
                id="global-site-select"
                value={limen.siteId}
                onChange={(e) => limen.setSiteId(e.target.value)}
                className="border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 font-medium text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {STUDY_SITES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.latitude.toFixed(2)}°N, {s.longitude.toFixed(2)}°E)
                  </option>
                ))}
              </select>

              {limen.loading && (
                <span className="inline-flex items-center gap-1.5 font-mono text-cyan-300">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  <span>Retrieving live satellite &amp; climate series...</span>
                </span>
              )}
              {limen.syncError && (
                <span className="font-mono text-amber-300">
                  ▲ Sync notice: {limen.syncError}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setProvenanceOpen(true)}
                className="inline-flex items-center gap-1.5 border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 text-slate-200 transition-colors hover:border-cyan-500/60 whitespace-nowrap"
              >
                <Database className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  Data Provenance ({connectedCount} Connected · {partialCount} Partial)
                </span>
              </button>

              <button
                type="button"
                onClick={() => limen.syncAll(limen.siteId, true)}
                disabled={limen.loading}
                className="inline-flex items-center gap-1.5 border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 text-slate-300 transition-colors hover:text-cyan-200 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3 w-3 ${limen.loading ? 'animate-spin' : ''}`} />
                <span>Sync Live Data</span>
              </button>

              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                <Info className="h-3.5 w-3.5" />
                <span>About LIMEN</span>
              </button>

              <button
                type="button"
                onClick={() => setBriefAboutOpen(true)}
                className="inline-flex items-center gap-1 border border-[#1e2d42] bg-[#070b12] px-2.5 py-1 text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 whitespace-nowrap"
              >
                <Info className="h-3.5 w-3.5 text-cyan-300" />
                <span>About</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Workspace Stage */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8">
          {section === 'observatory' && (
            <ObservatoryPage
              limen={limen}
              onNavigate={(target) => navigate(target)}
              onOpenProvenance={() => setProvenanceOpen(true)}
            />
          )}
          {section === 'satellite' && <SatelliteArchivePage limen={limen} />}
          {section === 'laboratory' && <DataLaboratoryPage limen={limen} />}
          {section === 'analysis' && <AnalysisCentrePage limen={limen} />}
          {section === 'library' && <ResearchLibraryPage />}
          {section === 'reports' && <ReportsPage limen={limen} />}
        </main>

        {/* Quiet Scientific Footer */}
        <footer className="no-print border-t border-[#1e2d42] bg-[#070b12] py-5 text-xs text-slate-500">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-slate-300">LIMEN Mini v0.1.0</span>
              <span aria-hidden="true">·</span>
              <span>Indian Sundarbans, West Bengal, India</span>
              <span aria-hidden="true">·</span>
              <span>SDGs 13, 14 &amp; 15</span>
              <span aria-hidden="true">·</span>
              <span>Experimental research prototype</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setProvenanceOpen(true)}
                className="text-slate-400 hover:text-cyan-300"
              >
                Provenance Registry
              </button>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="text-slate-400 hover:text-cyan-300"
              >
                Methodology &amp; Limitations
              </button>
            </div>
          </div>
        </footer>

        <ProvenanceDrawer
          open={provenanceOpen}
          onClose={() => setProvenanceOpen(false)}
          provenance={limen.provenance}
          onRefreshAll={() => limen.syncAll(limen.siteId, true)}
          loading={limen.loading}
        />

        <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        <AboutBriefModal open={briefAboutOpen} onClose={() => setBriefAboutOpen(false)} />
      </div>
    </MotionConfig>
  );
}
