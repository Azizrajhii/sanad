"""Text embeddings through the Gemini API (`gemini-embedding-001`), or a deterministic offline fake for tests.

No local model: the server stays small enough for a 512 MB host. Document vectors for the demo are pre-computed and
committed, so at runtime only questions (one call each) and uploaded PDFs reach the API.
"""
import hashlib
import logging
import sqlite3
import threading
import time

import numpy as np

from app import config
from app.llm.base import LLMError

log = logging.getLogger("sanad.embed")
_BATCH = 50  # texts per request (the API accepts up to 100)


def _normalise(m: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(m, axis=1, keepdims=True)
    return (m / np.where(norms == 0, 1, norms)).astype(np.float32)


class _DiskCache:
    """text-hash → vector in one SQLite file, so a text is never embedded twice (free tier: ~1,000 requests/day)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._db: sqlite3.Connection | None = None

    def _conn(self) -> sqlite3.Connection:
        if self._db is None:
            config.EMBED_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
            self._db = sqlite3.connect(config.EMBED_CACHE_PATH, check_same_thread=False)
            self._db.execute("CREATE TABLE IF NOT EXISTS emb (key TEXT PRIMARY KEY, vec BLOB)")
        return self._db

    def get(self, keys: list[str]) -> dict[str, np.ndarray]:
        try:
            with self._lock:
                rows = self._conn().execute(f"SELECT key, vec FROM emb WHERE key IN ({','.join('?' * len(keys))})", keys).fetchall()
            return {k: np.frombuffer(v, dtype=np.float32) for k, v in rows}
        except sqlite3.Error as exc:  # a broken cache only costs API calls
            log.warning("embedding cache read failed: %s", exc)
            return {}

    def put(self, items: dict[str, np.ndarray]) -> None:
        try:
            with self._lock, self._conn() as db:
                db.executemany("INSERT OR REPLACE INTO emb VALUES (?, ?)", [(k, v.astype(np.float32).tobytes()) for k, v in items.items()])
        except sqlite3.Error as exc:
            log.warning("embedding cache write failed: %s", exc)


_cache = _DiskCache()


_client_lock = threading.Lock()
_client_instance = None


def _client():  # noqa: ANN202 - genai.Client
    """One shared Gemini client, created once even when the first requests arrive at the same moment."""
    global _client_instance
    if _client_instance is None:
        with _client_lock:
            if _client_instance is None:
                from google import genai

                if not config.GEMINI_API_KEY:
                    raise LLMError("config", "GEMINI_API_KEY is not set")
                _client_instance = genai.Client(api_key=config.GEMINI_API_KEY)
    return _client_instance


def _gemini(texts: list[str], task: str, retries: int) -> np.ndarray:
    from google.genai import errors, types

    cfg = types.EmbedContentConfig(task_type=task, output_dimensionality=config.EMBED_DIM)
    for attempt in range(retries + 1):
        try:
            res = _client().models.embed_content(model=config.EMBED_MODEL, contents=texts, config=cfg)
            return np.array([e.values for e in res.embeddings], dtype=np.float32)
        except errors.APIError as exc:
            retryable = exc.code == 429 or (exc.code or 0) >= 500
            if not retryable or attempt == retries:
                log.warning("embedding failure code=%s detail=%.200s", exc.code, exc.message)
                raise LLMError("rate_limit" if exc.code == 429 else "unavailable", "The embedding service is busy. Please try again in a minute.") from exc
            time.sleep(min(2 ** (attempt + 1), 60))  # exponential backoff on 429/5xx: 2, 4, 8, ... s
    raise AssertionError("unreachable")


def _fake(texts: list[str]) -> np.ndarray:
    """Hashed bag of words: deterministic, offline, good enough for unit tests (BM25 does the rest)."""
    from app.rag.store import tokenize

    out = np.zeros((len(texts), config.EMBED_DIM), dtype=np.float32)
    for i, t in enumerate(texts):
        for tok in tokenize(t):
            out[i, int(hashlib.md5(tok.encode()).hexdigest()[:8], 16) % config.EMBED_DIM] += 1.0
    return out


def _embed(texts: list[str], task: str, use_cache: bool, retries: int) -> np.ndarray:
    if not texts:
        return np.zeros((0, config.EMBED_DIM), dtype=np.float32)
    if config.EMBED_PROVIDER == "fake":
        return _normalise(_fake(texts))
    keys = [hashlib.sha256(f"{config.EMBED_MODEL}|{config.EMBED_DIM}|{task}|{t}".encode()).hexdigest() for t in texts]
    found = _cache.get(keys) if use_cache else {}
    missing = [i for i, k in enumerate(keys) if k not in found]
    for start in range(0, len(missing), _BATCH):
        batch = missing[start:start + _BATCH]
        vecs = _normalise(_gemini([texts[i] for i in batch], task, retries))
        new = {keys[i]: v for i, v in zip(batch, vecs)}
        found.update(new)
        if use_cache:
            _cache.put(new)
    return _normalise(np.vstack([found[k] for k in keys]))


def embed_passages(texts: list[str], use_cache: bool = True) -> np.ndarray:
    """Document chunks. use_cache=False for uploaded PDFs: nothing derived from them outlives the session."""
    return _embed(texts, "RETRIEVAL_DOCUMENT", use_cache, retries=5)


def embed_query(text: str) -> np.ndarray:
    return _embed([text], "RETRIEVAL_QUERY", use_cache=True, retries=2)[0]
