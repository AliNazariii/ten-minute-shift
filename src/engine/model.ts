import type { Change, Flight, Route, Run, Sample, Scenario, Vars, Work } from './types.ts'

export const defaults: Vars = {
  demand: 60,
  admission: 1,
  capacity: 90,
  upstreamCapacity: 1_000_000,
  dependencyCapacity: 1_000_000,
  dependencyWork: 1,
  burstRate: 0,
  creditLimit: 0,
  creditRefill: 0,
  concurrency: 1_000_000,
  destinationConcurrency: 1_000_000,
  freshShare: 0,
  overloadAt: 0,
  recoverAt: 0,
  overloadedCapacity: 1_000_000,
  backgroundLoad: 0,
  diversion: 0,
  freshUserShare: 1,
  freshnessSteering: 0,
  destinationLoad: 0,
  destinationCapacity: 100,
  lag: 0,
  destinationLag: 0,
  lagGrowth: 0,
  syncLoad: 0,
  destinationLagGrowth: 0,
  latency: 120,
  destinationLatency: 150,
  sharedLatency: 0,
  tailLatency: 0,
  tailRate: 0,
  deadline: 3000,
  timeout: 1500,
  cooperativeCancel: 1,
  errorRate: 0,
  dependencyErrorRate: 0,
  isolateDependency: 0,
  destinationErrorRate: 0,
  retryLimit: 0,
  retryDelay: 1,
  retryJitter: 0,
  retryToDestination: 0,
  deadlineAwareRetry: 0,
  jitter: 0,
  sensorLag: 0,
  cost: 0,
}

const fractions = new Set<keyof Vars>(['admission', 'diversion', 'errorRate', 'dependencyErrorRate', 'isolateDependency', 'destinationErrorRate', 'tailRate', 'retryToDestination', 'freshShare', 'freshUserShare', 'freshnessSteering', 'deadlineAwareRetry', 'cooperativeCancel'])
const signed = new Set<keyof Vars>(['lagGrowth', 'destinationLagGrowth'])
const primaryKey = 'primary'
const destinationKey = 'destination'
type SampleState = Pick<Run, 't' | 'vars' | 'work' | 'history'>

export function changeVars(vars: Vars, change: Change): Vars {
  const changed = { ...vars, ...change.set }
  for (const [key, value] of Object.entries(change.add ?? {})) {
    changed[key as keyof Vars] += value
  }
  for (const key of Object.keys(changed) as (keyof Vars)[]) {
    changed[key] = Math.max(signed.has(key) ? -1_000_000 : 0,
      Math.min(fractions.has(key) ? 1 : 1_000_000, changed[key]))
  }
  return changed
}

/** Counter-based randomness. An inspection, branch or failed attempt cannot consume a future arrival. */
function random(seed: number, second: number, stream: number): number {
  let value = (seed ^ Math.imul(second, 0x9e3779b9) ^ Math.imul(stream, 0x85ebca6b)) >>> 0
  value ^= value >>> 16
  value = Math.imul(value, 0x21f0aaad)
  value ^= value >>> 15
  value = Math.imul(value, 0x735a2d97)
  return ((value ^ (value >>> 15)) >>> 0) / 0x1_0000_0000
}

function offered(vars: Vars, seed: number, second: number): number {
  const fluctuation = (random(seed, second, 1) * 2 - 1) * vars.jitter
  return Math.max(0, Math.round(vars.demand + fluctuation))
}

function expectedCount(count: number, fraction: number, roll: number): number {
  const expected = count * fraction
  const whole = Math.floor(expected)
  return whole + Number(roll < expected - whole)
}

function primaryError(vars: Vars): number {
  return 1 - (1 - vars.errorRate) * (1 - (1 - vars.isolateDependency) * vars.dependencyErrorRate)
}

function currentContention(vars: Vars, primaryIntake: number, previouslyContended: boolean): boolean {
  if (!vars.overloadAt) return false
  const threshold = previouslyContended && vars.recoverAt > 0 ? Math.min(vars.recoverAt, vars.overloadAt) : vars.overloadAt
  return primaryIntake > threshold
}

