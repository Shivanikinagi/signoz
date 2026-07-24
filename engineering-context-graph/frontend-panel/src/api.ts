import type { CorrelationResult, SigNozService, SigNozAlert } from './types'

const CORRELATION_API = '/api'

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
  return res.json()
}

export async function correlateAnomaly(
  anomalyTimestamp: number,
  serviceName?: string,
  windowMinutes = 20,
): Promise<CorrelationResult> {
  const params = new URLSearchParams({
    anomalyTimestamp: String(anomalyTimestamp),
    windowMinutes: String(windowMinutes),
  })
  if (serviceName) params.set('serviceName', serviceName)
  return fetchJson(`${CORRELATION_API}/correlate?${params}`) as Promise<CorrelationResult>
}

export async function correlateNow(serviceName?: string): Promise<CorrelationResult> {
  const params = new URLSearchParams()
  if (serviceName) params.set('serviceName', serviceName)
  return fetchJson(`${CORRELATION_API}/correlate/now?${params}`) as Promise<CorrelationResult>
}

export async function getRecentEvents(limit = 50) {
  return fetchJson(`${CORRELATION_API}/events?limit=${limit}`) as Promise<{ events: unknown[] }>
}

export async function getSigNozServices(): Promise<SigNozService[]> {
  try {
    const data = await fetchJson('/signoz/api/v1/services?start=0&end=' + Date.now())
    return (data as { data?: SigNozService[] }).data || []
  } catch {
    return []
  }
}

export async function getSigNozAlerts(): Promise<SigNozAlert[]> {
  try {
    const data = await fetchJson('/signoz/api/v1/alerts')
    return (data as { data?: SigNozAlert[] }).data || []
  } catch {
    return []
  }
}
