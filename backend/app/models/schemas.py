"""Data shapes shared by ingestion, retrieval and the API."""
from dataclasses import dataclass, field

from pydantic import BaseModel, Field

from app.config import MAX_QUESTION_CHARS

BBox = list[float]  # [x0, y0, x1, y1] in PDF points, origin top-left


@dataclass
class Chunk:
    id: str
    doc_id: str
    doc_title: str
    page: int  # 1-based
    paragraph_index: int  # 1-based index of the first paragraph on the page
    section_heading: str
    text: str
    bboxes: list[BBox] = field(default_factory=list)


@dataclass
class DocInfo:
    doc_id: str
    title: str
    pages: int
    language: str
    file_hash: str
    path: str


class Turn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(max_length=8000)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    history: list[Turn] = Field(default_factory=list, max_length=40)
    collection: str = Field(default="demo", pattern="^(demo|session)$")
    session_id: str | None = Field(default=None, pattern="^[A-Za-z0-9-]{8,64}$")
