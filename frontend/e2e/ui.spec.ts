// UI behaviour that needs no answer from the model: ?state=… shows recorded real answers.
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
