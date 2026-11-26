import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';

export function CitationCard({ citation, index }) {
  const [expanded, setExpanded] = useState(index === 0);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 transition hover:border-slate-700">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
          <span className="truncate text-sm font-medium text-white">{citation.documentName}</span>
          <span className="shrink-0 rounded bg-indigo-500/15 px-2 py-0.5 text-xs font-semibold text-indigo-300">
            Page {citation.pageNumber}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-xs text-slate-400">
            Match {(citation.score * 100).toFixed(0)}%
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-800 px-4 py-3">
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
            &ldquo;{citation.excerpt}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
}
