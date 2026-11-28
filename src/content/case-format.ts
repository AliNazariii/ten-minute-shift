import { defineShift, type CaseBody, type ScenarioMeta } from './types.ts'

type DescribedCase = Omit<CaseBody, 'sloDescription' | 'report'> & {
  eligible: string
  good: string
  report: Omit<CaseBody['report'], 'origin'>
}

function describe(meta: ScenarioMeta, origin: CaseBody['report']['origin'], { eligible, good, report, ...body }: DescribedCase) {
  const percentage = (body.slo.target * 100).toLocaleString('fa-IR')
  const windowSeconds = body.slo.window.toLocaleString('fa-IR')
  const stableSeconds = body.slo.stableFor.toLocaleString('fa-IR')
  return defineShift(meta, {
    ...body,
    sloDescription: {
      eligible,
      good,
      window: `هدف ${percentage}٪ از عملیات دارای نتیجهٔ نهایی در آخرین ${windowSeconds} ثانیهٔ شبیه‌سازی؛ حداقل ${stableSeconds} ثانیه پایداری همراه با تخلیهٔ صف و سلامت مسیرهای مشمول.`,
    },
    report: { ...report, origin },
  })
}

export const incident = (meta: ScenarioMeta, body: DescribedCase) => describe(meta, 'incident', body)
export const exercise = (meta: ScenarioMeta, body: DescribedCase) => describe(meta, 'exercise', body)
