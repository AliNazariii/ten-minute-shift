import type { ShiftScenario } from './types.ts'

/** Validated training variations. They never enter the independent catalog. */
export const variants = [
  { id: 'light-queue', caseId: 'preview-delay', title: 'صف آغازین ۳۰۰ کار', backlog: 300, explanation: 'با مازاد ۲۰ کار در ثانیه، تخلیه در ۱۵ گام یک‌ثانیه‌ای انجام می‌شود؛ اولین کاهش در گام اثر است.' },
  { id: 'heavy-queue', caseId: 'preview-delay', title: 'صف آغازین ۹۰۰ کار', backlog: 900, explanation: 'با مازاد ۲۰ کار در ثانیه، تخلیه در ۴۵ گام یک‌ثانیه‌ای انجام می‌شود؛ اولین کاهش در گام اثر است.' },
  { id: 'early-storage', caseId: 'preview-delay-peer', title: 'شروع زودتر با صف ۱۰۰ کار', backlog: 100, explanation: 'افزودن کارگر همچنان محدودیت نوشتن را باز نمی‌کند. جداسازی خروجی کم‌اولویت زودتر اثر می‌گذارد.' },
] as const

export function applyVariant(base: ShiftScenario, id: string): ShiftScenario {
  const variant = variants.find(item => item.id === id && item.caseId === base.id)
  if (!variant) throw new Error('این واریانت برای پرونده موجود نیست.')
  return {
    ...base,
    id: base.id + '~' + variant.id,
    initialBacklog: variant.backlog,
    report: {
      ...base.report,
      cause: base.id === 'preview-delay'
        ? `صف با ${variant.backlog} کار شروع شد. ظرفیت برابر با ورودی فقط به اندازهٔ کارهای تازه جا باز می‌کند و صف تا افزایش ظرفیت کوتاه نمی‌شود.`
        : base.report.cause,
      assumptions: `در این واریانت، صف اولیه ${variant.backlog} کار است. ورودی ثابت و ترتیب صف ابتدا‌به‌انتهاست. هر کار یک واحد ظرفیت از هر مرحله مصرف می‌کند.`,
      simulation: variant.explanation,
    },
  }
}
