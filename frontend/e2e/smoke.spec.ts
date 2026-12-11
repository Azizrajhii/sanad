import { expect, test } from '@playwright/test'

test('visitor asks a suggested question, gets a cited answer and sees the highlighted page', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sanad' })).toBeVisible()
  const chips = page.getByRole('button', { name: /Combien de jours de congé|refund policy|préavis|heures du support|probation|salaire du directeur/ })
  await expect(chips).toHaveCount(6)

  await page.getByRole('button', { name: 'Combien de jours de congé par an ?' }).click()
  const sourceCard = page.getByRole('button', { name: /Règlement intérieur.*Page \d/ }).first()
  await expect(sourceCard).toBeVisible()
  await expect(page.getByText('Copy answer')).toBeVisible()

  // citation pill inside the answer opens the viewer at the cited page with a highlight
  await page.getByRole('button', { name: /^Source 1:/ }).first().click()
  await expect(page.getByTestId('highlight').first()).toBeVisible()
  await expect(page.locator('[data-page] canvas').first()).toBeVisible()

  expect(errors).toEqual([])
})

test('unanswerable question is refused honestly', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Quel est le salaire du directeur ?' }).click()
  await expect(page.getByText(/no answer invented/)).toBeVisible()
})
