// Record the demo flow as timed JPEG frames, then assemble an animated GIF with scripts/frames_to_gif.py and a video with
// ffmpeg -f concat -i <framesDir>/frames.txt -vf fps=30,format=yuv420p -c:v libx264 -crf 20 -movflags +faststart demo.mp4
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
await page.goto(BASE) // a first visit warms the browser: the recording starts on a fast, complete page
await page.goto(BASE, { waitUntil: 'networkidle' })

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

// A new chat each time: a suggested question as a follow-up goes to the live model and can take much longer.
async function newChat() {
  await page.getByRole('button', { name: 'New chat' }).click()
  await pause(900)
}

async function ask(q) {
  const answered = await page.getByText('Copy answer').count()
  await box.click()
  await box.pressSequentially(q, { delay: 28 })
  await pause(300)
  await box.press('Enter')
  await page.getByText('Copy answer').nth(answered).waitFor({ timeout: 60_000 }) // this answer, not a previous one
}

try {
  await pause(3000)
  await page.locator('.hero').getByRole('link', { name: 'Try the live demo' }).click()
  await page.getByRole('button', { name: 'Combien de jours de congé par an ?' }).waitFor()
  await pause(1200)
  await ask('Combien de jours de congé par an ?')
  await pause(3000) // the first source opens by itself
  await newChat()
  await ask('What is the refund policy?')
  await pause(1000)
  await page.getByRole('button', { name: /^Source 1:/ }).last().click()
  await page.getByText(/highlighted passage on page 4/).waitFor()
  await pause(2500)
  await newChat()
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
// each frame stays until the next one; ffmpeg needs the last file twice
const names = frames.map((f, i) => `file '${String(i).padStart(4, '0')}_${f.t}.jpg'`)
writeFileSync(`${DIR}/frames.txt`, names.map((n, i) => `${n}\nduration ${((frames[i + 1]?.t ?? frames[i].t + 2500) - frames[i].t) / 1000}`).join('\n') + `\n${names.at(-1)}\n`)
console.log(`${frames.length} frames over ${((frames.at(-1).t - frames[0].t) / 1000).toFixed(1)} s in ${DIR}`)