function occupied(run: SampleState, route: Route): number {
  return workCount(run.work.flight, route) + run.work.detached.reduce((count, entry) =>
    count + (entry.route === route && entry.from <= run.t ? entry.count : 0), 0)
}

function capacity(run: SampleState, contended: boolean): Record<Route, number> {
  const { vars } = run
  const contention = contended ? vars.overloadedCapacity : Infinity
  const burst = Math.min(run.work.credits, vars.burstRate, vars.creditLimit)
  const dependency = vars.dependencyWork > 0 ? (vars.dependencyCapacity + burst) / vars.dependencyWork : Infinity
  const sync = vars.lag > 0 && vars.lagGrowth < 0 ? vars.syncLoad : 0
  const normal = Math.min(vars.capacity, vars.upstreamCapacity, dependency, contention) - vars.backgroundLoad - sync
  return {
    primary: Math.max(0, Math.floor(Math.min(normal, vars.concurrency - occupied(run, primaryKey)))),
    destination: Math.max(0, Math.floor(Math.min(vars.destinationCapacity,
      vars.destinationConcurrency - occupied(run, destinationKey)))),
  }
}

function workCount(entries: Pick<Work, 'route' | 'count'>[], route: Route): number {
  return entries.reduce((total, entry) => total + (entry.route === route ? entry.count : 0), 0)
}

function routeProjection(traffic: number, queue: number, slots: number, base: number, error: number, vars: Vars, reserved = 0) {
  const waiting = base + 1000 * queue / Math.max(1, slots)
  const reservedStarts = Math.min(traffic, reserved)
  const fifoStarts = Math.min(traffic - reservedStarts, Math.max(0, slots - queue - reservedStarts))
  const usable = (latency: number) => (vars.deadline === 0 || latency <= vars.deadline)
    && (vars.timeout === 0 || latency <= vars.timeout)
  const latency = traffic === 0 ? waiting : (reservedStarts * base + (traffic - reservedStarts) * waiting) / traffic
  const ratio = traffic === 0 ? 1 : (reservedStarts * Number(usable(base)) + fifoStarts * Number(usable(waiting))) * (1 - error) / traffic
  return { latency, ratio }
}

function freshRouteCount(vars: Vars, fresh: number, diverted: number, normal: number, proportional: number): number {
  const minimum = Math.max(0, fresh - normal)
  const maximum = Math.min(fresh, diverted)
  if (vars.freshnessSteering > 0 && vars.lag !== vars.destinationLag) {
    return vars.lag > vars.destinationLag ? maximum : minimum
  }
  return Math.max(minimum, Math.min(maximum, proportional))
}

