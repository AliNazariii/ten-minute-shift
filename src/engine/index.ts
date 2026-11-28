import { changeVars, defaults, initialSample, simulateSecond } from './model.ts'
import type { Action, Change, Outcome, Run, RunRecord, Sample, Scenario, ScheduledAction, Vars } from './types.ts'

export type { Action, Change, Event, Outcome, Run, RunRecord, Sample, Scenario, ScheduledAction, Slo, Vars, VarsChange } from './types.ts'

export const MODEL_VERSION = 1
export const MAX_DURATION = 3_600
const protectedInputs = new Set(['demand', 'jitter', 'destinationLoad', 'freshUserShare', 'deadline'])

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
const fraction = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1

function inspectChange(change: Change, allowed: (key: string) => boolean = () => true) {
  for (const group of [change.set, change.add]) {
    for (const [key, value] of Object.entries(group ?? {})) {
      if (!Object.hasOwn(defaults, key) || !Number.isFinite(value) || !allowed(key)) {
        throw new Error(`Invalid model variable: ${key}`)
      }
    }
  }
}

export function validateScenario(scenario: Scenario) {
  if (!scenario.id || !integer(scenario.version, 1, 100_000) || !integer(scenario.duration, 1, MAX_DURATION)
    || !integer(scenario.initialBacklog ?? 0, 0, 1_000_000)
    || !integer(scenario.initialBacklogAge ?? 0, 0, MAX_DURATION)
    || !integer(scenario.initialCredits ?? 0, 0, 1_000_000)) {
    throw new Error(`Invalid scenario identity or duration: ${scenario.id}`)
  }
  const slo = scenario.slo
  if (!fraction(slo.target) || !fraction(slo.destinationTarget ?? 0)
    || !integer(slo.window, 1, MAX_DURATION) || !integer(slo.stableFor, 1, scenario.duration)
    || (slo.shortWindow !== undefined && !integer(slo.shortWindow, 1, slo.window))
    || (slo.maxBacklog !== undefined && !integer(slo.maxBacklog, 0, 1_000_000))
    || (slo.maxDestinationBacklog !== undefined && !integer(slo.maxDestinationBacklog, 0, 1_000_000))
    || (slo.maxLag !== undefined && (!Number.isFinite(slo.maxLag) || slo.maxLag < 0))) {
    throw new Error(`Invalid SLO: ${scenario.id}`)
  }
  inspectChange({ set: scenario.healthy })
  inspectChange({ set: scenario.fault }, key => key !== 'deadline')
  for (const event of scenario.events ?? []) {
    if (!integer(event.at, 0, scenario.duration)) throw new Error(`Invalid event time: ${scenario.id}`)
    inspectChange(event, key => key !== 'deadline')
  }
  const actionIds = new Set<string>()
  for (const action of scenario.actions) {
    if (!action.id || actionIds.has(action.id) || !integer(action.delay, 0, MAX_DURATION)
      || !integer(action.timeCost ?? 0, 0, MAX_DURATION) || !integer(action.uses ?? 1, 1, MAX_DURATION)
      || (action.cost !== undefined && (!Number.isFinite(action.cost) || action.cost < 0))) {
      throw new Error(`Invalid action: ${scenario.id}/${action.id}`)
    }
    inspectChange(action, key => !protectedInputs.has(key))
    for (const requirement of action.requires ?? []) {
      if (!Object.hasOwn(defaults, requirement.key) || Number.isNaN(requirement.min) || Number.isNaN(requirement.max)
        || (requirement.min ?? -Infinity) > (requirement.max ?? Infinity)) {
        throw new Error(`Invalid action precondition: ${scenario.id}/${action.id}`)
      }
    }
    actionIds.add(action.id)
  }
}

function createRun(scenario: Scenario, seed: number, baseline = false): Run {
  const steady = changeVars(defaults, { set: scenario.healthy })
  const baselineSample = initialSample(scenario, { t: 0, vars: steady, history: [], work: { queue: [], flight: [], retries: [], detached: [], contended: false, credits: steady.creditLimit } })
  let vars = steady
  if (!baseline) {
    vars = changeVars(vars, { set: scenario.fault })
    for (const event of scenario.events ?? []) {
      if (event.at === 0) vars = changeVars(vars, event)
    }
  }
  const initialBacklog = baseline ? 0 : scenario.initialBacklog ?? 0
  const run: Run = {
    scenarioId: scenario.id, scenarioVersion: scenario.version, seed, modelVersion: MODEL_VERSION,
    t: 0, vars, history: [], baseline: baselineSample, actions: [], pending: [],
    work: { queue: [], flight: [], retries: [], detached: [], contended: false, credits: Math.min(vars.creditLimit, baseline ? steady.creditLimit : scenario.initialCredits ?? vars.creditLimit) },
  }
  if (initialBacklog > 0) {
    run.work.queue.push({ count: initialBacklog, audience: 'prior', route: 'primary', born: -(scenario.initialBacklogAge ?? -1), attemptAt: -(scenario.initialBacklogAge ?? -1), retries: 0 })
  }
  run.history.push(initialSample(scenario, run))
  return run
}

