import { useEffect, useState } from 'react';
import { CheckCircle2, GitCompare, History, MinusCircle, PlusCircle } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { docApi } from '../api/docApi';
import { compareApi } from '../api/compareApi';

export function ComparePage() {
  const [documents, setDocuments] = useState([]);
  const [docIdA, setDocIdA] = useState('');
  const [docIdB, setDocIdB] = useState('');
  const [focus, setFocus] = useState('');
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    docApi
      .listDocuments()
      .then((data) => {
        const docs = (data.documents || []).filter((d) => d.status === 'ready');
        setDocuments(docs);
        if (docs.length >= 2) {
          setDocIdA(docs[1]._id);
          setDocIdB(docs[0]._id);
        }
      })
      .catch(() => setDocuments([]));

    compareApi
      .getHistory()
      .then((data) => setHistory(data.history || []))
      .catch(() => setHistory([]));
  }, []);

  async function handleCompare(e) {
    e.preventDefault();
    if (!docIdA || !docIdB) return;

    setError('');
    setComparing(true);
    try {
      const data = await compareApi.compareDocs({ docIdA, docIdB, focus });
      setResult(data);
      setHistory((prev) =>
        [
          {
            _id: data.id,
            docAName: data.docA.originalName,
            docBName: data.docB.originalName,
            focus,
            identical: data.identical,
            summary: data.summary,
            changes: data.changes,
            createdAt: data.createdAt,
          },
          ...prev,
        ].slice(0, 20)
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setComparing(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Document Version Comparison</h1>
          <p className="mt-1 text-sm text-slate-400">
            Compare two versions of a PDF to see exact sentence-level diffs and an AI summary with page citations.
          </p>
        </div>

        <form
          onSubmit={handleCompare}
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Version A (Baseline)
              </label>
              <select
                value={docIdA}
                onChange={(e) => setDocIdA(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select Version A...</option>
                {documents.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.originalName} ({doc.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Version B (Updated)
              </label>
              <select
                value={docIdB}
                onChange={(e) => setDocIdB(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select Version B...</option>
                {documents.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.originalName} ({doc.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="Optional focus topic (e.g., pricing, notice period, eligibility)..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={comparing || !docIdA || !docIdB}
              className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <GitCompare className="h-4 w-4" />
              {comparing ? 'Comparing...' : 'Compare Versions'}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}
        </form>

        {history.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-white">Saved Comparisons</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {history.slice(0, 8).map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setResult(item)}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-left text-xs text-slate-300 transition hover:border-indigo-500/40 hover:text-white"
                >
                  <span className="font-medium">
                    {item.docAName} vs {item.docBName}
                  </span>
                  {item.focus && <span className="ml-2 text-slate-500">({item.focus})</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  {result.identical ? 'Documents Are Identical' : 'AI Comparison Summary'}
                </h2>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {result.summary}
              </p>
            </div>

            {result.changes?.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
                <h3 className="mb-4 text-sm font-semibold text-white">
                  Sentence-Level Diff Evidence ({result.changes.length} changes)
                </h3>
                <div className="space-y-2.5">
                  {result.changes.map((ch, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                        ch.type === 'added'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-100'
                      }`}
                    >
                      {ch.type === 'added' ? (
                        <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 text-xs font-semibold uppercase tracking-wider opacity-80">
                          {ch.type === 'added'
                            ? `Added in Version B · Page ${ch.pageNumber}`
                            : `Removed from Version A · Page ${ch.pageNumber}`}
                        </div>
                        <p className="leading-relaxed">{ch.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
