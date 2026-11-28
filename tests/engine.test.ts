import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  act, advance, availability, branchRun, healthySample, lastSample, outcome, restoreRun, sensorSample,
  startRun, status, summarize, toRecord, validateScenario,
} from '../src/engine/index.ts'
import type { Scenario } from '../src/engine/index.ts'

function fixture(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: 'engine-fixture', version: 1, duration: 100, healthy: {}, actions: [],
    slo: { target: .95, window: 5, stableFor: 4, maxBacklog: 0 },
    ...overrides,
  }
}

test('FIFO chart shows a 600-operation queue emptying in exactly 30 seconds with 20 spare slots', () => {
  const scenario = fixture({ healthy: { demand: 60, capacity: 80, timeout: 0 }, initialBacklog: 600 })
  const start = startRun(scenario)
  const end = advance(scenario, start, 30)
  assert.equal(lastSample(start).backlog, 600)
  assert.deepEqual(end.history.map(sample => sample.backlog), Array.from({ length: 31 }, (_, t) => 600 - 20 * t))
  assert.equal(end.history[29].backlog, 20)
  assert.equal(lastSample(end).backlog, 0)
  assert.equal(lastSample(end).demand, 60)
  assert.equal(lastSample(end).capacity, 80)
})

test('FIFO chart remains at 600 when arrivals and capacity are equal and there is no expiry', () => {
  const scenario = fixture({ healthy: { demand: 60, capacity: 60, timeout: 0 }, initialBacklog: 600 })
  assert.ok(advance(scenario, startRun(scenario), 45).history.every(sample => sample.backlog === 600))
})

test('pending changes survive a save and apply at their effect time once', () => {
  const scenario = fixture({ actions: [{ id: 'warm', label: 'warm', description: '', delay: 6, cost: 2, add: { capacity: 20 } }] })
  const start = advance(scenario, startRun(scenario, 37), 2)
  const pending = advance(scenario, act(scenario, start, 'warm'), 3)
  assert.deepEqual(pending.pending, [{ id: 'warm', at: 2, effectAt: 8 }])
  assert.match(availability(scenario, pending, 'warm')!, /انتظار/)
  const reopened = restoreRun(scenario, JSON.parse(JSON.stringify(toRecord(pending))))
  assert.deepEqual(reopened, pending)
  assert.equal(lastSample(advance(scenario, reopened, 2)).capacity, 90)
  const applied = advance(scenario, reopened, 8)
  assert.equal(applied.history[8].capacity, 110)
  assert.equal(lastSample(applied).capacity, 110)
  assert.equal(lastSample(applied).cost, 2)
  assert.deepEqual(applied.pending, [])
  assert.deepEqual(restoreRun(scenario, toRecord(applied)), applied)
})

test('an alternative decision has the same exogenous arrivals and events but different backlog', () => {
  const scenario = fixture({
    healthy: { demand: 65, capacity: 90, jitter: 11, timeout: 0 }, fault: { capacity: 53 },
    events: [{ at: 16, add: { demand: -5 } }, { at: 19, set: { sensorLag: 3 } }],
    actions: [
      { id: 'grow', label: 'grow', description: '', delay: 5, set: { capacity: 91 } },
      { id: 'restart', label: 'restart', description: '', delay: 5 },
    ],
  })
  const decision = advance(scenario, startRun(scenario, 42), 6)
  const original = advance(scenario, act(scenario, decision, 'grow'), 35)
  const branch = branchRun(scenario, original, 0)
  const alternative = advance(scenario, act(scenario, branch, 'restart'), 35)
  assert.deepEqual(branch, decision)
  assert.deepEqual(original.history.map(sample => sample.arrivals), alternative.history.map(sample => sample.arrivals))
  assert.deepEqual(original.history.map(sample => sample.sensorLag), alternative.history.map(sample => sample.sensorLag))
  assert.equal(lastSample(original).backlog, 0)
  assert.ok(lastSample(alternative).backlog > 100)
  assert.equal(status(scenario, original), 'stable')
  assert.notEqual(outcome(scenario, alternative), 'stable')
  assert.notDeepEqual(advance(scenario, startRun(scenario, 45), 41).history.map(sample => sample.arrivals), original.history.map(sample => sample.arrivals))
})

