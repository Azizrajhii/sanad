from pathlib import Path

from fastapi.testclient import TestClient

from app.config import DEMO_DOCS_DIR
from app.ingest.service import ingest_dir


def test_every_demo_doc_is_chunked(client: TestClient) -> None:
    idx = client.app.state.registry.demo
    assert len(idx.docs) == 4
    for doc_id in idx.docs:
        chunks = [c for c in idx.chunks if c.doc_id == doc_id]
        assert chunks, doc_id
    for c in idx.chunks:
        assert c.page >= 1
        assert c.page <= idx.docs[c.doc_id].pages
        assert c.text.strip()
        assert c.bboxes and all(len(b) == 4 and b[0] < b[2] and b[1] < b[3] for b in c.bboxes)


def test_header_and_footer_are_not_indexed(client: TestClient) -> None:
    idx = client.app.state.registry.demo
    assert not any("Page 1 /" in c.text or "NOVA SYSTEMS SARL" in c.text for c in idx.chunks)


def test_section_headings_detected(client: TestClient) -> None:
    idx = client.app.state.registry.demo
    conge = [c for c in idx.chunks if "24 jours ouvrables" in c.text]
    assert conge and "Article 4.1" in conge[0].section_heading


def test_reingest_does_not_duplicate(client: TestClient) -> None:
    idx = client.app.state.registry.demo
    before = len(idx.chunks)
    assert ingest_dir(idx, DEMO_DOCS_DIR) == []
    assert len(idx.chunks) == before == len(idx._vecs)


def test_index_round_trips_through_disk(client: TestClient) -> None:
    """The committed demo index is loaded from vectors.npy + index.json without any embedding call."""
    from app.config import INDEX_DIR
    from app.rag.store import Index

    demo = client.app.state.registry.demo
    reloaded = Index("demo", INDEX_DIR / "demo")
    assert [c.id for c in reloaded.chunks] == [c.id for c in demo.chunks]
    assert reloaded.docs.keys() == demo.docs.keys() and all(not Path(d.path).is_absolute() for d in reloaded.docs.values())
    q = demo._vecs[3]
    assert reloaded.vector_search(q, 1) == [demo.chunks[3].id]
