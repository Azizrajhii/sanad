// UI behaviour that needs no answer from the model: ?state=… shows recorded real answers (dev server only).
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const recorded = JSON.parse(readFileSync(new URL('../src/review/fixtures.json', import.meta.url), 'utf8'))

// BASE_URL points at a production build, which has no ?state=… switches
const production = !!process.env.BASE_URL
const NO_SWITCHES = 'needs the ?state=… switches of the dev server'

/** Replaces the chat endpoint with a stream that the test feeds through send(). */
const controlChat = (page: Page) =>
  page.addInitScript(() => {
    const real = window.fetch
    const w = window as any
    window.fetch = (url, init) =>
      String(url).includes('/api/chat')
        ? Promise.resolve(new Response(new ReadableStream({ start: (c) => (w.chat = c) }), { headers: { 'content-type': 'text/event-stream' } }))
        : real(url, init)
  })
/** Sends events in one piece; the final event also ends the stream. Resolves after the next paint. */
const send = async (page: Page, ...events: { type: string; [k: string]: unknown }[]) => {
  await page.waitForFunction(() => (window as any).chat)
  await page.evaluate(async (events) => {
    const w = window as any
    w.chat.enqueue(new TextEncoder().encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')))
    if (events.at(-1)!.type !== 'token') w.chat = w.chat.close()
    await new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 20))
  }, events)
}

test('theme is light whatever the OS prefers, and the choice is remembered', async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/demo')
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  const menu = page.getByRole('button', { name: 'Menu' })
  if (isMobile) await menu.click()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => ((window as any).darkBeforeApp = document.documentElement.classList.contains('dark'))))
  await page.reload()
  expect(await page.evaluate(() => (window as any).darkBeforeApp)).toBe(true) // set before first paint: no flash
  if (isMobile) await menu.click()
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})

