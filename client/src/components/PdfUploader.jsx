import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { docApi } from '../api/docApi';

const MAX_SIZE_MB = 10;

export function PdfUploader({ onUploaded }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleFile(file) {
    if (!file) return;
    setError('');
    setSuccess('');

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF (.pdf) files are supported.');
      return;
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File exceeds the ${MAX_SIZE_MB} MB size limit.`);
      return;
    }

    setUploading(true);
    try {
      const { document } = await docApi.uploadPdf(file);
      setSuccess(
        `Uploaded "${document.originalName}". Extracting pages & generating embeddings in the background...`
      );
      onUploaded?.(document);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => !uploading && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
          dragging
            ? 'border-indigo-400 bg-indigo-500/10'
            : 'border-slate-700 bg-slate-950/60 hover:border-slate-600'
        } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-400">
          <UploadCloud className="h-6 w-6" />
        </div>

        <p className="text-sm font-semibold text-white">
          {uploading ? 'Uploading & validating PDF...' : 'Click or drag & drop a PDF here'}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Selectable-text PDFs up to {MAX_SIZE_MB} MB (max 100 pages)
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          {success}
        </div>
      )}
    </div>
  );
}
