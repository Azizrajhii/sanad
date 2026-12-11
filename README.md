# Sanad · سند

**Ask your company documents a question and get an answer where every fact links to the exact page, with the passage highlighted in the PDF.**

![Sanad: a cited answer next to the PDF with the source passage highlighted](portfolio-assets/03-pdf-highlight.jpg)

**Live demo:** _coming soon_ (see [DEPLOY.md](DEPLOY.md)) · **Demo video:** [portfolio-assets/demo.gif](portfolio-assets/demo.gif)

Sanad is a retrieval-augmented (RAG) chatbot for company PDFs such as HR rules, customer FAQs, service contracts and handbooks. It answers only from the documents. Each sentence carries a numbered citation, and clicking one opens the PDF on that page with the paragraph highlighted. When the answer isn't in the documents, Sanad says so instead of inventing one.

The demo runs on four documents of a fictional Tunisian company, *Nova Systems SARL*, in French and English. You can ask in French, English, Arabic or Tunisian Derja ("9addech men nhar congé fel 3am?").

## Features

- **Clickable citations.** `[n]` pills open the PDF on the cited page with the passage highlighted. Source cards show the document, page and excerpt.
- **Hybrid retrieval.** Multilingual embeddings (`intfloat/multilingual-e5-small`) and BM25 keyword search, fused with Reciprocal Rank Fusion and reranked by a multilingual cross-encoder.
- **Honest refusals.** Answers outside the documents get a clear "not in the documents" in the user's language, plus a related question the documents can answer.
- **Try your own PDF.** Upload a PDF (≤ 10 MB, ≤ 50 pages) and chat with it. It's indexed in memory for your session only and deleted after an hour.
- **Streaming answers.** Server-Sent Events, with follow-up questions rewritten into standalone ones.
- **Hardened.** Per-IP rate limits, upload checks (size, magic bytes, page count, encrypted PDFs), prompt-injection defence, no secrets in logs.
- **Resilient on a free tier.** Gemini fallback model, a circuit breaker after 429s, stream-drop recovery and an answer cache for repeated questions.
- **Polished UI.** React 19, mobile drawer, dark mode, lazy-loaded PDF viewer.

## How it works

```mermaid
flowchart LR
    A[PDF upload or demo docs] --> B[Parse with PyMuPDF<br/>text, headings, bboxes]
    B --> C[Section-aware chunks<br/>never cross a page]
    C --> D[Embed<br/>multilingual-e5-small]
    D --> E[(ChromaDB)]
    C --> F[(BM25 index)]
    Q[Question] --> R[Standalone rewrite<br/>if follow-up]
    R --> E & F
    E & F --> G[RRF fusion → cross-encoder rerank → top 6]
    G --> H[Gemini<br/>answer only from sources, cite n]
    H --> I[Cited answer, streamed]
    I --> J[Click citation → PDF page + highlight]
```

Design decisions and the experiments behind them are in [DECISIONS.md](DECISIONS.md).

## Evaluation

Measured on 35 questions: 30 answerable (French, English and 3 in Derja) and 5 the documents can't answer. Full report: [eval/report.md](eval/report.md).

| Metric | Result | Target |
|---|---|---|
| Correct page among the 6 sources (hit@6) | **100 %** | ≥ 90 % |
| Correct page ranked first (hit@1) | **100 %** | n/a |
| Answer cites the expected page | **100 %** | n/a |
| Expected facts present in the answer | **97.5 %** | ≥ 85 % |
| Unanswerable questions refused | **5 / 5** | ≥ 4 / 5 |
| Answerable questions wrongly refused | **0 / 30** | 0 |
| Average / p95 latency | **1.9 s / 3.4 s** | < 4 s |

Without the reranker, hit@1 drops to 86.7 %, fact recall to 92.5 % and one answerable question is refused. The reranker costs about 0.6 s on CPU, so it stays on.

Re-run it from the repo root with `backend\.venv\Scripts\python eval/run_eval.py` (needs a Gemini key), or add `--retrieval-only` to skip the LLM.

## Stack

