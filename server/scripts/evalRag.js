/**
 * End-to-end RAG evaluation for TruthLens.
 *
 * Runs against the REAL running API (so it tests the real chunker, embeddings,
 * retrieval, prompt, citation verification and refusal logic).
 *
 * Setup:
 *   1. docker compose up            (API on http://localhost:5000, Ollama running)
 *   2. put your PDF at  server/scripts/eval/sample.pdf
 *   3. cd server && node scripts/evalRag.js
 *
 * Optional env: API_URL, EVAL_PDF, EVAL_QUESTIONS
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API = process.env.API_URL || 'http://localhost:5000';
const PDF_PATH = process.env.EVAL_PDF || path.join(__dirname, 'eval', 'sample.pdf');
const QUESTIONS_PATH = process.env.EVAL_QUESTIONS || path.join(__dirname, 'eval', 'questions.json');
const INGEST_TIMEOUT_MS = 20 * 60 * 1000;

let cookie = '';

async function api(method, route, { json, form } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  let body;
  if (json) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${API}${route}`, { method, headers, body });
  const setCookies = res.headers.getSetCookie?.() || [];
  if (setCookies.length) cookie = setCookies.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${route} -> ${res.status}: ${data.error || JSON.stringify(data)}`);
  return data;
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ');

/** Pure scoring function (exported for testing). */
export function scoreQuestion(q, result) {
  const refused = result.insufficientEvidence === true;
  if (!q.answerable) {
    return { correctRefusal: refused, outcome: refused ? 'PASS' : 'FAIL (answered an unanswerable question)' };
  }
  if (refused) return { wronglyRefused: true, outcome: 'FAIL (wrongly refused)' };

  const citedPages = (result.citations || []).map((c) => c.pageNumber);
  const pageOk = citedPages.some((p) => (q.pages || []).includes(p));

  const text = norm(result.answer);
  const anyOk = !q.anyOf || q.anyOf.some((k) => text.includes(norm(k)));
  const allOk = !q.allOf || q.allOf.every((k) => text.includes(norm(k)));
  const contentOk = anyOk && allOk;

  let outcome = 'PASS';
  if (!pageOk && !contentOk) outcome = 'FAIL (wrong page and wrong content)';
  else if (!pageOk) outcome = 'FAIL (wrong citation page)';
  else if (!contentOk) outcome = 'FAIL (answer missing expected content)';
  return { pageOk, contentOk, citedPages, outcome };
}

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n, d) => (d === 0 ? 'n/a' : `${((n / d) * 100).toFixed(0)}% (${n}/${d})`);

async function main() {
  const questions = JSON.parse(await fs.readFile(QUESTIONS_PATH, 'utf8'));
  const pdf = await fs.readFile(PDF_PATH);

  const health = await fetch(`${API}/api/health`).then((r) => r.json()).catch(() => null);
  if (!health) throw new Error(`Cannot reach ${API}. Is docker compose running?`);
  console.log(`Health: db=${health.database} ollama=${health.ollama} chat=${health.models?.chat} embed=${health.models?.embed}`);
  if (health.ollama !== 'connected') throw new Error('Ollama is not reachable. Start Ollama and pull the models first.');

  // Fresh throwaway user so the eval never touches your real data
  const email = `eval_${Date.now()}@example.com`;
  await api('POST', '/api/auth/register', { json: { name: 'Eval Bot', email, password: 'eval-password-123' } });

  // Upload and wait for ingestion
  const form = new FormData();
  form.append('file', new Blob([pdf], { type: 'application/pdf' }), path.basename(PDF_PATH));
  const t0 = Date.now();
  const { document: doc } = await api('POST', '/api/documents/upload', { form });
  const uploadResponseMs = Date.now() - t0;
  console.log(`Upload accepted in ${uploadResponseMs} ms (status=${doc.status}). Waiting for indexing...`);

  let ready = null;
  while (Date.now() - t0 < INGEST_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, 3000));
    const { documents } = await api('GET', '/api/documents');
    const d = documents.find((x) => x._id === doc._id);
    if (d?.status === 'ready') { ready = d; break; }
    if (d?.status === 'failed') throw new Error(`Ingestion failed: ${d.errorMessage}`);
  }
  if (!ready) throw new Error('Timed out waiting for ingestion.');
  const ingestSeconds = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Indexed: ${ready.pageCount} pages, ${ready.chunkCount} chunks in ${ingestSeconds}s\n`);

  const rows = [];
  for (const q of questions) {
    const start = Date.now();
    let result;
    try {
      result = await api('POST', '/api/qa/ask', { json: { question: q.question, documentIds: [doc._id] } });
    } catch (err) {
      result = { insufficientEvidence: false, answer: '', citations: [], error: err.message };
    }
    const latencyMs = Date.now() - start;
    const score = scoreQuestion(q, result);
    rows.push({ id: q.id, question: q.question, answerable: q.answerable, latencyMs, ...score, answer: result.answer, citedPages: score.citedPages, error: result.error });
    console.log(`[${score.outcome}] ${q.id} (${(latencyMs / 1000).toFixed(1)}s, cited pages: ${(score.citedPages || []).join(',') || '-'}) ${q.question}`);
  }

  const ans = rows.filter((r) => r.answerable);
  const unans = rows.filter((r) => !r.answerable);
  const refusedOk = unans.filter((r) => r.correctRefusal).length;
  const wronglyRefused = ans.filter((r) => r.wronglyRefused).length;
  const pageOk = ans.filter((r) => r.pageOk).length;
  const bothOk = ans.filter((r) => r.pageOk && r.contentOk).length;
  const latencies = rows.map((r) => r.latencyMs);

  const summary = {
    document: path.basename(PDF_PATH),
    pages: ready.pageCount,
    chunks: ready.chunkCount,
    chatModel: health.models?.chat,
    embedModel: health.models?.embed,
    uploadResponseMs,
    ingestSeconds: Number(ingestSeconds),
    answerable: ans.length,
    unanswerable: unans.length,
    correctCitationPage: pct(pageOk, ans.length),
    correctPageAndContent: pct(bothOk, ans.length),
    wronglyRefused: pct(wronglyRefused, ans.length),
    correctRefusals: pct(refusedOk, unans.length),
    medianLatencySeconds: Number((median(latencies) / 1000).toFixed(1)),
  };

  console.log('\n===== SUMMARY =====');
  for (const [k, v] of Object.entries(summary)) console.log(`${k}: ${v}`);

  await fs.writeFile(path.join(__dirname, 'eval', 'results.json'), JSON.stringify({ summary, rows }, null, 2));
  console.log('\nFull results saved to scripts/eval/results.json');

  await api('DELETE', `/api/documents/${doc._id}`).catch(() => {});
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('Eval failed:', err.message);
    process.exit(1);
  });
}
