# Upwork portfolio entry: Sanad

## Title
Sanad: an AI chatbot that answers from company PDFs and cites the exact page

## Hook (first line of the description)
Ask your company documents a question and get an answer in seconds. Every fact links to the page it came from, and the passage is highlighted in the PDF.

## Description

**Problem.** Staff and customers ask the same questions all day: how many days of leave, how refunds work, what the notice period is. The answers are buried in 10-page PDFs. Generic chatbots answer confidently but can't show where an answer comes from, so nobody can trust it.

**Solution.** I built Sanad, a retrieval-augmented (RAG) chatbot that answers only from your PDFs:
- Every sentence ends with a numbered citation. Click it to open the PDF on the right page with the exact paragraph highlighted.
- Hybrid search (semantic vectors plus keyword BM25), so it finds the right paragraph even when the question uses different words than the document.
- It works in French, English, Arabic and Tunisian Derja ("9addech men nhar congé?").
- When the answer isn't in the documents, it says so instead of inventing one.
- Visitors can upload their own PDF and chat with it. Uploads are private to the session and deleted after an hour.
- It runs on a free 512 MB server: no local AI model, and the whole server peaks at about 125 MB of RAM.
- Includes rate limits, upload checks and prompt-injection protection, plus a mobile layout and dark mode.

**Result.** I measured it on a 35-question test set (30 answerable questions plus 5 that the documents can't answer):
- 100 % of answers cite the right page, and the right page is always among the passages retrieved.
- 97.5 % of the expected facts appear in the answers.
- 5 of 5 unanswerable questions were refused honestly, and none of the 30 answerable ones were refused by mistake.
- Average answer time is 0.9 s, and the server starts in under 3 s.

**My role.** I did everything: architecture, PDF parsing and chunking, the search pipeline, prompt design, the evaluation harness, the React interface with the PDF viewer, tests (pytest, Playwright end-to-end, and CI that builds and runs the Docker image), and the deployment on Render.

**What it can do for you.** Swap in your own HR handbook, product FAQ, contracts or procedures, and your team or customers get answers they can check, on your website or an internal page.

Live demo: [LIVE_DEMO_URL] · Code: https://github.com/Azizrajhii/sanad

## Skills / tags
RAG · LLM · Gemini API · Python · FastAPI · NumPy · Docker · React · TypeScript · Tailwind CSS · Chatbot Development · AI Development

## Media order
1. `demo.gif`: question, cited answer, highlighted PDF, honest refusal (27 s)
2. `02-answer.jpg`: cited answer with source cards
3. `03-pdf-highlight.jpg`: the cited passage highlighted in the PDF
4. `05-mobile.jpg`: mobile layout
5. `07-eval-report.jpg`: evaluation results
6. `04-upload.jpg`: try your own PDF
7. `06-dark.jpg`: dark mode
