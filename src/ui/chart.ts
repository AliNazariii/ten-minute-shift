import type { Sample, Scenario } from '../engine/index.ts'
import { escape, technical, time } from './html.ts'

export const metrics = {
  ratio: { title: 'عملیات مطابق هدف', unit: '%', cap: 100, key: 'ratio' },
  backlog: { title: 'کارهای منتظر', unit: 'کار', cap: 0, key: 'backlog' },
  latency: { title: 'زمان پاسخ برآوردی', unit: 'ms', cap: 0, key: 'latency' },
  lag: { title: 'سن دادهٔ خوانده‌شده', unit: 's', cap: 0, key: 'servedLag' },
  destinationLatency: { title: 'زمان پاسخ مسیر دوم', unit: 'ms', cap: 0, key: 'destinationLatency' },
  destinationRatio: { title: 'نتیجهٔ کاربران قبلی مقصد', unit: '%', cap: 100, key: 'destinationRatio' },
  attempts: { title: 'تلاش‌های زیرساخت', unit: 'تلاش', cap: 0, key: 'attempts' },
} as const

export type Metric = keyof typeof metrics

const W = 700
const H = 156
const inset = 5

export function metricValue(sample: Sample, metric: Metric) {
  const value = sample[metrics[metric].key]
  return metrics[metric].unit === '%' ? value * 100 : value
}

export function chart({
  primary, alternative, metric, cursor, target, duration, fork,
}: {
  primary: Sample[]
  alternative?: Sample[]
  metric: Metric
  cursor?: number
  target: number
  duration: number
  fork?: number
}) {
  const info = metrics[metric]
  const end = Math.max(0, primary.at(-1)?.t ?? 0, alternative?.at(-1)?.t ?? 0)
  const domain = alternative || fork !== undefined ? Math.max(1, end) : Math.max(end, Math.min(duration, 30))
  const max = info.cap || Math.max(1, ...primary.map(sample => metricValue(sample, metric)), ...(alternative ?? []).map(sample => metricValue(sample, metric)))
  const x = (t: number) => inset + (W - 2 * inset) * t / domain
  const y = (value: number) => H - inset - (H - 2 * inset) * value / max
  const path = (samples: Sample[]) => samples.map((sample, index) =>
    `${index ? 'L' : 'M'}${x(sample.t).toFixed(2)} ${y(metricValue(sample, metric)).toFixed(2)}`,
  ).join(' ')
  const effectiveCursor = Math.max(0, Math.min(end, cursor ?? end))
  const cursorSample = (samples: Sample[]) => samples.findLast(sample => sample.t <= effectiveCursor)
  const primaryPoint = cursorSample(primary)
  const altPoint = alternative && cursorSample(alternative)
  const point = (sample: Sample | undefined, css: string) => sample
    ? `<circle cx="${x(sample.t)}" cy="${y(metricValue(sample, metric))}" r="4" class="${css}" vector-effect="non-scaling-stroke"/>`
    : ''
  const ticks = Array.from({ length: 5 }, (_, index) => Math.round(domain * index / 4))
  const rowSample = Array.from(new Set([...ticks, effectiveCursor, end])).sort((a, b) => a - b)

  return `
    <figure class="chart" dir="ltr" data-domain="${domain}">
      <div class="chart-body">
        <div class="y-axis mono" aria-hidden="true"><span>${Math.round(max)}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
        <div class="graph" data-graph>
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="var(--accent)" stop-opacity=".22"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
            ${[0, 0.25, .5, .75, 1].map(fraction => `<path class="grid-line" d="M0 ${y(max * fraction)}H${W}"/>`).join('')}
            ${info.unit === '%' ? `<path class="goal-line" d="M0 ${y(target * 100)}H${W}"/>` : ''}
            ${primary.length > 1 && !alternative ? `<path fill="url(#chart-fill)" d="${path(primary)}L${x(primary.at(-1)!.t)} ${H}L${x(primary[0].t)} ${H}Z"/>` : ''}
            ${fork === undefined ? '' : `<path class="fork-line" d="M${x(fork)} 0V${H}"/>`}
            <path class="main-line" d="${path(primary)}"/>
            ${alternative ? `<path class="alternative-line" d="${path(alternative)}"/>` : ''}
            <path class="cursor-line" d="M${x(effectiveCursor)} 0V${H}"/>
            ${point(primaryPoint, 'main-point')}${point(altPoint, 'alternative-point')}
          </svg>
        </div>
        <div class="x-axis mono" aria-hidden="true">${ticks.map(tick => `<span>${time(tick)}</span>`).join('')}</div>
      </div>
      <figcaption dir="rtl" class="chart-caption">
        <label class="scrubber">زمان نمونه <input id="chart-cursor" type="range" min="0" max="${end}" value="${effectiveCursor}" aria-valuetext="${time(effectiveCursor)}" ${end === 0 ? 'disabled' : ''}></label>
        <span class="chart-readout">${technical(effectiveCursor, 's')} <span aria-hidden="true">·</span> ${primaryPoint ? technical(metricValue(primaryPoint, metric), info.unit) : '—'} ${altPoint ? `<span class="alt-value">${technical(metricValue(altPoint, metric), info.unit)}</span>` : ''}</span>
      </figcaption>
      <details class="chart-table" dir="rtl" id="chart-table">
        <summary>جدول نمونه‌های نمودار</summary>
        <table>
          <thead><tr><th scope="col">زمان</th><th scope="col">${escape(info.title)}${alternative ? ' · اصلی' : ''}</th>${alternative ? '<th scope="col">شاخهٔ جایگزین</th>' : ''}</tr></thead>
          <tbody>${rowSample.map(tick => {
            const a = primary.find(sample => sample.t === tick)
            const b = alternative?.find(sample => sample.t === tick)
            return `<tr><th scope="row"><bdi dir="ltr" class="mono">${time(tick)}</bdi></th><td>${a ? technical(metricValue(a, metric), info.unit) : '—'}</td>${alternative ? `<td>${b ? technical(metricValue(b, metric), info.unit) : '—'}</td>` : ''}</tr>`
          }).join('')}</tbody>
        </table>
      </details>
    </figure>`
}

export function metricButtons(active: Metric, scenario: Scenario) {
  const showDestination = (scenario.healthy.destinationLoad ?? 0) > 0 || (scenario.fault?.destinationLoad ?? 0) > 0
  return Object.entries(metrics).filter(([key]) => showDestination || !key.startsWith('destination')).map(([key, metric]) =>
    `<button type="button" class="metric" data-metric="${key}" id="metric-${key}" aria-pressed="${active === key}">${escape(metric.title)}</button>`,
  ).join('')
}
