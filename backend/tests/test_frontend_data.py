"""The website's static data must match the eval files, the demo index and the pre-computed answers."""
import importlib.util
import json
import re
from pathlib import Path

import pytest

from app.rag.answer import normalise_question

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "frontend" / "src"
spec = importlib.util.spec_from_file_location("build_frontend_data", ROOT / "scripts" / "build_frontend_data.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)
DOCS = json.loads((SRC / "data" / "documents.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", ["proof.json", "evaluation.json"])
def test_committed_numbers_match_the_eval_files(name: str) -> None:
    assert json.loads((SRC / "data" / name).read_text(encoding="utf-8")) == build.build_json()[name]


def test_headline_numbers_match_the_report() -> None:
    s, report = build.build_json()["proof.json"]["summary"], (ROOT / "eval" / "report.md").read_text(encoding="utf-8")
    for label, value in [
        ("Fact recall", f"{s['factsFound'] / s['factsTotal'] * 100:.1f} %"), ("Citation accuracy", f"{s['pageCited'] / s['answerable'] * 100:.1f} %"),
        ("Refusal accuracy", f"{s['refused']}/{s['unanswerable']}"), ("False refusals", f"{s['wronglyRefused']}/{s['answerable']}"),
        ("Average latency", f"{s['latency']:.2f} s"), ("Citation precision", f"{s['citationPrecision'] * 100:.1f} %"), ("hit@1", f"{s['rankedFirst'] / s['answerable'] * 100:.1f} %"),
    ]:
        assert re.search(rf"\| [^|]*{re.escape(label)}[^|]*\| \*\*{re.escape(value)}\*\*", report), (label, value)


def test_library_matches_the_index() -> None:
    index = json.loads((ROOT / "backend/data/index/demo/index.json").read_text(encoding="utf-8"))
    assert {(d["id"], d["title"], d["pages"]) for d in DOCS} == {(d["doc_id"], d["title"], d["pages"]) for d in index["docs"]}
    for d in DOCS:
        assert len(json.loads((SRC / "data" / "words" / f"{d['id']}.json").read_text(encoding="utf-8"))) == d["pages"]
        assert len(list((SRC / "assets" / "pages" / d["id"]).glob("p*-160.webp"))) == d["pages"]


def test_every_example_question_is_answered_by_its_document() -> None:
    questions = [json.loads(line) for line in (ROOT / "eval/questions.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
    expected = {q["question"]: q.get("expected_doc") for q in questions}
    assert [(q["q"], expected.get(q["q"])) for d in DOCS for q in d["questions"]] == [(q["q"], d["id"]) for d in DOCS for q in d["questions"]]


def test_suggested_questions_have_stored_answers() -> None:
    suggested = re.findall(r"\{ q: '([^']+)'", (SRC / "components" / "EmptyState.tsx").read_text(encoding="utf-8"))
    stored = json.loads((ROOT / "backend/data/suggested_answers.json").read_text(encoding="utf-8"))["answers"]
    assert len(suggested) == 6 and {normalise_question(q) for q in suggested} <= set(stored)
