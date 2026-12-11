"""NumPy vector index with a BM25 twin, and the registry of the demo index and per-session upload indexes."""
import hashlib
import json
import logging
import re
import shutil
import threading
import time
import unicodedata
from dataclasses import asdict
from pathlib import Path

import numpy as np
from rank_bm25 import BM25Okapi

from app.config import DEMO_COLLECTION, EMBED_DIM, EMBED_MODEL, INDEX_DIR, SESSION_TTL_SECONDS, UPLOAD_DIR
from app.models.schemas import Chunk, DocInfo

log = logging.getLogger("sanad.store")

_STOP = set(
    "le la les un une des de du d l et ou en au aux a à est sont pour par sur dans avec que qui quoi quel quelle quels "
    "quelles ce cet cette ces se sa son ses leur leurs il elle ils nous vous on ne pas plus y the an of to in on for is "
    "are be by and or what which who how when where do does can with at from as it this that my our your i me".split()
)


def tokenize(text: str) -> list[str]:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    out = []
    for tok in re.findall(r"\w+", text):
        if tok in _STOP:
            continue
        if len(tok) > 3 and tok.endswith("s"):
            tok = tok[:-1]  # crude plural folding: conges/conge, refunds/refund
        out.append(tok)
    return out


def _search_text(c: Chunk) -> str:
    return f"{c.doc_title} — {c.section_heading}\n{c.text}"


class Index:
    """One collection of documents: unit vectors in a NumPy matrix (brute-force cosine) plus a BM25 twin.

    A few hundred chunks fit in well under a megabyte and a full scan takes microseconds, so no vector database.
    With a path, the index is saved as vectors.npy + index.json (the demo index is committed to the repo).
    """

    def __init__(self, name: str, path: Path | None = None) -> None:
        self.name = name
        self.path = path
        self.lock = threading.Lock()
        self.chunks: list[Chunk] = []
        self.docs: dict[str, DocInfo] = {}
        self._vecs = np.zeros((0, EMBED_DIM), dtype=np.float32)
        self._bm25: BM25Okapi | None = None
        if path and (path / "index.json").exists():
            self._load()

    @property
    def persistent(self) -> bool:
        return self.path is not None

    def _load(self) -> None:
        assert self.path
        meta = json.loads((self.path / "index.json").read_text(encoding="utf-8"))
        if meta.get("embed_model") != EMBED_MODEL or meta.get("dim") != EMBED_DIM:
            log.warning("index %s was built with %s/%s, re-indexing", self.name, meta.get("embed_model"), meta.get("dim"))
            return
        self.docs = {d["doc_id"]: DocInfo(**d) for d in meta["docs"]}
        self.chunks = [Chunk(**c) for c in meta["chunks"]]
        self._vecs = np.load(self.path / "vectors.npy")
        self._rebuild()

    def _save(self) -> None:
        if not self.path:
            return
        self.path.mkdir(parents=True, exist_ok=True)
        meta = {"embed_model": EMBED_MODEL, "dim": EMBED_DIM, "docs": [asdict(d) for d in self.docs.values()], "chunks": [asdict(c) for c in self.chunks]}
        tmp = self.path / "index.json.tmp"
        tmp.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        np.save(self.path / "vectors.npy", self._vecs)
        tmp.replace(self.path / "index.json")

    def _rebuild(self) -> None:
        self._bm25 = BM25Okapi([tokenize(_search_text(c)) for c in self.chunks]) if self.chunks else None

    def fingerprint(self) -> str:
        return hashlib.sha256(" ".join(sorted(d.file_hash for d in self.docs.values())).encode()).hexdigest()[:16]

    def has_hash(self, file_hash: str) -> bool:
        return any(d.file_hash == file_hash for d in self.docs.values())

    def _drop(self, doc_id: str) -> None:
        keep = [i for i, c in enumerate(self.chunks) if c.doc_id != doc_id]
        self.chunks = [self.chunks[i] for i in keep]
        self._vecs = self._vecs[keep]
        self.docs.pop(doc_id, None)

    def delete_doc(self, doc_id: str) -> None:
        with self.lock:
            self._drop(doc_id)
            self._rebuild()
            self._save()

    def add(self, doc: DocInfo, chunks: list[Chunk], embeddings: np.ndarray) -> None:
        with self.lock:
            self._drop(doc.doc_id)
            self.docs[doc.doc_id] = doc
            pairs = sorted(zip(self.chunks + chunks, np.vstack([self._vecs, embeddings.astype(np.float32)])), key=lambda p: (p[0].doc_id, p[0].page, p[0].paragraph_index))
            self.chunks = [c for c, _ in pairs]
            self._vecs = np.vstack([v for _, v in pairs]) if pairs else np.zeros((0, EMBED_DIM), dtype=np.float32)
            self._rebuild()
            self._save()

    def vector_search(self, q_emb: np.ndarray, k: int) -> list[str]:
        if not self.chunks:
            return []
        scores = self._vecs @ q_emb
        return [self.chunks[i].id for i in np.argsort(-scores)[:k]]

    def bm25_search(self, query: str, k: int) -> list[str]:
        if not self._bm25:
            return []
        scores = self._bm25.get_scores(tokenize(query))
        order = np.argsort(scores)[::-1][:k]
        return [self.chunks[i].id for i in order if scores[i] > 0]

    def by_id(self, ids: list[str]) -> list[Chunk]:
        lookup = {c.id: c for c in self.chunks}
        return [lookup[i] for i in ids if i in lookup]

    @staticmethod
    def search_text(c: Chunk) -> str:
        return _search_text(c)


class Registry:
    """The persistent demo index plus temporary in-memory per-session indexes (uploads)."""

    def __init__(self) -> None:
        self.demo = Index(DEMO_COLLECTION, INDEX_DIR / DEMO_COLLECTION)
        self._sessions: dict[str, tuple[Index, float]] = {}
        self._lock = threading.Lock()
        shutil.rmtree(UPLOAD_DIR, ignore_errors=True)  # session files never survive a restart

    def session(self, session_id: str, create: bool = False) -> Index | None:
        with self._lock:
            if session_id in self._sessions:
                return self._sessions[session_id][0]
            if not create:
                return None
            idx = Index(f"s-{session_id}")
            self._sessions[session_id] = (idx, time.time())
            return idx

    def purge_expired(self, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            expired = [sid for sid, (_, t) in self._sessions.items() if now - t > SESSION_TTL_SECONDS]
            for sid in expired:
                del self._sessions[sid]  # the only reference: vectors and chunks are freed with it
                shutil.rmtree(UPLOAD_DIR / sid, ignore_errors=True)
        return len(expired)
