// The link preview image, a picture of the home page.  Usage: node scripts/og.mjs  (BASE_URL defaults to a local production server)
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.goto(process.env.BASE_URL ?? 'http://127.0.0.1:10010', { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.addStyleTag({ content: '.site-nav, .site-header .btn { display: none !important }' })
await page.screenshot({ path: 'public/og.png' })
await browser.close()
