import type { ScenarioMeta } from './types.ts'

export const incidentResearchMetadata = {
  peers: { id: 'adding-peers', version: 1, title: 'بار روی میزبان‌های تازه', service: 'peyk', difficulty: 3, family: 'saturation', skill: 'locate-bottleneck', signal: 'late-message' },
  shards: { id: 'quiet-partitions', version: 1, title: 'آمار بار معمولی است', service: 'barg', difficulty: 3, family: 'telemetry', skill: 'locate-bottleneck', signal: 'late-preview' },
  storage: { id: 'read-before-write', version: 1, title: 'فایل برای همکار باز می‌شود', service: 'barg', difficulty: 2, family: 'dependency', skill: 'verify-recovery', signal: 'partial-operation' },
  facts: { id: 'every-other-refresh', version: 1, title: 'چند بار صفحه را باز کن', service: 'neshan', difficulty: 3, family: 'periodic', skill: 'verify-recovery', signal: 'flapping-results' },
  signatures: { id: 'few-valid-seconds', version: 1, title: 'باز کردن بعضی نتیجه‌ها', service: 'neshan', difficulty: 2, family: 'cache', skill: 'protect-users', signal: 'partial-operation' },
  discovery: { id: 'first-login', version: 1, title: 'پس از خروج از حساب', service: 'peyk', difficulty: 2, family: 'dependency', skill: 'compare-cohorts', signal: 'partial-operation' },
  restore: { id: 'older-album', version: 1, title: 'انتظار برای آلبوم', service: 'barg', difficulty: 3, family: 'replica', skill: 'verify-freshness', signal: 'partial-operation' },
  analytics: { id: 'preview-lunch', version: 1, title: 'نوبت پیش‌نمایش', service: 'barg', difficulty: 2, family: 'pool', skill: 'locate-bottleneck', signal: 'late-preview' },
  leftover: { id: 'remaining-requests', version: 1, title: 'بیشتر درخواست‌ها برگشتند', service: 'neshan', difficulty: 3, family: 'rollout', skill: 'compare-cohorts', signal: 'partial-operation' },
  observability: { id: 'slow-rollback', version: 1, title: 'تغییر ثبت نمی‌شود', service: 'neshan', difficulty: 3, family: 'telemetry', skill: 'protect-users', signal: 'slow-results' },
  freeze: { id: 'change-window', version: 1, title: 'تغییر تازه پذیرفته نمی‌شود', service: 'neshan', difficulty: 3, family: 'rollout', skill: 'protect-users', signal: 'partial-operation' },
  healthcheck: { id: 'backends-without-routes', version: 1, title: 'فایل‌ها گاهی باز می‌شوند', service: 'barg', difficulty: 3, family: 'routing', skill: 'compare-cohorts', signal: 'flapping-results' },
} as const satisfies Record<string, ScenarioMeta>

export const incidentResearchIndex: ScenarioMeta[] = Object.values(incidentResearchMetadata)
