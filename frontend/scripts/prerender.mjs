// Last build step: writes one HTML file per page into dist/, with its own title, description and first-render content.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { render, routes } from '../node_modules/.sanad-ssr/entry-server.js'

const SITE = 'https://sanad-xa4p.onrender.com'
const template = readFileSync('dist/index.html', 'utf8')
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const entry = new Set([manifest['index.html'].file, ...(manifest['index.html'].imports ?? []).map((k) => manifest[k].file)])

/** The page's chunk and what it imports, except what the entry already loads. */
const chunks = (key, seen = new Set()) => {
  for (const k of [key, ...(manifest[key].imports ?? [])]) {
    if (k !== key && !entry.has(manifest[k].file) && !seen.has(manifest[k].file)) chunks(k, seen)
    if (!entry.has(manifest[k].file)) seen.add(manifest[k].file)
  }
  return seen
}

const put = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`index.html has no ${from}`)
  return html.replace(from, () => to)
}

for (const route of routes) {
  const missing = route.path === '*'
  let html = template
  let head = [...chunks(route.chunk)].map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`).join('')
  if (route.path === '/') {
    const og = { type: 'website', url: `${SITE}/`, title: 'Ask your company documents. Check every answer.', description: 'Sanad answers from PDFs and shows the page and paragraph it used. Try it on a fictional company’s documents.', image: `${SITE}/og.png`, 'image:alt': 'A question, a cited answer and the matching paragraph marked on a document page.' }
    head += Object.entries(og).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`).join('') + '<meta name="twitter:card" content="summary_large_image">'
  }
  html = put(html, '<title>Sanad</title>', `<title>${esc(route.title)}</title>${head}`)
  html = put(html, '<meta name="description" content="" />', `<meta name="description" content="${esc(route.description)}" />`)
  if (route.path.startsWith('/documents/')) html = html.replace(/<link rel="preload"[^>]*gloock[^>]*>\s*/, '') // no display face in the reader
  html = put(html, '<div id="root"></div>', `<div id="root" data-path="${route.path}">${await render(missing ? '/404' : route.path)}</div>`)
  const file = `dist/${missing ? '404' : route.path === '/' ? 'index' : route.path.slice(1)}.html`
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
  console.log(file, `${(html.length / 1024).toFixed(1)} KB`)
}
rmSync('dist/.vite', { recursive: true })
