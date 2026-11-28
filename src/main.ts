import './styles.css'
import { catalog, loadScenario, type ShiftScenario } from './content/catalog.ts'
import { applyVariant, variants } from './content/variants.ts'
import { act, advance, branchRun, outcome, restoreRun, startRun, toRecord, type Run } from './engine/index.ts'
import { nextShift, type Outcome } from './progress.ts'
import { freshSave, parseSave, readLocal, writeLocal, type Journal, type Save, type Session } from './storage.ts'
import { current, desk } from './ui/desk.ts'
import { library } from './ui/library.ts'
import { escape as e, icon } from './ui/html.ts'
import { type Metric } from './ui/chart.ts'
import type { SourceRecord } from './content/sources.ts'

const app = document.querySelector<HTMLDivElement>('#app')!
let save: Save
let message = ''
try {
  save = readLocal()
} catch {
  save = freshSave()
  message = 'خواندن ذخیرهٔ محلی ممکن نشد. می‌توانی یک فایل ذخیرهٔ سازگار وارد کنی.'
}

let scenario: ShiftScenario | undefined
let original: Run | undefined
let alternate: Run | undefined
let tab: 'desk' | 'library' | 'progress' = 'desk'
let help = false
let busy = false
let speed = 1
let timer = 0
let metric: Metric = 'ratio'
let cursor: number | undefined
let openEvidence: string | undefined
let loadRequest = 0
let reviewView: typeof import('./ui/review.ts')['review'] | undefined
let sourceRecords: Record<string, SourceRecord> = {}
let reviewRequest: Promise<void> | undefined

function notify(text: string) {
  message = text
  const field = document.getElementById('notification')
  if (field) {
    field.textContent = text
    field.hidden = !text
  }
}

function persist() {
  try {
    writeLocal(save)
  } catch {
    notify('ثبت تغییر در حافظهٔ مرورگر ممکن نشد. از کارنامه فایل ذخیره را دانلود کن.')
  }
}

function pause() {
  window.clearInterval(timer)
  timer = 0
}
function updateRoute(path: string, replace = false) {
  const hash = '#/' + path
  if (location.hash !== hash) history[replace ? 'replaceState' : 'pushState'](null, '', hash)
}

function currentJournal() {
  return save.session?.view === 'alternative' ? save.session.alternative : save.session?.main
}
function currentRun() {
  return save.session?.view === 'alternative' ? alternate : original
}

function shell(content: string) {
  const nav = (command: string, iconName: string, label: string, selected: boolean) =>
    `<button id="nav-${command}" type="button" class="nav-item ${selected ? 'selected' : ''}" data-cmd="${command}" ${selected ? 'aria-current="page"' : ''}>${icon(iconName, 18)}<span>${label}</span></button>`
  return `
    <header class="topbar">
      <div class="wrap topbar-inner">
        <button class="brand" type="button" id="brand" data-cmd="desk"><span class="brand-mark">${icon('logo', 24)}</span><span><strong>شیفت ده‌دقیقه‌ای</strong><small>تمرین مهندسی قابلیت اطمینان</small></span></button>
        <nav class="nav" aria-label="ناوبری اصلی">${nav('desk', 'board', 'میز کشیک', tab === 'desk')}${nav('library', 'archive', 'آرشیو', tab === 'library')}${nav('progress', 'bars', 'کارنامه', tab === 'progress')}</nav>
        <button id="guide" class="guide button small" type="button" data-cmd="help" aria-expanded="${help}" aria-controls="guide-panel">${icon('help', 18)} <span>راهنما</span></button>
      </div>
    </header>
    <div class="notification" role="status" id="notification" ${message ? '' : 'hidden'}>${e(message)}</div>
    <section class="wrap guide-area" id="guide-panel" ${help ? '' : 'hidden'}>
      <div class="panel"><div class="panel-head"><h2>راهنمای کشیک</h2><button class="button small" data-cmd="help">${icon('close', 17)} بستن</button></div>
      <ol>
        <li>دامنهٔ اثر روی کاربر را بخوان. نقشهٔ سرویس و خط پایه را از میز کشیک باز کن.</li>
        <li>دو توضیح را با یک شاهد مقایسه کن. باز کردن شاهدهای موجود ساعت را جلو نمی‌برد. هزینهٔ نمونهٔ تازه کنار آن نوشته شده است.</li>
        <li>یک اقدام درخواست کن. با پخش یا گام دستی تا زمان اثرش پیش برو و تجربهٔ کاربر را دوباره بررسی کن.</li>
        <li>بعد از پایان، از یک تصمیم شاخه بگیر و دو مسیر را با هم مقایسه کن.</li>
      </ol></div>
    </section>
    ${content}
    <footer class="wrap footer"><span>شیفت ده‌دقیقه‌ای</span><span>ساعت با بستن صفحه متوقف می‌شود.</span></footer>
    <input type="file" id="import-file" accept="application/json,.json" hidden>
  `
}

