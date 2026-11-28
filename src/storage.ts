import type { RunRecord } from './engine/index.ts'
import type { Outcome } from './progress.ts'

export const SAVE_KEY = 'ten-minute-shift:saves'
export const SAVE_VERSION = 1

export interface Note {
  t: number
  beforeActions?: number
  kind: 'evidence' | 'hypothesis' | 'finish'
  id: string
}
export interface Journal {
  record: RunRecord
  notes: Note[]
  hypothesis?: string
  reasoning?: string
  finished?: boolean
}
export interface Session {
  id: string
  key?: string
  main: Journal
  alternative?: Journal
  fork?: number
  view: 'main' | 'alternative'
  practice?: boolean
  variant?: string
}
export interface ArchiveEntry {
  outcome: Outcome
  session: Session
}
export interface Save {
  schema: typeof SAVE_VERSION
  session?: Session
  archive: ArchiveEntry[]
  drafts?: Session[]
  practiceHistory?: Session[]
}

export function freshSave(): Save {
  return { schema: SAVE_VERSION, archive: [] }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function int(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0
}
function text(value: unknown, max = 180): value is string {
  return typeof value === 'string' && value.length <= max
}

function isJournal(value: unknown): value is Journal {
  return object(value) && object(value.record) &&
    Array.isArray(value.notes) && value.notes.length <= 500 &&
    value.notes.every(note => object(note) && int(note.t) && (note.beforeActions === undefined || int(note.beforeActions)) && text(note.id) &&
      (note.kind === 'evidence' || note.kind === 'hypothesis' || note.kind === 'finish')) &&
    (value.hypothesis === undefined || text(value.hypothesis)) &&
    (value.reasoning === undefined || text(value.reasoning, 400)) &&
    (value.finished === undefined || typeof value.finished === 'boolean')
}
function isSession(value: unknown): value is Session {
  return object(value) && text(value.id) && (value.key === undefined || text(value.key)) && isJournal(value.main) &&
    (value.view === 'main' || (value.view === 'alternative' && isJournal(value.alternative))) &&
    (value.alternative === undefined || (isJournal(value.alternative) && int(value.fork))) &&
    (value.practice === undefined || typeof value.practice === 'boolean') &&
    (value.variant === undefined || (value.practice === true && text(value.variant)))
}
function isOutcome(value: unknown): value is Outcome {
  return object(value) && text(value.id) && text(value.family) && text(value.skill) &&
    (value.result === 'stable' || value.result === 'partial' || value.result === 'failed') &&
    (typeof value.diagnosed === 'boolean' || value.diagnosed === null) &&
    typeof value.checkedRecovery === 'boolean'
}
export function parseSave(raw: string): Save {
  if (raw.length > 4_000_000) throw new Error('اندازهٔ فایل ذخیره از حد مجاز بیشتر است.')
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('ساختار JSON فایل ذخیره معتبر نیست.')
  }
  if (!object(value) || value.schema !== SAVE_VERSION) {
    throw new Error('نسخهٔ این فایل ذخیره در این نسخهٔ بازی پشتیبانی نمی‌شود.')
  }
  if (!Array.isArray(value.archive) || value.archive.length > 500 ||
      !value.archive.every(entry => object(entry) && isSession(entry.session) &&
        isOutcome(entry.outcome) && entry.outcome.id === entry.session.id) ||
      (value.session !== undefined && !isSession(value.session)) ||
      (value.drafts !== undefined && (!Array.isArray(value.drafts) || value.drafts.length > 200 || !value.drafts.every(isSession))) ||
      (value.practiceHistory !== undefined && (!Array.isArray(value.practiceHistory) || value.practiceHistory.length > 80 || !value.practiceHistory.every(isSession)))) {
    throw new Error('فایل ذخیره ناقص است.')
  }
  return value as unknown as Save
}
export function readLocal(): Save {
  const raw = localStorage.getItem(SAVE_KEY)
  return raw === null ? freshSave() : parseSave(raw)
}
export function writeLocal(save: Save) {
  const raw = JSON.stringify(save)
  parseSave(raw)
  localStorage.setItem(SAVE_KEY, raw)
}
