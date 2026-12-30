// Screenshots of every page.  Usage: node scripts/pages.mjs [outDir]  (BASE_URL defaults to a local production server)
// FOLDS=0 leaves out the first-screen shots of the pages that also get a full-length one.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:10010'
const OUT = resolve(process.argv[2] ?? '../portfolio-assets/pages')
const only = process.env.ONLY?.split(',')
mkdirSync(OUT, { recursive: true })
const PAGES = [['home', '/', true], ['demo', '/demo', true], ['documents', '/documents'], ['reader', '/documents/employee-handbook-nova-en'], ['how-it-works', '/how-it-works'], ['evaluation', '/evaluation', true], ['404', '/nope']]

const browser = await chromium.launch()
const noise = []
await (await browser.newPage()).goto(BASE) // the first paint of a cold browser is slow
for (const theme of ['light', 'dark'])
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: width === 390 ? 2 : 1, isMobile: width === 390, hasTouch: width === 390 })
    await ctx.addInitScript((t) => localStorage.setItem('sanad-theme', t), theme)
    for (const [name, path, dark] of PAGES) {
      if ((theme === 'dark' && !dark) || (only && !only.includes(name))) continue
      const page = await ctx.newPage()
      page.on('console', (m) => m.type() === 'error' && noise.push(`${path} ${width}: ${m.text()}`))
      page.on('pageerror', (e) => noise.push(`${path} ${width}: ${e.message}`))
      const file = `${OUT}/${name}-${width}${theme === 'dark' ? '-dark' : ''}`
      await page.goto(BASE + path, { waitUntil: 'networkidle' })
      await page.waitForTimeout(1500)
      const inPanes = ['demo', 'reader'].includes(name) // these scroll inside their own panes
      if (inPanes || process.env.FOLDS !== '0') await page.screenshot({ path: `${file}-fold.jpg`, quality: 85 })
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
          scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 60))
        }
        scrollTo(0, 0)
      })
      await page.waitForTimeout(300)
      if (!inPanes) await page.screenshot({ path: `${file}.jpg`, quality: 85, fullPage: true })
      if (name === 'demo') {
        await page.getByRole('button', { name: 'What is the probation period?' }).click()
        await page.getByText('Copy answer').waitFor({ timeout: 60_000 })
        if (width === 390) {
          await page.waitForTimeout(500)
          await page.screenshot({ path: `${file}-answer.jpg`, quality: 85 })
          await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
        }
        await page.locator('.hl[data-drawn="true"]').waitFor()
        await page.waitForTimeout(800)
        await page.screenshot({ path: `${file}-highlight.jpg`, quality: 85 })
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth) - width // not innerWidth: a phone's grows with the page
      if (wide > 0) noise.push(`${path} ${width}: ${wide}px wider than the screen`)
      await page.close()
    }
    await ctx.close()
  }
await browser.close()
console.log(noise.length ? noise.join('\n') : 'no errors, no overflow')
