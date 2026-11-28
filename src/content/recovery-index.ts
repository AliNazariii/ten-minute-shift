import type { ScenarioMeta } from './types.ts'

export const recoveryIndex = {
  maintenance: { id: 'maintenance-window', version: 1, title: 'پنجرهٔ نگه‌داری', service: 'neshan', difficulty: 3, family: 'periodic', skill: 'locate-bottleneck', signal: 'slow-results' },
  rule: { id: 'one-search-rule', version: 1, title: 'هزینهٔ یک قاعده', service: 'neshan', difficulty: 2, family: 'saturation', skill: 'compare-cohorts', signal: 'slow-results' },
  rate: { id: 'second-location', version: 1, title: 'بعد از تغییر مسیر', service: 'neshan', difficulty: 3, family: 'routing', skill: 'protect-users', signal: 'slow-results' },
  control: { id: 'control-traffic', version: 1, title: 'کنترل و تحویل', service: 'peyk', difficulty: 3, family: 'dependency', skill: 'verify-recovery', signal: 'late-message' },
  membership: { id: 'membership-burst', version: 1, title: 'مجوزهای تازه', service: 'barg', difficulty: 3, family: 'retries', skill: 'verify-recovery', signal: 'late-preview' },
  policy: { id: 'groups-returning', version: 1, title: 'بازگشت گروه‌ها', service: 'bazaar', difficulty: 3, family: 'rollout', skill: 'verify-recovery', signal: 'late-payment' },
  peak: { id: 'result-without-order', version: 1, title: 'نتیجهٔ تأیید و ثبت', service: 'bazaar', difficulty: 2, family: 'pool', skill: 'locate-bottleneck', signal: 'late-payment' },
  failedQueue: { id: 'quiet-reserve', version: 1, title: 'خوشهٔ رزرو آرام است', service: 'barg', difficulty: 2, family: 'queue', skill: 'verify-recovery', signal: 'late-preview' },
  registry: { id: 'address-lookup', version: 1, title: 'نشانی مرحلهٔ تبدیل', service: 'barg', difficulty: 2, family: 'dependency', skill: 'locate-bottleneck', signal: 'late-preview' },
  config: { id: 'after-config-maintenance', version: 1, title: 'پایان نگه‌داری', service: 'peyk', difficulty: 3, family: 'cache', skill: 'verify-freshness', signal: 'late-message' },
} as const satisfies Record<string, ScenarioMeta>
