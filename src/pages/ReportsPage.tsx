import { motion } from 'motion/react';
import { Printer, Download } from 'lucide-react';
import { RESEARCH_LIBRARY_ENTRIES } from '../data/researchLibrary';
import type { useLimenData } from '../hooks/useLimenData';

interface ReportsPageProps {
  limen: ReturnType<typeof useLimenData>;
}

export function ReportsPage({ limen }: ReportsPageProps) {
  const {
    ndviTemporal,
    eviTemporal,
    chirpsTemporal,
    era5TempTemporal,
    spatialAnalysis,
    crossIndicator,
    resilience,
    uncertainty,
  } = limen.analytics;

  const modisConnected = ndviTemporal.validObservations > 0;
  const chirpsConnected = chirpsTemporal.validObservations > 0;
  const era5Connected = era5TempTemporal.validObservations > 0;
  const gmwConnected = limen.mangrove.length > 0;

  const exportMarkdown = () => {
    const md = [
      '# LIMEN: A Multidimensional Investigation of Ecological Resilience in the Indian Sundarbans',
      `Generated: ${new Date().toISOString()} · Study Site: ${limen.activeSite.name} (${limen.activeSite.latitude}°N, ${limen.activeSite.longitude}°E)`,
      '',
      '## 1. Abstract',
      `This experimental investigation evaluates multidimensional ecological monitoring at ${limen.activeSite.name} using real MODIS MOD13Q1 v6.1 (${ndviTemporal.validObservations} usable composites), CHIRPS ${limen.chirpsVersion} (${chirpsTemporal.validObservations} months), Copernicus ERA5-Land (${era5TempTemporal.validObservations} months), and Global Mangrove Watch v4.1.12.`,
      '',
      '## 13. Computed Results Summary',
      modisConnected
        ? `- MODIS NDVI Mean: ${ndviTemporal.mean.toFixed(4)} | Theil-Sen Slope: ${ndviTemporal.theilSenSlopePerYear}/yr (MK p=${ndviTemporal.mannKendallPValue}) | Overall AR(1): ${ndviTemporal.overallLag1Autocorr}`
        : '- MODIS NDVI: [PENDING — Dataset Not Connected]',
      chirpsConnected
        ? `- CHIRPS ${limen.chirpsVersion} Precipitation Mean: ${chirpsTemporal.mean.toFixed(2)} mm/mo (MK p=${chirpsTemporal.mannKendallPValue})`
        : '- CHIRPS Precipitation: [PENDING — Dataset Not Connected]',
      era5Connected
        ? `- ERA5-Land 2m Temp Mean: ${era5TempTemporal.mean.toFixed(2)} °C (Theil-Sen ${era5TempTemporal.theilSenSlopePerYear} °C/yr)`
        : '- ERA5-Land Temperature: [PENDING — Dataset Not Connected]',
      spatialAnalysis
        ? `- Spatial Analysis (${spatialAnalysis.nrows}x${spatialAnalysis.ncols} 250 m pixels): CV=${(spatialAnalysis.coefficientOfVariation * 100).toFixed(2)}%, Moran's I=${spatialAnalysis.moransI} (p=${spatialAnalysis.moransPValue})`
        : '- Spatial Analysis: [PENDING]',
      `- Experimental Resilience Latest Score: ${resilience.latestCompositeScore ?? 'PENDING'}${resilience.latestCompositeMonth ? ` (${resilience.latestCompositeMonth})` : ''}`,
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `limen_report_${limen.siteId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="mx-auto max-w-4xl space-y-6"
    >
      {/* Export Controls (hidden in print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-[#1e2d42] pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-300">
            Structured Scientific Report Generator · Live Computed Outputs
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Active Site: {limen.activeSite.name} · Never fabricates missing findings; unretrieved modules are marked pending.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-1.5 border border-[#1e2d42] bg-[#0c131f] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Markdown</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Report Document Body */}
      <article className="print-surface border border-[#1e2d42] bg-[#0b111c] p-8 space-y-6 text-sm leading-relaxed text-slate-200">
        <header className="border-b border-[#1e2d42] pb-6">
          <p className="font-mono text-xs text-cyan-300 print-muted">
            LIMEN Mini v0.1.0 · Experimental Ecological Intelligence Report
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-100">
            LIMEN: A Multidimensional Investigation of Ecological Resilience in the Indian Sundarbans
          </h1>
          <p className="mt-2 font-mono text-xs text-slate-400 print-muted">
            Study Sector: {limen.activeSite.name} ({limen.activeSite.latitude.toFixed(4)}°N,{' '}
            {limen.activeSite.longitude.toFixed(4)}°E) · Generated:{' '}
            {new Date().toISOString().slice(0, 19)} UTC
          </p>
        </header>

        <section>
          <h2 className="text-base font-semibold text-slate-100">1. Abstract</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            This study investigates whether integrating multi-sensor satellite observations, climate
            reanalysis, and spatial-temporal variance metrics enhances ecological resilience assessment in
            the Indian Sundarbans compared with single-indicator greenness monitoring. Using live records
            from MODIS MOD13Q1 v6.1 ({ndviTemporal.validObservations} usable 16-day composites), CHIRPS{' '}
            {limen.chirpsVersion} ({chirpsTemporal.validObservations} monthly grids), Copernicus
            ERA5-Land ({era5TempTemporal.validObservations} monthly summaries), and Global Mangrove Watch
            v4.1.12 ({limen.mangrove.length} annual epochs), LIMEN computes non-parametric trends, rolling
            AR(1) persistence, Queen-contiguity Moran’s I, and an experimental sensitivity-tested composite.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">2. Introduction</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            Conventional mangrove monitoring often relies on annual canopy cover snapshots or isolated NDVI
            averages. While informative for large deforestation events, single-indicator approaches can miss
            changes in recovery speed, hydro-climatic variability, and spatial fragmentation preceding
            ecological shifts.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">3. Ecological Significance of the Sundarbans</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            The Indian Sundarbans constitutes a globally critical intertidal mangrove delta supporting SDG 13
            (Climate Action), SDG 14 (Life Below Water), and SDG 15 (Life on Land), buffering coastal
            populations against Bay of Bengal tropical cyclones while sequestering blue carbon across dynamic
            salinity and sediment gradients.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">4. Research Problem</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            Can integrating spatial, temporal, and cross-indicator environmental observations improve the
            identification of potential changes in ecological resilience compared with conventional
            single-indicator monitoring?
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">5. Research Objectives</h2>
          <ul className="mt-1.5 list-disc pl-5 text-xs text-slate-300 print-muted space-y-1">
            <li>Ingest verifiable multi-source environmental data with strict provenance tracking.</li>
            <li>Quantify temporal trends, seasonal components, rolling variance, AR(1), and change-points.</li>
            <li>Assess local 250 m spatial heterogeneity and autocorrelation where grid observations exist.</li>
            <li>Evaluate cross-indicator correlations and test sensitivity of an experimental composite index.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">6. Data Sources &amp; 7. Dataset Characteristics</h2>
          <div className="mt-2 overflow-x-auto border border-[#1e2d42]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1e2d42] bg-[#0c131f] text-slate-400">
                <tr>
                  <th className="px-3 py-2">Dataset</th>
                  <th className="px-3 py-2">Resolution</th>
                  <th className="px-3 py-2">Records</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#182436]">
                {limen.provenance.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2 font-medium">{p.datasetName}</td>
                    <td className="px-3 py-2 font-mono">{p.spatialResolution}</td>
                    <td className="px-3 py-2 font-mono tabular-nums">{p.recordCount}</td>
                    <td className="px-3 py-2 font-mono">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">8. Mathematical Methodology</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            MODIS MOD13Q1 v6.1 observations are quality-filtered using MODLAND VI_Quality bits 0–1 and
            scaled by 0.0001. Trends are estimated via Theil-Sen median slopes and Mann-Kendall rank tests;
            structural shifts via Pettitt’s non-parametric statistic; spatial clustering via Queen-contiguity
            Moran’s I; and experimental resilience via weighted standardized departures across four
            independent dimensions.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">9. Temporal Analysis</h2>
          {modisConnected ? (
            <p className="mt-1.5 font-mono text-xs text-slate-300 print-muted">
              MODIS NDVI: Mean = {ndviTemporal.mean.toFixed(4)} (σ = {ndviTemporal.stdDev.toFixed(4)}),
              Theil-Sen = {ndviTemporal.theilSenSlopePerYear}/yr (MK τ = {ndviTemporal.mannKendallTau}, p ={' '}
              {ndviTemporal.mannKendallPValue}), Overall AR(1) = {ndviTemporal.overallLag1Autocorr}. MODIS
              EVI: Mean = {eviTemporal.mean.toFixed(4)}, Theil-Sen = {eviTemporal.theilSenSlopePerYear}/yr.
              {ndviTemporal.changePoint &&
                ` Pettitt candidate shift at ${ndviTemporal.changePoint.date} (p = ${ndviTemporal.changePoint.pValue}).`}
            </p>
          ) : (
            <p className="mt-1.5 font-mono text-xs text-amber-400">
              [PENDING — MODIS MOD13Q1 dataset not yet connected]
            </p>
          )}
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">10. Spatial Analysis</h2>
          {spatialAnalysis ? (
            <p className="mt-1.5 font-mono text-xs text-slate-300 print-muted">
              250 m Grid ({spatialAnalysis.nrows}×{spatialAnalysis.ncols} pixels on {spatialAnalysis.date}):
              Spatial Mean NDVI = {spatialAnalysis.spatialMean.toFixed(4)}, CV ={' '}
              {(spatialAnalysis.coefficientOfVariation * 100).toFixed(2)}%, Global Moran’s I ={' '}
              {spatialAnalysis.moransI.toFixed(4)} (Z = {spatialAnalysis.moransZScore}, p ={' '}
              {spatialAnalysis.moransPValue}).
            </p>
          ) : (
            <p className="mt-1.5 font-mono text-xs text-amber-400">
              [PENDING — 2D MODIS spatial grid not yet retrieved]
            </p>
          )}
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">11. Cross-Indicator Analysis</h2>
          {crossIndicator.alignedMonths > 0 ? (
            <ul className="mt-1.5 space-y-1 font-mono text-xs text-slate-300 print-muted">
              {crossIndicator.pairs.map((p) => (
                <li key={`${p.xName}-${p.yName}`}>
                  {p.xName} vs. {p.yName}: r = {p.pearsonR} (p = {p.pearsonP}), Spearman ρ = {p.spearmanRho} (n = {p.n})
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 font-mono text-xs text-amber-400">
              [PENDING — Overlapping monthly MODIS/CHIRPS/ERA5 series unavailable]
            </p>
          )}
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">12. Experimental Resilience Assessment</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            {(() => {
              if (resilience.latestCompositeScore === null) {
                return '[PENDING — Insufficient aligned indicators for experimental composite calculation]';
              }
              const validComps = resilience.sensitivityAnalysis
                .map((s) => s.latestComposite)
                .filter((v): v is number => v !== null);
              const rangeText =
                validComps.length > 0
                  ? `Sensitivity range across ${validComps.length} schemes${resilience.sensitivityReferenceMonth ? ` (${resilience.sensitivityReferenceMonth})` : ''}: ${Math.min(...validComps).toFixed(3)} to ${Math.max(...validComps).toFixed(3)}`
                  : 'Sensitivity range pending full 4-indicator alignment';
              return `Latest Experimental Composite R_exp${resilience.latestCompositeMonth ? ` (${resilience.latestCompositeMonth})` : ''} = ${resilience.latestCompositeScore.toFixed(4)} z-units (${rangeText}). ${resilience.disclaimer}`;
            })()}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">13. Results Summary</h2>
          <ul className="mt-1.5 list-disc pl-5 text-xs text-slate-300 print-muted space-y-1">
            <li>
              Precipitation ({limen.chirpsVersion}):{' '}
              {chirpsConnected
                ? `Mean ${chirpsTemporal.mean.toFixed(1)} mm/mo (MK p = ${chirpsTemporal.mannKendallPValue}).`
                : '[PENDING]'}
            </li>
            <li>
              ERA5-Land Reanalysis Temp:{' '}
              {era5Connected
                ? `Mean ${era5TempTemporal.mean.toFixed(2)} °C, slope ${era5TempTemporal.theilSenSlopePerYear} °C/yr.`
                : '[PENDING]'}
            </li>
            <li>
              GMW v4.1.12 National India Extent:{' '}
              {gmwConnected
                ? `${limen.mangrove[0]?.extentHa.toLocaleString()} ha (${limen.mangrove[0]?.year}) to ${limen.mangrove[limen.mangrove.length - 1]?.extentHa.toLocaleString()} ha (${limen.mangrove[limen.mangrove.length - 1]?.year}).`
                : '[PENDING]'}
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">14. Uncertainty &amp; 15. Limitations</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            MODIS missing/QA-masked fraction: {uncertainty.modisMissingPct}%.{' '}
            {uncertainty.spatialScaleMismatch} {uncertainty.reanalysisUncertaintyNote}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">16. Conclusion</h2>
          <p className="mt-1.5 text-xs text-slate-300 print-muted">
            Integrating 250 m optical vegetation indices, rolling AR(1)/variance diagnostics, spatial
            autocorrelation, and gridded hydro-climatic forcing exposes multi-scale variability that
            conventional single-indicator monitoring obscures, while transparent uncertainty reporting
            prevents over-interpreting statistical associations as causal collapse predictions.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-100">17. References</h2>
          <ol className="mt-1.5 list-decimal pl-5 text-xs text-slate-400 space-y-1">
            {RESEARCH_LIBRARY_ENTRIES.map((ref) => (
              <li key={ref.id}>
                {ref.authorsOrInstitution} ({ref.publicationDate}). <em>{ref.title}</em>. {ref.source}.{' '}
                {ref.doi ? `DOI: ${ref.doi}` : ref.url}
              </li>
            ))}
          </ol>
        </section>
      </article>
    </motion.div>
  );
}