function render(focusHeading = false) {
  const focused = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null
  const focusId = focused?.id
  const selection = focused?.tagName === 'TEXTAREA' ? [focused.selectionStart, focused.selectionEnd] as const : undefined
  const openDetails = Array.from(app.querySelectorAll('details[open][id]'), details => details.id)
  const session = save.session
  const run = currentRun()
  const journal = currentJournal()
  let content: string
  if (tab !== 'desk') {
    content = library(save, tab)
  } else if (busy || !scenario || !run || !session || !journal) {
    content = `<main class="wrap loading" id="main" tabindex="-1"><h1 id="shift-title" tabindex="-1">میز کشیک</h1><p>${busy ? 'در حال آماده‌سازی شیفت…' : 'شیفتی باز نیست.'}</p>${busy ? '' : '<button class="button primary" data-cmd="next">شروع شیفت</button>'}</main>`
  } else if (journal.finished) {
    if (reviewView) {
      content = reviewView({
        scenario, original: original!, alternate, fork: session.fork, journal, view: session.view, metric, cursor,
        sources: scenario.sourceIds.flatMap(id => sourceRecords[id] ? [sourceRecords[id]] : []), practice: session.practice,
      })
    } else {
      content = '<main class="wrap loading" id="main" tabindex="-1"><h1 id="shift-title" tabindex="-1">مرور شیفت</h1><p>در حال آماده‌سازی بازپخش…</p></main>'
      reviewRequest ??= Promise.all([import('./ui/review.ts'), import('./content/sources.ts')]).then(([view, records]) => {
        reviewView = view.review
        sourceRecords = records.sources
        render()
      }).catch(() => {
        reviewRequest = undefined
        notify('بارگیری مرور شیفت کامل نشد. صفحه را دوباره باز کن.')
      })
    }
  } else {
    content = desk({
      scenario, run, journal, metric, cursor, speeding: timer ? speed : 0, speed, openEvidence, practice: session.practice,
      branched: session.view === 'alternative',
    })
  }
  app.innerHTML = shell(content)
  if (!performance.getEntriesByName('first-shift-action-ready').length && app.querySelector('[data-cmd=action]:not(:disabled)')) {
    performance.mark('first-shift-action-ready')
  }
  for (const id of openDetails) {
    const detail = document.getElementById(id) as HTMLDetailsElement | null
    if (detail) detail.open = true
  }
  if (focusHeading) {
    document.getElementById('shift-title')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  } else if (focusId) {
    const replacement = document.getElementById(focusId) as HTMLInputElement | HTMLTextAreaElement | null
    replacement?.focus({ preventScroll: true })
    if (replacement?.tagName === 'TEXTAREA' && selection) {
      (replacement as HTMLTextAreaElement).setSelectionRange(selection[0], selection[1])
    }
  }
}

function installSession(session: Session, definition: ShiftScenario) {
  definition = session.variant ? applyVariant(definition, session.variant) : definition
  const mainRun = restoreRun(definition, session.main.record)
  const branch = session.alternative && restoreRun(definition, session.alternative.record)
  scenario = definition
  original = mainRun
  alternate = branch
  save.session = session
}

function preserveDraft(excluding?: string) {
  const active = save.session
  if (!active || active.main.finished && (!active.alternative || active.alternative.finished) || active.key === excluding) return
  const drafts = (save.drafts ?? []).filter(session => session.id !== active.id || Boolean(session.practice) !== Boolean(active.practice))
  save.drafts = [...drafts, active].slice(-200)
}

