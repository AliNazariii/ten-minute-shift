import type { ShiftScenario } from '../content/catalog.ts'
import type { SourceRecord } from '../content/sources.ts'
import { outcome as runOutcome, summarize, type Run, type Sample } from '../engine/index.ts'
import type { Journal } from '../storage.ts'
import { chart, metricButtons, type Metric } from './chart.ts'
import { familyLabel, statusLabel } from './desk.ts'
import { escape as e, icon, number, technical, time } from './html.ts'

function totals(history: Sample[]) {
  return history.filter(sample => sample.t > 0).reduce((sum, sample) => ({
    good: sum.good + sample.good,
    eligible: sum.eligible + sample.eligible,
    attempts: sum.attempts + sample.attempts,
    destinationGood: sum.destinationGood + sample.destinationGood,
    destinationEligible: sum.destinationEligible + sample.destinationEligible,
  }), { good: 0, eligible: 0, attempts: 0, destinationGood: 0, destinationEligible: 0 })
}

function sourceList(records: SourceRecord[]) {
  return `<div class="source-list">${records.map(source => `<article>
    <h3><a href="${e(source.url)}" target="_blank" rel="noopener noreferrer"><bdi>${e(source.title)}</bdi></a></h3>
    <p class="meta"><bdi>${e(source.publisher)}</bdi> · <bdi dir="ltr">${e(source.published)}</bdi>${source.incidentDate ? ` · رخداد <bdi dir="ltr">${e(source.incidentDate)}</bdi>` : ''}</p>
    <p><bdi>${e(source.section)}</bdi></p><p>${e(source.claim)}</p>
  </article>`).join('')}</div>`
}

