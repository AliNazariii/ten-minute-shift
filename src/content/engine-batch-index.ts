import type { ScenarioMeta } from './types.ts'

export const engineBatchMeta = {
  promotion: { id: 'promotion-spike', version: 1, title: 'دقایق اول فروش', service: 'bazaar', difficulty: 3, family: 'saturation', skill: 'protect-users', signal: 'late-payment' },
  deadlineTail: { id: 'deadline-tail', version: 1, title: 'سفارش پشت صفحهٔ انتظار', service: 'bazaar', difficulty: 3, family: 'dependency', skill: 'compare-cohorts', signal: 'late-payment' },
  retryWave: { id: 'retry-wave', version: 1, title: 'هم‌زمان دوباره تلاش می‌شود', service: 'peyk', difficulty: 3, family: 'retries', skill: 'protect-users', signal: 'late-message' },
  sharedCanary: { id: 'shared-search-path', version: 1, title: 'دو نسخه، یک مکث', service: 'neshan', difficulty: 3, family: 'rollout', skill: 'locate-bottleneck', signal: 'slow-results' },
  budget: { id: 'quiet-error-budget', version: 1, title: 'شمار خطا کم به نظر می‌رسد', service: 'barg', difficulty: 3, family: 'telemetry', skill: 'compare-cohorts', signal: 'late-preview' },
  freshQueue: { id: 'resume-new-uploads', version: 1, title: 'فایل تازه، صف قدیمی', service: 'barg', difficulty: 2, family: 'queue', skill: 'protect-users', signal: 'late-preview' },
  poolOccupancy: { id: 'connections-that-stay-open', version: 1, title: 'اتصال‌ها آزاد نمی‌شوند', service: 'bazaar', difficulty: 3, family: 'pool', skill: 'locate-bottleneck', signal: 'late-payment' },
  coldCache: { id: 'after-the-restart', version: 1, title: 'بعد از راه‌اندازی دوباره', service: 'neshan', difficulty: 2, family: 'cache', skill: 'locate-bottleneck', signal: 'slow-results' },
  expiredJobs: { id: 'already-missed-deadline', version: 1, title: 'کارهای پشت مهلت', service: 'barg', difficulty: 2, family: 'queue', skill: 'protect-users', signal: 'late-preview' },
  catchup: { id: 'catch-up-with-readers', version: 1, title: 'همگام‌سازی در ساعت کار', service: 'peyk', difficulty: 3, family: 'replica', skill: 'verify-freshness', signal: 'stale-value' },
  hysteresis: { id: 'below-ordinary-capacity', version: 1, title: 'با وجود برگشت ورودی', service: 'neshan', difficulty: 3, family: 'saturation', skill: 'verify-recovery', signal: 'slow-results' },
  sessionReads: { id: 'read-after-your-write', version: 1, title: 'دیدن ویرایش خودم', service: 'peyk', difficulty: 3, family: 'replica', skill: 'protect-users', signal: 'stale-value' },
  warmBefore: { id: 'before-the-next-cut', version: 1, title: 'نوبت بعدی نگهداری', service: 'barg', difficulty: 3, family: 'periodic', skill: 'verify-recovery', signal: 'late-preview' },
  byteCapacity: { id: 'same-count-more-bytes', version: 1, title: 'شمار فایل ثابت است', service: 'barg', difficulty: 2, family: 'storage', skill: 'locate-bottleneck', signal: 'late-preview' },
  retryBudget: { id: 'after-the-users-deadline', version: 1, title: 'تأییدهای پس از مهلت', service: 'bazaar', difficulty: 3, family: 'retries', skill: 'verify-recovery', signal: 'late-payment' },
  burstReserve: { id: 'empty-burst-balance', version: 1, title: 'ظرفیت چند ثانیهٔ اول', service: 'barg', difficulty: 3, family: 'storage', skill: 'verify-recovery', signal: 'late-preview' },
  clientAbort: { id: 'after-client-cancel', version: 1, title: 'درخواست پس از قطع', service: 'bazaar', difficulty: 3, family: 'dependency', skill: 'locate-bottleneck', signal: 'late-payment' },
  infraAlert: { id: 'attempts-look-red', version: 1, title: 'نمودار تلاش‌ها قرمز است', service: 'peyk', difficulty: 2, family: 'telemetry', skill: 'compare-cohorts', signal: 'late-message' },
} as const satisfies Record<string, ScenarioMeta>

export const engineBatchIndex: ScenarioMeta[] = Object.values(engineBatchMeta)