function projection(scenario: Scenario, run: SampleState, demand: number, primaryIntake: number, limits?: Record<Route, number>) {
  const vars = run.vars
  const primaryBacklog = workCount(run.work.queue, primaryKey)
  const destinationBacklog = workCount(run.work.queue, destinationKey)
  const contended = run.t === 0 ? currentContention(vars, primaryIntake, false) : run.work.contended
  const slots = limits ?? capacity(run, contended)
  const admitted = demand * vars.admission
  const diverted = admitted * vars.diversion
  const normal = admitted - diverted
  const mainBase = vars.latency + vars.sharedLatency
  const reserved = Math.floor(slots.primary * vars.freshShare)
  const usual = routeProjection(normal, primaryBacklog, slots.primary, mainBase, primaryError(vars), vars, reserved)
  const tail = routeProjection(normal, primaryBacklog, slots.primary, mainBase + vars.tailLatency, primaryError(vars), vars, reserved)
  const maxLag = scenario.slo.maxLag ?? Infinity
  const fresh = admitted * vars.freshUserShare
  const freshAtDestination = freshRouteCount(vars, fresh, diverted, normal, diverted * vars.freshUserShare)
  const normalStale = vars.lag > maxLag ? fresh - freshAtDestination : 0
  const destinationStale = vars.destinationLag > maxLag ? freshAtDestination : 0
  const alreadyLate = (total: number, entry: Work) => total + (entry.audience === 'main'
    && (run.t - entry.born) * 1000 > vars.deadline ? entry.count : 0)
  const overdue = vars.deadline === 0 ? 0 : [run.work.queue, run.work.flight, run.work.retries]
    .reduce((total, lane) => lane.reduce(alreadyLate, total), 0)
  const primary = {
    ratio: usual.ratio * (1 - vars.tailRate) + tail.ratio * vars.tailRate,
    latency: usual.latency * (1 - vars.tailRate) + tail.latency * vars.tailRate,
  }
  const destination = routeProjection(vars.destinationLoad + diverted, destinationBacklog,
    slots.destination, vars.destinationLatency + vars.sharedLatency, vars.destinationErrorRate, vars)
  return {
    capacity: slots.primary,
    overdue,
    creditBalance: run.work.credits,
    detachedWork: run.work.detached.reduce((sum, hold) => sum + (hold.from <= run.t ? hold.count : 0), 0),
    contended: Number(contended),
    backlog: primaryBacklog + workCount(run.work.queue.filter(work => work.audience === 'main'), destinationKey),
    legacyBacklog: run.work.queue.reduce((sum, entry) => sum + (entry.audience === 'prior' ? entry.count : 0), 0),
    oldestBacklogAge: run.work.queue.reduce((age, entry) => entry.route === primaryKey ? Math.max(age, run.t - entry.born) : age, 0),
    inFlight: run.work.flight.reduce((sum, entry) => sum + (entry.audience === 'destination' ? 0 : entry.count), 0),
    retryPending: run.work.retries.reduce((sum, entry) => sum + (entry.audience === 'destination' ? 0 : entry.count), 0),
    lag: vars.lag,
    servedLag: vars.lag * (1 - vars.diversion) + vars.destinationLag * vars.diversion,
    destinationLag: vars.destinationLag,
    latency: primary.latency * (1 - vars.diversion) + destination.latency * vars.diversion,
    primaryLatency: primary.latency,
    destinationLatency: destination.latency,
    destinationBacklog,
    destinationInFlight: workCount(run.work.flight, destinationKey),
    provisional: demand === 0 ? 1 : ((normal - normalStale) * primary.ratio + (diverted - destinationStale) * destination.ratio) / demand,
    destinationProvisional: vars.destinationLoad > 0 && vars.destinationLag > maxLag ? 0 : destination.ratio,
  }
}

function emptyCounts() {
  return {
    arrivals: 0, successes: 0, good: 0, bad: 0, eligible: 0, stale: 0, slow: 0, errors: 0, timedOut: 0,
    legacyCompleted: 0, legacyExpired: 0, legacyErrors: 0, toleratedStale: 0,
    attempts: 0, primaryAttempts: 0, shed: 0, retries: 0, attemptErrors: 0, attemptTimeouts: 0, suppressedRetries: 0,
    destinationGood: 0, destinationEligible: 0, destinationAttempts: 0,
    totalLatency: 0,
  }
}

type Counts = ReturnType<typeof emptyCounts>

