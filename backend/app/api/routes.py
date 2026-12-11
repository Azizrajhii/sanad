"""HTTP API: health, documents, chat (SSE) and temporary PDF upload (SSE progress)."""
import json
import logging
import re
from collections.abc import Iterator
from pathlib import Path

import pymupdf
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse

from app.api.ratelimit import chat_limiter, upload_limiter
from app.config import DEMO_DOCS_DIR, MAX_UPLOAD_BYTES, MAX_UPLOAD_PAGES, UPLOAD_DIR
from app.ingest.pdf import file_sha256
from app.ingest.service import ingest_steps
from app.llm import LLMError, get_llm
from app.models.schemas import ChatRequest
from app.rag.answer import chat_events
from app.rag.store import Index, Registry

log = logging.getLogger("sanad.api")
router = APIRouter(prefix="/api")
_SESSION_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def _registry(request: Request) -> Registry:
    return request.app.state.registry


def _index(registry: Registry, collection: str, session_id: str | None) -> Index:
    if collection == "demo":
        return registry.demo
    if collection == "session" and session_id and _SESSION_RE.match(session_id):
        idx = registry.session(session_id)
        if idx is not None:
            return idx
        raise HTTPException(404, "Your uploaded document has expired (files are kept 1 hour). Please upload it again.")
    raise HTTPException(400, "Unknown collection.")


def _sse(events: Iterator[dict]) -> StreamingResponse:
    body = (f"data: {json.dumps(e, ensure_ascii=False)}\n\n" for e in events)
    return StreamingResponse(body, media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.get("/health")
def health(request: Request) -> dict:
    return {"status": "ok", "documents": len(_registry(request).demo.docs)}


@router.get("/documents")
def documents(request: Request, collection: str = "demo", session_id: str | None = None) -> list[dict]:
    idx = _index(_registry(request), collection, session_id)
    return [{"doc_id": d.doc_id, "title": d.title, "pages": d.pages, "language": d.language} for d in sorted(idx.docs.values(), key=lambda d: d.title)]


@router.get("/documents/{doc_id}/file")
def document_file(doc_id: str, request: Request, collection: str = "demo", session_id: str | None = None) -> FileResponse:
    doc = _index(_registry(request), collection, session_id).docs.get(doc_id)
    if not doc:
        raise HTTPException(404, "Document not found.")
    path = DEMO_DOCS_DIR / Path(doc.path).name if collection == "demo" else Path(doc.path)
    if not path.exists():
        raise HTTPException(404, "Document file is no longer available.")
    return FileResponse(path, media_type="application/pdf", headers={"Cache-Control": "public, max-age=3600"})


@router.post("/chat", dependencies=[Depends(chat_limiter)])
def chat(body: ChatRequest, request: Request) -> StreamingResponse:
    idx = _index(_registry(request), body.collection, body.session_id)
    try:
        llm = get_llm()
    except LLMError as exc:
        raise HTTPException(503, str(exc)) from exc
    return _sse(chat_events(idx, llm, body.question.strip(), body.history))


@router.post("/upload", dependencies=[Depends(upload_limiter)])
async def upload(request: Request, file: UploadFile = File(...), session_id: str = Form(...)) -> StreamingResponse:
    if not _SESSION_RE.match(session_id):
        raise HTTPException(400, "Invalid session id.")
    if int(request.headers.get("content-length") or 0) > MAX_UPLOAD_BYTES + 64 * 1024:  # multipart overhead
        raise HTTPException(413, f"File too large: the limit is {MAX_UPLOAD_BYTES // 2**20} MB.")
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"File too large: the limit is {MAX_UPLOAD_BYTES // 2**20} MB.")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(415, "This file is not a PDF.")
    try:
        with pymupdf.open(stream=data, filetype="pdf") as pdf:
            if pdf.needs_pass:
                raise HTTPException(400, "Password-protected PDFs are not supported.")
            pages = pdf.page_count
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - any parser failure means an unreadable PDF
        raise HTTPException(400, "This PDF could not be read.") from exc
    if not 1 <= pages <= MAX_UPLOAD_PAGES:
        raise HTTPException(400, f"PDF must have between 1 and {MAX_UPLOAD_PAGES} pages (this one has {pages}).")

    registry = _registry(request)
    registry.purge_expired()
    stem = re.sub(r"[^\w\- ]+", "_", Path(file.filename or "document.pdf").stem).strip()[:80] or "document"
    folder = UPLOAD_DIR / session_id
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / f"{re.sub(r'[^A-Za-z0-9_-]', '_', stem)}.pdf"
    dest.write_bytes(data)
    idx = registry.session(session_id, create=True)
    assert idx is not None
    doc_id = f"upload-{file_sha256(data)[:10]}"

    def events() -> Iterator[dict]:
        for old in [d for d in idx.docs if d != doc_id]:
            idx.delete_doc(old)  # one PDF per session: a new upload replaces the previous one
        try:
            for step in ingest_steps(idx, dest, doc_id=doc_id, title=stem.replace("_", " ")):
                doc = step.pop("doc", None) or idx.docs.get(doc_id)
                if step["stage"] in ("done", "skipped") and doc:
                    step = {"stage": "done", "progress": 1.0, "doc": {"doc_id": doc.doc_id, "title": doc.title, "pages": doc.pages, "language": doc.language}}
                yield step
        except ValueError as exc:
            yield {"stage": "error", "message": str(exc)}
        except LLMError as exc:  # embedding API busy or quota exhausted
            yield {"stage": "error", "message": str(exc)}
        log.info("upload pages=%d bytes=%d", pages, len(data))

    return _sse(events())