async function enter(id: string, options: { seed?: number; replay?: boolean; route?: boolean; practice?: boolean; retain?: boolean; detached?: boolean; variant?: string; practiceKey?: string } = {}) {
  pause()
  const request = ++loadRequest
  busy = true
  tab = 'desk'
  render()
  try {
    const definition = await loadScenario(id)
    if (request !== loadRequest) return
    const active = save.session?.id === id ? save.session : undefined
    const archived = save.archive.findLast(entry => entry.outcome.id === id)?.session
    const draft = save.drafts?.findLast(session => session.id === id && !session.practice)
    const storedPractice = save.practiceHistory?.find(item => item.id === id && item.key === options.practiceKey)
    const selected = options.replay ? (active?.main.finished && !options.practiceKey ? active : storedPractice ?? archived) :
      options.retain ? active ?? draft :
      options.practice ? undefined : (active && !active.main.finished && !active.practice ? active : draft)
    const session = selected ? structuredClone(selected) : {
      id, key: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2), main: { record: toRecord(startRun(options.variant ? applyVariant(definition, options.variant) : definition, options.seed)), notes: [] },
      variant: options.variant, view: 'main' as const, practice: options.practice,
    }
    if (options.replay && !selected) {
      notify('بازپخش این شیفت در ذخیرهٔ این مرورگر پیدا نشد. از همین پرونده می‌توانی شیفت تازه شروع کنی.')
    }
    preserveDraft(session.key)
    installSession(session, definition)
    save.drafts = save.drafts?.filter(item => item.key !== session.key)
    metric = 'ratio'
    cursor = undefined
    openEvidence = undefined
    busy = false
    persist()
    if (options.route !== false) updateRoute(session.main.finished ? `replay/${id}` : `shift/${id}`, options.detached)
    render(!options.detached)
  } catch {
    if (request !== loadRequest) return
    busy = false
    notify('باز کردن این شیفت ممکن نشد. نسخهٔ پرونده یا فایل ذخیره را بررسی کن.')
    render()
  }
}

function navigate(target: 'library' | 'progress') {
  pause()
  ++loadRequest
  busy = false
  tab = target
  updateRoute(target)
  render(true)
}
function continueDesk() {
  if (!save.session) {
    void beginNext()
  } else if (!scenario || scenario.meta.id !== save.session.id) {
    void enter(save.session.id, { retain: true })
  } else {
    tab = 'desk'
    updateRoute(`${save.session.main.finished ? 'replay' : 'shift'}/${save.session.id}`)
    render(true)
  }
}
async function beginNext(mode: 'discover' | 'review' = 'discover') {
  const next = nextShift(catalog, save.archive.map(entry => entry.outcome), mode)
  if (next) await enter(next.id)
}

function updateRun(run: Run, paint = true) {
  const journal = currentJournal()
  if (!journal || !save.session) return
  if (save.session.view === 'alternative') alternate = run
  else original = run
  journal.record = toRecord(run)
  if (scenario && run.t >= scenario.duration) pause()
  persist()
  if (paint) render()
}

function step(seconds: number) {
  const run = currentRun()
  if (!scenario || !run || currentJournal()?.finished) return
  updateRun(advance(scenario, run, seconds))
}

function finish() {
  if (!scenario || !save.session) return
  const run = currentRun()
  const journal = currentJournal()
  if (!run || !journal || journal.finished) return
  pause()
  journal.notes.push({ t: run.t, kind: 'finish', id: 'finish' })
  journal.finished = true
  const session = save.session
  const record = save.archive.findLast(entry => entry.session.key && entry.session.key === session.key)
  if (session.view === 'main' && !session.practice && !record) {
    const entry: Outcome = {
      id: scenario.id, family: scenario.meta.family, skill: scenario.meta.skill, result: outcome(scenario, run),
      diagnosed: journal.hypothesis ? journal.hypothesis === scenario.acceptance.correctHypothesis : null,
      checkedRecovery: journal.notes.some(note => note.kind === 'evidence' && run.actions.some(action => action.effectAt <= note.t)) &&
        current(run).stableFor >= scenario.slo.stableFor,
    }
    save.archive = [...save.archive, { outcome: entry, session: structuredClone(session) }].slice(-500)
  } else if (record) record.session = structuredClone(session)
  else if (session.practice) {
    save.practiceHistory = [...(save.practiceHistory ?? []).filter(item => item.key !== session.key), structuredClone(session)].slice(-80)
  }
  cursor = undefined
  persist()
  updateRoute(`replay/${session.id}`, true)
  render(true)
}