function sample(scenario: Scenario, run: SampleState, demand: number, counts: Counts, limits?: Record<Route, number>): Sample {
  const prior = run.history.at(-1)
  const expired = run.history[run.t - scenario.slo.window]
  const expiredShort = run.history[run.t - (scenario.slo.shortWindow ?? Math.min(3, scenario.slo.window))]
  const windowGood = (prior?.windowGood ?? 0) + counts.good - (expired?.good ?? 0)
  const windowEligible = (prior?.windowEligible ?? 0) + counts.eligible - (expired?.eligible ?? 0)
  const shortWindowGood = (prior?.shortWindowGood ?? 0) + counts.good - (expiredShort?.good ?? 0)
  const shortWindowEligible = (prior?.shortWindowEligible ?? 0) + counts.eligible - (expiredShort?.eligible ?? 0)
  const errorBudget = 1 - scenario.slo.target
  const burnRate = windowEligible && errorBudget > 0 ? (1 - windowGood / windowEligible) / errorBudget : null
  const shortBurnRate = shortWindowEligible && errorBudget > 0 ? (1 - shortWindowGood / shortWindowEligible) / errorBudget : null
  const destinationWindowGood = (prior?.destinationWindowGood ?? 0) + counts.destinationGood - (expired?.destinationGood ?? 0)
  const destinationWindowEligible = (prior?.destinationWindowEligible ?? 0) + counts.destinationEligible - (expired?.destinationEligible ?? 0)
  const primaryIntake = run.t > 0 ? counts.primaryAttempts : demand * run.vars.admission * (1 - run.vars.diversion)
  const { provisional, destinationProvisional, ...metrics } = projection(scenario, run, demand, primaryIntake, limits)
  const ratio = windowEligible ? windowGood / windowEligible : provisional
  const destinationRatio = destinationWindowEligible ? destinationWindowGood / destinationWindowEligible : destinationProvisional
  const destinationHealthy = run.vars.destinationLoad === 0
    || (destinationWindowEligible > 0 && destinationRatio >= (scenario.slo.destinationTarget ?? scenario.slo.target)
      && metrics.destinationBacklog <= (scenario.slo.maxDestinationBacklog ?? scenario.slo.maxBacklog ?? 0))
  const healthy = windowEligible > 0 && ratio >= scenario.slo.target
    && metrics.backlog <= (scenario.slo.maxBacklog ?? 0) && metrics.overdue === 0
    && (run.vars.freshUserShare < 1 || metrics.servedLag <= (scenario.slo.maxLag ?? Infinity)) && destinationHealthy
  const { totalLatency, ...operations } = counts
  return {
    t: run.t, demand, ...metrics, ...operations,
    cost: run.vars.cost,
    sensorLag: Math.floor(run.vars.sensorLag),
    windowGood, windowEligible, shortWindowGood, shortWindowEligible, burnRate, shortBurnRate,
    destinationWindowGood, destinationWindowEligible,
    ratio, ratioProvisional: windowEligible === 0, destinationRatio,
    stableFor: healthy ? (prior?.stableFor ?? 0) + 1 : 0,
    observedLatency: counts.successes ? totalLatency / counts.successes : null,
  }
}

export function initialSample(scenario: Scenario, run: SampleState): Sample {
  return sample(scenario, run, Math.round(run.vars.demand), emptyCounts())
}

function issue(work: Work, counts: Counts) {
  if (work.route === primaryKey) counts.primaryAttempts += work.count
  if (work.audience === 'destination') {
    counts.destinationAttempts += work.count
  } else if (work.audience === 'main') {
    counts.attempts += work.count
    if (work.retries) counts.retries += work.count
  }
}

function settle(flight: Flight, scenario: Scenario, run: Run, counts: Counts) {
  if (flight.audience === 'prior') {
    if (flight.result === 'success') counts.legacyCompleted += flight.count
    else if (flight.result === 'timeout') counts.legacyExpired += flight.count
    else counts.legacyErrors += flight.count
    return
  }
  const user = flight.audience === 'main'
  const succeeds = flight.result === 'success'
  if (user && flight.result === 'error') counts.attemptErrors += flight.count
  if (user && flight.result === 'timeout') counts.attemptTimeouts += flight.count
  if (!succeeds && flight.retries < Math.floor(run.vars.retryLimit)) {
    if (canRetryInTime(flight, run)) {
      scheduleRetry(flight, run)
      return
    }
    if (user) counts.suppressedRetries += flight.count
  }
  const older = flight.lag > (scenario.slo.maxLag ?? Infinity)
  const stale = older && flight.needsFresh !== false
  const slow = run.vars.deadline > 0 && flight.latency > run.vars.deadline
  const good = succeeds && !stale && !slow
  if (user) {
    counts.eligible += flight.count
    counts.good += good ? flight.count : 0
    counts.bad += good ? 0 : flight.count
    if (succeeds) {
      counts.successes += flight.count
      counts.stale += stale ? flight.count : 0
      counts.toleratedStale += older && !stale ? flight.count : 0
      counts.slow += slow ? flight.count : 0
      counts.totalLatency += flight.latency * flight.count
    } else if (flight.result === 'error') {
      counts.errors += flight.count
    } else {
      counts.timedOut += flight.count
    }
  } else {
    counts.destinationEligible += flight.count
    counts.destinationGood += good ? flight.count : 0
  }
}

