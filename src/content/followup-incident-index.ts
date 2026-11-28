import type { ScenarioMeta } from './types.ts'

export const followupIncidentMetadata = {
  descriptors: { id: 'connection-limit', version: 1, title: 'تأییدِ بی‌نتیجه', service: 'bazaar', difficulty: 3, family: 'pool', skill: 'locate-bottleneck', signal: 'late-payment' },
  topology: { id: 'quiet-change', version: 1, title: 'تغییر آزمایشی عصر', service: 'neshan', difficulty: 3, family: 'routing', skill: 'protect-users', signal: 'partial-operation' },
  pinned: { id: 'build-file-version', version: 1, title: 'این فایل هنوز در انتظار است', service: 'barg', difficulty: 2, family: 'dependency', skill: 'compare-cohorts', signal: 'late-preview' },
  rebalance: { id: 'index-maintenance', version: 1, title: 'پس از بازگشت نمایه', service: 'neshan', difficulty: 3, family: 'storage', skill: 'verify-recovery', signal: 'slow-results' },
  repool: { id: 'uncached-page', version: 1, title: 'صفحه‌ای که قبلاً باز شده', service: 'neshan', difficulty: 3, family: 'dependency', skill: 'compare-cohorts', signal: 'slow-results' },
  map: { id: 'map-tiles', version: 1, title: 'پیش‌نمایش نقشه کامل نیست', service: 'barg', difficulty: 2, family: 'saturation', skill: 'protect-users', signal: 'late-preview' },
  logs: { id: 'after-the-dump', version: 1, title: 'باز کردن صفحه پس از پشتیبان‌گیری', service: 'neshan', difficulty: 3, family: 'telemetry', skill: 'verify-recovery', signal: 'slow-results' },
  tokens: { id: 'unchanged-credentials', version: 1, title: 'رسید ذخیره آمد، فایل باز نمی‌شود', service: 'barg', difficulty: 3, family: 'cache', skill: 'verify-freshness', signal: 'partial-operation' },
} as const satisfies Record<string, ScenarioMeta>

export const followupIncidentIndex: ScenarioMeta[] = Object.values(followupIncidentMetadata)
