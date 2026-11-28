import type { ScenarioMeta } from './types.ts'

export const shiftIndex = {
  reopened: { id: 'reopened-note', version: 1, title: 'بعد از باز کردن دوباره', service: 'peyk', difficulty: 1, family: 'replica', skill: 'verify-freshness', signal: 'stale-value' },
  queue: { id: 'preview-delay', version: 1, title: 'پیش‌نمایش منتظر است', service: 'barg', difficulty: 1, family: 'queue', skill: 'verify-recovery', signal: 'late-preview' },
  storage: { id: 'preview-delay-peer', version: 1, title: 'پیش‌نمایش منتظر است', service: 'barg', difficulty: 1, family: 'storage', skill: 'locate-bottleneck', signal: 'late-preview' },
  cache: { id: 'earlier-offer', version: 1, title: 'مبلغ قبل از پرداخت', service: 'bazaar', difficulty: 2, family: 'cache', skill: 'verify-freshness', signal: 'stale-value' },
  saturation: { id: 'evening-search', version: 1, title: 'جست‌وجوی عصرانه', service: 'neshan', difficulty: 1, family: 'saturation', skill: 'locate-bottleneck', signal: 'slow-results' },
  pool: { id: 'order-receipt', version: 1, title: 'رسید سفارش دیر می‌رسد', service: 'bazaar', difficulty: 2, family: 'pool', skill: 'locate-bottleneck', signal: 'late-payment' },
  dependency: { id: 'approval-wait', version: 1, title: 'رسید سفارش دیر می‌رسد', service: 'bazaar', difficulty: 1, family: 'dependency', skill: 'protect-users', signal: 'late-payment' },
  retries: { id: 'repeat-delivery', version: 1, title: 'پیام‌های در انتظار', service: 'peyk', difficulty: 2, family: 'retries', skill: 'protect-users', signal: 'late-message' },
  rollout: { id: 'search-subset', version: 1, title: 'برای بعضی عبارت‌ها', service: 'neshan', difficulty: 2, family: 'rollout', skill: 'compare-cohorts', signal: 'slow-results' },
  routing: { id: 'east-path', version: 1, title: 'پاسخ در منطقهٔ شرق', service: 'neshan', difficulty: 3, family: 'routing', skill: 'protect-users', signal: 'slow-results' },
  periodic: { id: 'second-run', version: 1, title: 'بارگذاری‌های سر ساعت', service: 'barg', difficulty: 2, family: 'periodic', skill: 'verify-recovery', signal: 'late-preview' },
  telemetry: { id: 'after-the-alert', version: 1, title: 'هشدار ادامه دارد', service: 'peyk', difficulty: 3, family: 'telemetry', skill: 'verify-recovery', signal: 'late-message' },
} as const satisfies Record<string, ScenarioMeta>