function arrivals(run: Run, counts: Counts) {
  const { vars, seed, t } = run
  const demand = offered(vars, seed, t)
  const admitted = expectedCount(demand, vars.admission, random(seed, t, 2))
  const diverted = expectedCount(admitted, vars.diversion, random(seed, t, 3))
  const regular = admitted - diverted
  const local = Math.round(vars.destinationLoad)
  const rejected = demand - admitted
  counts.arrivals = demand
  counts.shed = rejected
  counts.eligible += rejected
  counts.errors += rejected
  counts.bad += rejected

  const fresh = expectedCount(admitted, vars.freshUserShare, random(seed, t, 5))
  const destinationFresh = freshRouteCount(vars, fresh, diverted, regular,
    expectedCount(diverted, vars.freshUserShare, random(seed, t, 6)))
  const primaryFresh = fresh - destinationFresh
  const common = { attemptAt: t, born: t, retries: 0 }
  const newWork: Work[] = [
    { ...common, count: primaryFresh, audience: 'main', route: primaryKey, needsFresh: true },
    { ...common, count: regular - primaryFresh, audience: 'main', route: primaryKey, needsFresh: false },
    { ...common, count: destinationFresh, audience: 'main', route: destinationKey, needsFresh: true },
    { ...common, count: diverted - destinationFresh, audience: 'main', route: destinationKey, needsFresh: false },
    { ...common, count: local, audience: 'destination', route: destinationKey },
  ]
  // Alternate equal-age cohorts sharing the destination lane. Existing work remains FIFO.
  if (t % 2 === 0) newWork.reverse()
  const enqueued = newWork.filter(work => work.count > 0)
  for (const work of enqueued) issue(work, counts)
  run.work.queue.push(...enqueued)
  return demand
}

function canRetryInTime(flight: Flight, run: Run) {
  const { vars } = run
  if (!vars.deadlineAwareRetry || !vars.deadline) return true
  const alternate = flight.audience === 'main' && flight.route === primaryKey ? vars.retryToDestination : 0
  let bestService = flight.route === destinationKey ? vars.destinationLatency : vars.latency
  if (alternate === 1) bestService = vars.destinationLatency
  else if (alternate > 0) bestService = Math.min(bestService, vars.destinationLatency)
  const elapsedBeforeRetry = (run.t - flight.born + Math.max(1, Math.ceil(vars.retryDelay))) * 1000
  return elapsedBeforeRetry + bestService + vars.sharedLatency <= vars.deadline
}

function scheduleRetry(flight: Flight, run: Run) {
  const { vars, seed, t } = run
  const stream = 500 + flight.born * 11 + flight.retries * 71
  const move = flight.audience === 'main' && flight.route === primaryKey
    ? expectedCount(flight.count, vars.retryToDestination, random(seed, t, stream)) : 0
  const lanes: [Route, number][] = [[flight.route, flight.count - move], [destinationKey, move]]
  const extraSlots = Math.min(12, Math.floor(vars.retryJitter))
  const base = t + Math.max(1, Math.ceil(vars.retryDelay))
  for (const [route, amount] of lanes) {
    if (!amount) continue
    for (let offset = 0, remaining = amount; offset <= extraSlots; offset++) {
      const count = expectedCount(remaining, 1 / (extraSlots - offset + 1), random(seed, t, stream + offset + 5))
      if (!count) continue
      run.work.retries.push({ audience: flight.audience, route, count, born: flight.born, needsFresh: flight.needsFresh,
        attemptAt: base + offset, retries: flight.retries + 1 })
      remaining -= count
    }
  }
}

function enterService(scenario: Scenario, run: Run, counts: Counts, work: Work, count: number) {
  const { vars, t } = run
  const primary = work.route === primaryKey
  const base = (primary ? vars.latency : vars.destinationLatency) + vars.sharedLatency
  const stream = 10 + work.born * 11 + work.retries * 71 + Number(!primary) * 701 + Number(work.audience === 'destination') * 7013
  const tail = primary ? expectedCount(count, vars.tailRate, random(run.seed, t, stream + 3)) : 0
  processService(scenario, run, counts, work, count - tail, base, stream)
  if (tail) processService(scenario, run, counts, work, tail, base + vars.tailLatency, stream + 4)
}

