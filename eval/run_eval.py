"""Evaluate Sanad on eval/questions.jsonl and write eval/report.md.

Usage (from the repo root):
  backend/.venv/Scripts/python eval/run_eval.py                 # full eval with the configured LLM
  backend/.venv/Scripts/python eval/run_eval.py --retrieval-only  # no LLM calls (hit@6 only)
"""
import argparse
import json
import re
import statistics
import sys
import time
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
sys.stdout.reconfigure(encoding="utf-8")

from app import config  # noqa: E402
from app.ingest.service import ingest_dir  # noqa: E402
from app.llm import LLMError, get_llm  # noqa: E402
from app.rag.answer import chat_events  # noqa: E402
from app.rag.retrieve import retrieve  # noqa: E402
from app.rag.store import Registry  # noqa: E402


def norm(text: str) -> str:
    """Lowercase, strip accents, and drop separators inside numbers (1,500 = 1 500 = 1500; 0,450 = 0.450)."""
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = re.sub(r"(?<=\d)[\s,.  ](?=\d)", "", text)
    return re.sub(r"\s+", " ", text.replace(" ", " "))


def fact_present(fact: str, answer: str) -> bool:
    f, a = norm(fact), norm(answer)
    if f.replace(" ", "").isdigit():  # bare number: match as a whole number, not inside 2024
        return re.search(rf"(?<!\d){re.escape(f)}(?!\d)", a) is not None
    return f in a or f.replace(" ", "") in a.replace(" ", "")


