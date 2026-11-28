import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/content/catalog.ts'
import { nextShift, type Outcome } from '../src/progress.ts'
import { parseSave, freshSave } from '../src/storage.ts'

function result(item: typeof catalog[number], diagnosed: boolean | null): Outcome {
  return { id: item.id, family: item.family, skill: item.skill, result: diagnosed ? 'stable' : 'partial', diagnosed, checkedRecovery: !!diagnosed }
}

for (const profile of ['novice', 'experienced', 'interrupted'] as const) {
  test(`discovery visits every current independent case before repeating for ${profile}`, () => {
    const history: Outcome[] = []
    const families = new Set()
    for (let step = 0; step < catalog.length; step++) {
      const next = nextShift(catalog, history)!
      assert(next)
      assert(!history.some(previous => previous.id === next.id))
      if (profile === 'interrupted' && step % 3 === 0) {
        assert.equal(nextShift(catalog, history)?.id, next.id)
      }
      const diagnosed = profile === 'experienced' ? true : step % 3 === 0 ? null : false
      if (step > 0 && catalog.length > 2) assert.notEqual(next.id, history.at(-1)?.id)
      families.add(next.family)
      history.push(result(next, diagnosed))
    }
    assert.equal(families.size, new Set(catalog.map(item => item.family)).size)
    assert.notEqual(nextShift(catalog, history)?.id, history.at(-1)?.id)
  })
}

test('review revisits a weak skill after intervening shifts using a different case', () => {
  const candidates = catalog.find(first => catalog.some(second => first.id !== second.id && first.skill === second.skill))
  assert(candidates)
  const unrelated = catalog.filter(item => item.skill !== candidates.skill).slice(0, 2)
  assert.equal(unrelated.length, 2)
  const recommended = nextShift(catalog, [result(candidates, false), ...unrelated.map(item => result(item, true))], 'review')
  assert.equal(recommended?.skill, candidates.skill)
  assert.notEqual(recommended?.id, candidates.id)
})
test('save parser preserves versions and rejects invalid or oversized containers', () => {
  assert.deepEqual(parseSave(JSON.stringify(freshSave())), freshSave())
  assert.throws(() => parseSave('{bad'))
  assert.throws(() => parseSave('{"schema":2,"archive":[]}'))
  assert.throws(() => parseSave('{"schema":1,"archive":[{}]}'))
  assert.throws(() => parseSave('{"schema":1,"archive":[],"drafts":{}}'))
  assert.throws(() => parseSave(' '.repeat(4_000_001)))
})

test('training variants are separate and reproduce a valid recovery across seeds', async () => {
  const { variants, applyVariant } = await import('../src/content/variants.ts')
  const { loadScenario } = await import('../src/content/catalog.ts')
  const { advance, act, lastSample, outcome, restoreRun, startRun, toRecord } = await import('../src/engine/index.ts')
  for (const variant of variants) {
    const scenario = applyVariant(await loadScenario(variant.caseId), variant.id)
    assert(!catalog.some(item => item.id === scenario.id))
    for (const seed of [0, 73, 0xFFFF_FFFF]) {
      const first = startRun(scenario, seed)
      assert.equal(lastSample(first).backlog, variant.backlog)
      const intervention = scenario.acceptance.strategies[0][0]
      const carried = act(scenario, first, intervention)
      const end = advance(scenario, restoreRun(scenario, toRecord(carried)), scenario.duration)
      assert.equal(outcome(scenario, end), 'stable')
      assert.equal(lastSample(end).backlog, 0)
    }
  }
})