function processService(scenario: Scenario, run: Run, counts: Counts, work: Work, count: number, latency: number, stream: number) {
  const { vars, t } = run
  const primary = work.route === primaryKey
  const lag = primary ? vars.lag : vars.destinationLag
  const waiting = (t - work.attemptAt) * 1000
  const timeout = vars.timeout > 0 && waiting + latency > vars.timeout
  const spent = timeout ? vars.timeout - waiting : latency
  const responseTime = (t - work.born) * 1000 + spent
  const due = t + Math.max(0, Math.ceil(spent / 1000) - 1)
  if (timeout && !vars.cooperativeCancel) {
    const until = t + Math.max(0, Math.ceil(latency / 1000) - 1)
    if (until > due && count) run.work.detached.push({ route: work.route, count, from: due, until })
  }
  const errorRate = primary ? primaryError(vars) : vars.destinationErrorRate
  const errors = timeout ? 0 : expectedCount(count, errorRate, random(run.seed, t, stream))
  const results: [number, Flight['result']][] = timeout ? [[count, 'timeout']] : [[errors, 'error'], [count - errors, 'success']]
  for (const [quantity, result] of results) {
    if (!quantity) continue
    const flight = { ...work, count: quantity, due, lag, latency: responseTime, result }
    if (due === t) settle(flight, scenario, run, counts)
    else run.work.flight.push(flight)
  }
}

function reserveForFresh(scenario: Scenario, run: Run, counts: Counts, slots: Record<Route, number>): Work[] {
  let reserved = Math.floor(slots.primary * run.vars.freshShare)
  if (!reserved) return run.work.queue
  const remaining: Work[] = []
  for (const work of run.work.queue) {
    const fresh = work.audience === 'main' && work.route === primaryKey && work.born === run.t && !work.retries
    const starts = fresh ? Math.min(work.count, reserved) : 0
    if (starts) enterService(scenario, run, counts, work, starts)
    reserved -= starts
    slots.primary -= starts
    if (starts < work.count) remaining.push({ ...work, count: work.count - starts })
  }
  return remaining
}

/** One deterministic second. Inputs and work are already isolated from the previous public Run. */
export function simulateSecond(scenario: Scenario, run: Run): Sample {
  const counts = emptyCounts()
  run.work.detached = run.work.detached.filter(hold => hold.until > run.t)
  const finishing = run.work.flight.filter(flight => flight.due <= run.t)
  run.work.flight = run.work.flight.filter(flight => flight.due > run.t)
  for (const flight of finishing) settle(flight, scenario, run, counts)

  const issuing = run.work.retries.filter(retry => retry.attemptAt <= run.t)
  run.work.retries = run.work.retries.filter(retry => retry.attemptAt > run.t)
  for (const retry of issuing) issue(retry, counts)
  run.work.queue.push(...issuing)
  const demand = arrivals(run, counts)
  run.work.contended = currentContention(run.vars, counts.primaryAttempts, run.work.contended)
  const limits = capacity(run, run.work.contended)
  const slots = { ...limits }
  const queue: Work[] = []
  for (const work of reserveForFresh(scenario, run, counts, slots)) {
    const waited = (run.t - work.attemptAt) * 1000
    if (run.vars.timeout > 0 && waited >= run.vars.timeout) {
      settle({ ...work, due: run.t, lag: 0, latency: (work.attemptAt - work.born) * 1000 + run.vars.timeout, result: 'timeout' }, scenario, run, counts)
      continue
    }
    const starts = Math.min(work.count, slots[work.route])
    if (starts) enterService(scenario, run, counts, work, starts)
    slots[work.route] -= starts
    if (starts < work.count) queue.push({ ...work, count: work.count - starts })
  }
  run.work.queue = queue
  if (run.vars.creditLimit > 0) {
    const dependencyUsed = (limits.primary - slots.primary) * run.vars.dependencyWork
    const remainingBase = run.vars.dependencyCapacity - dependencyUsed
    const accrued = Math.min(remainingBase, run.vars.creditRefill)
    run.work.credits = Math.max(0, Math.min(run.vars.creditLimit, run.work.credits + accrued))
  } else {
    run.work.credits = 0
  }
  return sample(scenario, run, demand, counts, limits)
}
