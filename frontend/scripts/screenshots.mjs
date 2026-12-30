// Portfolio screenshots of the running app.  Usage: node scripts/screenshots.mjs [outDir]  (BASE_URL defaults to the Vite dev server)
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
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

/** The marker is drawn over the cited passage. */
const marked = async (page) => {
  await page.locator('.hl[data-drawn="true"]').first().waitFor()
  await page.waitForTimeout(1200)
}

async function desktop(theme, path = '/demo') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addInitScript((t) => localStorage.setItem('sanad-theme', t), theme) // the app ignores the OS preference
  const page = await ctx.newPage()
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500) // the opening moment of the home page
  return { ctx, page }
}

if (want('01')) {
  const { ctx, page } = await desktop('light', '/')
  await shot(page, '01-home')
  await ctx.close()
}

if (want('02')) {
  const { ctx, page } = await desktop('light')
  await ask(page, 'Combien de jours de congé par an ?')
  await marked(page) // the first source opens by itself
  await shot(page, '02-answer')
  await ctx.close()
}

if (want('03')) {
  const { ctx, page } = await desktop('light', '/evaluation')
  await page.getByRole('link', { name: 'Open the passage' }).first().click()
  await marked(page)
  await shot(page, '03-pdf-highlight')
  await ctx.close()
}

if (want('04')) {
  const { ctx, page } = await desktop('light')
  await page.getByRole('button', { name: 'Try your own PDF' }).first().click()
  await page.getByTestId('upload-input').setInputFiles(UPLOAD_PDF)
  await page.getByText('asking your own document').waitFor({ timeout: 120_000 })
  await ask(page, 'How much is the training budget per employee?')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await marked(page)
  await shot(page, '04-upload')
  await ctx.close()
}

if (want('05')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/demo`)
  await page.getByRole('button', { name: 'What is the refund policy?' }).click()
  await page.getByText('Copy answer').waitFor({ timeout: 60_000 })
  await page.getByRole('heading', { name: 'Sources' }).scrollIntoViewIfNeeded()
  await shot(page, '05-mobile')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await marked(page)
  await shot(page, '05b-mobile-viewer')
  await ctx.close()
}

if (want('06')) {
  const { ctx, page } = await desktop('dark')
  await ask(page, 'Quel est le préavis de résiliation du contrat ?')
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await marked(page)
  await shot(page, '06-dark')
  await ctx.close()
}

if (want('07')) {
  const { ctx, page } = await desktop('light', '/evaluation')
  await shot(page, '07-eval-report')
  await ctx.close()
}

await browser.close()
