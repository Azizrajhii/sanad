"""Pre-compute the answers to the suggested demo questions: python -m app.scripts.build_suggested_cache

They are then served instantly (replayed with the typing effect) without any API call. Re-run whenever the demo
documents, the system prompt or the model change; the server ignores the file once documents or prompt differ.
"""
import json
import re
import sys

from app import config
from app.llm import get_llm
from app.rag.answer import chat_events, normalise_question, suggested_fingerprint
from app.rag.store import Registry

# The suggested questions live in the frontend; read them from there so the two lists can never drift apart.
SUGGESTIONS_TSX = config.ROOT_DIR / "frontend" / "src" / "components" / "EmptyState.tsx"


def suggested_questions() -> list[str]:
    return re.findall(r"\{ q: '([^']+)'", SUGGESTIONS_TSX.read_text(encoding="utf-8"))


def main() -> None:
    if config.LLM_PROVIDER != "gemini" or config.EMBED_PROVIDER != "gemini":
        sys.exit("Needs the real pipeline: set GEMINI_API_KEY in .env.")
    registry = Registry()
    if not registry.demo.docs:
        sys.exit("The demo index is empty: run python -m app.ingest first.")
    questions = suggested_questions()
    assert len(questions) == 6, f"expected 6 suggested questions in {SUGGESTIONS_TSX.name}, found {len(questions)}"
    answers = {}
    for q in questions:
        done = list(chat_events(registry.demo, get_llm(), q, [], use_cache=False))[-1]
        if done["type"] != "done" or not (done["sources"] or done["not_found"]):
            sys.exit(f"Bad answer for {q!r}: {done}")
        answers[normalise_question(q)] = {k: v for k, v in done.items() if k not in ("latency_ms", "cached")}
        print(f"ok  {q}  sources={len(done['sources'])} not_found={done['not_found']}")
    payload = {"fingerprint": suggested_fingerprint(registry.demo), "answers": answers}
    config.SUGGESTED_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {config.SUGGESTED_PATH}")


if __name__ == "__main__":
    main()
