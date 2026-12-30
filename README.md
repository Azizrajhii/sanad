# Sanad · سند: cited answers from your company PDFs

[![Live demo](https://img.shields.io/badge/live%20demo-open-8A1442)](https://sanad-xa4p.onrender.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Sanad demo: the home page, a question, a cited answer with the PDF open on the highlighted passage, and an honest refusal](portfolio-assets/demo.gif)

**Ask your company documents a question and get an answer where every fact links to the exact page, with the passage highlighted in the PDF.**

## What it does

Sanad is a retrieval-augmented (RAG) chatbot for company PDFs such as HR rules, customer FAQs, service contracts and handbooks.

- **Answers only from the documents.** Every sentence ends with a numbered citation, and clicking one opens the PDF on that page with the paragraph highlighted.
- **Says "not in the documents"** instead of inventing an answer, and suggests a related question the documents can answer.
- **Understands French, English and Tunisian Derja** ("9addech men nhar congé fel 3am?").
- **Try your own PDF.** Upload a PDF (≤ 5 MB, ≤ 20 pages) and chat with it. It stays private to your session and is deleted after an hour.
- **Runs on a free 512 MB server.** There is no local model: embeddings and answers come from the Gemini API, and the whole server peaks at about 125 MB of RAM.

The demo uses four documents of a fictional Tunisian company, *Nova Systems SARL*.

## The website

| Page | What it is for |
|---|---|
| `/` | What Sanad does, with a real cited answer joined to its page |
| `/demo` | The chatbot beside the PDF. On a wide screen a new answer opens its first source by itself |
| `/documents` | The four demo documents, with questions to try |
| `/documents/:id` | A reader with page list, search that ignores accents, and zoom |
| `/how-it-works` | The eight steps from PDF to marked paragraph |
| `/evaluation` | All 35 test questions with their answers and results |

| Home | Evaluation |
|---|---|
| ![Home page](portfolio-assets/01-home.jpg) | ![Evaluation page](portfolio-assets/07-eval-report.jpg) |

Every page is in [portfolio-assets/pages](portfolio-assets/pages), on desktop and phone. The same demo as a video: [demo.mp4](portfolio-assets/demo.mp4).

## How it works

```mermaid
flowchart LR
    A[PDF] --> B[Parse with PyMuPDF<br/>text, headings, positions]
    B --> C[Section-aware chunks<br/>never cross a page]
    C --> D[Gemini embeddings<br/>gemini-embedding-001]
    D --> E[(NumPy vector index)]
    C --> F[(BM25 keyword index)]
    Q[Question] --> R[Rewrite follow-ups<br/>into standalone questions]
    R --> E & F
    E & F --> G[Reciprocal Rank Fusion<br/>top 6 passages]
    G --> H[Gemini 3.5 Flash-Lite<br/>answer only from sources, cite n]
    H --> I[Streamed answer<br/>citations validated]
    I --> J[Click a citation:<br/>PDF page + highlight]
```

- **Hybrid search.** Meaning-based vectors find paraphrases, and BM25 finds exact terms such as article numbers and amounts. Reciprocal Rank Fusion merges the two rankings.
- **Grounded generation.** Sources are passed inside delimiters (prompt-injection safe). Citations are checked against the sources, and an answer without citations is regenerated once.
- **Light by design.** The demo index is pre-computed and committed (`backend/data/index/`), so the server makes no API call at startup and is ready in about 2 s. Answers to the six suggested questions are pre-computed too.
- **Hardened.** Per-IP rate limits, upload checks (size, PDF magic bytes, page count, encrypted files), a model fallback with a circuit breaker on rate limits, and no document text or keys in logs.

Design decisions and the measurements behind them are in [DECISIONS.md](DECISIONS.md).

## Results

Measured on 35 questions: 30 answerable ones (French, English and Derja) and 5 the documents can't answer. Full report: [eval/report.md](eval/report.md).

| Metric | Result |
|---|---|
| Correct page among the 6 sources (hit@6) | **100 %** |
| Correct page ranked first (hit@1) | **93.3 %** |
| Answer cites the expected page | **100 %** |
| Expected facts present in the answer | **97.5 %** |
| Unanswerable questions refused | **5 / 5** |
| Answerable questions wrongly refused | **0 / 30** |
| Average answer time | **0.87 s** |
| Server memory, peak (startup, indexing, 30 chats, 1 upload) | **125 MB** |
| Cold start (process start to healthy) | **1.6 s** |

## Stack

| Layer | Choice |
|---|---|
| API | FastAPI + Uvicorn, Server-Sent Events |
| PDF parsing | PyMuPDF |
| Embeddings | Gemini `gemini-embedding-001` (768 dims), batched, cached on disk by text hash |
| Search | NumPy cosine similarity + `rank_bm25`, fused with RRF |
| LLM | Gemini `gemini-3.5-flash-lite` (fallback `gemini-3.5-flash`) behind an `LLMProvider` interface |
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS 4, React Router, react-pdf. Each page is rendered to HTML at build time |
| Tests | pytest (offline fakes for the LLM and embeddings), Playwright end-to-end on desktop and mobile |
| Deploy | One Docker image (FastAPI serves the built frontend) on Render's free plan |

## Run locally (Windows)

Requires Python 3.12, Node 22 and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```powershell
# Backend
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
copy ..\.env.example ..\.env        # then paste your key into GEMINI_API_KEY
.venv\Scripts\python -m uvicorn app.main:app --port 8077
```

```powershell
# Frontend (second terminal): dev server with hot reload, proxies /api to port 8077
cd frontend
npm install
npm run dev                         # http://127.0.0.1:5173
```

Without a key, offline fakes answer instead of Gemini, which is enough to try the interface. To serve everything from FastAPI as in production, run `npm run build` and copy `frontend/dist` to `backend/app/static`.

**Tests and measurements:**

```powershell
cd backend;  .venv\Scripts\python -m pytest                            # offline
cd frontend; npx playwright install chromium; npx playwright test
cd ..;       backend\.venv\Scripts\python eval\run_eval.py             # 35-question eval (uses the API)
             backend\.venv\Scripts\python scripts\measure_memory.py    # memory and start-up time
```

### Docker

```bash
docker build -t sanad .
docker run -p 10000:10000 -e GEMINI_API_KEY=your-key sanad    # http://localhost:10000
```

## Deploy

See [DEPLOY.md](DEPLOY.md). Render's free web service (512 MB, no card) deploys from this repository with the included `render.yaml` Blueprint.

## Use it for your own company documents

1. Put your PDFs (with selectable text, not scans) in `demo-docs/`, or point `DEMO_DOCS_DIR` at another folder.
2. Build the index once with `cd backend; .venv\Scripts\python -m app.ingest`. It is idempotent, so unchanged files are skipped. Commit `backend/data/index/` so the server starts without any API call.
3. Edit the suggested questions in `frontend/src/components/EmptyState.tsx`, then run `.venv\Scripts\python -m app.scripts.build_suggested_cache` to pre-compute their answers.
4. Write a few of your own questions in `eval/questions.jsonl` and run the eval. It's the quickest way to see whether the answers can be trusted on your documents.
5. For the website around the chatbot, describe your documents in `frontend/src/data/documents.json`, then run `backend\.venv\Scripts\python scripts\build_frontend_data.py`. It writes the page images, the search data and the numbers shown. Its worked examples point to three questions of the demo evaluation, so change those too, along with the texts in `frontend/src/routes/`.

Well-structured documents (chapters, articles, numbered sections) give the best citations, because headings are detected from font size and bold text.

## Project structure

```
backend/
  app/
    api/        routes (chat SSE, upload, documents), rate limiting
    ingest/     PDF parsing, chunking, indexing CLI
    rag/        embeddings, NumPy + BM25 index, hybrid retrieval, answer pipeline
    llm/        Gemini provider, offline fake, OpenAI/Anthropic stubs
    scripts/    build_suggested_cache
  data/         committed demo index and pre-computed suggested answers
  tests/        pytest suite
frontend/       React app (src/routes: one file per page); e2e/ Playwright tests; scripts/ pre-render, screenshots, GIF
demo-docs/      fictional Nova Systems PDFs and their generator
eval/           questions, eval runner, report
scripts/        measure_memory.py, build_frontend_data.py (the website's data, from the eval files and the PDFs)
portfolio-assets/  screenshots, demo GIF and video, portfolio texts
```

## Limitations

- Scanned PDFs (images without text) are refused. OCR is a v2 item.
- Rate limits and upload sessions live in memory, which suits a single-instance demo.
- The Gemini free tier allows roughly 1,000 embedding requests a day and limited chat requests per minute. Pre-computed suggested answers and caches keep a portfolio demo well inside it.

---

Built by **Aziz Rajhi** · [Upwork](https://www.upwork.com/freelancers/~0133b594276e5c594c) · MIT License. The company and documents in the demo are fictional.
