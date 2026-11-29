import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ScientificChart } from '../charts/ScientificChart';
import { SpatialHeatmap } from '../charts/SpatialHeatmap';
import { AnimatedCounter } from '../charts/AnimatedCounter';
import { runSyntheticValidationSuite } from '../engine/validation';
import { DEFAULT_EQUAL_WEIGHTS } from '../engine/resilienceEngine';
import type { ValidationReport } from '../engine/types';
import type { useLimenData } from '../hooks/useLimenData';

interface AnalysisCentrePageProps {
  limen: ReturnType<typeof useLimenData>;
}

export function AnalysisCentrePage({ limen }: AnalysisCentrePageProps) {
  const [selectedIndicator, setSelectedIndicator] = useState<'ndvi' | 'evi' | 'chirps' | 'era5'>('ndvi');
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null);

  const {
    ndviTemporal,
    eviTemporal,
    chirpsTemporal,
    era5TempTemporal,
    spatialAnalysis,
    crossIndicator,
    resilience,
    uncertainty,
    periodComparison,
  } = limen.analytics;

  const activeTemporal = useMemo(() => {
    if (selectedIndicator === 'evi') return eviTemporal;
    if (selectedIndicator === 'chirps') return chirpsTemporal;
    if (selectedIndicator === 'era5') return era5TempTemporal;
    return ndviTemporal;
  }, [selectedIndicator, ndviTemporal, eviTemporal, chirpsTemporal, era5TempTemporal]);

  // Monthly precipitation anomaly relative to full-record CHIRPS mean
  const precipAnomalySeries = useMemo(() => {
    const meanP = chirpsTemporal.mean;
    return limen.chirps.map((c) => ({
      date: c.date,
      value: c.precipMm !== null ? Number((c.precipMm - meanP).toFixed(2)) : null,
    }));
  }, [limen.chirps, chirpsTemporal.mean]);

  const updateWeight = (key: keyof typeof limen.weights, val: number) => {
    limen.setWeights({ ...limen.weights, [key]: val });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2d42] pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-300">
            Section 05 · Quantitative Analytical Engine — {limen.activeSite.name}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-100">
            Multidimensional Ecological Analysis Centre
          </h1>
          <p className="mt-1 text-xs text-slate-400 max-w-2xl">
            Every metric below is calculated directly on retrieved observations, paired with its exact
            mathematical methodology and uncertainty limitations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex border border-[#1e2d42] bg-[#0c131f] p-0.5 text-xs">
            {[
              { id: 'ndvi', label: 'MODIS NDVI' },
              { id: 'evi', label: 'MODIS EVI' },
              { id: 'chirps', label: `CHIRPS ${limen.chirpsVersion}` },
              { id: 'era5', label: 'ERA5 Temp' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedIndicator(tab.id as typeof selectedIndicator)}
                className={`px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  selectedIndicator === tab.id
                    ? 'bg-[#1a283d] text-cyan-200 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 border border-[#1e2d42] bg-[#0c131f] px-3 py-1.5 text-xs">
            <label htmlFor="split-year" className="text-slate-400 whitespace-nowrap">
              Epoch Split:
            </label>
            <select
              id="split-year"
              value={limen.compareSplitYear}
              onChange={(e) => limen.setCompareSplitYear(Number(e.target.value))}
              className="bg-transparent font-mono text-cyan-300 focus:outline-none"
            >
              {[2021, 2022, 2023, 2024, 2025].map((y) => (
                <option key={y} value={y} className="bg-[#0c131f]">
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 1, 2, 3: Temporal Trends, Rolling Variance, Autocorrelation + Methodology */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border border-[#1e2d42] bg-[#0b111c] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Theil-Sen Slope</p>
              <div className="mt-1 font-mono text-lg font-semibold text-cyan-300 tabular-nums">
                {activeTemporal.theilSenSlopePerYear >= 0 ? '+' : ''}
                {activeTemporal.theilSenSlopePerYear.toFixed(4)}
              </div>
              <p className="text-[11px] text-slate-500">units / year</p>
            </div>
            <div className="border border-[#1e2d42] bg-[#0b111c] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Mann-Kendall τ (p)</p>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                {activeTemporal.mannKendallTau.toFixed(3)}
              </div>
              <p className="font-mono text-[11px] text-slate-400">
                p = {activeTemporal.mannKendallPValue.toFixed(4)}
              </p>
            </div>
            <div className="border border-[#1e2d42] bg-[#0b111c] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Overall Lag-1 AR(1)</p>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                <AnimatedCounter value={activeTemporal.overallLag1Autocorr} decimals={3} />
              </div>
              <p className="text-[11px] text-slate-500">Memory persistence</p>
            </div>
            <div className="border border-[#1e2d42] bg-[#0b111c] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Pettitt Change-Point</p>
              <div className="mt-1 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                {activeTemporal.changePoint ? activeTemporal.changePoint.date : 'Insufficient n'}
              </div>
              <p className="font-mono text-[11px] text-slate-400">
                {activeTemporal.changePoint
                  ? `p = ${activeTemporal.changePoint.pValue} (${activeTemporal.changePoint.significant ? 'p<0.05' : 'n.s.'})`
                  : '—'}
              </p>
            </div>
          </div>

          <ScientificChart
            title={`1. Rolling Lag-1 Autocorrelation AR(1) — ${activeTemporal.indicatorName}`}
            subtitle={`Trailing window w = ${activeTemporal.rollingWindowSize} observations`}
            units="Pearson ρ₁ [-1, 1]"
            sourceAttribution={`Connected to ${activeTemporal.indicatorName} (${activeTemporal.validObservations} valid obs)`}
            zeroLine
            series={[
              {
                id: 'ar1',
                label: 'Rolling AR(1)',
                color: '#22d3ee',
                points: activeTemporal.rollingSeries.map((r) => ({
                  date: r.date,
                  value: r.rollingAr1,
                })),
              },
            ]}
          />

          <ScientificChart
            title={`2. Rolling Statistical Variance — ${activeTemporal.indicatorName}`}
            subtitle={`Trailing window w = ${activeTemporal.rollingWindowSize} observations`}
            units="Sample variance (s²)"
            sourceAttribution={`Connected to ${activeTemporal.indicatorName}`}
            series={[
              {
                id: 'var',
                label: 'Rolling Variance',
                color: '#f59e0b',
                points: activeTemporal.rollingSeries.map((r) => ({
                  date: r.date,
                  value: r.rollingVariance,
                })),
              },
            ]}
          />

          <ScientificChart
            title={`3. Additive Seasonal Decomposition (Trend Component) — ${activeTemporal.indicatorName}`}
            subtitle="Centered moving average trend vs. observed signal"
            units={activeTemporal.units}
            sourceAttribution={`Y_t = T_t + S_t + R_t · ${activeTemporal.indicatorName}`}
            series={[
              {
                id: 'obs',
                label: 'Observed',
                color: '#475569',
                points: activeTemporal.seasonalDecomposition.map((d) => ({ date: d.date, value: d.observed })),
              },
              {
                id: 'trend',
                label: 'Deseasonalized Trend T_t',
                color: '#10b981',
                points: activeTemporal.seasonalDecomposition.map((d) => ({ date: d.date, value: d.trend })),
              },
            ]}
          />
        </div>

        {/* Methodology & Period Comparison Column */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="border border-[#1e2d42] bg-[#0c131f] p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Temporal Methodology &amp; Interpretation
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              <strong>Theil-Sen &amp; Mann-Kendall:</strong> Non-parametric estimators robust to monsoon
              outliers and non-normal reflectance distributions.
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              <strong>Rolling Variance &amp; AR(1):</strong> Quantify short-term state dispersion and
              temporal autocorrelation across a trailing window (evaluated only when ≥ 60% of window points
              are QA-usable). Increases in AR(1) and variance are theoretical critical-slowing-down
              diagnostics—never deterministic predictions of ecosystem collapse.
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              <strong>Pettitt Change-Point:</strong> Evaluates rank-based shifts in median level across
              the time series; shift significance at α = 0.05 is{' '}
              <span className="font-mono text-slate-100">
                {activeTemporal.changePoint
                  ? `${activeTemporal.changePoint.meanBefore.toFixed(3)} → ${activeTemporal.changePoint.meanAfter.toFixed(3)}`
                  : 'N/A'}
              </span>
              .
            </p>
          </div>

          <div className="border border-[#1e2d42] bg-[#0c131f] p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Period Comparison (MODIS NDVI Split at {periodComparison.splitYear})
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-[#182436] bg-[#070b12] p-3">
                <p className="font-mono text-slate-400">Before {periodComparison.splitYear}</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                  μ = {periodComparison.before.mean.toFixed(4)}
                </p>
                <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                  σ = {periodComparison.before.stdDev.toFixed(4)} · AR1 = {periodComparison.before.overallLag1Autocorr.toFixed(3)}
                </p>
                <p className="mt-1 font-mono text-[11px] text-cyan-300">
                  n = {periodComparison.before.validObservations}
                </p>
              </div>
              <div className="border border-[#182436] bg-[#070b12] p-3">
                <p className="font-mono text-slate-400">From {periodComparison.splitYear}</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                  μ = {periodComparison.after.mean.toFixed(4)}
                </p>
                <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                  σ = {periodComparison.after.stdDev.toFixed(4)} · AR1 = {periodComparison.after.overallLag1Autocorr.toFixed(3)}
                </p>
                <p className="mt-1 font-mono text-[11px] text-emerald-300">
                  n = {periodComparison.after.validObservations}
                </p>
              </div>
            </div>
          </div>

          {/* 4. Precipitation Anomalies */}
          <ScientificChart
            title={`4. CHIRPS ${limen.chirpsVersion} Monthly Precipitation Anomalies`}
            subtitle={`Departure from full-record mean (${chirpsTemporal.mean.toFixed(1)} mm/mo)`}
            units="Δ mm / month"
            sourceAttribution={`Source: UCSB CHIRPS ${limen.chirpsVersion}`}
            height={220}
            zeroLine
            series={[
              {
                id: 'precip-anom',
                label: 'Precip Anomaly',
                color: '#38bdf8',
                points: precipAnomalySeries,
              },
            ]}
          />
        </aside>
      </section>

      {/* 5. Spatial Variability & Moran's I */}
      <section className="grid grid-cols-1 gap-6 border-t border-[#1e2d42] pt-7 lg:grid-cols-12">
        <div className="lg:col-span-5 border border-[#1e2d42] bg-[#0b111c] p-5">
          <h2 className="text-sm font-semibold text-slate-100">
            5. Spatial Heterogeneity &amp; Anomaly Grid (MODIS 250 m)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {spatialAnalysis
              ? `${spatialAnalysis.nrows}×${spatialAnalysis.ncols} pixel neighborhood (${spatialAnalysis.cellSizeMeters} m cells) on ${spatialAnalysis.date}`
              : 'Awaiting spatial grid'}
          </p>
          <div className="mt-4">
            <SpatialHeatmap spatial={spatialAnalysis} rawValues={limen.modisGrid?.values} />
          </div>
        </div>

        <div className="lg:col-span-7 border border-[#1e2d42] bg-[#0c131f] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Spatial Autocorrelation (Global Moran’s I) &amp; Heterogeneity
            </h3>
            {spatialAnalysis ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-slate-400">Spatial Mean NDVI</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                    {spatialAnalysis.spatialMean.toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Heterogeneity (CV)</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-amber-300 tabular-nums">
                    {(spatialAnalysis.coefficientOfVariation * 100).toFixed(2)}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Global Moran’s I</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-cyan-300 tabular-nums">
                    {spatialAnalysis.moransI.toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Moran Z (p-value)</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                    {spatialAnalysis.moransZScore.toFixed(2)}{' '}
                    <span className="text-xs text-slate-400">({spatialAnalysis.moransPValue})</span>
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">Spatial grid unavailable.</p>
            )}
          </div>

          <p className="mt-4 border-t border-[#182436] pt-3 text-xs leading-relaxed text-slate-300">
            <strong>Methodology:</strong> Evaluates Queen-contiguity spatial autocorrelation across adjacent
            250 m MODIS pixels around {limen.activeSite.name}. High positive Moran’s I indicates contiguous
            canopy patches or uniform tidal water channels, whereas elevated Coefficient of Variation (CV)
            signals fragmented mangrove-creek transitions.
          </p>
        </div>
      </section>

      {/* 6. Cross-Indicator Relationships */}
      <section className="border-t border-[#1e2d42] pt-7 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              6. Cross-Indicator Alignment &amp; Correlation Analysis
            </h2>
            <p className="text-xs text-slate-400">
              Monthly temporal alignment ({crossIndicator.alignedMonths} paired months
              {crossIndicator.dateRange ? `: ${crossIndicator.dateRange[0]} to ${crossIndicator.dateRange[1]}` : ''}).
              Pearson r, Spearman ρ, and lagged associations (0–3 months).
            </p>
          </div>
          <span className="text-xs font-medium text-amber-300">
            Correlation ≠ Causation (Shared seasonal monsoon forcing)
          </span>
        </div>

        <div className="overflow-x-auto border border-[#1e2d42] bg-[#0b111c]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1e2d42] bg-[#0c131f] text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Indicator Pair</th>
                <th className="px-4 py-2.5 font-medium">n</th>
                <th className="px-4 py-2.5 font-medium">Pearson r (95% CI)</th>
                <th className="px-4 py-2.5 font-medium">p-value</th>
                <th className="px-4 py-2.5 font-medium">Spearman ρ</th>
                <th className="px-4 py-2.5 font-medium">Lag 1 mo / 2 mo r</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#182436]">
              {crossIndicator.pairs.map((p) => (
                <tr key={`${p.xName}-${p.yName}`} className="hover:bg-[#111b2b]/60">
                  <td className="px-4 py-2.5 font-medium text-slate-200">
                    {p.xName} vs. {p.yName}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">{p.n}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-cyan-300">
                    {p.pearsonR.toFixed(3)}{' '}
                    <span className="text-slate-400">
                      [{p.ci95Low.toFixed(2)}, {p.ci95High.toFixed(2)}]
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">{p.pearsonP.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-emerald-300">
                    {p.spearmanRho.toFixed(3)}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">
                    {p.lagCorrelations[1]?.r.toFixed(3) ?? '—'} / {p.lagCorrelations[2]?.r.toFixed(3) ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT */}
      <section className="border border-[#1e2d42] bg-[#0b111c] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#182436] pb-4">
          <div>
            <p className="font-mono text-xs font-semibold text-amber-300">
              {resilience.label}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-100">
              7. Independent Indicator Baselines &amp; Experimental Multidimensional Synthesis
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300 max-w-3xl">
              {resilience.disclaimer}
            </p>
          </div>
          <button
            type="button"
            onClick={() => limen.setWeights(DEFAULT_EQUAL_WEIGHTS)}
            className="border border-[#1e2d42] bg-[#111b2b] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/60 whitespace-nowrap"
          >
            Reset Equal Weights (0.25)
          </button>
        </div>

        {/* Step 1: Display each indicator independently BEFORE composite */}
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Step A — Independent Normalized Indicator Baselines (Prior to Synthesis)
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {resilience.independentIndicators.map((ind) => (
              <div key={ind.id} className="border border-[#182436] bg-[#070b12] p-4">
                <p className="text-xs font-medium text-slate-200">{ind.label}</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono text-lg font-semibold text-cyan-300 tabular-nums">
                    {ind.normalizedScore !== null ? `${ind.normalizedScore >= 0 ? '+' : ''}${ind.normalizedScore.toFixed(2)} z` : '—'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    w = {(ind.weight * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                  Latest{ind.latestMonth ? ` (${ind.latestMonth})` : ''}:{' '}
                  {ind.latestValue !== null ? ind.latestValue.toFixed(3) : 'N/A'} {ind.units} · μ={ind.baselineMean}
                </p>
                <input
                  type="range"
                  aria-label={`Adjust weight for ${ind.label}`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={limen.weights[ind.id as keyof typeof limen.weights]}
                  onChange={(e) => updateWeight(ind.id as keyof typeof limen.weights, Number(e.target.value))}
                  className="mt-2 w-full accent-cyan-400"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Step 2: Composite Trajectory vs NDVI Single-Indicator Baseline */}
        <ScientificChart
          title="Step B — Experimental Multidimensional Composite vs. Single-Indicator NDVI Baseline (Standardized z)"
          subtitle={resilience.methodologySummary}
          units="Standardized departure (z-score)"
          sourceAttribution="Source: Derived from MODIS MOD13Q1 + CHIRPS + Copernicus ERA5-Land"
          zeroLine
          series={[
            {
              id: 'composite',
              label: 'Experimental Composite R_exp(t)',
              color: '#22d3ee',
              points: resilience.compositeSeries.map((c) => ({ date: `${c.month}-01`, value: c.compositeScore })),
            },
            {
              id: 'ndvi-base',
              label: 'Single-Indicator NDVI Baseline (z)',
              color: '#10b981',
              dashed: true,
              points: resilience.compositeSeries.map((c) => ({ date: `${c.month}-01`, value: c.ndviZ })),
            },
          ]}
        />

        {/* Step 3: Sensitivity Table */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Step C — Weight Sensitivity Perturbation Comparison
            {resilience.sensitivityReferenceMonth
              ? ` (Full 4-Indicator Reference Month: ${resilience.sensitivityReferenceMonth})`
              : ''}
          </h3>
          <div className="overflow-x-auto border border-[#182436] bg-[#070b12]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#182436] text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Weighting Scheme</th>
                  <th className="px-3 py-2 font-medium">Rationale</th>
                  <th className="px-3 py-2 font-medium">Latest R_exp</th>
                  <th className="px-3 py-2 font-medium">Record Mean</th>
                  <th className="px-3 py-2 font-medium">Δ vs. Equal-Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#182436]">
                {resilience.sensitivityAnalysis.map((s) => (
                  <tr key={s.schemeName}>
                    <td className="px-3 py-2 font-medium text-slate-200">{s.schemeName}</td>
                    <td className="px-3 py-2 text-slate-400">{s.description}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-cyan-300">
                      {s.latestComposite !== null ? s.latestComposite.toFixed(4) : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-300">
                      {s.seriesMean.toFixed(4)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-amber-300">
                      {s.deltaFromEqualWeight !== null
                        ? `${s.deltaFromEqualWeight >= 0 ? '+' : ''}${s.deltaFromEqualWeight.toFixed(4)}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 8. Uncertainty & Synthetic Validation Suite */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 border border-[#1e2d42] bg-[#0c131f] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">
            8. Uncertainty &amp; Scale-Mismatch Accounting
          </h2>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="border border-[#182436] bg-[#070b12] p-3">
              <dt className="text-slate-400">MODIS Missing / Masked</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-amber-300 tabular-nums">
                {uncertainty.modisMissingPct}%
              </dd>
            </div>
            <div className="border border-[#182436] bg-[#070b12] p-3">
              <dt className="text-slate-400">MODIS Cloud/Marginal QA</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                {uncertainty.modisCloudOrMarginalPct}%
              </dd>
            </div>
            <div className="border border-[#182436] bg-[#070b12] p-3">
              <dt className="text-slate-400">CHIRPS Missing Months</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                {uncertainty.chirpsMissingPct}%
              </dd>
            </div>
            <div className="border border-[#182436] bg-[#070b12] p-3">
              <dt className="text-slate-400">Incomplete Cross-Months</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                {uncertainty.temporalAlignmentLossCount} months
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-slate-300">{uncertainty.spatialScaleMismatch}</p>
          <p className="text-xs leading-relaxed text-amber-300/90">{uncertainty.reanalysisUncertaintyNote}</p>
        </div>

        {/* Isolated Synthetic Validation Module */}
        <div className="lg:col-span-6 border border-[#1e2d42] bg-[#0c131f] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Algorithmic Validation Suite
              </h2>
              <p className="text-xs text-amber-300 font-mono">
                Strictly isolated · Uses SYNTHETIC TEST DATA only (never mixed with real data)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setValidationReport(runSyntheticValidationSuite())}
              className="bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              Run Validation Tests
            </button>
          </div>

          {validationReport ? (
            <div className="space-y-2 pt-2">
              <p className="font-mono text-xs text-emerald-300">
                [{validationReport.dataTag}] {validationReport.passedTests} / {validationReport.totalTests} checks passed
              </p>
              <div className="max-h-56 overflow-y-auto divide-y divide-[#182436] border border-[#182436] bg-[#070b12]">
                {validationReport.cases.map((tc) => (
                  <div key={tc.id} className="p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{tc.name}</span>
                      <span className={`font-mono font-semibold ${tc.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tc.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{tc.actual}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="border border-dashed border-[#182436] p-4 text-xs text-slate-400">
              Execute automated verification tests on synthetic linear trends, missing-value exclusions,
              MODIS bitmask decoding, sinusoidal seasonal decomposition, Pettitt step shifts, Moran’s I,
              and composite reproducibility.
            </p>
          )}
        </div>
      </section>
    </motion.div>
  );
}
