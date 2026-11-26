import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, History, Send, Sparkles } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CitationCard } from '../components/CitationCard';
import { docApi } from '../api/docApi';
import { qaApi } from '../api/qaApi';

export function AskPage() {
  const [documents, setDocuments] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    docApi
      .listDocuments()
      .then((data) => {
        const docs = (data.documents || []).filter((d) => d.status === 'ready');
        setDocuments(docs);
        setSelectedIds(docs.map((d) => d._id));
      })
      .catch(() => setDocuments([]));

    qaApi
      .getHistory()
      .then((data) => setHistory(data.history || []))
      .catch(() => setHistory([]));
  }, []);

  function toggleDoc(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleAsk(e) {
    e.preventDefault();
    if (!question.trim() || selectedIds.length === 0) return;

    setError('');
    setAsking(true);
    try {
      const data = await qaApi.askQuestion({
        question: question.trim(),
        documentIds: selectedIds,
      });
      setResult(data);
      setHistory((prev) => [data, ...prev].slice(0, 20));
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-3">
        {/* Left Sidebar: Document Selector & History */}
        <aside className="space-y-6 lg:col-span-1">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Select Documents</h2>
              <span className="text-xs text-slate-400">{selectedIds.length} selected</span>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-slate-400">
                No documents found. Upload PDFs in the Vault first.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <label
                    key={doc._id}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs transition hover:border-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(doc._id)}
                      onChange={() => toggleDoc(doc._id)}
                      className="mt-0.5 rounded border-slate-600 bg-slate-900 text-indigo-500"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-200">{doc.originalName}</p>
                      <p className="text-slate-500">{doc.pageCount} pages</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-white">Recent Questions</h2>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500">Your Q&A history will appear here.</p>
            ) : (
              <div className="space-y-2">
                {history.slice(0, 8).map((item, idx) => (
                  <button
                    key={item._id || item.id || idx}
                    type="button"
                    onClick={() => setResult(item)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-left text-xs text-slate-300 transition hover:border-slate-700 hover:text-white"
                  >
                    <p className="truncate font-medium">{item.question}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {item.insufficientEvidence
                        ? 'Insufficient evidence'
                        : `${item.citations?.length || 0} citations`}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Main Column: Question Form, Answer & Citations */}
        <section className="space-y-6 lg:col-span-2">
          <form
            onSubmit={handleAsk}
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Ask an evidence-based question
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., What is the notice period or refund policy?"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={asking || !question.trim() || selectedIds.length === 0}
                className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {asking ? 'Searching...' : 'Ask'}
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-sm text-red-300">
                {error}
              </div>
            )}
          </form>

          {result && (
            <div className="space-y-5">
              <div
                className={`rounded-xl border p-6 ${
                  result.insufficientEvidence
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <div className="mb-3 flex items-center gap-2">
                  {result.insufficientEvidence ? (
                    <>
                      <AlertTriangle className="h-5 w-5 text-amber-400" />
                      <span className="text-sm font-semibold text-amber-300">
                        Insufficient Evidence
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      <span className="text-sm font-semibold text-emerald-300">
                        Grounded Answer
                      </span>
                    </>
                  )}
                </div>

                {result.question && (
                  <p className="mb-2 text-xs font-medium text-slate-400">
                    Q: {result.question}
                  </p>
                )}

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
                  {result.answer}
                </p>
              </div>

              {result.citations?.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-200">
                    Supporting Passages &amp; Page Citations ({result.citations.length})
                  </h3>
                  {result.citations.map((citation, idx) => (
                    <CitationCard key={idx} citation={citation} index={idx} />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