test('fast-forward speed and read-only inspection leave replay identical', () => {
  const scenario = fixture({ healthy: { jitter: 6 }, fault: { sensorLag: 4 }, actions: [
    { id: 'sample', label: 'sample', description: '', delay: 3, timeCost: 2, add: { capacity: 5 } },
    { id: 'restart', label: 'restart', description: '', delay: 1 },
  ] })
  const initial = act(scenario, startRun(scenario, 12), 'sample')
  assert.equal(initial.t, 2)
  // Same timestamp as the atomic acquisition's arrival.
  const clicked = act(scenario, initial, 'restart')
  let stepped = clicked
  for (let second = 0; second < 30; second++) {
    sensorSample(stepped)
    healthySample(scenario)
    lastSample(stepped)
    stepped = advance(scenario, stepped)
  }
  assert.deepEqual(stepped, advance(scenario, clicked, 30))
  assert.deepEqual(restoreRun(scenario, toRecord(stepped)), stepped)
  assert.throws(() => restoreRun(scenario, { ...toRecord(stepped), t: 1 }), /atomic/)
})

test('three attempts settle a single successful user operation', () => {
  const scenario = fixture({
    healthy: { demand: 1, capacity: 5, retryLimit: 2, deadline: 4000 }, fault: { errorRate: 1 },
    events: [{ at: 2, set: { demand: 0 } }],
    actions: [{ id: 'repair', label: 'repair', description: '', delay: 0, set: { errorRate: 0 } }],
  })
  const failedTwice = advance(scenario, startRun(scenario), 2)
  assert.equal(summarize(scenario, failedTwice).eligible, 0)
  assert.equal(summarize(scenario, failedTwice).unresolved, 1)
  const settled = advance(scenario, act(scenario, failedTwice, 'repair'), 1)
  assert.deepEqual(summarize(scenario, settled), {
    arrivals: 1, successes: 1, eligible: 1, good: 1, attempts: 3, retries: 2, impactedSeconds: 0,
    unresolved: 0, stableFor: 1, stableSince: null, cost: 0,
  })
  assert.equal(lastSample(settled).observedLatency, 2120)
})

test('slow service respects the attempt timeout and distinguishes in-flight work from failure', () => {
  const scenario = fixture({ healthy: { demand: 2, timeout: 1500, deadline: 800 }, fault: { latency: 2300 } })
  const start = startRun(scenario)
  const first = advance(scenario, start)
  assert.equal(lastSample(first).inFlight, 2)
  assert.equal(lastSample(first).timedOut, 0)
  const second = advance(scenario, first)
  assert.equal(lastSample(second).inFlight, 2)
  assert.equal(lastSample(second).timedOut, 2)
  assert.equal(lastSample(second).eligible, 2)
  assert.equal(lastSample(second).attempts, 2)
  assert.equal(summarize(scenario, second).unresolved, 2)
})

test('routing away from stale data helps only if both groups fit on the destination', () => {
  const scenario = fixture({
    healthy: { demand: 60, destinationCapacity: 80, destinationLoad: 15, timeout: 4000, deadline: 950 },
    fault: { lag: 40 },
    slo: { target: .95, window: 5, stableFor: 4, maxLag: 1 },
    actions: [
      { id: 'move', label: 'move', description: '', delay: 2, set: { diversion: 1 } },
      { id: 'shrink', label: 'shrink', description: '', delay: 0, set: { destinationCapacity: 62 } },
    ],
  })
  const start = startRun(scenario)
  assert.equal(healthySample(scenario).ratio, 1)
  assert.equal(lastSample(start).ratio, 0)
  const base = advance(scenario, act(scenario, start, 'move'), 15)
  assert.equal(lastSample(base).lag, 40)
  assert.equal(lastSample(base).servedLag, 0)
  assert.equal(status(scenario, base), 'stable')
  const oversubscribed = advance(scenario, act(scenario, act(scenario, start, 'move'), 'shrink'), 15)
  assert.ok(lastSample(oversubscribed).destinationBacklog > 0)
  assert.ok(lastSample(oversubscribed).destinationRatio < .95)
  assert.notEqual(status(scenario, oversubscribed), 'stable')
})

test('an old sensor can precede an incident while live customer outcomes reflect it', () => {
  const scenario = fixture({ fault: { errorRate: 1, sensorLag: 4 } })
  const run = advance(scenario, startRun(scenario), 2)
  assert.equal(lastSample(run).ratio, 0)
  assert.equal(sensorSample(run).t, -2)
  assert.equal(sensorSample(run).ratio, 1)
  const later = advance(scenario, run, 3)
  assert.equal(sensorSample(later).t, 1)
  assert.equal(sensorSample(later).ratio, 0)
})

