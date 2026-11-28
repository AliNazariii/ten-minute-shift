import { families, services, type Evidence, type ShiftScenario } from '../content/catalog.ts'
import { availability, healthySample, sensorSample, type Run, type Sample } from '../engine/index.ts'
import type { Journal } from '../storage.ts'
import { chart, metricButtons, type Metric } from './chart.ts'
import { escape as e, icon, number, technical, time } from './html.ts'

export function current(run: Run): Sample {
  return run.history.at(-1)!
}

export function evidenceDetail(evidence: Evidence, run: Run) {
  const sample = current(run)
  const sensor = sensorSample(run)
  return `<div class="evidence-detail">
    <p>${e(evidence.text)}</p>
    ${evidence.rows.length ? `<dl>${evidence.rows.map(row => {
      const data = row.from === 'sensor' ? sensor : row.from === 'sample' ? sample : run.vars
      const value = data[row.key as keyof typeof data] as number | undefined
      const percentage = row.key === 'ratio' || row.key === 'destinationRatio'
      return `<div><dt>${e(row.label)}</dt><dd>${technical(value !== undefined && percentage ? value * 100 : value, percentage ? '%' : row.unit)}</dd></div>`
    }).join('')}</dl>` : ''}
    ${evidence.log ? `<div><span class="meta">نمونهٔ آغاز شیفت</span><pre class="mono" lang="en" dir="ltr">${e(evidence.log)}</pre></div>` : ''}
    ${evidence.glossary ? `<p class="glossary"><strong>${e(evidence.glossary.term)}</strong> ${e(evidence.glossary.explanation)}</p>` : ''}
    ${evidence.rows.some(row => row.from === 'sample') ? `<p class="meta">زمان نمونه <bdi class="mono" dir="ltr">${time(sample.t)}</bdi></p>` : ''}
    ${evidence.rows.some(row => row.from === 'sensor') ? `<p class="meta">زمان دادهٔ گردآورنده ${technical(sensor.t, 's')}</p>` : ''}
  </div>`
}

