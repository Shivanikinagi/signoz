# Engineering Context Graph

**Every trace knows why it happened.**

Automatically connects every anomaly detected in SigNoz to the exact commit, PR, deploy, or feature flag change that caused it — turning root-cause analysis from a 30-minute manual investigation into a 10-second glance.

---

## The Problem

When a production incident happens (latency spike, error surge, cost spike), engineers manually stitch together the story across five disconnected tools:

- SigNoz (traces, metrics, logs)
- GitHub (commits, PRs)
- Feature flag systems
- CI/CD pipelines
- Slack / Jira

This takes **15–60 minutes per incident** and depends on institutional memory ("who deployed what, when").

## The Solution

An automatic graph that links every SigNoz anomaly to the engineering events that caused it.

```
SigNoz detects anomaly (latency spike)
         |
         | time-correlation window (±20 min)
         v
Correlation Engine matches anomaly timestamp
    with nearest deploy/commit/PR events
         |
         v
Graph + timeline rendered in UI:
  Anomaly ← Deploy ← PR #284 ← Commit abc123 ← @jdoe
```

**Click any node** to see the trace, log, and GitHub evidence.

---

## Architecture

```
┌─────────────────┐     ┌──────────────────┐
│   GitHub API     │     │   CI/CD Webhooks  │
│ (commits, PRs)   │     │  (deploy events)  │
└────────┬─────────┘     └────────┬──────────┘
         │                        │
         └───────────┬────────────┘
                     ▼
         ┌─────────────────────────┐
         │   Ingestion Service      │
         │  (webhook → OTel spans)  │
         └──────┬──────────┬───────┘
                │          │
                ▼          ▼
         ┌──────────┐  ┌────────────────────┐
         │  SigNoz   │  │ Correlation Engine │
         │ (traces,  │  │ (time-window       │
         │  metrics) │  │  matching + conf)  │
         └──────────┘  └──────────┬─────────┘
                                  ▼
                         ┌──────────────────┐
                         │  Timeline UI      │
                         │ (React panel)     │
                         └──────────────────┘
```

**Key idea:** GitHub/CI events are pushed into SigNoz as OpenTelemetry spans (tagged `event.type=deploy`, `event.type=commit`, etc.) AND simultaneously stored in the correlation engine for real-time graph lookups.

---

## Project Structure

