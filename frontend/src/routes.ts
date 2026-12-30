import type { ComponentType } from 'react'
import { DOCS } from './data/documents'

export interface Route {
  path: string
  locked?: boolean // the page fills the screen and scrolls inside its own panes
  cta?: boolean // "Try the live demo" in the header
  title: string
  description: string
  chunk: string // source file, for the preload link that scripts/prerender.mjs writes
  load: () => Promise<{ default: ComponentType }>
}

const reader = { locked: true, chunk: 'src/routes/Reader.tsx', load: () => import('./routes/Reader') }

export const ROUTES: Route[] = [
  {
    path: '/', cta: true, title: 'Sanad: answers from your documents, with the page',
    description: 'Ask company PDFs a question and get an answer that cites its page and paragraph. Demo on four documents of a fictional company.',
    chunk: 'src/routes/Landing.tsx', load: () => import('./routes/Landing'),
  },
  {
    path: '/demo', locked: true, title: 'Live demo: ask four company PDFs, Sanad',
    description: 'Ask in French, English or Tunisian Derja and see the cited paragraph marked in the PDF. Fictional demo company.',
    chunk: 'src/routes/Demo.tsx', load: () => import('./routes/Demo'),
  },
  {
    path: '/documents', title: 'The demo documents, Sanad',
    description: 'Four PDFs of a fictional company: internal rules, service contract, client FAQ and employee handbook.',
    chunk: 'src/routes/Documents.tsx', load: () => import('./routes/Documents'),
  },
  ...DOCS.map((d) => ({ path: `/documents/${d.id}`, title: `${d.title}, Sanad`, description: d.description, ...reader })),
  {
    path: '/how-it-works', cta: true, title: 'How Sanad finds and cites an answer',
    description: 'From PDF to marked paragraph in eight steps, with the rules behind each answer and what happens to your file.',
    chunk: 'src/routes/HowItWorks.tsx', load: () => import('./routes/HowItWorks'),
  },
  {
    path: '/evaluation', cta: true, title: '35 test questions and their results, Sanad',
    description: 'Every test question and its answer, what was right and what was missed.',
    chunk: 'src/routes/Evaluation.tsx', load: () => import('./routes/Evaluation'),
  },
]

export const NOT_FOUND: Route = {
  path: '*', cta: true, title: 'Page not found, Sanad', description: 'This page doesn’t exist.', chunk: 'src/routes/NotFound.tsx', load: () => import('./routes/NotFound'),
}

export const cleanPath = (pathname: string) => pathname.replace(/(.)\/+$/, '$1')

export const matchRoute = (pathname: string): Route => ROUTES.find((r) => r.path === cleanPath(pathname)) ?? NOT_FOUND
