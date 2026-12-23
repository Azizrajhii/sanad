// UI behaviour that needs no answer from the model: ?state=… shows recorded real answers.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('theme is light whatever the OS prefers, and the choice is remembered', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ baseURL, colorScheme: 'dark' })).newPage()
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => ((window as any).darkBeforeApp = document.documentElement.classList.contains('dark'))))
  await page.reload()
  expect(await page.evaluate(() => (window as any).darkBeforeApp)).toBe(true) // set before first paint: no flash
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})

test('empty state starts at its top and no link points to "#"', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /documents anything/ })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Combien de jours de congé par an ?' })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('a[href="#"], a[href=""]')).toHaveCount(0)
})

test('mobile sheet is a real modal: Esc and Back close it and focus returns to the citation', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the panel is a sheet below 1024px only')
  await page.goto('/?state=answer')
  const pill = page.getByRole('button', { name: /^Source \d+:/ }).first()
  const sheet = page.getByRole('dialog', { name: 'Documents and viewer' })
  for (const leave of [() => page.keyboard.press('Escape'), () => page.goBack()]) {
    await pill.click()
    await expect(page.getByTestId('highlight').first()).toBeInViewport()
    await expect(page.getByRole('tab', { name: 'Viewer' })).toBeFocused()
    await leave()
    await expect(sheet).toHaveCount(0)
    await expect(pill).toBeFocused()
  }
  await expect(page).toHaveURL(/state=answer/)
})

test('the marker is complete at once under reduced motion, and a user gesture stops re-centring', async ({ page, isMobile }) => {
  test.skip(isMobile, 'resizing the side panel is a desktop case')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?state=answer')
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
  for (const url of ['/', '/?state=thread']) {
    await page.goto(url)
    await expect(page.getByRole('button', { name: /Règlement intérieur.*9 pages|^Documents$/ })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to the question field' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Your question')).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Sanad' })).toBeInViewport({ ratio: 1 })
    // nothing outside the inner scrollers moved, and nothing outside them can
    const moved = await page.evaluate(() => {
      const root = document.documentElement
      const outer = [root, document.body, document.getElementById('root')!, document.querySelector('.app')!, document.querySelector('main')!]
      return [root.scrollHeight - innerHeight, ...outer.map((e) => e.scrollTop)]
    })
    expect(moved).toEqual([0, 0, 0, 0, 0, 0])
  }
})

test('the marker waits for the cited page to be painted', async ({ page }) => {
  await page.goto('/?state=answer')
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
  const { refund } = JSON.parse(readFileSync(new URL('../src/review/fixtures.json', import.meta.url), 'utf8'))
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void ((window as any).copied = t) } }))
  await page.route('**/api/chat', (r) => r.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify({ ...refund.done, type: 'done', answer: MOCKED })}\n\n` }))
  await page.goto('/')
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
  test.skip(!isMobile, 'the panel is a sheet below 1024px only')
  await page.goto('/?state=empty')
  await page.goto('/?state=answer')
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByRole('dialog', { name: 'Documents and viewer' })).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.getByRole('dialog', { name: 'Documents and viewer' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => history.state)).toBeNull()
  await page.goBack()
  await expect(page).toHaveURL(/state=empty/)
})

test('every example question is visible above the field on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone first screen')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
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
  await page.addInitScript(() => {
    const real = window.fetch
    window.fetch = (url, init) =>
      String(url).includes('/api/chat')
        ? Promise.resolve(new Response(new ReadableStream({ start: (c) => ((window as any).send = (text: string) => c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: 'token', text })}\n\n`))) }), { headers: { 'content-type': 'text/event-stream' } }))
        : real(url, init)
  })
  await page.goto('/')
  await page.getByLabel('Your question').fill('Quel préavis ?')
  await page.keyboard.press('Enter')
  const answer = page.locator('.answer-body')
  for (const [token, bold] of [['- Le délai **', 0], ['de 60 jours', 1], [' [1', 1], [']', 1], ['*', 1], ['* suffit', 1]] as const) {
    await page.waitForFunction(() => 'send' in window)
    await page.evaluate((t) => (window as any).send(t), token)
    await expect(answer.locator('strong')).toHaveCount(bold)
    await expect(answer).not.toContainText('*')
  }
  await expect(answer.locator('strong .cite-ph')).toHaveText('1')
  await expect(answer).toHaveText('Le délai de 60 jours 1 suffit')
})
