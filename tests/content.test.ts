import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, families, loadScenario, services } from '../src/content/catalog.ts'
import type { ShiftScenario } from '../src/content/types.ts'
import { sources } from '../src/content/sources.ts'
import { act, advance, availability, healthySample, lastSample, outcome, restoreRun, sensorSample, startRun, summarize, toRecord } from '../src/engine/index.ts'

function execute(scenario: ShiftScenario, ids: string[], startAt: number, seed: number) {
  let run = advance(scenario, startRun(scenario, seed), startAt)
  for (const id of ids) {
    while (availability(scenario, run, id) && run.pending.length && run.t < scenario.duration) run = advance(scenario, run)
    assert.equal(availability(scenario, run, id), null, `${id} must be accessible`)
    run = act(scenario, run, id)
  }
  return advance(scenario, run, scenario.duration - run.t)
}

test('catalog IDs are unique and all twelve families have playable cases', () => {
  assert.equal(new Set(catalog.map(row => row.id)).size, catalog.length)
  assert.deepEqual(new Set(catalog.map(row => row.family)), new Set(Object.keys(families)))
  for (const meta of catalog) {
    assert.match(meta.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.ok(Object.hasOwn(services, meta.service))
  }
})

for (const meta of catalog) {
  test(`${meta.id}: source, observable fault, decision, recovery and replay`, async () => {
    const scenario = await loadScenario(meta.id)
    assert.deepEqual(scenario.meta, meta)
    assert.equal(scenario.id, meta.id)
    assert.equal(scenario.version, meta.version)
    assert.ok(scenario.sourceIds.length > 0)
    for (const id of scenario.sourceIds) {
      assert.ok(sources[id]?.url.startsWith('https://'), `missing primary source: ${id}`)
    }
    if (scenario.report.origin === 'incident') {
      assert.ok(scenario.report.reported)
      assert.ok(scenario.sourceIds.some(id => sources[id].incidentDate))
    }
    assert.ok(Object.values(scenario.intro).every(text => text.length > 10))
    assert.ok(Object.values(scenario.sloDescription).every(text => text.length > 10))
    assert.ok(Object.values(scenario.report).every(text => text.length > 5))
    assert.ok(scenario.hypotheses.length >= 2)
    assert.ok(scenario.hypotheses.some(option => option.id === scenario.acceptance.correctHypothesis))
    assert.ok(scenario.actions.length >= 2)
    assert.ok(scenario.acceptance.strategies.length > 0)

    const baseline = healthySample(scenario)
    assert.ok(baseline.ratio >= scenario.slo.target, 'healthy baseline must meet the user target')
    assert.ok(baseline.destinationRatio >= (scenario.slo.destinationTarget ?? scenario.slo.target), 'healthy baseline must meet the destination target')
    const seed = 418
    const fault = startRun(scenario, seed)
    const atEvidence = scenario.evidence.find(evidence => evidence.id === scenario.acceptance.evidenceId)
    assert.ok(atEvidence && atEvidence.rows.length, 'diagnostic evidence should be accessible from the normal desk')
    const witnessTime = Math.max(atEvidence.timeCost ?? 0, 3)
    const atDecision = advance(scenario, fault, witnessTime)
    const faultSample = lastSample(fault)
    const decisionSample = lastSample(atDecision)
    assert.ok(faultSample.ratio < scenario.slo.target || faultSample.destinationRatio < (scenario.slo.destinationTarget ?? scenario.slo.target)
      || faultSample.backlog > (scenario.slo.maxBacklog ?? 0) || decisionSample.ratio < scenario.slo.target,
    'fault must have a measurable user-facing manifestation')
    for (const evidence of scenario.evidence) {
      for (const row of evidence.rows) {
        assert.ok(Object.hasOwn(row.from === 'vars' ? atDecision.vars : row.from === 'sensor' ? sensorSample(atDecision) : decisionSample, row.key), `unknown evidence field ${row.key}`)
      }
    }
    for (const replaySeed of [0, seed, 0xFFFF_FFFF]) {
      const successfulRuns = scenario.acceptance.strategies.map(ids => execute(scenario, ids, witnessTime, replaySeed))
      successfulRuns.forEach((run, index) => assert.equal(outcome(scenario, run), 'stable',
        `strategy ${scenario.acceptance.strategies[index].join(', ')} must recover at seed ${replaySeed}`))
      const intended = successfulRuns[0]
      const alternate = execute(scenario, scenario.acceptance.alternative, witnessTime, replaySeed)
      assert.deepEqual(intended.history.map(sample => sample.arrivals), alternate.history.map(sample => sample.arrivals), 'counterfactual inputs must be held fixed')
      const intendedGood = summarize(scenario, intended).good
      const alternateGood = summarize(scenario, alternate).good
      const destinationGood = (run: typeof intended) => run.history.reduce((count, sample) => count + sample.destinationGood, 0)
      assert.ok(intendedGood > alternateGood || (intendedGood === alternateGood && destinationGood(intended) > destinationGood(alternate)),
        `the intended decision should improve user outcomes in at least one audience at seed ${replaySeed}`)
      assert.deepEqual(restoreRun(scenario, toRecord(intended)), intended)
    }
  })
}

test('incident adaptations have unique independently sourced parent events', async () => {
  const seen = new Set<string>()
  for (const meta of catalog) {
    const scenario = await loadScenario(meta.id)
    if (scenario.report.origin === 'exercise') continue
    const incident = scenario.sourceIds.find(id => sources[id]?.incidentDate)
    assert.ok(incident && !seen.has(incident), `${scenario.id} duplicates a historic incident`)
    seen.add(incident)
  }
})
