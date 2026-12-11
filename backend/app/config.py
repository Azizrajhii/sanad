"""Runtime settings, read once from the environment (and the project's .env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(ROOT_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")

DATA_DIR = Path(os.getenv("SANAD_DATA_DIR", BACKEND_DIR / "data"))
CHROMA_DIR = DATA_DIR / "chroma"
UPLOAD_DIR = DATA_DIR / "uploads"
DEMO_DOCS_DIR = Path(os.getenv("DEMO_DOCS_DIR", ROOT_DIR / "demo-docs"))
STATIC_DIR = Path(os.getenv("STATIC_DIR", BACKEND_DIR / "app" / "static"))

EMBED_MODEL = os.getenv("EMBED_MODEL", "intfloat/multilingual-e5-small")
RERANK_MODEL = os.getenv("RERANK_MODEL", "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1")
USE_RERANKER = os.getenv("USE_RERANKER", "1") == "1"  # +0.6 s on CPU, best eval scores (DECISIONS.md, phase 6)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
# gemini-2.5-flash is closed to new API keys (404 "no longer available to new users") — see DECISIONS.md.
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GEMINI_FALLBACK_MODEL = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.5-flash-lite")
# Default to the real LLM when a key exists, otherwise the offline FakeLLM.
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini" if GEMINI_API_KEY else "fake").lower()

DEMO_COLLECTION = "demo"
TOP_K_EACH = 20  # candidates from vector search and from BM25
TOP_K_FINAL = 6
MAX_QUESTION_CHARS = 1000
MAX_HISTORY_TURNS = 6
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_UPLOAD_PAGES = 50
SESSION_TTL_SECONDS = 3600
