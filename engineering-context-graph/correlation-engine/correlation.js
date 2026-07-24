const eventStore = require('./event-store')
const { calculateConfidence, getEventTypeLabel } = require('./confidence')

function correlate(anomalyTimestamp, options = {}) {
  const {
    serviceName,
    windowMinutes = 20,
    minConfidence = 0,
    maxResults = 10,
  } = options

  const windowMs = windowMinutes * 60 * 1000
  const after = anomalyTimestamp - windowMs
  const before = anomalyTimestamp + windowMs

  const candidates = eventStore.getEventsInWindow(after, before)

  const results = candidates
    .map((event) => {
      const confidence = calculateConfidence(event, anomalyTimestamp, serviceName)
      const timeDeltaSeconds = Math.round(Math.abs(event.timestamp - anomalyTimestamp) / 1000)

      return {
        id: event.id,
        eventType: event.eventType,
        eventTypeLabel: getEventTypeLabel(event.eventType),
        name: event.name,
        confidence,
        timeDeltaSeconds,
        timeDeltaHuman: formatDuration(timeDeltaSeconds),
        timestamp: event.timestamp,
        attributes: event.attributes,
      }
    })
    .filter((r) => r.confidence >= minConfidence)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, maxResults)

  return {
    anomaly: {
      timestamp: anomalyTimestamp,
      service: serviceName || 'unknown',
      windowMinutes,
    },
    totalCandidates: candidates.length,
    correlations: results,
    summary: generateSummary(results),
  }
}

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`
  return `${Math.round(seconds / 3600)}h`
}

function generateSummary(results) {
  if (results.length === 0) return 'No recent engineering events found near this anomaly.'
  const top = results[0]
  if (top.confidence >= 60) {
    return `Likely caused by ${top.eventTypeLabel.toLowerCase()} — "${top.name}" (${top.confidence}% confidence, ${top.timeDeltaHuman} ${top.timeDeltaSeconds <= 60 ? 'before' : 'around'} spike)`
  }
  return `Found ${results.length} engineering event(s) near this anomaly. Top candidate: ${top.eventTypeLabel.toLowerCase()} "${top.name}" (${top.confidence}% confidence)`
}

module.exports = { correlate }
