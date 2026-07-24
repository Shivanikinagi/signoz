const express = require('express')
const { NodeTracerProvider, BatchSpanProcessor } = require('@opentelemetry/sdk-trace-node')
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-grpc')
const { resourceFromAttributes } = require('@opentelemetry/resources')
const { ATTR_SERVICE_NAME } = require('@opentelemetry/semantic-conventions')
const { trace } = require('@opentelemetry/api')
const http = require('http')
const GitHubToOTelConverter = require('./github-to-otel')

const CORRELATION_ENGINE_URL = process.env.CORRELATION_ENGINE_URL || 'http://localhost:4002'

function forwardToCorrelationEngine(events) {
  if (!events || events.length === 0) return
  const data = JSON.stringify({ events })
  const url = new URL('/api/events', CORRELATION_ENGINE_URL)
  const req = http.request(
    {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) },
    },
    (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode !== 200) {
          console.error('forwardToCorrelationEngine failed:', res.statusCode, body)
        }
      })
    },
  )
  req.on('error', (err) => console.error('forwardToCorrelationEngine error:', err.message))
  req.write(data)
  req.end()
}

const exporter = new OTLPTraceExporter({
  url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4317',
})

const provider = new NodeTracerProvider({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: 'context-graph-ingestion',
  }),
  spanProcessors: [new BatchSpanProcessor(exporter)],
})

provider.register()

const tracer = trace.getTracer('context-graph-ingestion')
const converter = new GitHubToOTelConverter(tracer)

const app = express()
app.use(express.json())

app.post('/webhook/github', (req, res) => {
  const event = req.headers['x-github-event']
  const payload = req.body
  let events = []

  switch (event) {
    case 'push':
      events = converter.convertPushEvent(payload)
      break
    case 'pull_request':
      events = converter.convertPullRequestEvent(payload)
      break
    case 'deployment':
    case 'deployment_status':
      events = converter.convertDeploymentEvent(payload)
      break
    default:
      return res.json({ status: 'ignored', event })
  }

  const spans = converter.emitSpans(events)
  forwardToCorrelationEngine(events)
  res.json({
    status: 'processed',
    event,
    spans_created: spans.length,
  })
})

app.post('/simulate/deploy', (req, res) => {
  const { pr_number, pr_title, author, sha, version } = req.body
  const mockPayload = {
    deployment: {
      id: Date.now(),
      environment: 'production',
      version: version || `v1.${Date.now()}`,
      sha: sha || 'abc123def',
      creator: { login: author || 'demo-user' },
      created_at: new Date().toISOString(),
    },
    repository: { full_name: 'engineering-context-graph/demo' },
  }
  const events = converter.convertDeploymentEvent(mockPayload)
  converter.emitSpans(events)
  forwardToCorrelationEngine(events)

  const prMock = {
    action: 'closed',
    pull_request: {
      number: pr_number || 999,
      title: pr_title || 'simulated change',
      user: { login: author || 'demo-user' },
      merged: true,
      merged_at: new Date().toISOString(),
      merge_commit_sha: sha || 'abc123def',
      base: { ref: 'main' },
      head: { ref: 'feature-branch' },
      html_url: `https://github.com/engineering-context-graph/demo/pull/${pr_number || 999}`,
    },
    repository: { full_name: 'engineering-context-graph/demo' },
  }
  const prEvents = converter.convertPullRequestEvent(prMock)
  converter.emitSpans(prEvents)
  forwardToCorrelationEngine(prEvents)

  res.json({
    status: 'simulated',
    deploy: true,
    pr: true,
  })
})

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

const PORT = process.env.PORT || 4001
app.listen(PORT, () => {
  console.log(`ingestion service listening on port ${PORT}`)
})