export function review({ scenario, original, alternate, fork, journal, view, metric, cursor, sources, practice }: {
  scenario: ShiftScenario
  original: Run
  alternate?: Run
  fork?: number
  journal: Journal
  view: 'main' | 'alternative'
  metric: Metric
  cursor?: number
  sources: SourceRecord[]
  practice?: boolean
}) {
  const run = view === 'alternative' && alternate ? alternate : original
  const outcome = runOutcome(scenario, run)
  const counts = totals(run.history)
  const candidate = scenario.hypotheses.find(item => item.id === journal.hypothesis)
  const decisive = scenario.evidence.find(item => item.id === scenario.acceptance.evidenceId)
  const observed = journal.notes.filter(note => note.kind === 'evidence')
  const firstAction = run.actions[0]?.at ?? Infinity
  const hasEarlyEvidence = observed.some(note => note.id === decisive?.id && (note.t < firstAction || (note.t === firstAction && note.beforeActions === 0)))
  const firstStable = run.history.find(sample => sample.stableFor >= scenario.slo.stableFor)?.t
  const finished = summarize(scenario, run)
  const forkTime = fork === undefined ? undefined : original.actions[fork]?.at
  const horizon = Math.min(original.t, alternate?.t ?? original.t)
  const compare = (branch: Run) => totals(branch.history.filter(sample => sample.t <= horizon && sample.t > (forkTime ?? -1)))
  const mainCounts = compare(original)
  const altCounts = alternate && compare(alternate)
  const timeline = [
    ...journal.notes.filter(note => note.kind !== 'finish').map(note => ({
      at: note.t,
      text: note.kind === 'evidence'
        ? `شاهد: ${scenario.evidence.find(item => item.id === note.id)?.title ?? note.id}`
        : `فرضیه: ${scenario.hypotheses.find(item => item.id === note.id)?.label ?? note.id}`,
      order: 0,
      index: -1,
    })),
    ...run.actions.map((action, index) => ({
      at: action.at,
      text: scenario.actions.find(item => item.id === action.id)?.label ?? action.id,
      order: 1,
      index,
    })),
    ...run.actions.filter(action => action.effectAt <= run.t).map(action => ({
      at: action.effectAt,
      text: `زمان اثر: ${scenario.actions.find(item => item.id === action.id)?.label ?? action.id}`,
      order: 2,
      index: -1,
    })),
  ].sort((a, b) => a.at - b.at || a.order - b.order)

  return `
  <main class="wrap review" id="main" tabindex="-1">
    <div class="context"><div class="breadcrumbs">${icon('bars', 17)} مرور شیفت<span aria-hidden="true">/</span>${e(scenario.meta.title)}</div><span class="saved-label">${practice ? 'تمرین آزاد' : e(familyLabel(scenario))}</span></div>
    <section class="brief review-brief" aria-labelledby="shift-title"><div>
      <p class="eyebrow"><span class="status-dot"></span>${view === 'main' ? 'اجرای اصلی' : 'شاخهٔ جایگزین'}</p>
      <h1 id="shift-title" tabindex="-1">${e(outcome in statusLabel ? statusLabel[outcome as keyof typeof statusLabel] : 'پایان زودهنگام')}</h1><p class="lead">${e(scenario.intro.user)}</p>
      </div><div class="brief-side"><p class="impact-label">${icon('clock', 18)} نخستین تأیید پایداری</p>
      <p>${firstStable === undefined ? 'تا پایان بازه مشاهده نشد.' : `<bdi class="mono" dir="ltr">${time(firstStable)}</bdi> از آغاز شیفت`}</p></div>
    </section>
    <div class="stat-grid review-stats">
      <div class="stat"><span>عملیات مطابق هدف</span><strong data-testid="finished-good">${technical(counts.good)}</strong><small>از ${number(counts.eligible)} عملیات نهایی‌شده</small></div>
      <div class="stat"><span>زمان بیرون از هدف</span><strong>${technical(finished.impactedSeconds, 's')}</strong><small>گام‌هایی با نرخ زیر هدف یا عملیات معوق</small></div>
      <div class="stat"><span>تلاش‌های زیرساخت</span><strong>${technical(counts.attempts)}</strong><small>هزینهٔ اقدام ${technical(finished.cost)}</small></div>
    </div>
    ${finished.unresolved ? `<p class="review-open meta">${number(finished.unresolved)} عملیات گروه اصلی تا این لحظه نتیجهٔ نهایی نگرفته‌اند.</p>` : ''}
    <div class="review-grid">
      <div class="desk-main">
        <section class="panel observation compare" aria-labelledby="compare-title">
          <div class="panel-head"><div><span class="section-tag">${icon('branch', 17)} بازپخش تصمیم</span><h2 id="compare-title">${alternate ? 'دو مسیر، یک شیفت' : 'مسیر تصمیم تو'}</h2></div>
          ${alternate ? `<button class="button small" id="switch-view" data-cmd="switch">${view === 'main' ? 'نمای شاخهٔ جایگزین' : 'بازگشت به اجرای اصلی'}</button>` : ''}</div>
          ${alternate ? `<div class="legend"><span class="main-legend">اجرای اصلی</span><span class="alt-legend">شاخهٔ جایگزین</span><span class="fork-legend">لحظهٔ تصمیم</span></div>` :
            '<p class="muted">از خط زمان، یک تصمیم را انتخاب کن و پیامد انتخاب دیگری را با همان رویدادها ببین.</p>'}
          <div class="metrics" aria-label="معیارهای نمودار">${metricButtons(metric, scenario)}</div>
          ${chart({ primary: original.history, alternative: alternate?.history, metric, cursor, target: metric === 'destinationRatio' ? scenario.slo.destinationTarget ?? scenario.slo.target : scenario.slo.target, duration: scenario.duration, fork: forkTime })}
          ${alternate && altCounts ? `<div class="branch-summary">
            <p>از لحظهٔ تصمیم تا ${technical(horizon, 's')}، آخرین زمان مشترک</p>
            <table data-testid="branch-comparison"><thead><tr><th scope="col">معیار</th><th scope="col">اصلی</th><th scope="col">جایگزین</th></tr></thead><tbody>
              <tr><th scope="row">عملیات مطابق هدف</th><td>${technical(mainCounts.good)} از ${number(mainCounts.eligible)}</td><td>${technical(altCounts.good)} از ${number(altCounts.eligible)}</td></tr>
              ${mainCounts.destinationEligible || altCounts.destinationEligible ? `<tr><th scope="row">عملیات مطابق هدف کاربران قبلی مقصد</th><td>${technical(mainCounts.destinationGood)} از ${number(mainCounts.destinationEligible)}</td><td>${technical(altCounts.destinationGood)} از ${number(altCounts.destinationEligible)}</td></tr>` : ''}
              <tr><th scope="row">تلاش زیرساخت</th><td>${technical(mainCounts.attempts)}</td><td>${technical(altCounts.attempts)}</td></tr>
            </tbody></table>
            ${horizon < scenario.duration ? '<p class="meta">این مقایسه فقط تا زمان مشترک محاسبه شده و نتیجهٔ بلندمدت را نشان نمی‌دهد.</p>' : ''}
          </div>` : ''}
        </section>
        <section class="panel analysis-panel">
          <div class="panel-head"><div><span class="section-tag">${icon('search', 17)} مرور شواهد</span><h2>چه اتفاقی افتاد؟</h2></div></div>
          <p>${e(scenario.report.cause)}</p>
          <p><strong>شاهد تفکیک‌کننده</strong> ${e(decisive?.title)}. ${e(decisive?.text)}</p>
          <p><strong>اثر اقدام‌ها</strong> ${e(scenario.report.decisions)}</p>
          <p><strong>تأیید بازیابی</strong> ${e(scenario.report.restoration)}</p>
          <p>${e(scenario.report.distinction)}</p>
          <div class="reflection"><strong>برای شیفت بعد</strong><p>${e(scenario.report.question)}</p></div>
        </section>
        <section class="panel provenance">
          <h2>منشأ پرونده</h2>
          <p class="origin">${scenario.report.origin === 'incident' ? 'اقتباس از حادثهٔ مستند' : 'تمرین طراحی‌شده بر پایهٔ یک سازوکار مستند'}</p>
          ${scenario.report.reported ? `<p><strong>آنچه گزارش شد</strong> ${e(scenario.report.reported)}</p>` : ''}
          <p><strong>فرض‌های مدل</strong> ${e(scenario.report.assumptions)}</p>
          <p><strong>در شبیه‌سازی تو</strong> ${e(scenario.report.simulation)}</p>
          <details class="extra" id="review-sources"><summary>منابع ${number(sources.length)} رکورد</summary>${sources.length ? sourceList(sources) : '<p>منابع در حال بارگیری‌اند.</p>'}</details>
        </section>
      </div>
      <aside class="desk-side">
        <section class="panel timeline">
          <div class="panel-head"><div><span class="section-tag">${icon('clock', 17)} رویدادهای ثبت‌شده</span><h2>خط زمان تو</h2></div></div>
          ${timeline.length ? `<ol>${timeline.map(entry => `<li><bdi class="mono" dir="ltr">${time(entry.at)}</bdi>
            <div><p>${e(entry.text)}</p>${entry.index >= 0 && view === 'main' ? `<button class="button small" id="fork-${entry.index}" data-cmd="fork" data-id="${entry.index}">${icon('branch', 16)} شاخه از این تصمیم</button>` : ''}</div></li>`).join('')}</ol>` : '<p class="muted">رویدادی ثبت نشده است.</p>'}
        </section>
        <section class="panel analysis-panel">
          <h2>استدلال ثبت‌شده</h2>
          ${candidate ? `<p>${e(candidate.label)}</p><p class="muted">${candidate.id === scenario.acceptance.correctHypothesis ? 'فرضیه با سازوکار مدل سازگار بود.' : 'فرضیه با سازوکار مدل سازگار نبود.'}</p>` : '<p class="muted">فرضیه‌ای ثبت نشده است.</p>'}
          ${journal.reasoning ? `<blockquote>${e(journal.reasoning)}</blockquote>` : '<p class="muted">توضیحی برای تصمیم ثبت نشده است.</p>'}
          ${hasEarlyEvidence ? '<p>شاهد تفکیک‌کننده پیش از تصمیم باز شد.</p>' : ''}
          <p class="meta">شناسهٔ بازپخش <bdi dir="ltr" class="mono">${e(run.scenarioId)} v${run.scenarioVersion} · model ${run.modelVersion} · seed ${run.seed}</bdi></p>
        </section>
      </aside>
    </div>
    <section class="finish-bar" aria-label="گام بعد">
      <button class="button" id="return-main" data-cmd="switch" ${alternate ? '' : 'hidden'}>${view === 'main' ? 'نمای شاخهٔ جایگزین' : 'بازگشت به اجرای اصلی'}</button>
      <button class="button" data-cmd="library">آرشیو شیفت‌ها</button>
      <button class="button primary" id="next-shift" data-cmd="next">${icon('play', 18)} شیفت بعدی</button>
    </section>
  </main>`
}
