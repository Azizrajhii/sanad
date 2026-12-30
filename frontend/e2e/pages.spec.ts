// The site around the demo: every page by address and by link, and what each page promises.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const proof = json('../src/data/proof.json')
const production = !!process.env.BASE_URL // titles in the HTML and the 404 status exist only in the built site
const HANDBOOK = '/documents/employee-handbook-nova-en'
const PROBATION = 'What is the probation period?'
const PAGES = [
  ['/', 'Sanad: answers from your documents, with the page', /Ask your company documents/],
  ['/demo', 'Live demo: ask four company PDFs, Sanad', 'Sanad live demo'],
  ['/documents', 'The demo documents, Sanad', 'The four documents Sanad reads'],
  [HANDBOOK, 'Employee Handbook — Nova Systems, Sanad', 'Employee Handbook — Nova Systems'],
  ['/how-it-works', 'How Sanad finds and cites an answer', /Why you can check/],
  ['/evaluation', '35 test questions and their results, Sanad', /35 questions/],
] as const

const watch = (page: Page) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}
// against the fixed width: under phone emulation innerWidth grows with the page and hides the overflow
const wider = async (page: Page) => (await page.evaluate(() => document.documentElement.scrollWidth)) - page.viewportSize()!.width

test.describe('navigation', () => {
  for (const [path, title, heading] of PAGES)
    test(`${path} opens by its address`, async ({ page }) => {
      const errors = watch(page)
      await page.goto(path)
      await expect(page).toHaveTitle(title)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeAttached()
      await page.waitForLoadState('networkidle')
      expect(await page.locator('meta[name="description"]').getAttribute('content')).toMatch(/.{30}/)
      expect(await wider(page)).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
    })

  test('every page is one click away, Back returns, and the chat is still there', async ({ page, isMobile }) => {
    const errors = watch(page)
    const nav = async (name: string) => {
      if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
      await page.getByRole('navigation', { name: isMobile ? 'Menu' : 'Main' }).getByRole('link', { name, exact: true }).click()
    }
    await page.goto('/')
    await nav('Live demo')
    await expect(page).toHaveTitle(PAGES[1][1])
    await page.getByRole('button', { name: PROBATION }).click()
    await expect(page.getByText('Copy answer')).toBeVisible()
    await nav('Documents')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The four documents Sanad reads')
    await nav('How it works')
    await expect(page).toHaveTitle(PAGES[4][1])
    await nav('Evaluation')
    await expect(page).toHaveTitle(PAGES[5][1])
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await page.goBack()
    await expect(page).toHaveURL(/how-it-works$/)
    await nav('Live demo')
    await expect(page.locator('.turn-q')).toHaveText(PROBATION)
    await expect(page.getByText('Copy answer')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('an unknown address and an unknown document say so', async ({ page }) => {
    const response = await page.goto('/nope')
    if (production) expect(response!.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page doesn’t exist')
    await page.goto('/documents/nope')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This document isn’t in the library')
    await expect(page.locator('main li a')).toHaveCount(4)
  })
})

test('text at 200 % on a phone-width screen: nothing scrolls sideways and every control is on screen', async ({ browser, baseURL, isMobile }) => {
  test.skip(isMobile, 'opens its own 390px window, without phone emulation')
  const page = await (await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })).newPage()
  const check = async (what: string) => {
    const out = await page.evaluate(() => {
      const wide = document.documentElement.scrollWidth
      const cut = [...document.querySelectorAll('a, button, input, select, textarea, summary')]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.skip, .react-pdf__Page'))
        .map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, box: e.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 1 && (box.right > 390.5 || box.left < -0.5))
        .map(({ name, box }) => `${name}: ${Math.round(box.left)} to ${Math.round(box.right)}`)
      return { wide, cut }
    })
    expect(out.wide, `${what}: page width`).toBeLessThanOrEqual(390)
    expect(out.cut, `${what}: controls off screen`).toEqual([])
  }
  const open = async (path: string) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  }
  for (const [path] of [...PAGES, ['/nope']]) {
    await open(path)
    await check(path)
  }
  await open('/evaluation')
  await page.getByText('Show as a table').click()
  await check('/evaluation, table open')

  await open(HANDBOOK)
  await page.getByRole('button', { name: 'Find', exact: true }).click()
  await check('reader, search open')
  await page.getByLabel('Find in this document').fill('probation')
  await expect(page.locator('.find-count')).toHaveText(/\d+\/\d+/)
  await check('reader, search results')
  await page.getByRole('button', { name: 'Close search' }).click()
  await expect(page.getByRole('button', { name: 'Find', exact: true })).toBeFocused()

  await open('/demo')
  await page.getByRole('button', { name: PROBATION }).click()
  await expect(page.getByText('Copy answer')).toBeVisible()
  await check('/demo, answer')
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByTestId('highlight').first()).toBeAttached()
  await check('/demo, viewer sheet')
  await page.getByRole('button', { name: 'Close viewer' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: 'New chat' }).click()
  await expect(page.getByRole('heading', { name: 'Ask the documents' })).toBeVisible()
})

