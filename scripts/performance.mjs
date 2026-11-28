import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { serve } from './static-server.mjs'

const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROMIUM_PATH ?? (existsSync(systemChrome) ? systemChrome : undefined)
const { server, url } = await serve()
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const network = { latency: 150, bandwidth: 4_000_000 / 8, cpuSlowdown: 4 }
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const root = url + '/ten-minute-shift/'
const percentile = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1]
const rounded = number => Math.round(number * 10) / 10
const cold = []
const interactions = { evidence: [], metric: [], action: [] }
let browserVersion

try {
  browserVersion = browser.version()
  for (let trial = 0; trial < 5; trial++) {
    const context = await browser.newContext(mobile)
    const page = await context.newPage()
    const client = await context.newCDPSession(page)
    await client.send('Network.enable')
    await client.send('Network.setCacheDisabled', { cacheDisabled: true })
    await client.send('Network.emulateNetworkConditions', {
      offline: false, latency: network.latency, downloadThroughput: network.bandwidth, uploadThroughput: network.bandwidth,
    })
    await client.send('Emulation.setCPUThrottlingRate', { rate: network.cpuSlowdown })
    await page.goto(root, { waitUntil: 'domcontentloaded' })
    await page.locator('#action-resync').waitFor()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    cold.push(await page.evaluate(() => ({
      readyMs: Math.round(performance.getEntriesByName('first-shift-action-ready')[0].startTime),
      transferBytes: performance.getEntriesByType('resource').reduce((bytes, entry) => bytes + entry.transferSize, performance.getEntriesByType('navigation')[0].transferSize),
    })))
    for (const [kind, selectors] of Object.entries({
      evidence: ['#evidence-write-receipt', '#evidence-read-compare', '#evidence-headroom'],
      metric: ['#metric-backlog', '#metric-lag', '#metric-ratio'],
      action: ['#action-route-share', '#action-resync', '#action-rollback-ui'],
    })) {
      for (const selector of selectors) {
        interactions[kind].push(await page.evaluate(async selector => {
          const trigger = document.querySelector(selector)
          const start = performance.now()
          trigger.click()
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          return performance.now() - start
        }, selector))
      }
    }
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}

const output = {
  browserVersion,
  network: { downloadMbit: 4, uploadMbit: 4, latencyMs: network.latency, cpuSlowdown: network.cpuSlowdown },
  cold,
  medianReadyMs: percentile(cold.map(trial => trial.readyMs), .5),
  medianTransferBytes: percentile(cold.map(trial => trial.transferBytes), .5),
  interactionP95Ms: Object.fromEntries(Object.entries(interactions).map(([kind, values]) => [kind, rounded(percentile(values, .95))])),
  interactionCountPerKind: interactions.action.length,
}
mkdirSync('work', { recursive: true })
writeFileSync('work/performance.json', JSON.stringify(output, null, 2) + '\n')
console.log(JSON.stringify(output, null, 2))
