import type { ScenarioMeta } from './types.ts'

export const mechanismIndex = {
  eviction: { id: 'old-keys-new-writes', version: 1, title: 'کلیدهای قدیم و جدید', service: 'bazaar', difficulty: 2, family: 'cache', skill: 'compare-cohorts', signal: 'late-payment' },
  wraparound: { id: 'old-database-session', version: 1, title: 'نشست باز صبح', service: 'bazaar', difficulty: 3, family: 'pool', skill: 'verify-recovery', signal: 'late-payment' },
  earlyReady: { id: 'green-before-ready', version: 1, title: 'چراغ سبز نسخهٔ تازه', service: 'neshan', difficulty: 2, family: 'rollout', skill: 'compare-cohorts', signal: 'slow-results' },
  drain: { id: 'second-node-maintenance', version: 1, title: 'گره دوم', service: 'neshan', difficulty: 3, family: 'periodic', skill: 'reserve-headroom', signal: 'slow-results' },
  consume: { id: 'after-one-batch', version: 1, title: 'بعد از یک دسته فایل', service: 'barg', difficulty: 3, family: 'queue', skill: 'locate-bottleneck', signal: 'late-preview' },
  quota: { id: 'requested-but-missing', version: 1, title: 'درخواست ظرفیت اضافه', service: 'barg', difficulty: 2, family: 'saturation', skill: 'locate-bottleneck', signal: 'late-preview' },
  privateCache: { id: 'profile-price-details', version: 1, title: 'جزئیات سفارش خودم', service: 'bazaar', difficulty: 3, family: 'cache', skill: 'protect-users', signal: 'partial-operation' },
  standbyConflict: { id: 'next-message-version', version: 1, title: 'نسخهٔ بعدی گفتگو', service: 'peyk', difficulty: 3, family: 'replica', skill: 'verify-freshness', signal: 'stale-value' },
  cleanupIo: { id: 'disk-free-twice', version: 1, title: 'جای خالی دفتر', service: 'bazaar', difficulty: 3, family: 'storage', skill: 'reserve-headroom', signal: 'late-payment' },
  liveness: { id: 'healthy-until-busy', version: 1, title: 'کارگرهای ناپایدار', service: 'peyk', difficulty: 3, family: 'telemetry', skill: 'verify-live', signal: 'late-message' },
} as const satisfies Record<string, ScenarioMeta>
