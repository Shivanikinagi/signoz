export interface CorrelatedEvent {
  id: string
  eventType: 'deploy' | 'pr_merge' | 'commit'
  eventTypeLabel: string
  name: string
  confidence: number
  timeDeltaSeconds: number
  timeDeltaHuman: string
  timestamp: number
  attributes: Record<string, unknown>
}

export interface CorrelationResult {
  anomaly: {
    timestamp: number
    service: string
    windowMinutes: number
  }
  totalCandidates: number
  correlations: CorrelatedEvent[]
  summary: string
}

export interface SigNozService {
  serviceName: string
  p99: number
  errorRate: number
  calls: number
}

export interface SigNozAlert {
  id: string
  ruleName: string
  severity: string
  status: string
  timestamp: number
  labels: Record<string, string>
}
