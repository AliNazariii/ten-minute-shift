import type { ScenarioMeta } from './types.ts'

export const researchExerciseMetadata = {
  handshake: { id: 'first-request', version: 1, title: 'فقط درخواست اول', service: 'bazaar', difficulty: 2, family: 'dependency', skill: 'locate-bottleneck', signal: 'late-payment' },
  expiry: { id: 'same-expiration', version: 1, title: 'مکثِ منظم در بازخوانی', service: 'peyk', difficulty: 3, family: 'cache', skill: 'compare-cohorts', signal: 'late-message' },
  validator: { id: 'checking-an-unchanged-file', version: 1, title: 'فایل تغییر نکرده', service: 'barg', difficulty: 2, family: 'storage', skill: 'locate-bottleneck', signal: 'late-preview' },
  snapshot: { id: 'second-query', version: 1, title: 'در همان پنجره', service: 'peyk', difficulty: 2, family: 'replica', skill: 'verify-freshness', signal: 'stale-value' },
  sync: { id: 'receipt-and-second-copy', version: 1, title: 'رسید دوم کجاست؟', service: 'bazaar', difficulty: 3, family: 'replica', skill: 'protect-users', signal: 'late-payment' },
  unsettled: { id: 'waiting-denominator', version: 1, title: 'شماری هنوز برنگشته', service: 'barg', difficulty: 3, family: 'telemetry', skill: 'verify-recovery', signal: 'late-preview' },
  optional: { id: 'essential-search', version: 1, title: 'فهرست بدون پیشنهاد', service: 'neshan', difficulty: 2, family: 'dependency', skill: 'protect-users', signal: 'slow-results' },
  deepcheck: { id: 'first-page-only', version: 1, title: 'صفحهٔ اول باز می‌شود', service: 'neshan', difficulty: 2, family: 'telemetry', skill: 'compare-cohorts', signal: 'partial-operation' },
} as const satisfies Record<string, ScenarioMeta>

export const researchExerciseIndex: ScenarioMeta[] = Object.values(researchExerciseMetadata)
