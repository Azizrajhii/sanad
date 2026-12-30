import { expect, test } from '@playwright/test'

test('visitor asks a suggested question, gets a cited answer and sees the highlighted page', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/demo')
  await expect(page.getByRole('heading', { name: 'Ask the documents' })).toBeVisible()
  const chips = page.getByRole('button', { name: /Combien de jours de congé|refund policy|préavis|heures du support|probation|salaire du directeur/ })
  await expect(chips).toHaveCount(6)

  await page.getByRole('button', { name: 'Combien de jours de congé par an ?' }).click()
  const sourceCard = page.getByRole('button', { name: /Règlement intérieur.*Page \d/ }).first()
  await expect(sourceCard).toBeVisible()
  await expect(page.getByText('Copy answer')).toBeVisible()

  // citation pill inside the answer opens the viewer at the cited page with a highlight
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByTestId('highlight').first()).toBeInViewport()
  await expect(page.locator('[data-page] canvas').first()).toBeVisible()

  expect(errors).toEqual([])
})

test('switching from a long to a shorter document keeps the viewer working', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the document select sits beside the chat on desktop')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/demo')
  const shown = page.getByLabel('Document shown')
  await shown.selectOption({ label: 'Règlement intérieur — Nova Systems SARL' })
  await expect(page.locator('[data-page="1"] canvas')).toBeVisible()
  await page.getByTestId('pdf-scroller').hover()
  await page.mouse.wheel(0, 20000) // a real gesture, so the viewer stops re-centering on the citation
  await expect(page.locator('[data-page="9"] canvas')).toBeVisible()
  await shown.selectOption({ label: 'FAQ Clients — NovaDesk by Nova Systems' })
  await expect(page.getByText('Page 1 of 5')).toBeVisible()
  await expect(page.locator('[data-page="1"] canvas')).toBeVisible()

  // a citation into a third document lands on the cited page, highlight on screen
  await page.getByRole('button', { name: 'What is the probation period?' }).click()
  await page.getByRole('button', { name: /^Source \d+:/ }).first().click()
  await expect(page.getByText(/highlighted passage on page 2/)).toBeVisible()
  await expect(page.getByTestId('highlight').first()).toBeInViewport()
  expect(errors).toEqual([])
})

test('unanswerable question is refused honestly', async ({ page }) => {
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Quel est le salaire du directeur ?' }).click()
  await expect(page.getByText(/no answer invented/)).toBeVisible()
})
