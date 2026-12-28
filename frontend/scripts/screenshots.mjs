// Portfolio screenshots of the running app.  Usage: node scripts/screenshots.mjs [outDir]  (BASE_URL defaults to the Vite dev server)
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const OUT = resolve(process.argv[2] ?? '../portfolio-assets')
const UPLOAD_PDF = resolve(process.env.UPLOAD_PDF ?? '../demo-docs/Employee_Handbook_Nova_EN.pdf')
const only = process.env.ONLY?.split(',')
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const shot = async (page, name) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 })
  console.log('saved', name)
}
const want = (n) => !only || only.some((o) => n.startsWith(o))

async function ask(page, question) {
  await page.getByLabel('Your question').fill(question)
  await page.getByLabel('Your question').press('Enter')
  await page.getByText('Copy answer').last().waitFor({ timeout: 60_000 })
}

async function desktop(theme) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addInitScript((t) => localStorage.setItem('sanad-theme', t), theme) // the app ignores the OS preference
  const page = await ctx.newPage()
  await page.goto(BASE)
  await page.getByRole('button', { name: 'Combien de jours de congé par an ?' }).waitFor()
  return { ctx, page }
}

if (want('01') || want('02') || want('03')) {
  const { ctx, page } = await desktop('light')
  if (want('01')) await shot(page, '01-home')
  await ask(page, 'Combien de jours de congé par an ?')
  if (want('02')) await shot(page, '02-answer')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await page.getByTestId('highlight').first().waitFor()
  await page.locator('[data-page] canvas').first().waitFor()
  await page.waitForTimeout(1200)
  if (want('03')) await shot(page, '03-pdf-highlight')
  await ctx.close()
}

if (want('04')) {
  const { ctx, page } = await desktop('light')
  await page.getByRole('button', { name: 'Try your own PDF' }).first().click()
  await page.getByTestId('upload-input').setInputFiles(UPLOAD_PDF)
  await page.getByText('asking your own document').waitFor({ timeout: 120_000 })
  await ask(page, 'How much is the training budget per employee?')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await page.getByTestId('highlight').first().waitFor()
  await page.waitForTimeout(1200)
  await shot(page, '04-upload')
  await ctx.close()
}

if (want('05')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  await page.goto(BASE)
  await page.getByRole('button', { name: 'What is the refund policy?' }).click()
  await page.getByText('Copy answer').waitFor({ timeout: 60_000 })
  await page.getByText('Referenced passages').scrollIntoViewIfNeeded()
  await shot(page, '05-mobile')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await page.getByTestId('highlight').first().waitFor()
  await page.waitForTimeout(1200)
  await shot(page, '05b-mobile-viewer')
  await ctx.close()
}

if (want('06')) {
  const { ctx, page } = await desktop('dark')
  await ask(page, 'Quel est le préavis de résiliation du contrat ?')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await page.getByTestId('highlight').first().waitFor()
  await page.waitForTimeout(1200)
  await shot(page, '06-dark')
  await ctx.close()
}

if (want('07')) {
  // Render eval/report.md as a clean HTML page (tables + headings only).
  const md = readFileSync(resolve('../eval/report.md'), 'utf8')
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>')
  let html = ''
  let table = []
  const flush = () => {
    if (!table.length) return
    const rows = table.filter((r) => !/^\|\s*-/.test(r)).map((r) => r.trim().slice(1, -1).split('|').map((c) => c.trim()))
    html += `<table><tr>${rows[0].map((c) => `<th>${inline(c)}</th>`).join('')}</tr>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table>`
    table = []
  }
  for (const line of md.split('\n')) {
    if (line.startsWith('|')) { table.push(line); continue }
    flush()
    if (line.startsWith('# ')) html += `<h1>${inline(line.slice(2))}</h1>`
    else if (line.startsWith('## ')) html += `<h2>${inline(line.slice(3))}</h2>`
    else if (line.startsWith('- ')) html += `<li>${inline(line.slice(2))}</li>`
    else if (line.trim()) html += `<p>${inline(line)}</p>`
  }
  flush()
  const css = `body{font-family:'Segoe UI',sans-serif;margin:0;background:#f4f6f7;color:#182328}main{max-width:1100px;margin:40px auto;background:#fff;border:1px solid #dfe5e7;border-radius:10px;padding:40px 48px}h1{font-weight:800;letter-spacing:-.03em;margin:0 0 8px;font-size:30px}h2{margin-top:28px;font-size:19px}table{border-collapse:collapse;width:100%;font-size:14px;margin:12px 0}th,td{border-bottom:1px solid #dfe5e7;padding:8px 10px;text-align:left}th{background:#edf1f3}p,li{font-size:14px;line-height:1.6}code{background:#edf1f3;padding:1px 5px;border-radius:2px}`
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.setContent(`<html><head><meta charset="utf-8"><style>${css}</style></head><body><main>${html}</main></body></html>`)
  await shot(page, '07-eval-report')
  await ctx.close()
}

await browser.close()