test.describe('landing', () => {
  test('the first screen has the promise, the button and the cited passage, without pdf.js', async ({ page, isMobile }) => {
    const requests: string[] = []
    page.on('request', (r) => requests.push(r.url()))
    await page.goto('/')
    await expect(page.locator('.hero').getByRole('link', { name: 'Try the live demo' })).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.hero').getByText('Demo — fictional company Nova Systems').filter({ visible: true })).toBeInViewport({ ratio: 1 })
    if (isMobile) {
      const passage = await page.getByTestId('hero-visual').locator('.mark').first().boundingBox()
      expect(passage!.y + passage!.height).toBeLessThanOrEqual(844)
    }
    await page.waitForLoadState('networkidle')
    expect(requests.filter((u) => /pdf(js|\.worker|viewer)|\/api\//i.test(u))).toEqual([])
  })

  test('the hero is finished at once under reduced motion, and a resize never replays it', async ({ page, isMobile }) => {
    const animations = () => page.getByTestId('hero-visual').evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)
    if (!isMobile) {
      await page.goto('/')
      await expect(page.getByTestId('hero-visual')).toHaveAttribute('data-play', 'done')
      await page.setViewportSize({ width: 900, height: 900 })
      await page.setViewportSize({ width: 1440, height: 900 })
      expect(await animations()).toBe(0)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const clips = await page.getByTestId('hero-visual').locator('.mark').first().evaluate((el) => [el, ...el.querySelectorAll('*')].map((e) => getComputedStyle(e).clipPath))
    expect(clips.join()).not.toContain('100%')
  })
})

test.describe('demo', () => {
  test('a new answer opens its first source by itself on desktop only', async ({ page, isMobile }) => {
    await page.goto('/demo')
    await page.getByRole('button', { name: PROBATION }).click()
    await expect(page.getByText('Copy answer')).toBeVisible()
    if (isMobile) {
      await page.waitForTimeout(800)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'See the source: page 2' })).toBeVisible()
      return
    }
    await expect(page.locator('.hl[data-drawn="true"]').first()).toBeInViewport()
    await expect(page.getByText('Page 2 of 5')).toBeVisible()
  })

  test('the still page is there before pdf.js is asked for', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the PDF is behind a button on phones')
    const viewer: string[] = []
    page.on('request', (r) => /pdf\.worker|PdfViewer/.test(r.url()) && viewer.push(r.url()))
    await page.goto('/demo')
    await expect(page.getByTestId('pdf-poster')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(viewer).toEqual([])
  })

  test('a link can bring a question, which is not sent', async ({ page }) => {
    let asked = 0
    page.on('request', (r) => r.url().includes('/api/chat') && asked++)
    await page.goto('/documents')
    const link = page.locator('.doc-card').last().locator('.doc-about li a').first()
    const question = (await link.textContent())!
    await link.click()
    await expect(page.getByLabel('Your question')).toHaveValue(question)
    await expect(page.getByText('Sanad searches all 4 documents, not only this one.')).toBeVisible()
    await page.waitForTimeout(500)
    expect(asked).toBe(0)
  })

  test('Back closes the sheet and stays on the demo', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the viewer is a sheet below 1024px only')
    await page.goto('/')
    await page.locator('.hero').getByRole('link', { name: 'Try the live demo' }).click()
    await page.getByRole('button', { name: PROBATION }).click()
    await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
    await expect(page.getByTestId('highlight').first()).toBeInViewport()
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/\/demo$/)
    await expect(page.getByText('Copy answer')).toBeVisible()
  })
})

