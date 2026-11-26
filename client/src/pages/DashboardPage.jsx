import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Cpu, Database, GitCompare, MessageSquareText, XCircle } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { PdfUploader } from '../components/PdfUploader';
import { DocumentList } from '../components/DocumentList';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/authApi';
import { docApi } from '../api/docApi';

export function DashboardPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(true);

  useEffect(() => {
    authApi
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth({ status: 'error', database: 'disconnected', ollama: 'unreachable' }));

    docApi
      .listDocuments()
      .then((data) => setDocuments(data.documents || []))
      .catch(() => setDocuments([]))
      .finally(() => setDocsLoading(false));
  }, []);

  // Poll every 2.5s only while at least one document is still processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (!hasProcessing) return;

    const timer = setInterval(() => {
      docApi
        .listDocuments()
        .then((data) => setDocuments(data.documents || []))
        .catch(() => {});
    }, 2500);

    return () => clearInterval(timer);
  }, [documents]);

  function handleUploaded(newDoc) {
    setDocuments((prev) => [newDoc, ...prev]);
  }

  function handleDeleted(deletedId) {
    setDocuments((prev) => prev.filter((d) => d._id !== deletedId));
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Welcome, {user?.name}</h1>
            <p className="mt-1 text-sm text-slate-400">
              Upload PDFs, inspect extracted pages, ask cited questions, or compare document versions.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <StatusBadge
              icon={<Database className="h-4 w-4" />}
              label="MongoDB"
              ok={health?.database === 'connected'}
              loading={!health}
            />
            <StatusBadge
              icon={<Cpu className="h-4 w-4" />}
              label={`Ollama (${health?.models?.chat || 'llama3.2:3b'})`}
              ok={health?.ollama === 'connected'}
              loading={!health}
            />
          </div>
        </div>

        <PdfUploader onUploaded={handleUploaded} />
        <DocumentList documents={documents} loading={docsLoading} onDeleted={handleDeleted} />

        <div className="grid gap-5 md:grid-cols-2">
          <QuickActionCard
            to="/ask"
            icon={<MessageSquareText className="h-5 w-5 text-emerald-400" />}
            title="Ask Evidence-Based Questions"
            cta="Open Ask AI"
            description="Query your uploaded PDFs with page-level citations and automatic insufficient-evidence protection."
          />
          <QuickActionCard
            to="/compare"
            icon={<GitCompare className="h-5 w-5 text-amber-400" />}
            title="Compare Document Versions"
            cta="Open Compare"
            description="Select Version A and Version B to view sentence-level diffs and a grounded change summary."
          />
        </div>
      </main>
    </div>
  );
}

function StatusBadge({ icon, label, ok, loading }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium">
      <span className="text-slate-400">{icon}</span>
      <span className="text-slate-200">{label}</span>
      {loading ? (
        <span className="text-slate-400">checking...</span>
      ) : ok ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
      ) : (
        <XCircle className="h-4 w-4 text-amber-400" />
      )}
    </div>
  );
}

function QuickActionCard({ to, icon, title, cta, description }) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-slate-800 bg-slate-900/70 p-6 transition hover:border-indigo-500/40 hover:bg-slate-900"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800">{icon}</div>
        <span className="flex items-center gap-1 text-xs font-semibold text-indigo-400 group-hover:text-indigo-300">
          {cta}
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
    </Link>
  );
}
