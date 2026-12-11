"""Lazy singleton around the local e5 embedding model (and the optional reranker)."""
from functools import lru_cache

import numpy as np

from app import config
from app.config import EMBED_MODEL, RERANK_MODEL


@lru_cache(maxsize=1)
def _model():  # noqa: ANN202 - SentenceTransformer import is heavy, keep it lazy
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(EMBED_MODEL, device="cpu")


def embed_passages(texts: list[str]) -> np.ndarray:
    return _model().encode([f"passage: {t}" for t in texts], normalize_embeddings=True, batch_size=16, show_progress_bar=False)


def embed_query(text: str) -> np.ndarray:
    return _model().encode([f"query: {text}"], normalize_embeddings=True, show_progress_bar=False)[0]


@lru_cache(maxsize=1)
def _reranker():  # noqa: ANN202
    from sentence_transformers import CrossEncoder

    return CrossEncoder(RERANK_MODEL, device="cpu", max_length=512)


def rerank_scores(query: str, passages: list[str]) -> list[float]:
    return [float(s) for s in _reranker().predict([(query, p) for p in passages])]


def warm_up() -> None:
    embed_query("warm up")
    if config.USE_RERANKER:
        rerank_scores("warm up", ["warm up"])
