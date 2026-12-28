// Record the demo flow as timed JPEG frames, then assemble an animated GIF with scripts/frames_to_gif.py.
// Usage: node scripts/demo-gif.mjs [framesDir]   (BASE_URL defaults to the Vite dev server)
import { chromium } from '@playwright/test'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const DIR = resolve(process.argv[2] ?? 'demo-frames')
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })

const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
page.on('pageerror', (e) => console.error('pageerror:', e.message))
await page.goto(BASE)
await page.getByRole('button', { name: 'Combien de jours de congé par an ?' }).waitFor()

const frames = []
let recording = true
const recorder = (async () => {
  while (recording) {
    const t = Date.now()
    frames.push({ t, buf: await page.screenshot({ type: 'jpeg', quality: 80 }) })
    const wait = 160 - (Date.now() - t)
    if (wait > 0) await page.waitForTimeout(wait)
  }
})()
const pause = (ms) => page.waitForTimeout(ms)
const box = page.getByLabel('Your question')

async function ask(q) {
  const answered = await page.getByText('Copy answer').count()
  await box.click()
  await box.pressSequentially(q, { delay: 28 })
  await pause(300)
  await box.press('Enter')
  await page.getByText('Copy answer').nth(answered).waitFor({ timeout: 60_000 }) // this answer, not a previous one
}

try {
  await pause(1500)
  await ask('Combien de jours de congé par an ?')
  await pause(1500)
  await page.getByRole('button', { name: /^Source 1:/ }).last().click()
  await page.getByTestId('highlight').first().waitFor()
  await pause(2500)
  await ask('What is the refund policy?')
  await pause(1000)
  await page.getByRole('button', { name: /^Source 1:/ }).last().click()
  await page.getByText(/highlighted passage on page 4/).waitFor()
  await pause(2500)
  await ask('Quel est le salaire du directeur ?')
  await pause(1500)
  await page.getByText('You could ask instead').hover()
  await page.mouse.wheel(0, 2000) // the whole refusal
  await pause(2500)
} catch (err) {
  await page.screenshot({ path: `${DIR}/../demo-gif-failure.png` })
  throw err
} finally {
  recording = false
  await recorder
}
await browser.close()

frames.forEach((f, i) => writeFileSync(`${DIR}/${String(i).padStart(4, '0')}_${f.t}.jpg`, f.buf))
console.log(`${frames.length} frames over ${((frames.at(-1).t - frames[0].t) / 1000).toFixed(1)} s in ${DIR}`)
