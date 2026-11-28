/** Rates are operations per simulated second. Latencies and deadlines are milliseconds. */
export interface Vars {
  demand: number
  admission: number
  capacity: number
  upstreamCapacity: number
  dependencyCapacity: number
  dependencyWork: number
  burstRate: number
  creditLimit: number
  creditRefill: number
  concurrency: number
  destinationConcurrency: number
  freshShare: number
  overloadAt: number
  recoverAt: number
  overloadedCapacity: number
  backgroundLoad: number
  diversion: number
  freshUserShare: number
  freshnessSteering: number
  destinationLoad: number
  destinationCapacity: number
  lag: number
  destinationLag: number
  lagGrowth: number
  syncLoad: number
  destinationLagGrowth: number
  latency: number
  destinationLatency: number
  sharedLatency: number
  tailLatency: number
  tailRate: number
  deadline: number
  timeout: number
  cooperativeCancel: number
  errorRate: number
  dependencyErrorRate: number
  isolateDependency: number
  destinationErrorRate: number
  retryLimit: number
  retryDelay: number
  retryJitter: number
  retryToDestination: number
  deadlineAwareRetry: number
  jitter: number
  sensorLag: number
  cost: number
}

export type VarsChange = Partial<Vars>
export interface Change { set?: VarsChange; add?: VarsChange }
export interface Event extends Change { at: number }

export interface Action extends Change {
  id: string
  label: string
  description: string
  delay: number
  timeCost?: number
  cost?: number
  requires?: { key: keyof Vars; min?: number; max?: number }[]
  uses?: number
}

export interface Slo {
  target: number
  window: number
  stableFor: number
  shortWindow?: number
  maxBacklog?: number
  maxLag?: number
  destinationTarget?: number
  maxDestinationBacklog?: number
}

export interface Scenario {
  id: string
  version: number
  healthy: VarsChange
  fault?: VarsChange
  initialBacklog?: number
  initialBacklogAge?: number
  initialCredits?: number
  duration: number
  events?: Event[]
  actions: Action[]
  slo: Slo
}

interface Counts {
  arrivals: number
  /** Operations with a final response before or after the SLO deadline. */
  successes: number
  good: number
  bad: number
  eligible: number
  stale: number
  toleratedStale: number
  slow: number
  /** Final failures. Earlier failed attempts are counted separately. */
  errors: number
  timedOut: number
}

/** Each sample settles unique operations in the second ending at t. t=0 is a projection. */
export interface Sample extends Counts {
  t: number
  demand: number
  capacity: number
  backlog: number
  legacyBacklog: number
  legacyCompleted: number
  legacyExpired: number
  legacyErrors: number
  oldestBacklogAge: number
  inFlight: number
  detachedWork: number
  creditBalance: number
  retryPending: number
  overdue: number
  /** Estimated response time for a new operation at current routing weights. */
  latency: number
  primaryLatency: number
  /** Arithmetic mean response time for actual successful completions in this second. */
  observedLatency: number | null
  lag: number
  servedLag: number
  destinationLag: number
  destinationLatency: number
  attempts: number
  primaryAttempts: number
  contended: number
  shed: number
  retries: number
  attemptErrors: number
  suppressedRetries: number
  attemptTimeouts: number
  destinationGood: number
  destinationEligible: number
  destinationBacklog: number
  destinationInFlight: number
  destinationAttempts: number
  cost: number
  sensorLag: number
  windowGood: number
  windowEligible: number
  shortWindowGood: number
  shortWindowEligible: number
  burnRate: number | null
  shortBurnRate: number | null
  destinationWindowGood: number
  destinationWindowEligible: number
  /** Rolling SLO when observed, with a one-second projection before the first settlement. */
  ratio: number
  ratioProvisional: boolean
  destinationRatio: number
  stableFor: number
}

interface TimedAction { id: string; at: number }
export interface ScheduledAction extends TimedAction { effectAt: number }

export interface RunRecord {
  scenarioId: string
  scenarioVersion: number
  modelVersion: number
  seed: number
  t: number
  actions: TimedAction[]
}

export type Route = 'primary' | 'destination'
export interface DetachedWork { route: Route; count: number; from: number; until: number }
export type Audience = 'main' | 'destination' | 'prior'
export interface Work {
  born: number
  attemptAt: number
  count: number
  audience: Audience
  route: Route
  retries: number
  needsFresh?: boolean
}

export interface Flight extends Work {
  due: number
  lag: number
  latency: number
  result: 'success' | 'error' | 'timeout'
}

export interface Run {
  scenarioId: string
  scenarioVersion: number
  modelVersion: number
  seed: number
  t: number
  vars: Vars
  history: Sample[]
  baseline: Sample
  actions: ScheduledAction[]
  pending: ScheduledAction[]
  /** Derived state. Save and restore through RunRecord. */
  work: { queue: Work[]; flight: Flight[]; retries: Work[]; detached: DetachedWork[]; contended: boolean; credits: number }
}

export type Outcome = 'stable' | 'partial' | 'failed'
