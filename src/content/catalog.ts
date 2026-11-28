import { deskMeta } from './desk-meta.ts'
import { shiftIndex } from './index-data.ts'
import { recoveryIndex } from './recovery-index.ts'
import { engineBatchIndex } from './engine-batch-index.ts'
import { adaptedIndex } from './incident-shifts-index.ts'
import { followupIncidentIndex } from './followup-incident-index.ts'
import { incidentResearchIndex } from './incident-research-index.ts'
import type { ScenarioMeta, ShiftScenario } from './types.ts'

export { families } from './types.ts'
export { services } from './services.ts'
export type { Evidence, ScenarioMeta, ShiftScenario } from './types.ts'

const loaders: Record<string, () => Promise<ShiftScenario>> = {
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
  ...Object.fromEntries(Object.values(recoveryIndex).map(meta => [meta.id, async () => {
    const { recoveryBatch } = await import('./cases/recovery.ts')
    const scenario = recoveryBatch.find(candidate => candidate.id === meta.id)
    if (!scenario) throw new Error(`Missing content: ${meta.id}`)
    return scenario
  }])),
  ...Object.fromEntries(deskMeta.map(meta => [meta.id, async () => {
    const { loadDeskCase } = await import('./cases/desk-batch.ts')
    return loadDeskCase(meta.id)
  }])),
  ...Object.fromEntries(engineBatchIndex.map(meta => [meta.id, async () => {
    const { engineBatch } = await import('./cases/engine-batch.ts')
    const scenario = engineBatch.find(candidate => candidate.id === meta.id)
    if (!scenario) throw new Error(`Missing content: ${meta.id}`)
    return scenario
  }])),
  ...Object.fromEntries(followupIncidentIndex.map(meta => [meta.id, async () => {
    const { followupIncidentBatch } = await import('./cases/followup-incidents.ts')
    const scenario = followupIncidentBatch.find(candidate => candidate.id === meta.id)
    if (!scenario) throw new Error(`Missing content: ${meta.id}`)
    return scenario
  }])),
  ...Object.fromEntries(incidentResearchIndex.map(meta => [meta.id, async () => {
    const { incidentResearchBatch } = await import('./cases/incident-research-batch.ts')
    const scenario = incidentResearchBatch.find(candidate => candidate.id === meta.id)
    if (!scenario) throw new Error(`Missing content: ${meta.id}`)
    return scenario
  }])),
}

export const catalog: ScenarioMeta[] = [...Object.values(shiftIndex), ...Object.values(adaptedIndex), ...incidentResearchIndex, ...engineBatchIndex, ...Object.values(recoveryIndex), ...followupIncidentIndex, ...deskMeta].filter(meta => Object.hasOwn(loaders, meta.id))

export async function loadScenario(id: string): Promise<ShiftScenario> {
  const loader = Object.hasOwn(loaders, id) ? loaders[id] : undefined
  if (!loader) throw new Error(`Unknown shift: ${id}`)
  return loader()
}
