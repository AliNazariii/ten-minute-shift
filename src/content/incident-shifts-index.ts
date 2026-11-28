import type { ScenarioMeta } from './types.ts'

export const adaptedIndex = {
  slack: { id: 'quiet-graphs', version: 1, title: 'نمودار سبک‌تر شد', service: 'peyk', difficulty: 3, family: 'saturation', skill: 'locate-bottleneck', signal: 'late-message' },
  atlassian: { id: 'workspace-morning', version: 1, title: 'پوشهٔ کار تیم', service: 'barg', difficulty: 3, family: 'storage', skill: 'verify-recovery', signal: 'missing-files' },
  roblox: { id: 'warm-inbox', version: 1, title: 'صندوق هنگام ورود', service: 'peyk', difficulty: 3, family: 'cache', skill: 'verify-recovery', signal: 'late-message' },
  gitlab: { id: 'yesterday-folder', version: 1, title: 'پوشهٔ از صبح', service: 'barg', difficulty: 3, family: 'replica', skill: 'verify-freshness', signal: 'missing-files' },
  lambda: { id: 'more-runners', version: 1, title: 'میز پردازش تازه', service: 'barg', difficulty: 2, family: 'rollout', skill: 'locate-bottleneck', signal: 'late-preview' },
  kv: { id: 'two-bank-routes', version: 1, title: 'هر دو مسیر خرید', service: 'bazaar', difficulty: 3, family: 'dependency', skill: 'protect-users', signal: 'late-payment' },
  meta: { id: 'doors-back-open', version: 1, title: 'باز شدن دوبارهٔ درها', service: 'peyk', difficulty: 3, family: 'routing', skill: 'protect-users', signal: 'late-message' },
  rings: { id: 'same-config-two-zones', version: 1, title: 'دو منطقه، یک تغییر', service: 'neshan', difficulty: 2, family: 'rollout', skill: 'compare-cohorts', signal: 'slow-results' },
} as const satisfies Record<string, ScenarioMeta>