```
engineering-context-graph/
├── demo-app/                  # Instrumented Node.js microservice
│   ├── server.js              # Express server with slow endpoint
│   ├── instrumentation.js     # OpenTelemetry SDK setup
│   └── package.json
├── ingestion/                 # GitHub webhook → OTel span converter
│   ├── server.js              # Express webhook receiver
│   ├── github-to-otel.js      # GitHub payload → OpenTelemetry mapper
│   └── package.json
├── correlation-engine/        # Time-window matching + confidence scoring
│   ├── index.js               # Express API (correlate, events endpoints)
│   ├── correlation.js         # Core matching logic
│   ├── confidence.js          # Confidence score calculation
│   ├── event-store.js         # In-memory event storage
│   └── package.json
├── frontend-panel/            # React timeline/graph UI
│   ├── src/
│   │   ├── ContextGraphPanel.tsx  # Main panel (SigNoz-styled)
│   │   ├── Timeline.tsx           # Horizontal timeline renderer
│   │   ├── GraphNode.tsx          # Clickable event node
│   │   ├── DrillDownModal.tsx     # Detail view on node click
│   │   ├── api.ts                 # Correlaton engine API client
│   │   └── types.ts               # TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── .github/workflows/
│   └── deploy.yml             # CI/CD with OTel + deployment.id
├── demo-scripts/
│   ├── prepare.js             # Sets up baseline (all green)
│   ├── break.js               # Triggers "bad deploy" scenario
│   └── tag-deployment.sh      # Injects deployment metadata
├── start.ps1                  # PowerShell script to start all services
├── package.json               # Root scripts
├── otel-collector-config.yaml # Reference config for SigNoz collector
└── README.md
```

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [SigNoz](https://signoz.io/docs/install/) (optional — correlation works without it for demo)

### 1. Install dependencies

```bash
cd engineering-context-graph
npm run install:all
```

### 2. Start all services

**PowerShell (Windows):**
```powershell
.\start.ps1
```

**Terminal (macOS/Linux):**
```bash
npm start
```

This starts four services:

| # | Service | Port | Command |
|---|---|---|---|
| 1 | **Correlation Engine** | 4002 | `cd correlation-engine && node index.js` |
| 2 | **Ingestion Service** | 4001 | `cd ingestion && node server.js` |
| 3 | **Demo App** | 4000 | `cd demo-app && node -r ./instrumentation.js server.js` |
| 4 | **Frontend Panel** | 3001 | `cd frontend-panel && npx vite --host` |

### 3. Verify

```bash
curl http://localhost:4000/          # {"status":"ok","service":"checkout-service"}
curl http://localhost:4001/health    # {"status":"ok"}
curl http://localhost:4002/health    # {"status":"ok"}
```

Open **http://localhost:3001** to see the Context Graph panel.

### 4. Stop all services

```powershell
.\start.ps1 -Stop
```

---

## Demo: Break It Live

### Step 1: Prepare baseline

```bash
node demo-scripts/prepare.js
```

This:
1. Verifies all services are running
2. Checks the checkout-service is healthy (~200ms response)
3. Injects a few "good" deploy events for context

### Step 2: Trigger the incident

```bash
node demo-scripts/break.js
```

This simulates:
1. A developer merges PR #284 ("optimize checkout")
2. CI/CD deploys to production
3. The deploy introduces a slow DB query
4. The ingestion service records the deploy + PR events
5. The checkout-service starts returning ~3s responses

### Step 3: See the root cause

Open `http://localhost:3001` — the Context Graph panel shows:

```
🔴 Latency Spike (30s ago)
    │
    ├── 🚀 Deploy (2 min ago)
    │       └── v1.2.3 → production
    ├── 🔀 PR #284 "optimize checkout"
    │       └── by jdoe
    └── 📝 Commit abc123def
            └── "add slow db query"

Confidence: 87%
```

**Click any node** to drill down:
- Deploy node → deployment metadata, version, environment
- PR node → link to GitHub PR, author, merge timestamp
- Commit node → commit SHA, message, author

### Step 4: The one-liner

> *"Root cause is PR #284 by jdoe, deployed 2 minutes ago — no manual digging needed."*

---

## How the Correlation Engine Works

### Time-Window Matching

Given an anomaly timestamp, the engine searches for engineering events within a ±20 minute window (configurable).

### Confidence Scoring (0–99)

| Factor | Weight | Details |
|---|---|---|
| Time proximity | 0–50 pts | Events within 60s = 50pts; decays to 5pts at >30min |
| Service match | 0–30 pts | Production deploys = 20pts; service name match = 30pts |
| Event type | 5–20 pts | Deploy = 20pts, PR merge = 15pts, commit = 10pts |

### Event Types Tracked

| Event | Source | Attributes |
|---|---|---|
| `deploy` | CI/CD webhook | environment, version, sha, creator |
| `pr_merge` | GitHub webhook | PR number, title, author, base branch |
| `commit` | GitHub push webhook | commit SHA, message, author, branch |

---

## API Reference

### Correlation Engine (`localhost:4002`)

**Get correlations for an anomaly:**
```
GET /api/correlate?anomalyTimestamp=1784872742000&serviceName=checkout-service&windowMinutes=20
```

**Get correlations for current time:**
```
GET /api/correlate/now?serviceName=checkout-service
```

**List recent events:**
```
GET /api/events?limit=100
```

**Store events (called by ingestion service):**
```
POST /api/events
Body: { "events": [{ "eventType": "deploy", "timestamp": ..., "name": "...", "attributes": {...} }] }
```

### Ingestion Service (`localhost:4001`)

**Receive GitHub webhook:**
```
POST /webhook/github
Headers: X-GitHub-Event: push|pull_request|deployment
Body: (standard GitHub webhook payload)
```

**Simulate a deploy for demo:**
```
POST /simulate/deploy
Body: { "pr_number": 284, "pr_title": "optimize checkout", "author": "jdoe", "sha": "abc123", "version": "v1.2.3" }
```

---

## Integration with SigNoz

The Context Graph panel can be embedded in SigNoz dashboards:

1. Open a SigNoz dashboard
2. Add a **Text/HTML** panel
3. Paste an iframe:
   ```html
   <iframe src="http://localhost:3001" width="100%" height="400" frameborder="0"></iframe>
   ```

To push GitHub events as OTel spans into SigNoz, start the ingestion service with the OTel endpoint pointing to your SigNoz collector:
```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317 node ingestion/server.js
```

---

## Comparison to Existing Solutions

| Product | Approach | Open Source | SigNoz Native |
|---|---|---|---|
| Datadog Deployment Tracking | Proprietary git integration | ❌ | ❌ |
| Grafana Annotations | Manual dashboard markers | Partial | ❌ |
| **Engineering Context Graph** | OTel-native event spans + local correlation engine | ✅ | ✅ |

---

## Built With

- [OpenTelemetry](https://opentelemetry.io/) — Instrumentation and event format
- [SigNoz](https://signoz.io/) — Observability backend (traces, metrics, logs)
- [React](https://react.dev/) — Frontend panel
- [Node.js](https://nodejs.org/) — Ingestion, correlation, and demo services
- [Vite](https://vitejs.dev/) — Frontend build tool

---

## License

MIT