export function healthySample(scenario: Scenario): Sample {
  return lastSample(createRun(scenario, 0, true))
}

export function startRun(scenario: Scenario, seed = 1): Run {
  validateScenario(scenario)
  if (!integer(seed, 0, 0xFFFF_FFFF)) throw new Error('Invalid simulation seed')
  return createRun(scenario, seed)
}

export function lastSample(run: Run): Sample {
  return run.history[run.history.length - 1]
}

export function sensorSample(run: Run): Sample {
  const age = Math.floor(run.vars.sensorLag)
  const sampledAt = run.t - age
  return sampledAt < 0 ? { ...run.baseline, t: sampledAt } : run.history[sampledAt]
}

function actionEffect(vars: Vars, action: Action): Vars {
  const changed = changeVars(vars, action)
  return action.cost ? changeVars(changed, { add: { cost: action.cost } }) : changed
}

function requireCurrentScenario(scenario: Scenario, run: Run) {
  if (run.scenarioId !== scenario.id || run.scenarioVersion !== scenario.version || run.modelVersion !== MODEL_VERSION) {
    throw new Error('Run and scenario versions do not match')
  }
}

export function advance(scenario: Scenario, run: Run, seconds = 1): Run {
  requireCurrentScenario(scenario, run)
  if (!integer(seconds, 0, MAX_DURATION)) throw new Error('Invalid simulation time advance')
  const until = Math.min(run.t + seconds, scenario.duration)
  if (until === run.t) return run
  const newer: Run = {
    ...run, history: run.history.slice(), pending: run.pending.slice(),
    work: { ...run.work, queue: run.work.queue.slice(), flight: run.work.flight.slice(), retries: run.work.retries.slice(), detached: run.work.detached.slice() },
  }
  while (newer.t < until) {
    newer.t++
    for (const event of scenario.events ?? []) {
      if (event.at === newer.t) newer.vars = changeVars(newer.vars, event)
    }
    const applying = newer.pending.filter(action => action.effectAt === newer.t)
    for (const scheduled of applying) {
      const action = scenario.actions.find(candidate => candidate.id === scheduled.id)
      if (action) newer.vars = actionEffect(newer.vars, action)
    }
    newer.pending = newer.pending.filter(action => action.effectAt > newer.t)
    newer.vars = {
      ...newer.vars, lag: Math.min(1_000_000, Math.max(0, newer.vars.lag + newer.vars.lagGrowth)),
      destinationLag: Math.min(1_000_000, Math.max(0, newer.vars.destinationLag + newer.vars.destinationLagGrowth)),
    }
    newer.history.push(simulateSecond(scenario, newer))
  }
  return newer
}

export function availability(scenario: Scenario, run: Run, actionId: string): string | null {
  const action = scenario.actions.find(candidate => candidate.id === actionId)
  if (!action) return 'این اقدام در شیفت در دسترس نیست.'
  if (run.t >= scenario.duration) return 'زمان شبیه‌سازی پایان یافته است.'
  if (run.pending.some(candidate => candidate.id === actionId)) return 'اثر اقدام قبلی هنوز در انتظار است.'
  if (run.actions.filter(candidate => candidate.id === actionId).length >= (action.uses ?? 1)) return 'سهم این اقدام مصرف شده است.'
  for (const requirement of action.requires ?? []) {
    const value = run.vars[requirement.key]
    if (value < (requirement.min ?? -Infinity) || value > (requirement.max ?? Infinity)) return 'شرط اجرای این اقدام هنوز برقرار نیست.'
  }
  return null
}

function schedule(run: Run, action: Action): Run {
  const scheduled: ScheduledAction = { id: action.id, at: run.t, effectAt: run.t + action.delay }
  const newer = { ...run, actions: [...run.actions, scheduled] }
  if (action.delay) {
    newer.pending = [...run.pending, scheduled]
  } else {
    newer.vars = actionEffect(run.vars, action)
  }
  return newer
}

