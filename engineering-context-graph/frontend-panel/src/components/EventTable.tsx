import type { CorrelatedEvent } from '../types'

interface EventTableProps {
  events: CorrelatedEvent[]
  onSelect: (event: CorrelatedEvent) => void
}

function getConfidenceLevel(score: number): 'high' | 'medium' | 'low' {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

export default function EventTable({ events, onSelect }: EventTableProps) {
  if (events.length === 0) return null

  return (
    <div className="event-table-section">
      <div className="timeline-section-title">
        <span>All Correlated Events</span>
        <span style={{ fontSize: '11px', color: '#888', fontWeight: 400 }}>
          Sorted by confidence
        </span>
      </div>
      <table className="event-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Event</th>
            <th>Timestamp</th>
            <th>Time Delta</th>
            <th>Confidence</th>
            <th>Author</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const level = getConfidenceLevel(event.confidence)
            const author = String(
              event.attributes['deployment.creator'] ||
              event.attributes['pr.author'] ||
              event.attributes['git.commit.author'] ||
              event.attributes['git.commit.author.email'] ||
              ''
            )
            return (
              <tr
                key={event.id}
                onClick={() => onSelect(event)}
                style={{ cursor: 'pointer' }}
              >
                <td>
                  <span className={`event-type-badge ${event.eventType}`}>
                    {event.eventTypeLabel}
                  </span>
                </td>
                <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {event.name}
                </td>
                <td>{new Date(event.timestamp).toLocaleTimeString()}</td>
                <td>{event.timeDeltaHuman}</td>
                <td>
                  <div className="confidence-bar">
                    <div
                      className={`confidence-fill ${level}`}
                      style={{ width: `${event.confidence}%` }}
                    />
                  </div>
                  {event.confidence}%
                </td>
                <td style={{ color: '#888' }}>{author || '-'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