test('library: four documents with their language and page count', async ({ page }) => {
  await page.goto('/documents')
  await expect(page.locator('.doc-card .doc-title .meta')).toHaveText([/French, 9 pages/, /French, 7 pages/, /French and English, 5 pages/, /English, 5 pages/])
  await page.getByRole('link', { name: 'Open the document: Employee Handbook' }).click()
  await expect(page).toHaveURL(new RegExp(HANDBOOK + '$'))
  await expect(page.locator('[data-page="1"] canvas')).toBeVisible()
})

test.describe('reader', () => {
  test('the page list and the link to the demo', async ({ page, isMobile }) => {
    await page.goto(HANDBOOK)
    await expect(page.locator('[data-page="1"] canvas')).toBeVisible()
    if (isMobile) await page.getByRole('button', { name: 'Pages', exact: true }).click()
    await page.getByRole('button', { name: 'Page 4', exact: true }).filter({ visible: true }).click()
    await expect(page.locator('[data-page="4"]')).toBeInViewport()
    await expect(page.locator('.reader-page')).toContainText(isMobile ? '4/5' : 'Page 4 of 5')
    await page.getByRole('link', { name: 'Ask about this document' }).filter({ visible: true }).first().click()
    await expect(page.getByLabel('Your question')).not.toHaveValue('')
  })

  test('find ignores accents, wraps round and says when there is nothing', async ({ page, isMobile }) => {
    await page.goto('/documents')
    await page.getByRole('link', { name: 'Open the document: Règlement intérieur' }).click()
    if (isMobile) await page.getByRole('button', { name: 'Find', exact: true }).click()
    const field = page.getByLabel('Find in this document')
    const count = page.locator('.find-count')
    await field.fill('conge')
    await expect(count).toContainText(isMobile ? /^1\/\d+|\/\d+/ : /\d+ of \d+/)
    await expect(page.getByTestId('find-hit').first()).toBeInViewport()
    const total = Number(/(?:of |\/)(\d+)/.exec(await count.innerText())![1])
    expect(total).toBeGreaterThan(3)
    const at = async () => Number(/^\d+/.exec((await count.innerText()).trim())![0])
    const start = await at()
    await page.getByRole('button', { name: 'Next match' }).click()
    await expect.poll(at).toBe((start % total) + 1)
    for (let i = 1; i < total; i++) await field.press('Enter')
    await expect.poll(at).toBe(start)
    await field.fill('zzzz')
    await expect(count).toHaveText('No match for “zzzz”')
    await expect(page.getByTestId('find-hit')).toHaveCount(0)
  })

  test('a cited passage opens marked', async ({ page }) => {
    await page.goto('/evaluation')
    await page.getByRole('link', { name: 'Open the passage' }).first().click()
    await expect(page).toHaveURL(new RegExp(HANDBOOK))
    await expect(page.locator('.hl[data-drawn="true"]').first()).toBeInViewport()
  })
})

test('evaluation: every question can be read, and the numbers are the recorded ones', async ({ page }) => {
  await page.goto('/evaluation')
  const dots = page.locator('.qview[data-active] .qdot')
  await expect(dots).toHaveCount(35)
  await expect(page.locator('.qview[data-active] input:visible')).toHaveCount(35)
  for (const [state, n] of [['correct', 29], ['partial', 1], ['refused', 5]] as const) await expect(page.locator(`.qview[data-active] .qdot[data-result="${state}"]`)).toHaveCount(n)
  const detail = page.getByTestId('question-detail')
  await expect(detail).toContainText('Question 12')
  await expect(detail).toContainText('Missing: 31 mars')

  const s = proof.summary
  const values = await page.locator('.ledger-value').allInnerTexts()
  expect(values.map((v) => v.replace(/\s/g, ' '))).toEqual([`${s.pageCited}/${s.answerable}`, `${s.factsFound}/${s.factsTotal}`, `${s.refused}/${s.unanswerable}`, `${s.wronglyRefused}/${s.answerable}`, `${s.latency.toFixed(2)} s`])

  const around = () => page.evaluate(() => ['.legend', '.as-table', '.qdetail', '.group-table'].map((q) => Math.round(document.querySelector(q)!.getBoundingClientRect().top + scrollY)))
  const before = await around()
  await page.getByRole('radio', { name: 'Document', exact: true }).check()
  await expect(dots).toHaveCount(35)
  expect(await around()).toEqual(before)

  await page.getByRole('radio', { name: /^Question 1,/ }).filter({ visible: true }).check()
  const title = detail.getByRole('heading')
  await expect(title).toHaveText('Question 1')
  await page.keyboard.press('ArrowRight')
  await expect(title).not.toHaveText('Question 1')
})
