import type { CorrelationResult, CorrelatedEvent } from '../types'

interface TimelineGraphProps {
  data: CorrelationResult
  onNodeClick: (event: CorrelatedEvent) => void
}

const EVENT_ICONS: Record<string, string> = {
  anomaly: '\u{1F534}',
  deploy: '\u{1F680}',
  pr_merge: '\u{1F500}',
  commit: '\u{1F4DD}',
}

function getEventType(event: CorrelatedEvent): string {
  if (event.confidence === 100) return 'anomaly'
  return event.eventType
}

export default function TimelineGraph({ data, onNodeClick }: TimelineGraphProps) {
  const hasEvents = data.correlations.length > 0

  return (
    <div className="timeline-section">
      <div className="timeline-section-title">
        <span>Root Cause Timeline</span>
        <span style={{ fontSize: '11px', color: '#888', fontWeight: 400 }}>
          {hasEvents ? `${data.correlations.length} correlation(s)` : 'No correlations'}
        </span>
      </div>

      {!hasEvents ? (
        <div className="timeline-empty">
          <div className="timeline-empty-icon">{'\u{1F50D}'}</div>
          <div>No engineering events found near the anomaly time window.</div>
          <div style={{ fontSize: '12px', marginTop: '8px', color: '#888' }}>
            Deploy or commit events will appear here automatically when detected.
          </div>
        </div>
      ) : (
        <div className="timeline">
          <div className="timeline-nodes">
            {/* Anomaly Node */}
            <div className="timeline-node anomaly active">
              <div className="timeline-node-icon">{'\u{26A1}'}</div>
              <div className="timeline-node-label" style={{ color: '#ff6b6b' }}>Anomaly</div>
              <div className="timeline-node-name">Latency Spike</div>
              <div className="timeline-node-time">{new Date(data.anomaly.timestamp).toLocaleTimeString()}</div>
            </div>

            <div className="timeline-connector" />

            {/* Event Nodes */}
            {data.correlations.map((event, i) => (
              <div key={event.id}>
                <div
                  className={`timeline-node ${event.eventType}`}
                  onClick={() => onNodeClick(event)}
                >
                  <div className="timeline-node-icon">{EVENT_ICONS[event.eventType] || '\u{1F4CB}'}</div>
                  <div className="timeline-node-label">{event.eventTypeLabel}</div>
                  <div className="timeline-node-name" title={event.name}>
                    {event.name.length > 35 ? event.name.slice(0, 32) + '...' : event.name}
                  </div>
                  <div className="timeline-node-time">{event.timeDeltaHuman} before</div>
                  <div className="timeline-node-confidence">{event.confidence}%</div>
                </div>
                {i < data.correlations.length - 1 && <div className="timeline-connector" style={{ display: 'inline-flex', width: '40px' }} />}
              </div>
            ))}
          </div>

          {/* Time axis */}
          <div style={{ marginTop: '16px', position: 'relative', height: '20px' }}>
            <div style={{ position: 'absolute', left: '0', fontSize: '10px', color: '#555' }}>
              {new Date(data.anomaly.timestamp - data.anomaly.windowMinutes * 60 * 1000).toLocaleTimeString()}
            </div>
            <div style={{ position: 'absolute', right: '0', fontSize: '10px', color: '#555' }}>
              {new Date(data.anomaly.timestamp + data.anomaly.windowMinutes * 60 * 1000).toLocaleTimeString()}
            </div>
            <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '10px', color: '#ff6b6b', fontWeight: 600 }}>
              Anomaly: {new Date(data.anomaly.timestamp).toLocaleTimeString()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