export function act(scenario: Scenario, run: Run, actionId: string): Run {
  requireCurrentScenario(scenario, run)
  const unavailable = availability(scenario, run, actionId)
  if (unavailable) throw new Error(unavailable)
  const action = scenario.actions.find(candidate => candidate.id === actionId)!
  const newer = schedule(run, action)
  return advance(scenario, newer, action.timeCost ?? 0)
}

export function toRecord(run: Run): RunRecord {
  return {
    scenarioId: run.scenarioId, scenarioVersion: run.scenarioVersion, modelVersion: run.modelVersion, seed: run.seed, t: run.t,
    actions: run.actions.map(({ id, at }) => ({ id, at })),
  }
}

function checkRecord(scenario: Scenario, value: unknown): RunRecord {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid simulation record')
  const record = value as Partial<RunRecord>
  if (record.scenarioId !== scenario.id || record.scenarioVersion !== scenario.version || record.modelVersion !== MODEL_VERSION) {
    throw new Error('Run and scenario versions do not match')
  }
  const maxActions = scenario.actions.reduce((sum, action) => sum + (action.uses ?? 1), 0)
  if (!integer(record.seed, 0, 0xFFFF_FFFF) || !integer(record.t, 0, scenario.duration)
    || !Array.isArray(record.actions) || record.actions.length > maxActions) {
    throw new Error('Invalid simulation time, seed, or action log')
  }
  return record as RunRecord
}

export function restoreRun(scenario: Scenario, recordValue: unknown): Run {
  const record = checkRecord(scenario, recordValue)
  let run = startRun(scenario, record.seed)
  for (const entry of record.actions) {
    if (typeof entry !== 'object' || entry === null || typeof entry.id !== 'string'
      || !integer(entry.at, run.t, Math.min(record.t, scenario.duration - 1))) {
      throw new Error('Invalid action in simulation record')
    }
    run = advance(scenario, run, entry.at - run.t)
    run = act(scenario, run, entry.id)
    if (run.t > record.t) throw new Error('Simulation record ends inside an atomic action')
  }
  return advance(scenario, run, record.t - run.t)
}

/** Rebuild the prefix ending immediately before the selected decision. */
export function branchRun(scenario: Scenario, run: Run, actionIndex: number): Run {
  const firstChanged = run.actions[actionIndex]
  if (!firstChanged) throw new Error('Decision to branch from was not found')
  const record = toRecord(run)
  return restoreRun(scenario, { ...record, actions: record.actions.slice(0, actionIndex), t: firstChanged.at })
}

export function outcome(scenario: Scenario, run: Run): Outcome {
  const latest = lastSample(run)
  if (latest.stableFor >= scenario.slo.stableFor) return 'stable'
  const start = lastSample(startRun(scenario, run.seed))
  const target = scenario.slo.target
  const closer = Math.min(latest.ratio, target) > Math.min(start.ratio, target)
  const drain = latest.ratio >= start.ratio && (latest.backlog < start.backlog || latest.servedLag < start.servedLag)
  return closer || drain ? 'partial' : 'failed'
}

export function status(scenario: Scenario, run: Run): 'running' | Outcome {
  if (lastSample(run).stableFor >= scenario.slo.stableFor) return 'stable'
  return run.t < scenario.duration ? 'running' : outcome(scenario, run)
}

export function summarize(scenario: Scenario, run: Run) {
  const latest = lastSample(run)
  const periods = run.history.slice(1)
  const sums = periods.reduce((total, sample) => ({
    arrivals: total.arrivals + sample.arrivals,
    successes: total.successes + sample.successes,
    eligible: total.eligible + sample.eligible,
    good: total.good + sample.good,
    attempts: total.attempts + sample.attempts,
    retries: total.retries + sample.retries,
    impactedSeconds: total.impactedSeconds + Number(sample.overdue > 0
      || (sample.eligible > 0 && sample.good / sample.eligible < scenario.slo.target)),
  }), { arrivals: 0, successes: 0, eligible: 0, good: 0, attempts: 0, retries: 0, impactedSeconds: 0 })
  return { ...sums, unresolved: sums.arrivals - sums.eligible, stableFor: latest.stableFor, cost: run.vars.cost,
    stableSince: latest.stableFor >= scenario.slo.stableFor ? latest.t - latest.stableFor + 1 : null }
}
