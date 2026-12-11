"""Generate the 4 fictional Nova Systems demo PDFs.  Run:  python demo-docs/generate.py"""
import re
import sys
from html import escape
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import content_contrat  # noqa: E402
import content_faq  # noqa: E402
import content_handbook  # noqa: E402
import content_reglement  # noqa: E402

INDIGO = colors.HexColor("#3730a3")
GREY = colors.HexColor("#64748b")

# (module, output file, sub-heading regex or None, indices of top-level sections that start a new page)
DOCS = [
    (content_reglement, "Reglement_interieur_Nova.pdf", r"^(Article \d+\.\d+ — [^.]+)\.\s+(.+)$", {2, 3, 4, 5, 6, 7, 8}),
    (content_faq, "FAQ_Clients_Nova.pdf", r"^(\d+\.\d+ [^?]+\?)\s+(.+)$", {3, 4, 6}),
    (content_contrat, "Contrat_de_service_Nova.pdf", r"^(\d+\.\d+ [A-ZÀ-Ý][^.]{2,40})\.\s+(.+)$", {3, 5, 7, 9, 12, 14}),
    (content_handbook, "Employee_Handbook_Nova_EN.pdf", r"^(\d+\.\d+ [^.]{2,45})\.\s+(.+)$", {2, 3, 4, 5}),
]

S_TITLE = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=20, leading=25, textColor=INDIGO, spaceAfter=6)
S_META = ParagraphStyle("meta", fontName="Helvetica", fontSize=9.5, leading=13, textColor=GREY, spaceAfter=10)
S_H1 = ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=14, leading=18, textColor=INDIGO, spaceBefore=14, spaceAfter=8)
S_H2 = ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=10.5, leading=14, spaceBefore=8, spaceAfter=3)
S_BODY = ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=15.5, alignment=TA_JUSTIFY, spaceAfter=7)
S_NOTE = ParagraphStyle("note", fontName="Helvetica-Oblique", fontSize=9, leading=12, textColor=colors.HexColor("#92400e"))


class NumberedCanvas(Canvas):
    """Two-pass canvas so the footer can print 'Page X / N'."""

    short_title = ""

    def __init__(self, *args, **kwargs) -> None:  # noqa: ANN002, ANN003
        super().__init__(*args, **kwargs)
        self._pages: list[dict] = []

    def showPage(self) -> None:  # noqa: N802 - reportlab API
        self._pages.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        total = len(self._pages)
        for state in self._pages:
            self.__dict__.update(state)
            self._decorate(total)
            super().showPage()
        super().save()

    def _decorate(self, total: int) -> None:
        w, h = A4
        self.setStrokeColor(colors.HexColor("#c7d2fe"))
        self.setLineWidth(0.6)
        self.line(2.2 * cm, h - 1.45 * cm, w - 2.2 * cm, h - 1.45 * cm)
        self.setFont("Helvetica-Bold", 8.5)
        self.setFillColor(INDIGO)
        self.drawString(2.2 * cm, h - 1.25 * cm, "NOVA SYSTEMS SARL")
        self.setFont("Helvetica", 8.5)
        self.setFillColor(GREY)
        self.drawRightString(w - 2.2 * cm, h - 1.25 * cm, self.short_title)
        self.line(2.2 * cm, 1.45 * cm, w - 2.2 * cm, 1.45 * cm)
        self.drawString(2.2 * cm, 1.0 * cm, "Document fictif — démonstration")
        self.drawRightString(w - 2.2 * cm, 1.0 * cm, f"Page {self._pageNumber} / {total}")


def build(module, filename: str, sub_re: str | None, breaks: set[int]) -> Path:  # noqa: ANN001
    out = HERE / filename
    story = [
        Paragraph(escape(module.TITLE), S_TITLE),
        Paragraph(escape(module.META), S_META),
    ]
    note = Table([[Paragraph(
        "Nova Systems SARL, ses clients, ses adresses et les personnes citées sont entièrement fictifs. "
        "Ce document sert uniquement à la démonstration de l'assistant Sanad. / Entirely fictional company, used for demonstration only.",
        S_NOTE)]], colWidths=[A4[0] - 4.4 * cm])
    note.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fef3c7")), ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#f59e0b")),
                              ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    story += [note, Spacer(1, 10)]
    pattern = re.compile(sub_re) if sub_re else None
    for i, (heading, paragraphs) in enumerate(module.SECTIONS):
        if i in breaks:
            story.append(PageBreak())
        story.append(Paragraph(escape(heading), S_H1))
        for text in paragraphs:
            m = pattern.match(text) if pattern else None
            if m:
                story.append(KeepTogether([Paragraph(escape(m.group(1)), S_H2), Paragraph(escape(m.group(2)), S_BODY)]))
            else:
                story.append(Paragraph(escape(text), S_BODY))
    NumberedCanvas.short_title = module.SHORT
    doc = SimpleDocTemplate(str(out), pagesize=A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm, topMargin=2.3 * cm, bottomMargin=2.2 * cm,
                            title=module.TITLE, author="Nova Systems SARL (fictional)", subject="Document fictif — démonstration Sanad")
    doc.build(story, canvasmaker=NumberedCanvas)
    return out


if __name__ == "__main__":
    import pymupdf

    for args in DOCS:
        path = build(*args)
        with pymupdf.open(path) as pdf:
            print(f"{path.name}: {pdf.page_count} pages, {len(pdf[0].get_text())} chars of text on page 1")