| Layer | Choice |
|---|---|
| API | FastAPI + Uvicorn, SSE streaming |
| PDF parsing | PyMuPDF |
| Embeddings / reranker | `intfloat/multilingual-e5-small`, `cross-encoder/mmarco-mMiniLMv2-L12-H384-v1` (local, CPU) |
| Vector store / keyword | ChromaDB (persistent), `rank_bm25` |
| LLM | Google Gemini via `google-genai`, behind an `LLMProvider` interface (`LLM_PROVIDER=gemini`; OpenAI/Anthropic stubs) |
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS 4, react-pdf, lucide-react |
| Tests | pytest (offline fake LLM), Playwright end-to-end (desktop + mobile) |
| Deploy | One Docker image (FastAPI serves the built frontend), Hugging Face Spaces on port 7860; `render.yaml` as an alternative |

## Run locally (Windows)

Requires Python 3.12 and Node 22.

```powershell
# 1. Backend
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
copy ..\.env.example ..\.env      # then put your free Gemini key in GEMINI_API_KEY
.venv\Scripts\python -m uvicorn app.main:app --port 8077
```

On the first start the demo PDFs are indexed automatically, and the models (~600 MB) are downloaded once. Without a key, a deterministic fake LLM answers, which is enough to try the interface.

```powershell
# 2. Frontend (second terminal), dev server with hot reload, proxies /api to port 8077
cd frontend
npm install
npm run dev                       # http://127.0.0.1:5173
```

To serve everything from FastAPI as in production, run `npm run build` and copy `frontend/dist` to `backend/app/static`.

**Tests:**

```powershell
cd backend;  .venv\Scripts\python -m pytest            # offline, uses the fake LLM
cd frontend; npx playwright install chromium; npx playwright test
```

### Docker

```bash
docker build -t sanad .
docker run -p 7860:7860 -e GEMINI_API_KEY=your-key sanad    # http://localhost:7860
```

Models and demo documents are baked into the image at build time.

## Deploy

[DEPLOY.md](DEPLOY.md) covers Hugging Face Spaces (free, a one-command `deploy/push_space.py`) and Render.

## Use it for your own company documents

1. Put your PDFs (with selectable text, not scanned images) in `demo-docs/`, or point `DEMO_DOCS_DIR` at another folder.
2. Index them with `cd backend; .venv\Scripts\python -m app.ingest`. Indexing is idempotent: unchanged files are skipped by hash. To start from scratch, delete `backend/data/` and restart, and the folder is re-indexed on startup.
3. Edit the suggested questions in `frontend/src/components/EmptyState.tsx` and the demo badge in `frontend/src/components/Header.tsx`.
4. Run `backend\.venv\Scripts\python eval/run_eval.py` after writing a few of your own questions in `eval/questions.jsonl`. It's the quickest way to see whether the answers can be trusted on your documents.

Headings are detected from font size and bold text, so well-structured documents (chapters, articles, numbered sections) give the best citations.

## Project structure

```
backend/
  app/
    api/        routes (chat SSE, upload, documents), rate limiting
    ingest/     PDF parsing, chunking, indexing CLI
    rag/        embedder, Chroma + BM25 store, hybrid retrieval, answer pipeline
    llm/        Gemini provider, fake LLM for tests, OpenAI/Anthropic stubs
    main.py     app, middlewares, static frontend
  tests/        pytest suite
frontend/
  src/          React app (chat, citations, PDF viewer, upload)
  e2e/          Playwright smoke tests
  scripts/      screenshot and demo-GIF recorders
demo-docs/      fictional Nova Systems PDFs + their generator
eval/           questions, eval runner, report
deploy/         Hugging Face Space push script and Space README
portfolio-assets/  screenshots, demo GIF, portfolio texts
```

## Limitations

- Scanned PDFs (images without text) are refused. OCR is a v2 item.
- Rate limits and sessions are in memory, which suits a single-instance demo.
- Gemini's free tier for `gemini-3.5-flash` allows about 20 requests a day. Past that, Sanad falls back to `gemini-3.5-flash-lite`.

---

Built by **Aziz Rajhi**. The documents and company in the demo are fictional.
