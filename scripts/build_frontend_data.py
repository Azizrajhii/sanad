"""Static data of the website, made from the eval files, the demo index and the demo PDFs. No API call.

Run with the backend's environment and commit the result:
    backend/.venv/Scripts/python scripts/build_frontend_data.py
"""
import io
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "frontend" / "src" / "data"
PAGES = ROOT / "frontend" / "src" / "assets" / "pages"
# q29's citation is not stored by the eval: the passage it cites, [1], is the top-ranked one on the expected page.
Q29_CHUNK = "reglement-interieur-nova:p6:25"


def read_json(path: str) -> dict | list:
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def _mean(values: list[float]) -> float:
    return round(sum(values) / len(values), 3)


def _group(key: str, rows: list[dict]) -> dict:
    ans = [r for r in rows if r["state"] != "refused"]
    return {
        "key": key, "ids": [r["id"] for r in rows], "answerable": len(ans), "refused": len(rows) - len(ans),
        "pageCited": sum(r["pageCited"] for r in ans), "factsFound": sum(r["factsFound"] for r in ans),
        "factsTotal": sum(r["factsTotal"] for r in ans), "latency": _mean([r["latency"] for r in rows]),
    }


def build_json() -> dict[str, dict]:
    """proof.json and evaluation.json. Fails on any result that is neither a pass, a partial nor a correct refusal."""
    report = read_json("eval/report.json")
    before = read_json("eval/report-v1.0.json")
    questions = {q["id"]: q for line in (ROOT / "eval/questions.jsonl").read_text(encoding="utf-8").splitlines() if line.strip() for q in [json.loads(line)]}
    markdown = (ROOT / "eval/report.md").read_text(encoding="utf-8")
    index = read_json("backend/data/index/demo/index.json")
    cached = {a["query"]: a for a in read_json("backend/data/suggested_answers.json")["answers"].values()}
    titles = {d["doc_id"]: d["title"] for d in index["docs"]}

    rows = []
    for r in report:
        q, base = questions[r["id"]], {"id": r["id"], "lang": r["lang"], "question": r["question"], "answer": r["answer"], "latency": r["latency"]}
        if not r["answerable"]:
            if not r["refused"]:
                raise SystemExit(f"{r['id']}: an unanswerable question was answered; the page has no state for it")
            rows.append(base | {"state": "refused"})
            continue
        if not r["cite_ok"] or r["false_refusal"]:
            raise SystemExit(f"{r['id']}: wrong page or wrong refusal; the page has no state for it")
        rows.append(base | {
            "state": "correct" if all(r["facts"]) else "partial", "pageCited": r["cite_ok"], "factsFound": sum(r["facts"]), "factsTotal": len(r["facts"]),
            "missing": [f for f, ok in zip(q["expected_facts"], r["facts"], strict=True) if not ok], "doc": q["expected_doc"], "page": q["expected_page"],
        })

    by_id = {r["id"]: r for r in report}
    ans = [r for r in report if r["answerable"]]
    facts = [f for r in ans for f in r["facts"]]

    def version(run: list[dict]) -> dict:
        a = [r for r in run if r["answerable"]]
        f = [x for r in a for x in r["facts"]]
        return {"latency": _mean([r["latency"] for r in run]), "rankedFirst": sum(r["rr"] == 1 for r in a) / len(a), "facts": sum(f) / len(f)}

    summary = {
        "date": re.search(r"Run on (\d{4}-\d\d-\d\d)", markdown)[1],
        "questions": len(report), "answerable": len(ans), "unanswerable": len(report) - len(ans),
        "pageCited": sum(r["cite_ok"] for r in ans), "factsFound": sum(facts), "factsTotal": len(facts),
        "refused": sum(r["refused"] for r in report if not r["answerable"]), "wronglyRefused": sum(r["false_refusal"] for r in ans),
        "latency": _mean([r["latency"] for r in report]), "rankedFirst": sum(r["rr"] == 1 for r in ans),
        "citationPrecision": _mean([r["cite_precision"] for r in ans]), "passages": len(index["chunks"]), "pages": sum(d["pages"] for d in index["docs"]),
    }

    def example(qid: str, source: dict) -> dict:
        return {k: by_id[qid][k] for k in ("id", "lang", "question", "answer")} | {"source": source}

    def from_cache(qid: str) -> dict:
        hit = cached[by_id[qid]["question"]]
        if hit["answer"] != by_id[qid]["answer"]:
            raise SystemExit(f"{qid}: the stored answer differs from the evaluated one, so its sources cannot be shown")
        return hit

    def chunk_source(chunk_id: str, n: int) -> dict:
        c = next(c for c in index["chunks"] if c["id"] == chunk_id)
        return {
            "id": n, "doc_id": c["doc_id"], "doc_title": c["doc_title"], "page": c["page"], "paragraph_index": c["paragraph_index"],
            "section": c["section_heading"], "snippet": c["text"][:280] + ("…" if len(c["text"]) > 280 else ""), "bboxes": c["bboxes"], "score": 0,
        }

    q29 = chunk_source(Q29_CHUNK, 1)
    if (q29["doc_id"], q29["page"]) != (questions["q29"]["expected_doc"], questions["q29"]["expected_page"]):
        raise SystemExit("q29: the passage is not on the expected page")
    context = [c for c in index["chunks"] if c["doc_id"] == "employee-handbook-nova-en" and c["page"] == 2 and re.search(r"› 3\.[23] ", c["section_heading"])]
    proof = {
        "summary": summary,
        "examples": {
            "q25": example("q25", from_cache("q25")["sources"][0]),
            "q15": example("q15", from_cache("q15")["sources"][0]),
            "q29": example("q29", q29),
        },
        "retrieved": [{k: s[k] for k in ("id", "doc_title", "page", "section")} for s in from_cache("q25")["retrieved"]],
        "context": [{"heading": c["section_heading"].split(" › ")[-1], "text": c["text"]} for c in context],
        "refusal": {k: by_id["u02"][k] for k in ("id", "lang", "question", "answer")},
    }
    evaluation = {
        "rows": rows,
        "groups": {
            "language": [_group(lang, [r for r in rows if r["lang"] == lang]) for lang in ("fr", "en", "derja")],
            "document": [_group(d, [r for r in rows if r.get("doc") == d]) for d in ("reglement-interieur-nova", "contrat-de-service-nova", "faq-clients-nova", "employee-handbook-nova-en")]
            + [_group("none", [r for r in rows if r["state"] == "refused"])],
        },
        "versions": {"v1.0": version(before), "v1.1": version(report)},
    }
    assert set(titles) == {d["id"] for d in read_json("frontend/src/data/documents.json")}
    return {"proof.json": proof, "evaluation.json": evaluation}