function exportSave() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'ten-minute-shift-save-v1.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function importSave(file: File) {
  try {
    if (file.size > 4_000_000) throw new Error('اندازهٔ فایل ذخیره از حد مجاز بیشتر است.')
    const candidate = parseSave(await file.text())
    const sessions = [...candidate.archive.map(entry => entry.session), ...(candidate.drafts ?? []), ...(candidate.practiceHistory ?? []), ...(candidate.session ? [candidate.session] : [])]
    const definitions = new Map<string, ShiftScenario>()
    for (const session of sessions) {
      const definition = definitions.get(session.id) ?? await loadScenario(session.id)
      definitions.set(session.id, definition)
      for (const journal of [session.main, session.alternative]) {
        if (!journal) continue
        const run = restoreRun(session.variant ? applyVariant(definition, session.variant) : definition, journal.record)
        if (journal.notes.some(note => note.t > run.t)) throw new Error('زمان رویدادهای فایل با بازپخش سازگار نیست.')
      }
      if (session.alternative && (session.fork ?? -1) >= session.main.record.actions.length) throw new Error('زمان شاخهٔ فایل معتبر نیست.')
    }
    writeLocal(candidate)
    pause()
    ++loadRequest
    busy = false
    save = candidate
    scenario = undefined
    original = undefined
    alternate = undefined
    if (candidate.session) installSession(candidate.session, definitions.get(candidate.session.id)!)
    notify('فایل ذخیره وارد شد.')
    continueDesk()
  } catch {
    notify('واردکردن انجام نشد. فایل ذخیره خراب است یا با نسخهٔ بازی سازگار نیست.')
  }
}

app.addEventListener('click', event => {
  const target = event.target as HTMLElement
  const metricButton = target.closest<HTMLButtonElement>('[data-metric]')
  if (metricButton) {
    metric = metricButton.dataset.metric as Metric
    render()
    return
  }
  const graph = target.closest<HTMLElement>('[data-graph]')
  if (graph) {
    const rect = graph.getBoundingClientRect()
    const domain = Number(graph.closest<HTMLElement>('[data-domain]')?.dataset.domain)
    cursor = Math.round(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * domain)
    render()
    return
  }
  const button = target.closest<HTMLButtonElement>('[data-cmd]')
  if (!button || button.disabled) return
  const { cmd, id } = button.dataset
  const session = save.session
  const run = currentRun()
  const journal = currentJournal()
  if (cmd === 'desk') continueDesk()
  if (cmd === 'library' || cmd === 'progress') navigate(cmd)
  if (cmd === 'next' || cmd === 'review-next') void beginNext(cmd === 'next' ? 'discover' : 'review')
  if (cmd === 'start' && id) void enter(id)
  if (cmd === 'open-replay' && id) void enter(id, { replay: true, practiceKey: button.dataset.key })
  if (cmd === 'export') exportSave()
  if (cmd === 'import') document.getElementById('import-file')?.click()
  if (cmd === 'help') {
    help = !help
    render()
    if (!help) document.getElementById('guide')?.focus()
  }
  if (cmd === 'jump' && id) {
    const panel = document.getElementById(id)
    panel?.focus()
    panel?.scrollIntoView({ block: 'start' })
  }
  if (!scenario || !run || !journal || !session) return
  try {
    if (cmd === 'play' && !journal.finished) {
      if (timer) pause()
      else timer = window.setInterval(() => step(speed), 1000)
      render()
    }
    if (cmd === 'step') {
      pause()
      step(Number(id))
    }
    if (cmd === 'evidence' && id && !journal.finished) {
      if (openEvidence === id) {
        openEvidence = undefined
        render()
        return
      }
      const evidence = scenario.evidence.find(item => item.id === id)
      if (!evidence || (evidence.timeCost && run.t + evidence.timeCost > scenario.duration)) {
        notify('زمان کافی برای نمونه‌گیری تازه باقی نمانده است.')
        return
      }
      const observed = evidence.timeCost ? advance(scenario, run, evidence.timeCost) : run
      if (journal.notes.length < 495) journal.notes.push({ t: observed.t, kind: 'evidence', id, beforeActions: observed.actions.length })
      openEvidence = id
      updateRun(observed)
    }
    if (cmd === 'action' && id && !journal.finished) {
      updateRun(act(scenario, run, id))
    }
    if (cmd === 'finish') finish()
    if (cmd === 'fork' && original && session.main.finished) {
      pause()
      const index = Number(id)
      const branch = branchRun(scenario, original, index)
      session.alternative = {
        record: toRecord(branch),
        notes: session.main.notes.filter(note => (note.t < branch.t || (note.t === branch.t && (note.beforeActions ?? Infinity) <= index)) && note.kind !== 'finish'),
      }
      session.fork = index
      session.view = 'alternative'
      alternate = branch
      openEvidence = undefined
      cursor = undefined
      persist()
      render(true)
    }
    if (cmd === 'switch' && session.alternative) {
      session.view = session.view === 'main' ? 'alternative' : 'main'
      openEvidence = undefined
      cursor = undefined
      persist()
      render(true)
    }
  } catch (error) {
    notify(error instanceof Error ? error.message : 'این تغییر اجرا نشد.')
  }
})

