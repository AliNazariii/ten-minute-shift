import type { Action, Scenario } from '../engine/index.ts'
import type { ServiceId } from './services.ts'

export const families = {
  saturation: 'اشباع ظرفیت',
  queue: 'صف و عقب‌ماندگی',
  cache: 'کش و انقضای داده',
  replica: 'همانندسازی و تازگی خواندن',
  pool: 'قفل و استخر اتصال',
  dependency: 'وابستگی کند و مهلت پاسخ',
  retries: 'تلاش مجدد و تشدید بار',
  rollout: 'انتشار و پیکربندی',
  routing: 'توزیع بار و ظرفیت مقصد',
  storage: 'ذخیره‌سازی و ورودی‌ـ‌خروجی',
  periodic: 'کار دوره‌ای و هم‌پوشانی',
  telemetry: 'تله‌متری و اعتبار هشدار',
} as const

export type FamilyId = keyof typeof families

export interface ScenarioMeta {
  id: string
  version: number
  title: string
  service: ServiceId
  difficulty: 1 | 2 | 3
  family: FamilyId
  skill: string
  signal: string
}

export interface Evidence {
  id: string
  title: string
  text: string
  rows: { label: string; key: string; from: 'sample' | 'sensor' | 'vars'; unit?: string }[]
  log?: string
  glossary?: { term: string; explanation: string }
  timeCost?: number
}

export interface ShiftScenario extends Scenario {
  meta: ScenarioMeta
  intro: { user: string; alert: string; scope: string; decision: string; teammate: string }
  evidence: Evidence[]
  hypotheses: { id: string; label: string }[]
  sourceIds: string[]
  sloDescription: { eligible: string; good: string; window: string }
  report: {
    origin: 'incident' | 'exercise'
    cause: string
    decisions: string
    restoration: string
    distinction: string
    assumptions: string
    question: string
    reported?: string
    simulation: string
  }
  acceptance: { evidenceId: string; correctHypothesis: string; strategies: string[][]; alternative: string[] }
}

export type CaseBody = Omit<ShiftScenario, 'id' | 'version' | 'meta'>

export function defineShift(meta: ScenarioMeta, body: CaseBody): ShiftScenario {
  return { id: meta.id, version: meta.version, meta, ...body }
}

export function inspect(id: string, title: string, text: string, ...rows: Evidence['rows']): Evidence {
  return { id, title, text, rows }
}

export const sample = (key: string, label: string, unit?: string) => ({ key, label, unit, from: 'sample' as const })
export const sensor = (key: string, label: string, unit?: string) => ({ key, label, unit, from: 'sensor' as const })
export const setting = (key: string, label: string, unit?: string) => ({ key, label, unit, from: 'vars' as const })

export function action(id: string, label: string, description: string, delay: number, set: Action['set'], cost = 0, requires?: Action['requires']): Action {
  return { id, label, description, delay, set, cost, requires, uses: 1 }
}

export const labels = (...labels: string[]) => labels.map((label, index) => ({ id: `h${index + 1}`, label }))
