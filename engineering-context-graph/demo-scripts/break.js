const http = require('http')
const { execSync } = require('child_process')

const BASE = {
  demo: 'http://localhost:4000',
  ingestion: 'http://localhost:4001',
  correlation: 'http://localhost:4002',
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

async function main() {
  console.log('=== Breaking the Demo ===\n')

  const PR_NUMBER = 284
  const PR_TITLE = 'optimize checkout'
  const AUTHOR = 'jdoe'
  const SHA = 'abc123def'
  const VERSION = 'v1.2.3'

  console.log(`[1/4] Simulating PR merge (#${PR_NUMBER}: ${PR_TITLE}) by ${AUTHOR}...`)
  const sim = await fetch(`${BASE.ingestion}/simulate/deploy`, {
    method: 'POST',
    body: {
      pr_number: PR_NUMBER,
      pr_title: PR_TITLE,
      author: AUTHOR,
      sha: SHA,
      version: VERSION,
    },
  })
  console.log(`  Deploy event injected (status: ${sim.status})`)

  await new Promise((r) => setTimeout(r, 1000))

  console.log('\n[2/4] Generating latency spike...')
  const promises = []
  for (let i = 0; i < 20; i++) {
    promises.push(fetch(`${BASE.demo}/checkout?slow=true`))
    await new Promise((r) => setTimeout(r, 200))
  }
  await Promise.all(promises)
  console.log('  20 slow requests dispatched')

  await new Promise((r) => setTimeout(r, 2000))

  console.log('\n[3/4] Verifying correlation...')
  const result = await fetch(
    `${BASE.correlation}/api/correlate/now?serviceName=checkout-service`,
  )
  console.log(`  Summary: ${result.data?.summary || 'N/A'}`)
  console.log(`  Correlations found: ${result.data?.correlations?.length || 0}`)

  console.log('\n[4/4] Opening the Context Graph panel...')
  try {
    execSync('start http://localhost:3001', { shell: true })
  } catch {
    console.log('  Could not auto-open browser. Navigate to http://localhost:3001')
  }

  console.log('\n=== Demo Incident Triggered! ===')
  console.log('Open http://localhost:3001 to see the Engineering Context Graph.')
  console.log('\nExpected chain:')
  console.log(`  Anomaly (latency spike) <-- Deploy <-- PR #${PR_NUMBER} "${PR_TITLE}" <-- ${AUTHOR}`)
}

main().catch((err) => {
  console.error('Demo script failed:', err.message)
  process.exit(1)
})
