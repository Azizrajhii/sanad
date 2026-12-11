"""Hybrid retrieval: dense (e5) + sparse (BM25) fused with Reciprocal Rank Fusion."""
from dataclasses import dataclass

from app import config
from app.models.schemas import Chunk
from app.rag.embedder import embed_query, rerank_scores
from app.rag.store import Index

RRF_K = 60


@dataclass
class Hit:
    chunk: Chunk
    score: float


def rrf(rankings: list[list[str]], weights: list[float] | None = None) -> list[tuple[str, float]]:
    weights = weights or [1.0] * len(rankings)
    scores: dict[str, float] = {}
    for ranking, w in zip(rankings, weights):
        for rank, cid in enumerate(ranking):
            scores[cid] = scores.get(cid, 0.0) + w / (RRF_K + rank + 1)
    return sorted(scores.items(), key=lambda kv: -kv[1])


def retrieve(index: Index, query: str, k: int = config.TOP_K_FINAL) -> list[Hit]:
    dense = index.vector_search(embed_query(query), config.TOP_K_EACH)
    sparse = index.bm25_search(query, config.TOP_K_EACH)
    fused = rrf([dense, sparse])
    if config.USE_RERANKER and fused:
        candidates = index.by_id([cid for cid, _ in fused[: k * 2]])
        scores = rerank_scores(query, [Index.search_text(c) for c in candidates])
        ranked = sorted(zip(candidates, scores), key=lambda t: -t[1])[:k]
        return [Hit(c, s) for c, s in ranked]
    top = fused[:k]
    chunks = index.by_id([cid for cid, _ in top])
    return [Hit(c, s) for c, (_, s) in zip(chunks, top)]
