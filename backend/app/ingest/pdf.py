"""PDF -> page-aware paragraphs -> section-aware chunks with bounding boxes."""
import hashlib
import re
import statistics
from dataclasses import dataclass
from pathlib import Path

import pymupdf

from app.models.schemas import BBox, Chunk

MAX_TOKENS = 420  # e5-small reads 512 tokens; leave room for title + heading
OVERLAP_TOKENS = int(MAX_TOKENS * 0.15)
EDGE_MARGIN = 0.055  # top/bottom band of the page treated as header/footer

_HEADING_RE = re.compile(
    r"^((article|section|chapitre|chapter|titre|partie|part)\s+[\dIVX]+|\d+(\.\d+)*[.)]?\s+\S|[IVX]+[.)]\s+\S)",
    re.IGNORECASE,
)
_SENTENCE_RE = re.compile(r"(?<=[.!?؟;])\s+")


def est_tokens(text: str) -> int:
    """Rough multilingual token estimate (words * 1.4), good enough for sizing chunks."""
    return int(len(text.split()) * 1.4) + 1


def file_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:60] or "document"


@dataclass
class _Item:
    kind: str  # "heading" | "para"
    text: str
    bbox: BBox
    major: bool = False  # heading set in a larger font (chapter level)


def _line_text(line: dict) -> str:
    return "".join(span["text"] for span in line["spans"]).strip()


def _page_items(page: pymupdf.Page) -> list[_Item]:
    """Split a page into headings and paragraphs, skipping header/footer bands."""
    data = page.get_text("dict", sort=True)
    height = page.rect.height
    sizes = [s["size"] for b in data["blocks"] if b["type"] == 0 for ln in b["lines"] for s in ln["spans"] if s["text"].strip()]
    body_size = statistics.median(sizes) if sizes else 10.0
    items: list[_Item] = []
    for block in data["blocks"]:
        if block["type"] != 0:
            continue
        x0, y0, x1, y1 = block["bbox"]
        if y1 < height * EDGE_MARGIN or y0 > height * (1 - EDGE_MARGIN):
            continue
        para_lines: list[str] = []
        para_box: list[float] | None = None

        def flush() -> None:
            nonlocal para_lines, para_box
            if para_lines and para_box:
                text = re.sub(r"-\s+(?=[a-zà-ÿ])", "", " ".join(para_lines))  # undo hyphenation
                items.append(_Item("para", re.sub(r"\s+", " ", text).strip(), [round(v, 1) for v in para_box]))
            para_lines, para_box = [], None

        for line in block["lines"]:
            text = _line_text(line)
            if not text:
                continue
            spans = [s for s in line["spans"] if s["text"].strip()]
            bold = all(s["flags"] & 16 or "Bold" in s["font"] for s in spans)
            bigger = max(s["size"] for s in spans) > body_size * 1.12
            is_heading = len(text) < 110 and not text.endswith((",", ";")) and (
                bigger or (bold and len(spans) > 0) or (_HEADING_RE.match(text) is not None and len(text) < 80 and bold)
            )
            if is_heading:
                flush()
                items.append(_Item("heading", text, list(line["bbox"]), major=bigger))
            else:
                lb = line["bbox"]
                para_box = list(lb) if para_box is None else [
                    min(para_box[0], lb[0]), min(para_box[1], lb[1]), max(para_box[2], lb[2]), max(para_box[3], lb[3])
                ]
                para_lines.append(text)
        flush()
    # merge consecutive heading lines (a title wrapped on two lines)
    merged: list[_Item] = []
    for it in items:
        if it.kind == "heading" and merged and merged[-1].kind == "heading" and len(merged[-1].text) < 60 and not _HEADING_RE.match(it.text):
            merged[-1].text += " " + it.text
        else:
            merged.append(it)
    return merged


def _split_long(text: str) -> list[str]:
    """Split an oversized paragraph at sentence boundaries into pieces under MAX_TOKENS."""
    pieces, cur = [], ""
    for sent in _SENTENCE_RE.split(text):
        if cur and est_tokens(cur + " " + sent) > MAX_TOKENS:
            pieces.append(cur)
            cur = sent
        else:
            cur = f"{cur} {sent}".strip()
    if cur:
        pieces.append(cur)
    return pieces


def _tail_overlap(text: str) -> str:
    """Last whole sentences of text, up to OVERLAP_TOKENS, used to open the next chunk."""
    out: list[str] = []
    for sent in reversed(_SENTENCE_RE.split(text)):
        if est_tokens(" ".join([sent, *out])) > OVERLAP_TOKENS:
            break
        out.insert(0, sent)
    return " ".join(out)


def parse_pdf(path: Path, doc_id: str, doc_title: str) -> tuple[list[Chunk], int]:
    """Return (chunks, page_count). Chunks never cross a page or a section heading."""
    chunks: list[Chunk] = []
    heading = major = ""
    with pymupdf.open(path) as pdf:
        page_count = pdf.page_count
        for pno, page in enumerate(pdf, start=1):
            buf: list[tuple[str, BBox]] = []
            buf_start = 1
            overlap = ""
            para_no = 0

            def flush(carry: bool) -> None:
                nonlocal buf, overlap, buf_start
                if not buf:
                    return
                body = " ".join(t for t, _ in buf)
                text = f"{overlap} {body}".strip() if overlap else body
                chunks.append(Chunk(
                    id=f"{doc_id}:p{pno}:{len(chunks)}", doc_id=doc_id, doc_title=doc_title, page=pno,
                    paragraph_index=buf_start, section_heading=heading, text=text, bboxes=[b for _, b in buf],
                ))
                overlap = _tail_overlap(body) if carry else ""
                buf = []

            for item in _page_items(page):
                if item.kind == "heading":
                    flush(carry=False)
                    if item.major:
                        major = heading = item.text
                    else:
                        heading = f"{major} › {item.text}" if major else item.text
                    continue
                para_no += 1
                for piece in _split_long(item.text):
                    if buf and est_tokens(" ".join(t for t, _ in buf) + " " + piece) > MAX_TOKENS:
                        flush(carry=True)
                    if not buf:
                        buf_start = para_no
                    buf.append((piece, item.bbox))
            flush(carry=False)
    return chunks, page_count


def pdf_title(path: Path) -> str:
    with pymupdf.open(path) as pdf:
        title = (pdf.metadata or {}).get("title") or ""
    return title.strip() or path.stem.replace("_", " ")
