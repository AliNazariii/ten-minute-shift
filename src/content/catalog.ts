import { mechanismIndex } from './mechanism-index.ts'
import { deskMeta } from './desk-meta.ts'
import { shiftIndex } from './index-data.ts'
import { researchExerciseIndex } from './research-exercise-index.ts'
import { recoveryIndex } from './recovery-index.ts'
import { engineBatchIndex } from './engine-batch-index.ts'
import { adaptedIndex } from './incident-shifts-index.ts'
import { followupIncidentIndex } from './followup-incident-index.ts'
import { incidentResearchIndex } from './incident-research-index.ts'
import type { ScenarioMeta, ShiftScenario } from './types.ts'

export { families } from './types.ts'
export { services } from './services.ts'
export type { Evidence, ScenarioMeta, ShiftScenario } from './types.ts'

type ScenarioLoader = () => Promise<ShiftScenario>

function batchLoaders(index: readonly ScenarioMeta[], load: () => Promise<readonly ShiftScenario[]>) {
  return Object.fromEntries(index.map(({ id }): [string, ScenarioLoader] => [id, async () => {
    const scenario = (await load()).find(candidate => candidate.id === id)
    if (!scenario) throw new Error(`Missing content: ${id}`)
    return scenario
  }]))
}

const loaders: Record<string, ScenarioLoader> = {
  'reopened-note': () => import('./cases/pilots.ts').then(cases => cases.reopened),
  'preview-delay': () => import('./cases/pilots.ts').then(cases => cases.queue),
  'preview-delay-peer': () => import('./cases/pilots.ts').then(cases => cases.storage),
  'earlier-offer': () => import('./cases/interactive.ts').then(cases => cases.cache),
  'evening-search': () => import('./cases/interactive.ts').then(cases => cases.saturation),
  'order-receipt': () => import('./cases/interactive.ts').then(cases => cases.pool),
  'approval-wait': () => import('./cases/interactive.ts').then(cases => cases.dependency),
  'repeat-delivery': () => import('./cases/interactive.ts').then(cases => cases.retries),
  'search-subset': () => import('./cases/advanced.ts').then(cases => cases.rollout),
  'east-path': () => import('./cases/advanced.ts').then(cases => cases.routing),
  'second-run': () => import('./cases/advanced.ts').then(cases => cases.periodic),
  'after-the-alert': () => import('./cases/advanced.ts').then(cases => cases.telemetry),
  'quiet-graphs': () => import('./cases/incident-shifts.ts').then(cases => cases.slack),
  'workspace-morning': () => import('./cases/incident-shifts.ts').then(cases => cases.atlassian),
  'warm-inbox': () => import('./cases/incident-shifts.ts').then(cases => cases.roblox),
  'yesterday-folder': () => import('./cases/incident-shifts.ts').then(cases => cases.gitlab),
  'more-runners': () => import('./cases/incident-shifts.ts').then(cases => cases.lambda),
  'two-bank-routes': () => import('./cases/incident-shifts.ts').then(cases => cases.kv),
  'doors-back-open': () => import('./cases/incident-shifts.ts').then(cases => cases.meta),
  'same-config-two-zones': () => import('./cases/incident-shifts.ts').then(cases => cases.rings),
  ...batchLoaders(incidentResearchIndex, () => import('./cases/incident-research-batch.ts').then(cases => cases.incidentResearchBatch)),
  ...batchLoaders(engineBatchIndex, () => import('./cases/engine-batch.ts').then(cases => cases.engineBatch)),
  ...batchLoaders(Object.values(recoveryIndex), () => import('./cases/recovery.ts').then(cases => cases.recoveryBatch)),
  ...batchLoaders(followupIncidentIndex, () => import('./cases/followup-incidents.ts').then(cases => cases.followupIncidentBatch)),
  ...batchLoaders(deskMeta, () => import('./cases/desk-batch.ts').then(cases => cases.deskCases)),
  ...batchLoaders(Object.values(mechanismIndex), () => import('./cases/mechanisms.ts').then(cases => cases.mechanismBatch)),
  ...batchLoaders(researchExerciseIndex, () => import('./cases/research-exercises.ts').then(cases => cases.researchExerciseBatch)),
}

export const catalog: ScenarioMeta[] = [
  ...Object.values(shiftIndex),
  ...Object.values(adaptedIndex),
  ...incidentResearchIndex,
  ...engineBatchIndex,
  ...Object.values(recoveryIndex),
  ...followupIncidentIndex,
  ...deskMeta,
  ...Object.values(mechanismIndex),
  ...researchExerciseIndex,
]

export async function loadScenario(id: string): Promise<ShiftScenario> {
  const loader = Object.hasOwn(loaders, id) ? loaders[id] : undefined
  if (!loader) throw new Error(`Unknown shift: ${id}`)
  return loader()
}