test('empty state starts at its top and no link points to "#"', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByRole('heading', { name: 'Ask the documents' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Combien de jours de congé par an ?' })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('a[href="#"], a[href=""]')).toHaveCount(0)
})

test('a production build ignores the ?state=… review switches', async ({ page }) => {
  test.skip(!production, 'the dev server keeps the switches')
  await page.goto('/demo?state=refusal&theme=dark')
  await expect(page.getByRole('heading', { name: 'Ask the documents' })).toBeVisible()
  await expect(page.getByText('Copy answer')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})

test('mobile sheet is a real modal: Esc and Back close it and focus returns to the citation', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the viewer is a sheet below 1024px only')
  test.skip(production, NO_SWITCHES)
  await page.goto('/demo?state=answer')
  const pill = page.getByRole('button', { name: /^Source \d+:/ }).first()
  const sheet = page.getByRole('dialog', { name: 'Document viewer' })
  for (const leave of [() => page.keyboard.press('Escape'), () => page.goBack()]) {
    await pill.click()
    await expect(page.getByTestId('highlight').first()).toBeInViewport()
    await expect(sheet).toBeFocused()
    await leave()
    await expect(sheet).toHaveCount(0)
    await expect(pill).toBeFocused()
  }
  await expect(page).toHaveURL(/state=answer/)
})

test('the marker is complete at once under reduced motion, and a user gesture stops re-centring', async ({ page, isMobile }) => {
  test.skip(isMobile, 'resizing the side panel is a desktop case')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  test.skip(production, NO_SWITCHES)
  await page.goto('/demo?state=answer')
  await page.evaluate(() => {
    new MutationObserver(() => {
      const line = document.querySelector('.hl-line')
      if (line) (window as any).firstClip ??= getComputedStyle(line).clipPath
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByTestId('highlight').first()).toBeInViewport()
  expect(await page.evaluate(() => (window as any).firstClip)).not.toContain('100%')

  const scroller = page.getByTestId('pdf-scroller')
  await page.setViewportSize({ width: 1200, height: 800 }) // layout change: stays on the passage
  await expect(page.getByTestId('highlight').first()).toBeInViewport()
  await scroller.hover()
  await page.mouse.wheel(0, 20000)
  await expect(page.getByText('Page 9 of 9')).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByTestId('highlight').first()).not.toBeInViewport()
})

test('the skip link moves focus to the field without scrolling the app away', async ({ page }) => {
  for (const url of ['/demo', '/demo?state=thread']) {
    await page.goto(url)
    await expect(page.getByRole('button', { name: 'Try your own PDF' })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to the question field' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Your question')).toBeFocused()
    await expect(page.locator('.wordmark')).toBeInViewport({ ratio: 1 })
    // nothing outside the inner scrollers moved, and nothing outside them can
    const moved = await page.evaluate(() => {
      const root = document.documentElement
      const outer = [root, document.body, document.getElementById('root')!, document.querySelector('.app-frame')!, document.querySelector('main')!]
      return [root.scrollHeight - innerHeight, ...outer.map((e) => e.scrollTop)]
    })
    expect(moved).toEqual([0, 0, 0, 0, 0, 0])
  }
})

test('the marker waits for the cited page to be painted', async ({ page }) => {
  test.skip(production, NO_SWITCHES)
  await page.goto('/demo?state=answer')
  await page.evaluate(() => {
    const seen = ((window as any).seen = [] as string[])
    new MutationObserver((ms) =>
      ms.forEach((m) => {
        const hl = m.target as HTMLElement
        if (hl.dataset.drawn !== 'true') return
        const canvas = hl.parentElement!.querySelector('canvas')
        seen.push(canvas && canvas.style.visibility !== 'hidden' && canvas.width > 0 ? 'painted' : 'blank')
      }),
    ).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-drawn'] })
  })
  const pill = page.getByRole('button', { name: /^Source \d+:/ }).first()
  await pill.click()
  await expect.poll(() => page.evaluate(() => (window as any).seen)).toEqual(['painted'])
})

const LONG_WORD = 'anticonstitutionnellements' // 26 letters
const MOCKED = [
  '**Le contrat peut être résilié à tout moment avec un préavis de 60 jours notifié par lettre recommandée [1].**',
  '**Le client [2] doit prévenir le prestataire avant la fin du mois [1, 3].** Puis **le remboursement**[4] et **la clôture du dossier** [6].',
  `- ${LONG_WORD} [1][2][3][4][6][1].`,
  `- ${LONG_WORD} [1] [2] [3] [4] [6] [1].`,
  '- **Délai de préavis [1]** : 60 jours **[2]**.',
].join('\n')

test('citations inside bold and long runs of citations never break or widen the answer', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void ((window as any).copied = t) } }))
  await page.route('**/api/chat', (r) => r.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify({ ...recorded.refund.done, type: 'done', answer: MOCKED })}\n\n` }))
  await page.goto('/demo')
  await page.getByLabel('Your question').fill('Quel préavis ?')
  await page.keyboard.press('Enter')

  const answer = page.locator('.answer-body')
  const pills = answer.getByRole('button', { name: /^Source \d+:/ })
  await expect(pills).toHaveCount(20)
  await expect(answer).not.toContainText('*')
  await expect(answer.locator('strong')).toHaveText([/^Le contrat peut .* recommandée 1\.$/, /^Le client 2 .* du mois 13\.$/, 'le remboursement', 'la clôture du dossier', 'Délai de préavis 1'])

  for (const width of [390, 320, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    const { wider, apart } = await answer.evaluate((el) => {
      const scroller = el.closest('.overflow-y-auto')!
      const apart = [...el.querySelectorAll('.cite')].filter((pill) => {
        // the last visible character before the pill, unless that is another pill
        const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let prev: Text | null = null
        while (texts.nextNode() && !pill.contains(texts.currentNode)) if (texts.currentNode.nodeValue!.trim()) prev = texts.currentNode as Text
        if (!prev || prev.parentElement!.closest('.cite') || prev.parentElement!.closest('p, li') !== pill.closest('p, li')) return false
        const range = document.createRange()
        const end = prev.nodeValue!.trimEnd().length
        range.setStart(prev, end - 1)
        range.setEnd(prev, end)
        const a = range.getBoundingClientRect()
        const b = pill.getBoundingClientRect()
        return Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) > 10
      })
      return { wider: scroller.scrollWidth - scroller.clientWidth, apart: apart.length }
    })
    expect({ width, wider, apart }).toEqual({ width, wider: 0, apart: 0 })
  }

  await page.getByRole('button', { name: 'Copy', exact: false }).first().click()
  expect(await page.evaluate(() => (window as any).copied)).toContain(MOCKED)
  await pills.first().click()
  await expect(page.getByTestId('highlight').first()).toBeInViewport()
})

test('widening to desktop with the sheet open leaves no dead Back press', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the viewer is a sheet below 1024px only')
  test.skip(production, NO_SWITCHES)
  await page.goto('/demo?state=empty')
  await page.goto('/demo?state=answer')
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByRole('dialog', { name: 'Document viewer' })).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.getByRole('dialog', { name: 'Document viewer' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => history.state?.sheet)).toBeUndefined()
  await page.goBack()
  await expect(page).toHaveURL(/state=empty/)
})

test('every example question is visible above the field on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone first screen')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/demo')
  await page.evaluate(() => document.fonts.ready)
  // the visible text, not the link's taller touch area
  const derja = await page.locator('.derja-try').evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getBoundingClientRect().bottom
  })
  expect(derja).toBeLessThanOrEqual((await page.locator('.composer').boundingBox())!.y)
})

test('bold that is still open while the answer streams is shown as bold, not as asterisks', async ({ page }) => {
  await controlChat(page)
  await page.goto('/demo')
  await page.getByLabel('Your question').fill('Quel préavis ?')
  await page.keyboard.press('Enter')
  const answer = page.locator('.answer-body')
  for (const [text, bold] of [['- Le délai **', 0], ['de 60 jours', 1], [' [1', 1], [']', 1], ['*', 1], ['* suffit', 1]] as const) {
    await send(page, { type: 'token', text })
    await expect(answer.locator('strong')).toHaveCount(bold)
    await expect(answer).not.toContainText('*')
  }
  await expect(answer.locator('strong .cite-ph')).toHaveText('1')
  await expect(answer).toHaveText('Le délai de 60 jours 1 suffit')
})

/** Newest question and first answer line (or status, refusal, error), in px from the top of the chat; `height` is its visible height. */
const newestTurn = (page: Page) =>
  page.evaluate(() => {
    const turn = [...document.querySelectorAll('.turn')].at(-1)!
    const scroller = turn.closest('.overflow-y-auto')!
    const top = scroller.getBoundingClientRect().top
    const first = turn.querySelector('.refusal p, .answer-body > *, .answer-error p, .answer-pending-status')!
    const line = document.createRange()
    line.selectNodeContents(first)
    const { top: lineTop, bottom: lineBottom } = line.getClientRects()[0]
    return { question: Math.round(turn.querySelector('.turn-ask')!.getBoundingClientRect().top - top), line: Math.round(lineTop - top), lineBottom: lineBottom - top, height: scroller.clientHeight, scrollTop: scroller.scrollTop }
  })
const expectStartVisible = async (page: Page, what: string) => {
  const at = await newestTurn(page)
  expect(at.question, `${what}: question`).toBeGreaterThanOrEqual(0)
  expect(at.lineBottom, `${what}: first line`).toBeLessThanOrEqual(at.height)
  return at
}
const askQuestion = async (page: Page, question: string) => {
  await page.getByLabel('Your question').fill(question)
  await page.keyboard.press('Enter')
  await expect(page.locator('.turn-q').last()).toHaveText(question)
}
const pieces = (text: string) => text.match(/[^]{1,60}/g)!.map((text) => ({ type: 'token', text }))
const { conge, preavis, refund, refusal } = recorded
const long = { ...refund.done, answer: [1, 2, 3].map(() => refund.done.answer).join('\n\n') }
const ANSWERS = { short: conge.done, medium: preavis.done, long }

for (const [width, height] of [[1440, 900], [1440, 1080], [390, 844]]) {
  test(`the newest question and the start of its answer stay visible at ${width}x${height}`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 1024)
    await page.setViewportSize({ width, height })
    await controlChat(page)
    for (const [name, done] of Object.entries(ANSWERS))
      for (const streamed of [false, true]) {
        await page.goto('/demo')
        for (const turn of ['first', 'second']) {
          const what = `${name}, ${streamed ? 'streamed' : 'at once'}, ${turn} question`
          await askQuestion(page, `${turn} ?`)
          await expectStartVisible(page, `${what}, waiting`)
          if (streamed)
            for (const piece of pieces(done.answer)) {
              await send(page, piece)
              await expectStartVisible(page, `${what}, streaming`)
            }
          await send(page, { ...done, type: 'done' })
          await expect(page.getByText('Copy answer')).toHaveCount(turn === 'first' ? 1 : 2)
          await expectStartVisible(page, what)
        }
      }
  })
}

test('following an answer stops when the reader scrolls away and never moves backwards', async ({ page }) => {
  await controlChat(page)
  await page.goto('/demo')
  await expect(page.locator('.question-card').first()).toBeVisible()
  await askQuestion(page, 'first ?')
  await send(page, { ...long, type: 'done' })
  await askQuestion(page, 'second ?')
  const scrollTo = (top: number) => page.locator('.thread').evaluate((el, top) => (el.closest('.overflow-y-auto')!.scrollTop = top), top)

  // it follows: the question rises to the top, then stays there while the rest of the answer arrives
  const start = (await newestTurn(page)).question
  const seen: number[] = []
  for (const piece of pieces(long.answer)) {
    await send(page, piece)
    seen.push((await newestTurn(page)).question)
  }
  expect(start).toBeGreaterThan(100)
  expect(seen).toEqual([...seen].sort((a, b) => b - a))
  expect(seen.at(-1)).toBe(24)

  // the reader goes to the end: nothing pulls them back to the question
  await scrollTo(1e6)
  const end = (await newestTurn(page)).scrollTop
  await send(page, { type: 'token', text: ' Suite.' })
  expect((await newestTurn(page)).scrollTop).toBeGreaterThanOrEqual(end)

  // the reader goes back to the first answer: they stay there, also when the sources arrive
  await scrollTo(40)
  await send(page, { type: 'token', text: ' Fin.' })
  await send(page, { ...long, type: 'done' })
  expect((await newestTurn(page)).scrollTop).toBe(40)
})

test('an error, its retry and a refusal are visible with their question', async ({ page }) => {
  await controlChat(page)
  await page.goto('/demo')
  await askQuestion(page, 'first ?')
  await send(page, { ...long, type: 'done' })
  await askQuestion(page, 'second ?')
  await send(page, { type: 'error', code: 'unavailable', message: '' })
  await expectStartVisible(page, 'error')
  await expect(page.getByRole('button', { name: 'Retry this question' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Retry this question' }).click()
  await expect(page.locator('.answer-pending')).toBeVisible()
  await expectStartVisible(page, 'retry')
  await send(page, { ...refusal.done, type: 'done' })
  await expect(page.getByText('no answer invented')).toBeVisible()
  await expectStartVisible(page, 'refusal')
})
