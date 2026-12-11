# Brief: Aziz Rajhi — new personal portfolio (Full-Stack AI Developer)

Build a **brand-new personal portfolio website from scratch** for **Aziz Rajhi**, a full-stack & AI developer from Tunisia who sells his services on Upwork. This site is a sales tool: a client who lands on it from an Upwork proposal must, within **5 seconds**, understand *"this person builds production AI chatbots & agents, and I can see the proof"*, and within **30 seconds** click through to a live demo or contact him.

It must be **visually striking and memorable — the kind of portfolio people screenshot and share** — while staying fast, readable and professional enough for business clients. Avoid every generic "dev portfolio template" tell (purple-gradient hero + typed text + skill bars + marquee of logos + timeline cards). Find a distinctive concept and commit to it.

## Page kind and stack
- Page kind: **landing** (personal brand / services), single long page + one case-study page for Sanad.
- Stack: React + Vite + Tailwind (agent default), GSAP + Lenis for motion. Language: **English** (clients are international). Optional FR toggle is a nice-to-have, not required.
- Data mode: **real content only** (see below). No invented testimonials, logos, client names, numbers or awards. Where something isn't available yet, use a clearly marked placeholder.
- Deploy-ready as a static site (Vercel/Netlify/GitHub Pages): relative asset paths, no server needed.

## Positioning (the one job)
Headline idea to work from (copywriter may improve it, keep the meaning): **"I build AI chatbots and agents your team can actually use — plus the full-stack app around them."**
Primary CTA: **"Try the live demo"** (opens Sanad). Secondary CTA: **"Hire me on Upwork"**. Tertiary: email.
Upwork title to stay consistent with: *Full-Stack AI Developer: I Build Production RAG Chatbots & AI Agents*.