test('rolling SLO and stability use the declared window and require observed outcomes', () => {
  const scenario = fixture({
    healthy: { demand: 1 }, fault: { errorRate: 1 }, events: [{ at: 3, set: { errorRate: 0 } }],
    slo: { target: 1, window: 3, stableFor: 2 },
  })
  const run = advance(scenario, startRun(scenario), 6)
  assert.equal(run.history[0].ratioProvisional, true)
  assert.equal(run.history[2].ratio, 0)
  assert.equal(run.history[3].ratio, 1 / 3)
  assert.equal(run.history[4].ratio, 2 / 3)
  assert.equal(run.history[5].ratio, 1)
  assert.equal(run.history[5].stableFor, 1)
  assert.equal(run.history[6].stableFor, 2)
  assert.equal(summarize(scenario, run).stableSince, 5)
})

test('protects independent traffic and the SLO threshold, and rejects invalid saves', () => {
  const scenario = fixture({ actions: [{ id: 'bad', label: 'bad', description: '', delay: 0, set: { demand: 0 } }] })
  assert.throws(() => validateScenario(scenario), /demand/)
  const noCheat = fixture({ fault: { deadline: 5000 } })
  assert.throws(() => validateScenario(noCheat), /deadline/)
  const base = fixture()
  const good = toRecord(startRun(base, 321))
  for (const invalid of [null, {}, { ...good, seed: 1.5 }, { ...good, modelVersion: 0 }, { ...good, t: 1000 }, { ...good, actions: [false] }]) {
    assert.throws(() => restoreRun(base, invalid))
  }
  assert.deepEqual(restoreRun(base, good), startRun(base, 321))
})

test('fast admission decisions preserve arrivals while improving capacity and tracking rejected users', () => {
  const scenario = fixture({
    healthy: { demand: 100, capacity: 100, overloadAt: 85, overloadedCapacity: 25, timeout: 0 },
    actions: [{ id: 'shed', label: 'shed', description: '', delay: 0, set: { admission: .8 } }],
  })
  const run = startRun(scenario)
  const peak = advance(scenario, run)
  const limited = advance(scenario, act(scenario, run, 'shed'))
  assert.equal(lastSample(peak).capacity, 25)
  assert.equal(lastSample(limited).capacity, 100)
  assert.equal(lastSample(limited).arrivals, lastSample(peak).arrivals)
  assert.equal(lastSample(limited).good, 80)
  assert.equal(lastSample(limited).bad, 20)
  assert.equal(lastSample(limited).shed, 20)
  assert.equal(lastSample(limited).eligible, 100)
})

test('tail timeouts can use a fast retry route without doubling the unique SLO denominator', () => {
  const scenario = fixture({
    healthy: { demand: 50, capacity: 82, deadline: 1800, timeout: 375, retryLimit: 1, destinationLoad: 10, destinationCapacity: 38 },
    fault: { tailRate: .4, tailLatency: 2200 },
    actions: [{ id: 'bounded-fallback', label: 'fallback', description: '', delay: 0, set: { retryToDestination: 1 } }],
  })
  const start = startRun(scenario)
  const routed = advance(scenario, act(scenario, start, 'bounded-fallback'), 10)
  assert.equal(lastSample(routed).attemptTimeouts, 20)
  assert.equal(lastSample(routed).good, 50)
  assert.equal(lastSample(routed).eligible, 50)
  assert.equal(lastSample(routed).destinationEligible, 10)
  assert.equal(lastSample(routed).destinationRatio, 1)
  assert.equal(summarize(scenario, routed).unresolved, 20)
  assert.equal(outcome(scenario, routed), 'stable')
})

test('bounded jitter distributes the same failed operations across multiple later seconds', () => {
  const scenario = fixture({
    healthy: { demand: 60, capacity: 90, deadline: 6500, retryLimit: 1 },
    fault: { errorRate: 1 },
    events: [{ at: 2, set: { demand: 0, errorRate: 0 } }],
    actions: [{ id: 'spread', label: 'spread', description: '', delay: 0, set: { retryJitter: 4 } }],
  })
  const start = startRun(scenario)
  const uniform = advance(scenario, start, 12)
  const spread = advance(scenario, act(scenario, start, 'spread'), 12)
  const retryCounts = (run: typeof spread) => run.history.map(sample => sample.retries).filter(Boolean)
  assert.deepEqual(retryCounts(uniform), [60])
  assert.deepEqual(retryCounts(spread), [12, 12, 12, 12, 12])
  assert.equal(summarize(scenario, uniform).good, summarize(scenario, spread).good)
})

