# TruthLens — Evidence-Based AI Document Intelligence

A full-stack MERN + Local RAG application that lets users upload PDFs, ask questions with **page-level citations**, compare two document versions (`v1` vs `v2`), and receive explicit **insufficient-evidence** responses when documents do not support an answer.

Built on a **₹0 budget**, running 100% locally on **Windows 11** (8 GB RAM) using **Ollama** and **Docker Compose**.

---

## Architecture

```text
[ React + Tailwind UI ]  (Port 5173)
         │  REST + HttpOnly JWT Cookie
         ▼
[ Node.js + Express API ] (Port 5000)
   ├── Auth & IDOR Middleware (JWT + bcryptjs)
   ├── PDF Pipeline (multer + %PDF- magic-byte check + pdfjs-dist)
   ├── RAG Engine (page-aware chunker + cosine similarity + 2-layer guardrail)
   └── Version Diff Engine (sentence-level diffArrays + LLM summary)
         │                          │
         ▼                          ▼
[ MongoDB ] (Port 27017)    [ Ollama on Windows 11 ] (Port 11434)
 - Users, Documents          - Embeddings: nomic-embed-text
 - Chunks (text + vectors)   - Chat: llama3.2:3b
 - QueryLogs
```

---

## Key Engineering & Security Decisions

1. **`HttpOnly` Cookie Auth + IDOR Isolation (`404` on Wrong Owner):** JWTs are stored in `HttpOnly`, `SameSite=Lax` cookies rather than `localStorage` to mitigate XSS token theft. Every document, chunk, query, and comparison scopes by `userId: req.userId` and returns `404` when another user's ID is requested so existence is never leaked.
2. **PDF Validation Beyond File Extensions:** Uploads are checked for `application/pdf` MIME type, `.pdf` extension, 10 MB size cap, 100-page limit, and `%PDF-` magic bytes (`verifyPdfMagicBytes`).
3. **Page-Aware Chunking:** Text is extracted per page via `pdfjs-dist` and chunked (~1,500 chars, ~250-char overlap) without crossing page boundaries, guaranteeing accurate `[DocName, Page X]` citations.
4. **Two-Layer Insufficient-Evidence Guardrail & Verified Citations:**
   - **Layer 1 (Vector Threshold):** Only chunks with cosine similarity `>= 0.45` (configurable via `RAG_SIMILARITY_THRESHOLD`) enter the prompt. If none qualify, the API returns *Insufficient Evidence* without calling the LLM.
   - **Layer 2 (Structured JSON Citations):** Passages are wrapped in `<context>` tags (mitigating prompt injection), and the model returns `{ sufficientEvidence, answer, citedSources }`. The server rejects any invalid/out-of-range source numbers, displays **only** the passages actually cited, and strips all citations when evidence is insufficient.
   - **Nomic Task Prefixes:** Chunks are embedded with `search_document: ` and questions with `search_query: ` for `nomic-embed-text`.
5. **Version Comparison (`v1` vs `v2`):** Deterministic sentence-level `diffArrays` surfaces exact added/removed lines with page numbers, paired with a bounded LLM executive summary.

---

## Prerequisites (Windows 11, 8 GB RAM)

1. **Docker Desktop**
2. **Ollama for Windows** ([ollama.com](https://ollama.com)) with lightweight models:
   ```powershell
   ollama pull nomic-embed-text
   ollama pull llama3.2:3b
   ```

---

## Quick Start

```powershell
copy .env.example .env
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend Health Check:** `http://localhost:5000/api/health`

---

## Running Tests

Unit and security tests use Node's built-in `node:test` runner (no extra dependencies):

```powershell
docker compose exec server npm test
```
Run the 20-question live RAG evaluation (requires Ollama running):
```powershell
docker compose exec server npm run eval
```
Or locally inside `server/`:
```powershell
cd server
npm test
```

---

## REST API Summary

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user & set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user & set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/auth/me` | Protected | Return current user |
| `POST` | `/api/documents/upload` | Protected | Validate, extract pages, chunk, embed PDF |
| `GET` | `/api/documents` | Protected | List user's uploaded PDFs |
| `GET` | `/api/documents/:id` | Protected | Get metadata & extracted pages |
| `DELETE` | `/api/documents/:id` | Protected | Delete PDF, document record, and chunks |
| `POST` | `/api/qa/ask` | Protected | Grounded RAG Q&A with citations |
| `GET` | `/api/qa/history` | Protected | Recent Q&A history |
| `POST` | `/api/compare` | Protected | Compare two document versions (`docIdA` vs `docIdB`) & save result |
| `GET` | `/api/compare/history` | Protected | List saved document comparisons |

---

## Screenshots & Demo

> Add your own screenshots or a short screen recording under `docs/screenshots/` before pushing to GitHub:
>
> - `docs/screenshots/vault.png` — PDF Vault with async `processing` → `ready` status & Page Inspector
> - `docs/screenshots/ask-ai.png` — Cited Q&A response + Insufficient-Evidence guardrail
> - `docs/screenshots/compare.png` — Version A vs Version B sentence-level diff & summary
> - `docs/screenshots/demo.mp4` (or `.gif`) — 60-second walkthrough of upload → Q&A → compare

---

## Roadmap

- [x] **Week 1:** Project setup, Docker Compose, MongoDB, `HttpOnly` JWT Auth, Protected Dashboard shell
- [x] **Week 2:** Secure PDF upload (`multer` + `%PDF-` magic-byte check), page-by-page extraction (`pdfjs-dist`), Document CRUD & Page Inspector
- [x] **Week 3:** Ollama integration (`nomic-embed-text`), page-aware chunking with overlap, vector embeddings in MongoDB
- [x] **Week 4:** Cosine similarity retrieval, grounded Q&A with page citations, two-layer insufficient-evidence gate
- [x] **Week 5:** Document version comparison (`v1` vs `v2` sentence diff + AI summary with page citations)
- [x] **Week 6:** Unit & security tests (`node:test`), Dashboard polish, portfolio README
