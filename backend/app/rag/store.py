"""Chroma-backed chunk index with an in-memory BM25 twin, and the collection registry."""
import json
import re
import shutil
import threading
import time
import unicodedata

import chromadb
import numpy as np
from rank_bm25 import BM25Okapi

from app.config import CHROMA_DIR, DEMO_COLLECTION, SESSION_TTL_SECONDS, UPLOAD_DIR
from app.models.schemas import Chunk, DocInfo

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
    """One collection of documents: vectors in Chroma, keywords in BM25."""

    def __init__(self, collection: chromadb.Collection) -> None:
        self.col = collection
        self.lock = threading.Lock()
        self.chunks: list[Chunk] = []
        self.docs: dict[str, DocInfo] = {}
        self._bm25: BM25Okapi | None = None
        self._load()

    def _load(self) -> None:
        data = self.col.get(include=["documents", "metadatas"])
        chunks, docs = [], {}
        for cid, text, m in zip(data["ids"], data["documents"], data["metadatas"]):
            chunks.append(Chunk(
                id=cid, doc_id=m["doc_id"], doc_title=m["doc_title"], page=int(m["page"]),
                paragraph_index=int(m["paragraph_index"]), section_heading=m["section_heading"],
                text=text, bboxes=json.loads(m["bboxes"]),
            ))
            docs[m["doc_id"]] = DocInfo(m["doc_id"], m["doc_title"], int(m["doc_pages"]), m["doc_lang"], m["doc_hash"], m["doc_path"])
        chunks.sort(key=lambda c: (c.doc_id, c.page, c.paragraph_index))
        self.chunks, self.docs = chunks, docs
        self._bm25 = BM25Okapi([tokenize(_search_text(c)) for c in chunks]) if chunks else None

    def has_hash(self, file_hash: str) -> bool:
        return any(d.file_hash == file_hash for d in self.docs.values())

    def delete_doc(self, doc_id: str) -> None:
        with self.lock:
            self.col.delete(where={"doc_id": doc_id})
            self._load()

    def add(self, doc: DocInfo, chunks: list[Chunk], embeddings: np.ndarray) -> None:
        with self.lock:
            if doc.doc_id in self.docs:
                self.col.delete(where={"doc_id": doc.doc_id})
            self.col.add(
                ids=[c.id for c in chunks],
                documents=[c.text for c in chunks],
                embeddings=embeddings.tolist(),
                metadatas=[{
                    "doc_id": c.doc_id, "doc_title": c.doc_title, "page": c.page,
                    "paragraph_index": c.paragraph_index, "section_heading": c.section_heading,
                    "bboxes": json.dumps(c.bboxes), "doc_pages": doc.pages, "doc_lang": doc.language,
                    "doc_hash": doc.file_hash, "doc_path": doc.path,
                } for c in chunks],
            )
            self._load()

    def vector_search(self, q_emb: np.ndarray, k: int) -> list[str]:
        if not self.chunks:
            return []
        res = self.col.query(query_embeddings=[q_emb.tolist()], n_results=min(k, len(self.chunks)), include=[])
        return res["ids"][0]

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
    """The persistent demo collection plus temporary in-memory per-session collections."""

    def __init__(self) -> None:
        CHROMA_DIR.mkdir(parents=True, exist_ok=True)
        self._persistent = chromadb.PersistentClient(path=str(CHROMA_DIR), settings=chromadb.Settings(anonymized_telemetry=False))
        self._ephemeral = chromadb.EphemeralClient(settings=chromadb.Settings(anonymized_telemetry=False))
        self.demo = Index(self._persistent.get_or_create_collection(DEMO_COLLECTION, metadata={"hnsw:space": "cosine"}))
        self._sessions: dict[str, tuple[Index, float]] = {}
        self._lock = threading.Lock()
        shutil.rmtree(UPLOAD_DIR, ignore_errors=True)  # session files never survive a restart

    def session(self, session_id: str, create: bool = False) -> Index | None:
        with self._lock:
            if session_id in self._sessions:
                return self._sessions[session_id][0]
            if not create:
                return None
            col = self._ephemeral.get_or_create_collection(f"s-{session_id}", metadata={"hnsw:space": "cosine"})
            idx = Index(col)
            self._sessions[session_id] = (idx, time.time())
            return idx

    def purge_expired(self, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            expired = [sid for sid, (_, t) in self._sessions.items() if now - t > SESSION_TTL_SECONDS]
            for sid in expired:
                del self._sessions[sid]
                self._ephemeral.delete_collection(f"s-{sid}")
                shutil.rmtree(UPLOAD_DIR / sid, ignore_errors=True)
        return len(expired)
