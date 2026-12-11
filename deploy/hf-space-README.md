---
title: Sanad — cited answers from your PDFs
emoji: 📑
colorFrom: indigo
colorTo: yellow
sdk: docker
app_port: 7860
pinned: true
license: mit
short_description: RAG chatbot that answers from PDFs with page-level citations
---

# Sanad — Ask your documents. Get cited answers.

Ask questions about a (fictional) company's HR rules, customer FAQ and service contract, in French, English or Tunisian Derja.
Every answer cites the exact document, page and paragraph; click a citation to open the PDF with the passage highlighted.
You can also upload your own PDF (temporary, deleted after 1 hour).

Stack: FastAPI · ChromaDB + BM25 hybrid search · multilingual-e5 embeddings · cross-encoder reranker · Gemini · React 19 + TypeScript + Tailwind.
