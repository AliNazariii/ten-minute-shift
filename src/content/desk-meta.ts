import type { ScenarioMeta } from './types.ts'

export const deskMeta = [
  { id: 'second-traffic-wave', version: 1, title: 'تا موج بعدی', service: 'barg', family: 'saturation', difficulty: 3, skill: 'reserve-headroom', signal: 'late-preview' },
  { id: 'catalog-snapshot', version: 1, title: 'فهرست جایگزین', service: 'neshan', family: 'cache', difficulty: 2, skill: 'check-freshness', signal: 'slow-results' },
  { id: 'query-decoration', version: 1, title: 'نتیجهٔ ساده', service: 'neshan', family: 'dependency', difficulty: 2, skill: 'locate-bottleneck', signal: 'slow-results' },
  { id: 'scrape-at-noon', version: 1, title: 'نمونهٔ دقیقهٔ شلوغ', service: 'barg', family: 'telemetry', difficulty: 2, skill: 'verify-live', signal: 'late-preview' },
  { id: 'frozen-sync-rate', version: 1, title: 'چند پیام جا مانده', service: 'peyk', family: 'replica', difficulty: 2, skill: 'check-freshness', signal: 'stale-value' },
  { id: 'audit-before-confirm', version: 1, title: 'شمارهٔ سفارش هنوز نیامده', service: 'bazaar', family: 'dependency', difficulty: 3, skill: 'limit-blast-radius', signal: 'late-payment' },
  { id: 'overlapping-writers', version: 1, title: 'دو کار روی یک دیسک', service: 'barg', family: 'periodic', difficulty: 3, skill: 'wait-for-recovery', signal: 'late-preview' },
  { id: 'old-token-pool', version: 1, title: 'پاسخ کوتاه، انتظار بلند', service: 'peyk', family: 'pool', difficulty: 2, skill: 'locate-bottleneck', signal: 'late-message' },
  { id: 'too-early-to-reply', version: 1, title: 'پیش از جواب بانک', service: 'bazaar', family: 'retries', difficulty: 2, skill: 'compare-deadlines', signal: 'late-payment' },
  { id: 'secondary-inbox', version: 1, title: 'گروهی که جواب نگرفت', service: 'peyk', family: 'routing', difficulty: 2, skill: 'compare-cohorts', signal: 'late-message' },
  { id: 'compression-cost', version: 1, title: 'فایل سبک، پیش‌نمایش سنگین', service: 'barg', family: 'storage', difficulty: 3, skill: 'locate-bottleneck', signal: 'late-preview' },
  { id: 'after-retry-drain', version: 1, title: 'برگشت طلب‌های قدیمی', service: 'bazaar', family: 'retries', difficulty: 3, skill: 'verify-recovery', signal: 'late-payment' },
  { id: 'longer-route-reset', version: 1, title: 'مسیر باز و صفحهٔ معطل', service: 'neshan', family: 'routing', difficulty: 3, skill: 'reserve-headroom', signal: 'slow-results' },
  { id: 'wait-for-cutover', version: 1, title: 'نوبت انتقال اتصال', service: 'peyk', family: 'pool', difficulty: 3, skill: 'limit-blast-radius', signal: 'late-message' },
] satisfies ScenarioMeta[]
