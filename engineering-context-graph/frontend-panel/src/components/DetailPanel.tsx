import type { CorrelatedEvent } from '../types'

interface DetailPanelProps {
  event: CorrelatedEvent
  onClose: () => void
}

function getGithubLink(attrs: Record<string, unknown>): string | null {
  const prUrl = attrs['pr.url']
  if (typeof prUrl === 'string') return prUrl
  const sha = attrs['git.commit.sha']
  const repo = attrs['git.repository']
  if (sha && repo && typeof sha === 'string' && typeof repo === 'string') {
    return `https://github.com/${repo}/commit/${sha}`
  }
  return null
}

export default function DetailPanel({ event, onClose }: DetailPanelProps) {
  const attrs = event.attributes
  const githubLink = getGithubLink(attrs)
  const confidenceLevel = event.confidence >= 70 ? 'high' : event.confidence >= 40 ? 'medium' : 'low'

  const importantKeys: Record<string, string> = {
    'deployment.environment': 'Environment',
    'deployment.version': 'Version',
    'deployment.creator': 'Deployed By',
    'pr.number': 'PR Number',
    'pr.title': 'PR Title',
    'pr.author': 'Author',
    'git.commit.sha': 'Commit SHA',
    'git.commit.message': 'Commit Message',
    'git.commit.author': 'Author',
    'git.branch': 'Branch',
    'git.repository': 'Repository',
    'deployment.status': 'Status',
    'deployment.sha': 'Deploy SHA',
  }

  const entries = Object.entries(importantKeys)
    .filter(([key]) => attrs[key] !== undefined)
    .map(([key, label]) => ({ label, value: String(attrs[key]) }))

  return (
    <>
      <div className="detail-card">
        <div className="detail-card-title">
          <span>{event.eventTypeLabel} Details</span>
          <span className="status-label">
            <span className="confidence-fill" />
            {event.confidence}% confidence
          </span>
        </div>
        <div>
          <div className="detail-row">
            <span className="detail-key">Event</span>
            <span className="detail-value">{event.name}</span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Type</span>
            <span className={`event-type-badge ${event.eventType}`}>{event.eventTypeLabel}</span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Timestamp</span>
            <span className="detail-value">{new Date(event.timestamp).toLocaleString()}</span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Time to Anomaly</span>
            <span className="detail-value">{event.timeDeltaHuman}</span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Confidence</span>
            <span className="detail-value" style={{ color: confidenceLevel === 'high' ? '#4ade80' : confidenceLevel === 'medium' ? '#ffd93d' : '#ff6b6b' }}>
              {event.confidence}%
              <span style={{ color: '#888', fontSize: '11px', marginLeft: '6px' }}>
                ({confidenceLevel === 'high' ? 'strong match' : confidenceLevel === 'medium' ? 'possible match' : 'weak match'})
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="detail-card">
        <div className="detail-card-title">
          <span>Attributes</span>
          {githubLink && (
            <a href={githubLink} target="_blank" rel="noopener noreferrer" className="detail-link" style={{ fontSize: '12px' }}>
              View on GitHub &rarr;
            </a>
          )}
        </div>
        <div>
          {entries.length > 0 ? (
            entries.map(({ label, value }) => (
              <div className="detail-row" key={label}>
                <span className="detail-key">{label}</span>
                <span className="detail-value">{value}</span>
              </div>
            ))
          ) : (
            <div style={{ color: '#888', fontSize: '13px', padding: '12px 0', textAlign: 'center' }}>
              No additional attributes
            </div>
          )}
        </div>
        <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
          {githubLink && (
            <a href={githubLink} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ textDecoration: 'none', fontSize: '12px' }}>
              Open GitHub &rarr;
            </a>
          )}
          <button className="btn btn-secondary" onClick={onClose} style={{ fontSize: '12px' }}>
            Close
          </button>
        </div>
      </div>
    </>
  )
}