## Required sections (section-architect decides order and form, but all must exist)
1. **Hero** — positioning, the two CTAs, a small credibility line: "5.0 ★ on Upwork · Rising Talent · Ben Arous, Tunisia — working worldwide". The hero should *show* AI work, not just talk about it (e.g. a live-feeling mini chat that answers with a citation, a document being read and cited, etc. — pick ONE strong idea; it must be honest: label it as a preview of Sanad).
2. **Featured project: Sanad** (the #1 project, biggest visual weight on the page):
   - What: RAG chatbot that answers questions from company PDFs (rules, FAQ, contracts) with clickable citations to the exact document, page and paragraph; refuses honestly when the answer isn't in the documents; works in French, English and Tunisian Derja.
   - Proof, real numbers from the evaluation (35 questions): **correct page among the sources 100 %, ranked first 100 %, 97.5 % of expected facts in the answers, 5/5 unanswerable questions refused honestly, 0 wrong refusals, 1.9 s average answer time**. Read `D:\sanad\eval\report.md` and `D:\sanad\README.md` and use the latest numbers there if they differ.
   - Stack: Python, FastAPI, Gemini, hybrid search (vector + BM25), React 19, TypeScript, Tailwind.
   - Media: screenshots and demo GIF from `D:\sanad\portfolio-assets\` (copy them into the project's public folder, optimise to WebP/AVIF, keep originals untouched).
   - Buttons: **Live demo** → `SANAD_LIVE_URL` placeholder (one constant in a config file, clearly marked TODO), **Code** → `https://github.com/Azizrajhii/sanad`, **Case study** → the case-study page.
3. **Sanad case-study page** — Problem → Approach (architecture diagram as a clean SVG/HTML diagram: PDF → parse → chunk → embed → hybrid search → LLM → cited answer) → Evaluation (the numbers as a designed figure, not a plain table) → Screens (gallery) → "Use it for your company" CTA.
4. **Services** — what a client can hire him for, 3 offers max: RAG chatbots over your documents · AI agents that automate business tasks · Full-stack web apps & dashboards. Each with what the client gets, not a list of technologies.
5. **Other work** — 4 projects, smaller cards, each with a screenshot gallery (lightbox) and a Code link:
   - **Souty** — Tunisian voice AI assistant: listens and speaks Derja, French or English, switching mid-conversation; Gemini, auth, chat history. React 19, TypeScript, Tailwind, Express, MySQL, Gemini API. Code: https://github.com/Azizrajhii/voice-ia — images `D:\portfolio\voice-ia\*.jpg`
   - **SoprAHR** — E-learning platform built during the Sopra Steria internship: course management, AI-powered assessments, real-time collaboration, progress tracking for HR. MERN, AI, real-time. Code: https://github.com/Azizrajhii/e-learning — images `D:\portfolio\elearning\*.jpg`
   - **Moody** — Mood-based music recommendation: full-stack app with a Python recommender microservice. Laravel, Angular, Python, ML. Code: https://github.com/Azizrajhii/Moody — images `D:\portfolio\moody\*.jpg`
   - **Process Monitoring** — Industrial quality-control app: auth, out-of-spec alerts (LSL/USL), dashboards, reporting. React, TypeScript, Node.js, Express, MongoDB. Code: https://github.com/Azizrajhii/process-monitoring-app — images `D:\portfolio\process\*.jpg`
   - (The E-Sport platform from the old site is optional; include it only if the layout benefits: Symfony, PHP, Twig, MySQL — `D:\portfolio\e-sport\*.jpg`, code https://github.com/Azizrajhii/e-sport)
   Use the existing screenshots in `D:\portfolio\` for these (copy + optimise; don't modify `D:\portfolio`).
6. **How I work** — short, concrete: understand users & goals first → one developer from design to deployment, no hand-offs → working version early, regular updates. Fluent English, French, Arabic; available across time zones.
7. **About** — software engineering student at ESPRIT (Engineering degree 2025–2028, prev. Bachelor in Software Engineering at ISTIC 2022–2025); Software Engineering Intern at Sopra Steria (Feb–May 2025, MERN + AI); Web Development Intern at CNSS (May–Jun 2024, PHP & React); Freelance on Upwork since 2026. Photo: `https://github.com/Azizrajhii.png?size=600` (download it into the project at build time; fall back to initials "AR" if unavailable).
8. **Contact / final CTA** — "Have documents your team keeps asking questions about? Let's build your assistant." Buttons: Upwork, email `rajhiaziz2@gmail.com` (copy-to-clipboard + mailto), GitHub `https://github.com/Azizrajhii`, LinkedIn `https://www.linkedin.com/in/aziz-rajhi-45b443316`.
   Upwork profile: `https://www.upwork.com/freelancers/~0133b594276e5c594c`.

## Design direction (constraints, not a template)
- **Eye-catching, bold, premium, original.** One clear visual concept that ties to "documents → cited answers / evidence" (Sanad = "the backing, the reference") is welcome — e.g. editorial / annotation / highlight-marker language, citation pills, paper and ink — but the palette-designer and design-system-builder choose freely. It must not look like the old site (dark purple gradient, star field, typed text, logo marquee) or like a generic AI startup.
- Strong typography with real character (display + text pair), generous whitespace, confident scale contrast.
- **Motion: one orchestrated hero moment** + subtle scroll reveals and hover/press micro-interactions. Everything respects `prefers-reduced-motion`. No scroll-jacking that hurts reading.
- Light and dark mode (light default unless the concept clearly calls for dark).
- **Mobile-first and flawless at 390 px**: no horizontal scroll, tap targets ≥ 44 px, galleries swipeable.
- Performance: Lighthouse ≥ 90 performance, ≥ 95 accessibility on mobile; images lazy-loaded and responsive; fonts self-hosted with `font-display: swap`.
- SEO/sharing: title, description, Open Graph image (designed, 1200×630), favicon.
- Accessibility: semantic landmarks, visible focus, alt text on every screenshot, contrast AA validated by `palette.mjs`.

## Honesty rules (R1)
- Only the facts in this brief and in the files named above. No fake testimonials, client logos, "trusted by", download counts or invented metrics.
- Demo/preview elements must be labelled as previews of Sanad.
- Live-demo link stays a single TODO constant until the real URL exists; the button must still look finished (it can link to the GitHub repo until then).

## Deliverables
- The app in `projects/aziz-portfolio/app/`, building with `npm run build` to a static `dist/`.
- `projects/aziz-portfolio/README.md`: how to run, how to set `SANAD_LIVE_URL`, how to add a project, how to deploy to Vercel/Netlify.
- Screenshots of the final site (390 / 768 / 1440) in `shots/`, plus the reviewer's PASS.
- Do not modify `D:\portfolio` or `D:\sanad` — read and copy only.

Run the full pipeline. At the approval checkpoint, show the concept, palette, fonts, motion moment and hero wireframe and wait for Aziz's answer.