export function desk({
  scenario, run, journal, metric, cursor, speeding, speed, openEvidence, practice = false, branched = false,
}: {
  scenario: ShiftScenario
  run: Run
  journal: Journal
  metric: Metric
  cursor?: number
  speeding: number
  speed: number
  openEvidence?: string
  practice?: boolean
  branched?: boolean
}) {
  const now = current(run)
  const baseline = healthySample(scenario)
  const service = services[scenario.meta.service]
  const stopped = run.t >= scenario.duration
  const remaining = Math.max(0, scenario.slo.stableFor - now.stableFor)
  const state = remaining === 0 ? 'پایدار' : now.stableFor > 0 ? 'در حال بازیابی' : 'اختلال فعال'
  const seen = new Set(journal.notes.filter(note => note.kind === 'evidence').map(note => note.id))
  const reportHint = remaining === 0 ? 'هدف در بازهٔ پایش برقرار مانده. شواهد بازگشت سرویس را مرور کن.' :
    'پیش از اعلام پایان، بازگشت تجربهٔ کاربر را در پنجرهٔ هدف بررسی کن.'
  return `
  <main class="wrap desk" id="main" tabindex="-1">
    <div class="context">
      <div class="breadcrumbs">${icon('board', 17)} <span>میز کشیک</span><span aria-hidden="true">/</span><span>${practice ? 'تمرین آزاد' : e(service.kind)}</span></div>
      <div class="context-tools"><button class="context-jump" data-cmd="jump" data-id="actions-panel">${icon('bolt', 16)} اقدام‌ها</button><span class="saved-label">${branched ? 'شاخهٔ جایگزین' : `${icon('check', 16)} ذخیرهٔ محلی`}</span></div>
    </div>
    ${branched ? '<div class="branch-banner"><p>شاخه از همان لحظه و با همان رویدادهای بیرونی آغاز شده است.</p><button class="button small" data-cmd="switch">بازگشت به اجرای اصلی</button></div>' : ''}
    <section class="brief" aria-labelledby="shift-title">
      <div>
        <p class="eyebrow"><span class="status-dot"></span>${e(service.name)} · ${e(scenario.intro.alert)}</p>
        <h1 id="shift-title" tabindex="-1">${e(scenario.meta.title)}</h1>
        <p class="lead">${e(scenario.intro.user)}</p>
      </div>
      <div class="brief-side">
        <p class="impact-label">${icon('alert', 19)} دامنهٔ اثر</p>
        <p>${e(scenario.intro.scope)}</p>
      </div>
    </section>
    <div class="quick-nav"><button class="button small" data-cmd="jump" data-id="evidence-panel">${icon('search', 18)} شواهد</button><button class="button small" data-cmd="jump" data-id="actions-panel">${icon('bolt', 18)} اقدام‌ها</button></div>
    <div class="desk-grid">
      <div class="desk-main">
        <div class="stat-grid" aria-label="اثر فعلی روی کاربر">
          <div class="stat"><span>عملیات مطابق هدف</span><strong data-testid="slo-value">${technical(now.ratio * 100, '%')}</strong><small>${now.ratioProvisional ? 'برآورد آغاز شیفت' : 'هدف'} · ${technical(scenario.slo.target * 100, '%')}</small></div>
          <div class="stat"><span>زمان پاسخ برآوردی</span><strong>${technical(now.latency, 'ms')}</strong><small>وضعیت سالم · ${technical(baseline.latency, 'ms')}</small></div>
          <div class="stat"><span>کارهای منتظر</span><strong data-testid="backlog-value">${technical(now.backlog)}</strong><small>در حال اجرا · ${technical(now.inFlight)}</small></div>
        </div>
        <section class="panel observation" aria-labelledby="observation-title">
          <div class="panel-head"><div><span class="section-tag">${icon('bars', 17)} تله‌متری</span><h2 id="observation-title">روند تجربهٔ کاربر</h2></div><span class="severity ${remaining === 0 ? 'healthy' : ''}">${icon(remaining === 0 ? 'check' : 'alert', 15)} ${state}</span></div>
          <div class="metrics" aria-label="معیارهای نمودار">${metricButtons(metric, scenario)}</div>
          ${chart({ primary: run.history, metric, cursor, target: metric === 'destinationRatio' ? scenario.slo.destinationTarget ?? scenario.slo.target : scenario.slo.target, duration: scenario.duration })}
          ${metric === 'ratio' ? `<details id="slo-details" class="extra"><summary>تعریف هدف و مخرج شمارش</summary><p>${e(scenario.sloDescription.eligible)} ${e(scenario.sloDescription.good)} ${e(scenario.sloDescription.window)}</p><p>مخرج نمودار تعداد عملیات نهایی‌شدهٔ واجد شرایط در پنجره است. عملیاتِ در جریان پس از دریافت نتیجه در نمونه ثبت می‌شود.</p></details>` : ''}
        </section>
        <section class="panel actions" id="actions-panel" tabindex="-1" aria-labelledby="actions-title">
          <div class="panel-head"><div><span class="section-tag">${icon('bolt', 17)} کنترل شیفت</span><h2 id="actions-title">اقدام‌ها</h2></div><span class="meta">${reportHint}</span></div>
          ${run.pending.length ? `<div class="pending" data-testid="pending">${icon('clock', 18)} <div>${run.pending.map(pending => `<div>${e(scenario.actions.find(action => action.id === pending.id)?.label)} · اثر در <bdi class="mono" dir="ltr">${time(pending.effectAt)}</bdi></div>`).join('')}</div></div>` : ''}
          <div class="action-list">${scenario.actions.map(action => {
            const disabled = stopped ? 'مهلت شیفت تمام شده.' : availability(scenario, run, action.id)
            return `<article class="action-card">
              <div><h3>${e(action.label)}</h3><p>${e(action.description)}</p>
              <div class="action-meta">${icon('clock', 15)} ${action.delay ? `اثر پس از ${number(action.delay)} ثانیه` : 'اثر فوری'}
                ${action.timeCost ? `<span>· ${number(action.timeCost)} ثانیه برای اجرا</span>` : ''}
                ${action.cost ? `<span>· هزینهٔ ${number(action.cost)} واحد</span>` : ''}
              </div>${disabled ? `<p class="meta unavailable">${e(disabled)}</p>` : ''}</div>
              <button class="button small" id="action-${e(action.id)}" data-cmd="action" data-id="${e(action.id)}" aria-label="درخواست اقدام، ${e(action.label)}" ${disabled ? 'disabled' : ''}>درخواست اقدام</button>
            </article>`
          }).join('')}</div>
        </section>
      </div>
      <aside class="desk-side" aria-label="ابزارهای کشیک">
        <section class="panel clock-panel" aria-labelledby="clock-title">
          <div class="panel-head"><div><span class="section-tag">${icon('clock', 17)} ساعت شیفت</span><h2 id="clock-title"><bdi class="mono clock-display" data-testid="clock" dir="ltr">${time(run.t)}</bdi></h2></div><span class="clock-mode">${stopped ? 'پایان زمان' : speeding ? 'در جریان' : 'مکث'}</span></div>
          <div class="clock-controls">
            <button id="clock-play" class="button clock-play ${speeding ? '' : 'primary'}" data-cmd="play" ${stopped ? 'disabled' : ''}>${icon(speeding ? 'pause' : 'play', 17)} ${speeding ? 'مکث' : 'پخش'}</button>
            <button id="clock-step" class="button" data-cmd="step" data-id="1" ${stopped ? 'disabled' : ''} aria-label="یک ثانیه جلو">${icon('step', 17)} <bdi class="mono" dir="ltr">+1s</bdi></button>
            <button id="clock-skip" class="button" data-cmd="step" data-id="15" ${stopped ? 'disabled' : ''} aria-label="پانزده ثانیه جلو"><bdi class="mono" dir="ltr">+15s</bdi></button>
          </div>
          <label class="speed-label">سرعت پخش <select id="speed" aria-label="سرعت پخش"><option value="1"${speed !== 5 ? ' selected' : ''}>معمولی</option><option value="5"${speed === 5 ? ' selected' : ''}>۵ برابر</option></select></label>
        </section>
        <section class="panel evidence" id="evidence-panel" tabindex="-1" aria-labelledby="evidence-title">
          <div class="panel-head"><div><span class="section-tag">${icon('search', 17)} بررسی حادثه</span><h2 id="evidence-title">شواهد</h2></div><span class="meta">${number(seen.size)} از ${number(scenario.evidence.length)}</span></div>
          <p class="first-observation">${e(scenario.intro.decision)}</p>
          <div class="evidence-list">${scenario.evidence.map(evidence => {
            const isOpen = openEvidence === evidence.id
            return `<div class="evidence-item ${isOpen ? 'open' : ''}">
              <button class="evidence-toggle" id="evidence-${e(evidence.id)}" data-cmd="evidence" data-id="${e(evidence.id)}" aria-expanded="${isOpen}" aria-controls="detail-${e(evidence.id)}">
                <span class="evidence-icon">${icon(seen.has(evidence.id) ? 'check' : evidence.log ? 'terminal' : 'search', 17)}</span>
                <span>${e(evidence.title)}${evidence.timeCost ? `<small>نمونه‌گیری · ${number(evidence.timeCost)} ثانیه</small>` : ''}</span><span class="chevron" aria-hidden="true"></span>
              </button>
              <div id="detail-${e(evidence.id)}" ${isOpen ? '' : 'hidden'}>${isOpen ? evidenceDetail(evidence, run) : ''}</div>
            </div>`
          }).join('')}</div>
          <div class="teammate">${icon('chat', 19)}<div><strong>هم‌تیمی</strong><p>${e(scenario.intro.teammate)}</p></div></div>
        </section>
        <section class="panel notes" aria-labelledby="notes-title">
          <div class="panel-head"><div><h2 id="notes-title">یادداشت کشیک</h2></div><span class="meta">اختیاری</span></div>
          <label for="hypothesis">فرضیهٔ فعلی</label>
          <select id="hypothesis">
            <option value="">انتخاب فرضیه</option>
            ${scenario.hypotheses.map(hypothesis => `<option value="${e(hypothesis.id)}"${journal.hypothesis === hypothesis.id ? ' selected' : ''}>${e(hypothesis.label)}</option>`).join('')}
          </select>
          <label for="reasoning">شاهدی که تصمیمم را تغییر داد</label>
          <textarea id="reasoning" rows="2" maxlength="400" placeholder="چه دیدی؟">${e(journal.reasoning)}</textarea>
        </section>
        <details class="panel service-details" id="service-details">
          <summary>${icon('network', 18)} نقشه و وضعیت سالم ${e(service.name)}</summary>
          <div><p>${e(service.journey)}</p><ol class="map">${service.map.map(node => `<li>${e(node)}</li>`).join('')}</ol><p>${e(service.healthy)}</p></div>
        </details>
      </aside>
    </div>
    <section class="finish-bar" aria-label="پایان شیفت"><p>${reportHint}</p><button id="finish" class="button primary" data-cmd="finish">${icon('check', 20)} پایان شیفت و مرور</button></section>
  </main>`
}

export const statusLabel = {
  stable: 'بازیابی پایدار',
  partial: 'بهبود ناقص',
  failed: 'اختلال ادامه دارد',
} as const

export function familyLabel(scenario: ShiftScenario) {
  return families[scenario.meta.family]
}
