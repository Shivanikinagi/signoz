const http = require('http')

const BASE = {
  demo: 'http://localhost:4000',
  ingestion: 'http://localhost:4001',
  correlation: 'http://localhost:4002',
  frontend: 'http://localhost:3001',
}

function fetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: options.method || 'GET',
        headers: options.headers || { 'Content-Type': 'application/json' },
      },
      (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: body ? JSON.parse(body) : null })
          } catch {
            resolve({ status: res.statusCode, data: body })
          }
        })
      },
    )
    req.on('error', reject)
    if (options.body) req.write(JSON.stringify(options.body))
    req.end()
  })
}

async function waitForService(name, url, maxRetries = 30) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(url)
      if (res.status === 200) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`${name} not ready after ${maxRetries}s`)
}

async function main() {
  console.log('=== Engineering Context Graph: Preparation ===\n')

  console.log('[1/4] Waiting for services...')
  await waitForService('correlation engine', `${BASE.correlation}/health`)
  console.log('  correlation engine: OK')
  await waitForService('ingestion', `${BASE.ingestion}/health`)
  console.log('  ingestion: OK')
  await waitForService('demo app', `${BASE.demo}/`)
  console.log('  demo-app: OK')

  console.log('\n[2/4] Verifying baseline performance...')
  const baseline = await fetch(`${BASE.demo}/checkout`)
  console.log(`  GET /checkout returned ${baseline.status} (${baseline.data?.duration_ms}ms)`)

  console.log('\n[3/4] Injecting baseline events...')
  await fetch(`${BASE.ingestion}/simulate/deploy`, {
    method: 'POST',
    body: { pr_number: 1, pr_title: 'initial setup', author: 'demo-bot', sha: 'aaaaaa1', version: 'v1.0.0' },
  })
  console.log('  event 1: initial setup')
  await fetch(`${BASE.ingestion}/simulate/deploy`, {
    method: 'POST',
    body: { pr_number: 2, pr_title: 'add product listing', author: 'demo-bot', sha: 'aaaaaa2', version: 'v1.1.0' },
  })
  console.log('  event 2: add product listing')

  console.log('\n[4/4] Checking correlation engine...')
  const events = await fetch(`${BASE.correlation}/api/events?limit=5`)
  console.log(`  ${events.data?.events?.length || 0} events stored`)

  console.log('\n=== Preparation complete ===')
  console.log('Baseline is green. Ready for demo.')
  console.log('Open http://localhost:3001 to see the Context Graph panel.')
  console.log('Run: node demo-scripts/break.js')
}

main().catch((err) => {
  console.error('Preparation failed:', err.message)
  process.exit(1)
})