def dump(data: object) -> str:
    return json.dumps(data, ensure_ascii=False, indent=1) + "\n"


def build_pages() -> None:
    """Page images (WebP) and the word boxes that the reader searches."""
    import pymupdf
    from PIL import Image

    (DATA / "words").mkdir(parents=True, exist_ok=True)
    for doc in read_json("backend/data/index/demo/index.json")["docs"]:
        out = PAGES / doc["doc_id"]
        out.mkdir(parents=True, exist_ok=True)
        words = []
        with pymupdf.open(ROOT / "demo-docs" / doc["path"]) as pdf:
            for n, page in enumerate(pdf, start=1):
                words.append([[round(v, 1) for v in w[:4]] + [w[4]] for w in page.get_text("words")])
                for width in (160, 480, 1000) if n == 1 else (160,):
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(*[2 * width / page.rect.width] * 2))
                    image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                    size = (width, round(width * page.rect.height / page.rect.width))
                    image.resize(size, Image.Resampling.LANCZOS).save(out / f"p{n}-{width}.webp", quality=80 if width > 160 else 70, method=6)
        (DATA / "words" / f"{doc['doc_id']}.json").write_text(json.dumps(words, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    for name, data in build_json().items():
        (DATA / name).write_text(dump(data), encoding="utf-8", newline="\n")
    build_pages()
