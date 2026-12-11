import os
import sys
import tempfile
from pathlib import Path

# Isolated data dir + offline LLM, set before the app modules read their config.
os.environ["SANAD_DATA_DIR"] = tempfile.mkdtemp(prefix="sanad-test-")
os.environ["LLM_PROVIDER"] = os.environ.get("TEST_LLM_PROVIDER", "fake")
os.environ["EMBED_PROVIDER"] = os.environ.get("TEST_EMBED_PROVIDER", "fake")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.pdfgen.canvas import Canvas  # noqa: E402

from app.api.ratelimit import chat_limiter, upload_limiter  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> TestClient:
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _reset_limits() -> None:
    chat_limiter.reset()
    upload_limiter.reset()


def make_pdf(path: Path, pages: list[list[str]]) -> Path:
    """Tiny text PDF: one list of lines per page."""
    c = Canvas(str(path), pagesize=A4)
    for lines in pages:
        y = 760
        for line in lines:
            c.drawString(72, y, line)
            y -= 18
        c.showPage()
    c.save()
    return path


def sse_events(text: str) -> list[dict]:
    import json

    return [json.loads(line[6:]) for line in text.splitlines() if line.startswith("data: ")]
