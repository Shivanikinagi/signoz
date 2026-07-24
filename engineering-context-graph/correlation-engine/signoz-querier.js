const http = require('http')

const SIGNOZ_URL = process.env.SIGNOZ_URL || 'http://localhost:3300'

function signozRequest(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, SIGNOZ_URL)
    const req = http.get(
      { hostname: url.hostname, port: url.port, path: url.pathname + url.search, timeout: 5000 },
      (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) })
          } catch {
            resolve({ status: res.statusCode, data: null })
          }
        })
      },
    )
    req.on('error', reject)
    req.end()
  })
}

async function getServices() {
  try {
    const now = Date.now()
    const res = await signozRequest(`/api/v1/services?start=${now - 3600000}&end=${now}`)
    return res.data?.data || []
  } catch {
    return []
  }
}

async function getServiceMetrics(serviceName, start, end) {
  try {
    const res = await signozRequest(
      `/api/v1/service/metrics?service=${serviceName}&start=${start}&end=${end}&step=60`,
    )
    return res.data?.data || null
  } catch {
    return null
  }
}

async function getTraces(start, end, serviceName) {
  try {
    const query = `serviceName=${serviceName || ''}&start=${start}&end=${end}&limit=20`
    const res = await signozRequest(`/api/v1/traces?${query}`)
    return res.data?.data || []
  } catch {
    return []
  }
}

async function getAlerts() {
  try {
    const res = await signozRequest('/api/v1/alerts')
    return res.data?.data || []
  } catch {
    return []
  }
}

async function detectAnomalies(serviceName, windowMinutes = 20) {
  const now = Date.now()
  const start = now - windowMinutes * 60 * 1000 * 2
  const traces = await getTraces(start, now, serviceName)

  if (!traces || traces.length === 0) return []

  const latencies = traces
    .filter((t) => t.durationNano)
    .map((t) => ({
      traceId: t.traceId,
      timestamp: new Date(t.timestamp).getTime(),
      durationMs: t.durationNano / 1_000_000,
      serviceName: t.serviceName || serviceName,
      operation: t.operation || 'unknown',
    }))

  if (latencies.length < 5) return []

  const avgLatency = latencies.reduce((s, t) => s + t.durationMs, 0) / latencies.length
  const maxLatency = Math.max(...latencies.map((t) => t.durationMs))

  const anomalies = latencies.filter((t) => t.durationMs > avgLatency * 3)

  return anomalies.map((a) => ({
    timestamp: a.timestamp,
    service: a.serviceName,
    type: 'latency',
    severity: a.durationMs > avgLatency * 5 ? 'critical' : 'warning',
    value: Math.round(a.durationMs),
    baseline: Math.round(avgLatency),
    traceId: a.traceId,
    operation: a.operation,
  }))
}

module.exports = { getServices, getServiceMetrics, getTraces, getAlerts, detectAnomalies }
