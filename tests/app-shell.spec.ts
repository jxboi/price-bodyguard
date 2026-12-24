import { expect, test } from '@playwright/test'

test('loads with no console errors', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`)
  })

  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()
  await page.waitForLoadState('networkidle')

  expect(problems).toEqual([])
})

test('has no sideways scroll', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()

  const { content, screen } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    screen: window.screen.width,
  }))
  expect(content).toBe(screen)
})
