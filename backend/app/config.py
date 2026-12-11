"""Runtime settings, read once from the environment (and the project's .env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(ROOT_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")

DATA_DIR = Path(os.getenv("SANAD_DATA_DIR", BACKEND_DIR / "data"))
INDEX_DIR = DATA_DIR / "index"  # the demo index is pre-computed and committed: no embedding calls at startup
SUGGESTED_PATH = DATA_DIR / "suggested_answers.json"  # python -m app.scripts.build_suggested_cache
EMBED_CACHE_PATH = DATA_DIR / "embed_cache.sqlite"
UPLOAD_DIR = DATA_DIR / "uploads"
DEMO_DOCS_DIR = Path(os.getenv("DEMO_DOCS_DIR", ROOT_DIR / "demo-docs"))
STATIC_DIR = Path(os.getenv("STATIC_DIR", BACKEND_DIR / "app" / "static"))

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
# Embeddings come from the Gemini API — no local model, so the server fits a 512 MB host (DECISIONS.md, v1.1).
EMBED_MODEL = os.getenv("EMBED_MODEL", "gemini-embedding-001")
EMBED_DIM = int(os.getenv("EMBED_DIM", "768"))
# flash-lite first: far more free-tier quota than flash (20 requests/day). gemini-2.5-* is closed to new keys.
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_FALLBACK_MODEL = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.5-flash")
# Default to the real APIs when a key exists, otherwise the offline fakes (tests, local runs without a key).
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini" if GEMINI_API_KEY else "fake").lower()
EMBED_PROVIDER = os.getenv("EMBED_PROVIDER", "gemini" if GEMINI_API_KEY else "fake").lower()

DEMO_COLLECTION = "demo"
TOP_K_EACH = 20  # candidates from vector search and from BM25
TOP_K_FINAL = 6
MAX_QUESTION_CHARS = 1000
MAX_HISTORY_TURNS = 6
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_UPLOAD_PAGES = 20
SESSION_TTL_SECONDS = 3600
