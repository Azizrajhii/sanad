import importlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


def test_built_frontend_is_served_with_correct_types(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><div id=root></div>")
    (tmp_path / "assets" / "pdf.worker.min-abc.mjs").write_text("export {}")
    monkeypatch.setenv("STATIC_DIR", str(tmp_path))
    import app.config
    import app.main

    importlib.reload(app.config)
    main = importlib.reload(app.main)
    try:
        with TestClient(main.app) as c:
            assert c.get("/assets/pdf.worker.min-abc.mjs").headers["content-type"].startswith("text/javascript")
            assert "root" in c.get("/some/deep/link").text  # SPA fallback
            assert c.get("/api/health").json()["status"] == "ok"
            assert c.get("/../../.env").status_code in (200, 404) and "GEMINI" not in c.get("/../../.env").text
    finally:
        monkeypatch.delenv("STATIC_DIR")
        importlib.reload(app.config)
        importlib.reload(app.main)
