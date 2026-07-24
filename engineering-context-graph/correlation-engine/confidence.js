const WEIGHTS = {
  deploy: 20,
  pr_merge: 15,
  commit: 10,
}

function calculateConfidence(event, anomalyTimestamp, serviceName) {
  const timeDelta = Math.abs(event.timestamp - anomalyTimestamp) / 1000
  const timeScore = calculateTimeScore(timeDelta)
  const serviceScore = calculateServiceScore(event.attributes, serviceName)
  const typeWeight = WEIGHTS[event.eventType] || 5

  const raw = timeScore + serviceScore + typeWeight
  return Math.min(Math.round(raw), 99)
}

function calculateTimeScore(deltaSeconds) {
  if (deltaSeconds <= 60) return 50
  if (deltaSeconds <= 300) return 40 - (deltaSeconds - 60) * 0.04
  if (deltaSeconds <= 600) return 30 - (deltaSeconds - 300) * 0.03
  if (deltaSeconds <= 1800) return 15 - (deltaSeconds - 600) * 0.008
  return 5
}

function calculateServiceScore(attributes, serviceName) {
  const env = attributes['deployment.environment']
  const repo = attributes['git.repository']
  const svc = attributes['service.name']

  if (svc && serviceName && svc === serviceName) return 30
  if (env && env === 'production') return 20
  if (repo) return 15
  return 5
}

function getEventTypeLabel(eventType) {
  const labels = {
    deploy: 'Deploy',
    pr_merge: 'PR Merge',
    commit: 'Commit',
  }
  return labels[eventType] || eventType
}

module.exports = { calculateConfidence, getEventTypeLabel }
