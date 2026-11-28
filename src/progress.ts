import type { ScenarioMeta } from './content/catalog.ts'

export interface Outcome {
  id: string
  family: string
  skill: string
  result: 'stable' | 'partial' | 'failed'
  diagnosed: boolean | null
  checkedRecovery: boolean
}

export function nextShift(catalog: readonly ScenarioMeta[], history: readonly Outcome[], mode: 'discover' | 'review' = 'discover') {
  if (!catalog.length) return undefined
  const seen = new Set(history.map(outcome => outcome.id))
  const recent = history.slice(-3)
  const last = recent.at(-1)
  const lastCase = catalog.find(item => item.id === last?.id)
  const unseen = catalog.filter(item => !seen.has(item.id))
  if (!last && mode === 'discover') return catalog[0]

  if (mode === 'review') {
    const weak = history.slice(0, -2).reverse().find(outcome =>
      (outcome.result !== 'stable' || outcome.diagnosed === false) &&
      !recent.some(current => current.skill === outcome.skill && current.result === 'stable' && current.diagnosed === true),
    )
    const practice = weak && catalog.filter(item => item.id !== weak.id && item.skill === weak.skill)
    if (practice && practice.length) {
      return practice.find(item => !seen.has(item.id)) ?? practice.find(item => !recent.some(outcome => outcome.id === item.id)) ?? practice[0]
    }
  }
  const pool = unseen.length ? unseen : catalog.filter(item => item.id !== last?.id)
  const level = seen.size < 3 ? 1 : seen.size < 12 ? 2 : 3
  let best: ScenarioMeta | undefined
  let bestScore = -Infinity
  pool.forEach(item => {
    const score = (item.service !== lastCase?.service ? 3 : 0) +
      (item.family !== lastCase?.family ? 4 : 0) +
      (item.signal !== lastCase?.signal ? 2 : 0) +
      (item.skill !== lastCase?.skill ? 2 : 0) -
      Math.max(0, item.difficulty - level) * 9 -
      recent.filter(entry => entry.family === item.family).length * 2
    if (score > bestScore) {
      best = item
      bestScore = score
    }
  })
  return best ?? catalog[0]
}
