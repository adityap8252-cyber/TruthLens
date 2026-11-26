import { useState } from 'react';
import { Eye, FileText, Loader2, Trash2, X } from 'lucide-react';
import { docApi } from '../api/docApi';

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentList({ documents, loading, onDeleted }) {
  const [deletingId, setDeletingId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  async function handleDelete(id) {
    setDeletingId(id);
    try {
      await docApi.deleteDocument(id);
      onDeleted?.(id);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleInspect(id) {
    setLoadingPreview(true);
    try {
      const { document } = await docApi.getDocument(id);
      setPreviewDoc(document);
    } finally {
      setLoadingPreview(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Your Document Vault</h2>
        <span className="text-xs text-slate-400">{documents.length} document(s)</span>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-400">Loading documents...</p>
      ) : documents.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">
          No PDFs uploaded yet. Upload a document above to extract its pages.
        </p>
      ) : (
        <div className="divide-y divide-slate-800">
          {documents.map((doc) => (
            <div
              key={doc._id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-indigo-400">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{doc.originalName}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {doc.status === 'processing'
                      ? `Processing... · ${formatBytes(doc.fileSize)}`
                      : `${doc.pageCount} pages · ${doc.chunkCount ?? 0} chunks · ${formatBytes(doc.fileSize)} · ${new Date(doc.createdAt).toLocaleDateString()}`}
                  </p>
                  {doc.status === 'failed' && doc.errorMessage && (
                    <p className="mt-1 text-xs text-rose-400">{doc.errorMessage}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {doc.status === 'processing' ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    processing
                  </span>
                ) : doc.status === 'failed' ? (
                  <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300">
                    failed
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                    ready
                  </span>
                )}

                <button
                  onClick={() => handleInspect(doc._id)}
                  disabled={loadingPreview || doc.status !== 'ready'}
                  title="Inspect extracted pages"
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Pages
                </button>

                <button
                  onClick={() => handleDelete(doc._id)}
                  disabled={deletingId === doc._id}
                  title="Delete document"
                  className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingId === doc._id ? '...' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-white">{previewDoc.originalName}</h3>
                <p className="text-xs text-slate-400">
                  {previewDoc.pageCount} extracted pages
                </p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              {previewDoc.pages?.map((p) => (
                <div key={p.pageNumber} className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    Page {p.pageNumber}
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {p.text || '(Empty page)'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
