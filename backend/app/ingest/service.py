"""Ingest PDFs into an Index: parse, chunk, embed, store. Idempotent by file hash."""
import logging
import re
from collections.abc import Iterator
from pathlib import Path

import numpy as np

from app.ingest.pdf import file_sha256, parse_pdf, pdf_title, slugify
from app.models.schemas import DocInfo
from app.rag.embedder import embed_passages
from app.rag.store import Index

log = logging.getLogger("sanad.ingest")

_FR = {"le", "la", "les", "des", "est", "pour", "dans", "une", "du", "et", "au", "sont"}
_EN = {"the", "and", "is", "for", "of", "to", "are", "with", "your", "will", "be", "a"}
_BATCH = 50  # chunks per embedding request (progress is reported per batch)


def detect_language(text: str) -> str:
    if len(re.findall(r"[؀-ۿ]", text)) > len(text) * 0.2:
        return "ar"
    words = re.findall(r"[a-zà-ÿ]+", text.lower())
    fr = sum(w in _FR for w in words)
    en = sum(w in _EN for w in words)
    if fr and en and min(fr, en) / max(fr, en) > 0.35:
        return "fr/en"
    return "fr" if fr >= en else "en"


def ingest_steps(index: Index, path: Path, doc_id: str | None = None, title: str | None = None) -> Iterator[dict]:
    """Index one PDF, yielding progress dicts; the last one has stage 'done' (doc) or 'skipped'."""
    file_hash = file_sha256(path.read_bytes())
    if index.has_hash(file_hash):
        log.info("skip already indexed doc=%s", path.name)
        yield {"stage": "skipped"}
        return
    doc_id = doc_id or slugify(path.stem)
    title = title or pdf_title(path)
    yield {"stage": "parsing", "progress": 0.05}
    chunks, pages = parse_pdf(path, doc_id, title)
    if not chunks:
        raise ValueError("No selectable text found in this PDF (scanned documents are not supported yet).")
    sample = " ".join(c.text for c in chunks[:20])
    # demo docs store a path relative to DEMO_DOCS_DIR so the committed index works on any machine
    doc = DocInfo(doc_id, title, pages, detect_language(sample), file_hash, path.name if index.persistent else str(path))
    vectors = []
    for start in range(0, len(chunks), _BATCH):
        yield {"stage": "embedding", "progress": round(0.1 + 0.85 * start / len(chunks), 2), "chunks": len(chunks)}
        vectors.append(embed_passages([Index.search_text(c) for c in chunks[start:start + _BATCH]], use_cache=index.persistent))
    index.add(doc, chunks, np.vstack(vectors))
    log.info("indexed doc=%s pages=%d chunks=%d", doc_id, pages, len(chunks))
    yield {"stage": "done", "progress": 1.0, "doc": doc, "chunks": len(chunks)}


def ingest_file(index: Index, path: Path, doc_id: str | None = None, title: str | None = None) -> DocInfo | None:
    """Index one PDF. Returns None when the exact same file is already indexed."""
    last: dict = {}
    for last in ingest_steps(index, path, doc_id, title):
        pass
    return last.get("doc")


def ingest_dir(index: Index, folder: Path) -> list[DocInfo]:
    return [d for p in sorted(folder.glob("*.pdf")) if (d := ingest_file(index, p))]
