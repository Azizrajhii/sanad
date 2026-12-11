"""CLI: python -m app.ingest <folder-with-pdfs>  (indexes into the persistent demo collection)."""
import logging
import sys
from pathlib import Path

from app.config import DEMO_DOCS_DIR
from app.ingest.service import ingest_dir
from app.rag.store import Registry

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
folder = Path(sys.argv[1]) if len(sys.argv) > 1 else DEMO_DOCS_DIR
if not folder.is_absolute() and not folder.exists():
    folder = DEMO_DOCS_DIR.parent / folder
registry = Registry()
added = ingest_dir(registry.demo, folder)
print(f"Indexed {len(added)} new document(s); collection now has {len(registry.demo.docs)} docs, {len(registry.demo.chunks)} chunks.")
