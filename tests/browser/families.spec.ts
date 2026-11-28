import { expect, test } from '@playwright/test'
import { catalog, families, loadScenario } from '../../src/content/catalog.ts'

const selected = Object.keys(families).map(family => catalog.find(item => item.family === family)!)

for (const meta of selected) {
  test(`desk covers ${meta.family} through evidence, action and review`, async ({ page }) => {
    const scenario = await loadScenario(meta.id)
    const evidence = scenario.evidence.find(item => item.id === scenario.acceptance.evidenceId)!
    await page.goto(`/ten-minute-shift/#/shift/${meta.id}`)
    await expect(page.locator('#shift-title')).toHaveText(meta.title)
    await page.locator(`#evidence-${evidence.id}`).click()
    await expect(page.locator(`#detail-${evidence.id}`)).toBeVisible()
    await expect(page.locator(`#detail-${evidence.id} dt`).first()).toContainText(evidence.rows[0].label)
    const [strategy] = scenario.acceptance.strategies
    for (const id of strategy) {
      const button = page.locator(`#action-${id}`)
      for (let wait = 0; wait < 10 && await button.isDisabled(); wait++) {
        await page.locator('#clock-step').click()
      }
      await button.click()
    }
    const skip = page.locator('#clock-skip')
    while (await skip.isEnabled()) await skip.click()
    await page.locator('#finish').click()
    await expect(page.locator('#shift-title')).toHaveText('بازیابی پایدار')
    await expect(page.locator('#review-sources summary')).toBeVisible()
  })
}
