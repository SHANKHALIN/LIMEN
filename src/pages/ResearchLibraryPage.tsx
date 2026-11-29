import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Search } from 'lucide-react';
import { RESEARCH_LIBRARY_ENTRIES, type ResearchReference } from '../data/researchLibrary';

const DOC_TYPES: ('All' | ResearchReference['documentType'])[] = [
  'All',
  'Peer-Reviewed Paper',
  'Dataset Documentation',
  'Methodology Reference',
  'Assessment Report',
];

export function ResearchLibraryPage() {
  const [query, setQuery] = useState<string>('');
  const [docType, setDocType] = useState<'All' | ResearchReference['documentType']>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESEARCH_LIBRARY_ENTRIES.filter((entry) => {
      if (docType !== 'All' && entry.documentType !== docType) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.authorsOrInstitution.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        entry.relevanceToLimen.toLowerCase().includes(q)
      );
    });
  }, [query, docType]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="border-b border-[#1e2d42] pb-5">
        <p className="text-xs font-mono text-cyan-300">
          Section 04 · Verified Scientific Literature &amp; Dataset Documentation
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-100">
          Research Library
        </h1>
        <p className="mt-1 text-xs text-slate-400 max-w-2xl">
          Every dataset, statistical estimator, and ecological framework in LIMEN traces to verifiable
          peer-reviewed literature or official space-agency product documentation.
        </p>
      </div>

      {/* Search & Document Type Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, authors, DOIs, or methodology..."
            aria-label="Search scientific references"
            className="w-full border border-[#1e2d42] bg-[#0c131f] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 border border-[#1e2d42] bg-[#0c131f] p-1">
          {DOC_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDocType(t)}
              className={`px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                docType === t
                  ? 'bg-[#1a283d] text-cyan-200 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <p className="font-mono text-xs text-slate-400">
        Showing {filtered.length} of {RESEARCH_LIBRARY_ENTRIES.length} verified records
      </p>

      {/* Bibliography List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between border border-[#1e2d42] bg-[#0b111c] p-5"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-cyan-300 font-medium">{item.documentType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{item.publicationDate}</span>
                <span aria-hidden="true">·</span>
                <span>{item.source}</span>
              </div>
              <h2 className="mt-2 text-sm font-semibold leading-snug text-slate-100">{item.title}</h2>
              <p className="mt-1 text-xs text-slate-400">{item.authorsOrInstitution}</p>
              <p className="mt-3 border-t border-[#182436] pt-3 text-xs leading-relaxed text-slate-300">
                <strong className="text-slate-200">Relevance to LIMEN:</strong> {item.relevanceToLimen}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#182436] pt-3 text-xs">
              <span className="font-mono text-[11px] text-slate-500">
                {item.doi ? `DOI: ${item.doi}` : 'Official Technical Documentation'}
              </span>
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:underline whitespace-nowrap"
              >
                <span>Open Source Record</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </motion.div>
  );
}
