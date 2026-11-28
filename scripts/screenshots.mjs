import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { serve } from './static-server.mjs'

const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROMIUM_PATH ?? (existsSync(systemChrome) ? systemChrome : undefined)
const { server, url } = await serve()
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const folder = 'work/screenshots'
mkdirSync(folder, { recursive: true })
try {
  for (const [width, height] of [[390, 844], [1440, 950]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500, isMobile: width < 500 })
    const capture = async (state) => {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      await page.screenshot({ path: `${folder}/${width}-${state}.png` })
      const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (excess > 1) throw new Error(`Horizontal overflow at ${width}px during ${state}: ${excess}px`)
    }
    await page.goto(url + '/ten-minute-shift/')
    await page.locator('#action-resync').waitFor()
    await capture('start')
    await page.goto(url + '/ten-minute-shift/#/shift/preview-delay')
    await page.locator('#evidence-queue-rates').click()
    await page.locator('#action-reserve-workers').click()
    for (let i = 0; i < 2; i++) await page.locator('#clock-skip').click()
    await page.locator('#metric-backlog').click()
    await page.locator('.observation').evaluate(el => el.scrollIntoView({ block: 'center' }))
    await capture('active')
    for (let i = 0; i < 2; i++) await page.locator('#clock-skip').click()
    await page.locator('#finish').click()
    await page.locator('#fork-0').click()
    await page.locator('#action-reload-workers').click()
    for (let i = 0; i < 4; i++) await page.locator('#clock-skip').click()
    await page.locator('#finish').click()
    await page.locator('#metric-backlog').click()
    await page.locator('.compare').evaluate(el => el.scrollIntoView({ block: 'center' }))
    await capture('review')
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