app.addEventListener('input', event => {
  const input = event.target as HTMLInputElement
  const journal = currentJournal()
  if (input.id === 'reasoning' && journal) {
    journal.reasoning = input.value
    persist()
  }
})

app.addEventListener('change', event => {
  const input = event.target as HTMLInputElement
  if (input.id === 'chart-cursor') {
    cursor = Number(input.value)
    render()
  }
  if (input.id === 'speed') speed = Number(input.value)
  if (input.id === 'practice-variant' && input.value) {
    const variant = variants.find(item => item.id === input.value)
    if (variant) (document.getElementById('practice-case') as HTMLSelectElement).value = variant.caseId
  }
  if (input.id === 'practice-case') (document.getElementById('practice-variant') as HTMLSelectElement).value = ''
  const journal = currentJournal()
  const run = currentRun()
  if (input.id === 'hypothesis' && journal && run) {
    journal.hypothesis = input.value || undefined
    if (input.value && journal.notes.length < 495) journal.notes.push({ t: run.t, kind: 'hypothesis', id: input.value, beforeActions: run.actions.length })
    persist()
  }
  if (input.id === 'import-file' && input.files?.[0]) {
    const file = input.files[0]
    input.value = ''
    void importSave(file)
  }
})

app.addEventListener('submit', event => {
  if ((event.target as HTMLElement).id !== 'practice-form') return
  event.preventDefault()
  const id = (document.getElementById('practice-case') as HTMLSelectElement).value
  const seed = (document.getElementById('practice-seed') as HTMLInputElement).valueAsNumber
  const variantSelection = (document.getElementById('practice-variant') as HTMLSelectElement).value
  const variant = variantSelection || undefined
  const caseId = variant ? variants.find(item => item.id === variant)!.caseId : id
  void enter(caseId, { seed, practice: true, variant })
})

document.querySelector('.skip')?.addEventListener('click', event => {
  event.preventDefault()
  document.getElementById('main')?.focus()
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && timer) {
    pause()
    render()
  }
})
window.addEventListener('pagehide', pause)

function readRoute() {
  const [page, id] = location.hash.slice(2).split('/')
  if (page === 'library' || page === 'progress') {
    pause()
    ++loadRequest
    busy = false
    tab = page
    render()
  } else if ((page === 'shift' || page === 'replay') && catalog.some(item => item.id === id)) {
    void enter(id, { replay: page === 'replay', retain: true, route: false, detached: true })
  } else if (save.session) {
    void enter(save.session.id, { retain: true, detached: true })
  } else if (catalog.length) {
    void enter(catalog[0].id, { detached: true })
  } else {
    render()
  }
}

window.addEventListener('hashchange', readRoute)
readRoute()
