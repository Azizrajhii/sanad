import importlib
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

PAGES = {
    "index.html": "home", "demo.html": "demo", "documents.html": "documents", "how-it-works.html": "how",
    "evaluation.html": "evaluation", "documents/faq-clients-nova.html": "faq", "404.html": "missing",
}


@pytest.fixture
def site(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[TestClient, Path]]:
    """The app serving a built frontend with one file per page, next to a file that must never be served."""
    static = tmp_path / "static"
    (static / "assets").mkdir(parents=True)
    (static / "documents").mkdir()
    (tmp_path / "secret.html").write_text("GEMINI")
    for name, title in PAGES.items():
        (static / name).write_text(f"<!doctype html><title>{title}</title><div id=root></div>")
    (static / "favicon.svg").write_text("<svg/>")
    (static / "assets" / "pdf.worker.min-abc.mjs").write_text("export {}")
    monkeypatch.setenv("STATIC_DIR", str(static))
    import app.config
    import app.main

    importlib.reload(app.config)
    main = importlib.reload(app.main)
    try:
        with TestClient(main.app) as c:
            yield c, static
    finally:
        monkeypatch.delenv("STATIC_DIR")
        importlib.reload(app.config)
        importlib.reload(app.main)


def test_built_frontend_is_served_with_correct_types(site: tuple[TestClient, Path]) -> None:
    c, _ = site
    assert c.get("/assets/pdf.worker.min-abc.mjs").headers["content-type"].startswith("text/javascript")
    assert c.get("/favicon.svg").text == "<svg/>"
    assert c.get("/api/health").json()["status"] == "ok"


@pytest.mark.parametrize(("path", "title"), [
    ("/", "home"), ("/demo", "demo"), ("/demo/", "demo"), ("/demo?q=conge", "demo"), ("/documents", "documents"),
    ("/documents/faq-clients-nova", "faq"), ("/how-it-works", "how"), ("/evaluation", "evaluation"),
])
def test_each_page_has_its_own_file(site: tuple[TestClient, Path], path: str, title: str) -> None:
    c, _ = site
    r = c.get(path)
    assert r.status_code == 200 and f"<title>{title}</title>" in r.text
    assert r.headers["content-type"].startswith("text/html")
    assert c.head(path).status_code == 200


@pytest.mark.parametrize("path", ["/some/deep/link", "/documents/unknown", "/demo/x"])
def test_unknown_page_is_a_404_page(site: tuple[TestClient, Path], path: str) -> None:
    r = site[0].get(path)
    assert r.status_code == 404 and "<title>missing</title>" in r.text


def test_without_a_404_page_the_app_itself_answers(site: tuple[TestClient, Path]) -> None:
    c, static = site
    (static / "404.html").unlink()
    r = c.get("/some/deep/link")
    assert r.status_code == 200 and "<title>home</title>" in r.text


@pytest.mark.parametrize("path", ["/api/x", "/api", "/api/documents/x/y"])
def test_unknown_api_path_is_json(site: tuple[TestClient, Path], path: str) -> None:
    r = site[0].get(path)
    assert r.status_code == 404 and r.headers["content-type"] == "application/json"


@pytest.mark.parametrize("path", ["/../secret", "/%2e%2e/secret.html", "/..%2fsecret", "/documents/%2e%2e/%2e%2e/secret"])
def test_files_outside_the_build_are_never_served(site: tuple[TestClient, Path], path: str) -> None:
    r = site[0].get(path)
    assert r.status_code == 404 and "GEMINI" not in r.text