def run_question(index, llm, q: dict, retrieval_only: bool) -> dict:  # noqa: ANN001
    t0 = time.perf_counter()
    if retrieval_only:
        hits = retrieve(index, q["question"])
        retrieved = [{"doc_id": h.chunk.doc_id, "page": h.chunk.page} for h in hits]
        return {"retrieved": retrieved, "sources": [], "answer": "", "not_found": None, "latency": time.perf_counter() - t0}
    for attempt in range(4):
        events = list(chat_events(index, llm, q["question"], [], use_cache=False))  # measure the real pipeline
        last = events[-1]
        if last["type"] == "done":
            return {"retrieved": last["retrieved"], "sources": last["sources"], "answer": last["answer"],
                    "not_found": last["not_found"], "latency": last["latency_ms"] / 1000}
        if last.get("code") not in ("rate_limit", "unavailable"):
            raise RuntimeError(f"{q['id']}: {last}")
        wait = 20 * (attempt + 1)
        print(f"  {last.get('code')}, waiting {wait}s")
        time.sleep(wait)
    raise RuntimeError(f"{q['id']}: still rate-limited")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--retrieval-only", action="store_true")
    ap.add_argument("--baseline", default=str(ROOT / "eval" / "report-v1.0.json"), help="rows of an earlier run to compare with")
    ap.add_argument("--out", default=str(ROOT / "eval" / "report.md"))
    args = ap.parse_args()

    questions = [json.loads(line) for line in (ROOT / "eval" / "questions.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
    registry = Registry()
    if not registry.demo.docs:
        ingest_dir(registry.demo, config.DEMO_DOCS_DIR)
    llm = None
    retrieval_only = args.retrieval_only
    if not retrieval_only:
        try:
            llm = get_llm()
        except LLMError as exc:
            print(f"No LLM available ({exc}); running retrieval-only.")
            retrieval_only = True

    rows = []
    for q in questions:
        r = run_question(registry.demo, llm, q, retrieval_only)
        answerable = q.get("expected") != "not_found"
        row = {"id": q["id"], "lang": q["lang"], "question": q["question"], "latency": r["latency"], "answerable": answerable}
        if answerable:
            target = (q["expected_doc"], q["expected_page"])
            ranked = [(s["doc_id"], s["page"]) for s in r["retrieved"]]
            row["hit"] = target in ranked
            row["rr"] = 1 / (ranked.index(target) + 1) if row["hit"] else 0.0
            if not retrieval_only:
                cited = {(s["doc_id"], s["page"]) for s in r["sources"]}
                row["cite_ok"] = target in cited
                row["cite_precision"] = (sum(d == q["expected_doc"] for d, _ in cited) / len(cited)) if cited else 0.0
                row["facts"] = [fact_present(f, r["answer"]) for f in q["expected_facts"]]
                row["false_refusal"] = bool(r["not_found"])
        else:
            row["refused"] = bool(r["not_found"])
        row["answer"] = r["answer"]
        rows.append(row)
        status = ("hit" if row["hit"] else "MISS") if answerable else ("refused" if row.get("refused") else "-")
        print(f"{q['id']} {status:7} {row['latency']:.1f}s  {q['question']}")
        if llm is not None and config.LLM_PROVIDER == "gemini":
            time.sleep(1.0)  # stay well under the free-tier requests-per-minute limit

    write_report(rows, retrieval_only, args)


def pct(x: float) -> str:
    return f"{x * 100:.1f} %"


def summary(rows: list[dict]) -> dict[str, str]:
    """Headline numbers of one run (also computed for the baseline, to show before/after)."""
    ans = [r for r in rows if r["answerable"]]
    una = [r for r in rows if not r["answerable"]]
    out = {"hit@6": pct(sum(r["hit"] for r in ans) / len(ans)), "hit@1": pct(sum(r["rr"] == 1 for r in ans) / len(ans))}
    if "facts" in ans[0]:
        facts = [f for r in ans for f in r["facts"]]
        out |= {
            "citation accuracy": pct(sum(r["cite_ok"] for r in ans) / len(ans)),
            "fact recall": pct(sum(facts) / len(facts)),
            "refusals": f"{sum(r['refused'] for r in una)}/{len(una)}",
            "false refusals": f"{sum(r['false_refusal'] for r in ans)}/{len(ans)}",
        }
    lat = [r["latency"] for r in rows]
    out["avg latency"] = f"{statistics.mean(lat):.2f} s"
    return out


def write_report(rows: list[dict], retrieval_only: bool, args: argparse.Namespace) -> None:
    ans = [r for r in rows if r["answerable"]]
    una = [r for r in rows if not r["answerable"]]
    hit = sum(r["hit"] for r in ans) / len(ans)
    lat = [r["latency"] for r in rows]
    metrics = [
        ("Retrieval hit@6 (correct page among the 6 sources)", pct(hit), "≥ 95 %"),
        ("Retrieval hit@1 (correct page ranked first)", pct(sum(r["rr"] == 1 for r in ans) / len(ans)), "—"),
        ("Retrieval MRR", f"{statistics.mean(r['rr'] for r in ans):.3f}", "—"),
    ]
    if not retrieval_only:
        facts = [f for r in ans for f in r["facts"]]
        metrics += [
            ("Citation accuracy (answer cites the expected page)", pct(sum(r["cite_ok"] for r in ans) / len(ans)), "—"),
            ("Citation precision (cited sources from the right document)", pct(statistics.mean(r["cite_precision"] for r in ans)), "—"),
            ("Fact recall (expected figures present in the answer)", pct(sum(facts) / len(facts)), "≥ 90 %"),
            ("Refusal accuracy (unanswerable → \"not in the documents\")", f"{sum(r['refused'] for r in una)}/{len(una)}", "5/5"),
            ("False refusals on answerable questions", f"{sum(r['false_refusal'] for r in ans)}/{len(ans)}", "0"),
        ]
    metrics += [
        ("Average latency per question (end-to-end)" if not retrieval_only else "Average retrieval latency", f"{statistics.mean(lat):.2f} s", "< 4 s"),
        ("p95 latency", f"{sorted(lat)[int(len(lat) * 0.95) - 1]:.2f} s", ""),
    ]
    by_lang = {}
    for r in ans:
        by_lang.setdefault(r["lang"], []).append(r)

    model = "retrieval only" if retrieval_only else f"{config.LLM_PROVIDER} ({config.GEMINI_MODEL})"
    lines = [
        "# Sanad — evaluation report",
        "",
        f"Run on {date.today().isoformat()} · {len(ans)} answerable + {len(una)} unanswerable questions (FR, EN, Tunisian Derja) · "
        f"LLM: {model} · embeddings: `{config.EMBED_MODEL}` ({config.EMBED_DIM} dims, Gemini API) · hybrid dense + BM25 (RRF)",
        "",
        "## Metrics",
        "",
        "| Metric | Result | Target |",
        "|---|---|---|",
        *[f"| {m} | **{v}** | {t} |" for m, v, t in metrics],
        "",
        "## Hit@6 by language",
        "",
        "| Language | Questions | Hit@6 |" + ("" if retrieval_only else " Fact recall |"),
        "|---|---|---|" + ("" if retrieval_only else "---|"),
    ]
    for lang, rs in sorted(by_lang.items()):
        line = f"| {lang} | {len(rs)} | {pct(sum(r['hit'] for r in rs) / len(rs))} |"
        if not retrieval_only:
            fs = [f for r in rs for f in r["facts"]]
            line += f" {pct(sum(fs) / len(fs))} |"
        lines.append(line)
    base_path = Path(args.baseline)
    if base_path.exists() and not retrieval_only:
        before, after = summary(json.loads(base_path.read_text(encoding="utf-8"))), summary(rows)
        lines += ["", "## Before / after", "",
                  "v1.0 = local `multilingual-e5-small` + cross-encoder reranker, `gemini-3.5-flash` (PyTorch models in the server process). "
                  "v1.1 = Gemini API embeddings, no reranker, `gemini-3.5-flash-lite` (fits 512 MB).", "",
                  "| Metric | v1.0 | v1.1 |", "|---|---|---|", *[f"| {k} | {before.get(k, '—')} | {v} |" for k, v in after.items()]]
    lines += ["", "## Per question", "", "| Id | Lang | Question | Page hit | Cited page | Facts | Latency |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        if r["answerable"]:
            facts = "—" if retrieval_only else f"{sum(r['facts'])}/{len(r['facts'])}"
            cite = "—" if retrieval_only else ("✓" if r["cite_ok"] else "✗")
            lines.append(f"| {r['id']} | {r['lang']} | {r['question']} | {'✓' if r['hit'] else '✗'} | {cite} | {facts} | {r['latency']:.1f} s |")
        else:
            refused = "—" if retrieval_only else ("refused ✓" if r["refused"] else "answered ✗")
            lines.append(f"| {r['id']} | {r['lang']} | {r['question']} | n/a | {refused} | n/a | {r['latency']:.1f} s |")
    lines += ["", "How it is measured: `eval/run_eval.py` runs every question through the same pipeline as the API "
              "(retrieval → prompt → Gemini → citation validation). Facts are matched after lower-casing, removing accents "
              "and number separators (1,500 = 1 500)."]
    Path(args.out).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[4:8 + len(metrics)]))
    (Path(args.out).with_suffix(".json")).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