test('burn rate follows weighted settled operations across long and short windows', () => {
  const scenario = fixture({
    healthy: { demand: 100 }, fault: { errorRate: .02 },
    events: [{ at: 1, set: { capacity: 110 } }, { at: 4, set: { demand: 20, errorRate: .1 } }],
    slo: { target: .99, window: 5, shortWindow: 2, stableFor: 2 },
  })
  const sample = lastSample(advance(scenario, startRun(scenario), 5))
  assert.equal(sample.windowEligible, 340)
  assert.equal(sample.shortWindowEligible, 40)
  assert.ok(Math.abs(sample.shortBurnRate! - 10) < 1e-10)
  assert.ok(Math.abs(sample.burnRate! - 10 / 340 / .01) < 1e-10)
})

test('reserving fresh starts preserves old work and shows both groups using the same slots', () => {
  const scenario = fixture({
    healthy: { demand: 55, capacity: 65, timeout: 0, deadline: 900 }, initialBacklog: 195, initialBacklogAge: 5,
    actions: [{ id: 'reserve', label: 'reserve', description: '', delay: 0, set: { freshShare: .85 } }],
  })
  const start = startRun(scenario)
  const fifo = lastSample(advance(scenario, start))
  const reserved = lastSample(advance(scenario, act(scenario, start, 'reserve')))
  assert.equal(fifo.legacyCompleted, 65)
  assert.equal(reserved.legacyCompleted, 10)
  assert.equal(reserved.good, 55)
  assert.equal(fifo.good, 0)
  assert.equal(reserved.backlog, fifo.backlog)
  assert.equal(reserved.legacyBacklog, 185)
  assert.equal(reserved.oldestBacklogAge, 6)
})

test('in-flight requests reduce concurrent start slots in subsequent seconds', () => {
  const scenario = fixture({ healthy: { demand: 12, capacity: 30, concurrency: 12, latency: 2400, timeout: 0 } })
  const run = advance(scenario, startRun(scenario), 3)
  assert.deepEqual(run.history.map(sample => sample.capacity), [12, 12, 0, 12])
  assert.deepEqual(run.history.map(sample => sample.inFlight), [0, 12, 12, 12])
  assert.equal(run.history[2].backlog, 12)
})

test('under hysteresis, the same offered demand can be safe or unsafe based on past overload', () => {
  const scenario = fixture({
    healthy: { demand: 80, capacity: 110, overloadAt: 98, recoverAt: 62, overloadedCapacity: 43 },
    fault: { demand: 106 }, events: [{ at: 2, set: { demand: 80 } }, { at: 6, set: { admission: 1 } }],
    actions: [{ id: 'step-down', label: 'step-down', description: '', delay: 0, set: { admission: .7 } }],
  })
  const latched = advance(scenario, startRun(scenario), 3)
  assert.equal(lastSample(latched).contended, 1)
  assert.equal(lastSample(latched).capacity, 43)
  const recovered = advance(scenario, act(scenario, latched, 'step-down'), 5)
  assert.equal(recovered.vars.admission, 1)
  assert.equal(lastSample(recovered).contended, 0)
  assert.equal(lastSample(recovered).capacity, 110)
  assert.deepEqual(restoreRun(scenario, toRecord(recovered)), recovered)
})

test('freshness steering preserves destination load while protecting need-to-see-current operations', () => {
  const scenario = fixture({
    healthy: { demand: 60, diversion: .3, freshUserShare: .3, destinationCapacity: 30, destinationLoad: 10 },
    fault: { lag: 30 }, slo: { target: .99, window: 4, stableFor: 2, maxLag: 1 },
    actions: [{ id: 'steer', label: 'steer', description: '', delay: 0, set: { freshnessSteering: 1 } }],
  })
  const run = startRun(scenario)
  assert.ok(lastSample(advance(scenario, run, 8)).stale > 0)
  const targeted = advance(scenario, act(scenario, run, 'steer'), 8)
  assert.equal(lastSample(targeted).stale, 0)
  assert.equal(lastSample(targeted).toleratedStale, 42)
  assert.equal(lastSample(targeted).good, 60)
  assert.equal(lastSample(targeted).destinationEligible, 10)
  assert.equal(outcome(scenario, targeted), 'stable')
})

test('deadline-aware retry keeps a fast recovery but does not send an already late retry', () => {
  const scenario = fixture({
    healthy: { demand: 10, retryLimit: 1, deadline: 1450, timeout: 1700, deadlineAwareRetry: 1 },
    fault: { latency: 2400 }, events: [{ at: 2, set: { demand: 0, latency: 100 } }],
  })
  const run = advance(scenario, startRun(scenario), 5)
  assert.equal(run.history[2].suppressedRetries, 10)
  assert.equal(summarize(scenario, run).attempts, 10)
  assert.equal(summarize(scenario, run).eligible, 10)
  assert.equal(summarize(scenario, run).good, 0)
})
