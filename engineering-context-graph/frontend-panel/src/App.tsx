import { useState, useEffect, useCallback } from 'react'
import type { CorrelationResult, CorrelatedEvent } from './types'
import { correlateNow, getSigNozServices } from './api'
import TimelineGraph from './components/TimelineGraph'
import DetailPanel from './components/DetailPanel'
import EventTable from './components/EventTable'

export default function App() {
  const [data, setData] = useState<CorrelationResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<CorrelatedEvent | null>(null)
  const [sigNozConnected, setSigNozConnected] = useState(false)
  const [status, setStatus] = useState<'online' | 'degraded' | 'offline'>('degraded')

  const fetchData = useCallback(async () => {
    try {
      setError(null)
      const [result, services] = await Promise.all([
        correlateNow('checkout-service'),
        getSigNozServices(),
      ])
      setData(result)
      setSigNozConnected(services.length > 0)
      setStatus(result.correlations.length > 0 ? 'online' : 'degraded')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch')
      setStatus('degraded')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 15000)
    return () => clearInterval(interval)
  }, [fetchData])

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <div className="header-logo">CG</div>
          <div>
            <div className="header-title">Engineering Context Graph</div>
            <div className="header-subtitle">Every trace knows why it happened.</div>
          </div>
        </div>
        <div className="header-right">
          <span className="status-label">
            <span className={`status-dot ${status}`} />
            {sigNozConnected ? 'SigNoz Connected' : 'Correlation Engine'}
          </span>
          <button
            className="btn btn-primary"
            onClick={fetchData}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      <div className="content">
        {loading && !data && (
          <div className="loading">
            <div className="spinner" />
            <span style={{ color: '#888', fontSize: '14px' }}>Connecting to correlation engine...</span>
          </div>
        )}

        {error && !data && (
          <div className="error-banner">{error}</div>
        )}

        {data && (
          <>
            {/* Stats Row */}
            <div className="stats-row">
              <div className="stat-card">
                <div className="stat-label">Anomaly Time</div>
                <div className="stat-value">
                  {new Date(data.anomaly.timestamp).toLocaleTimeString()}
                  <span className="stat-unit">UTC</span>
                </div>
                <div className="stat-sub">{data.anomaly.service}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Correlation Window</div>
                <div className="stat-value">
                  &plusmn;{data.anomaly.windowMinutes}
                  <span className="stat-unit">min</span>
                </div>
                <div className="stat-sub">Time window for matching events</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Events Evaluated</div>
                <div className="stat-value">
                  {data.totalCandidates}
                  <span className="stat-unit">events</span>
                </div>
                <div className="stat-sub">{data.correlations.length} above threshold</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Top Confidence</div>
                <div className="stat-value" style={{ color: data.correlations[0]?.confidence >= 70 ? '#4ade80' : '#ffd93d' }}>
                  {data.correlations[0]?.confidence || 0}
                  <span className="stat-unit">%</span>
                </div>
                <div className="stat-sub">{data.correlations[0]?.eventTypeLabel || 'N/A'}</div>
              </div>
            </div>

            {/* Summary */}
            <div className={`summary-bar ${data.correlations.length > 0 ? 'with-events' : 'no-events'}`}>
              {data.summary}
            </div>

            {/* Timeline */}
            <TimelineGraph data={data} onNodeClick={setSelectedEvent} />

            {/* Detail */}
            {selectedEvent && (
              <div className="detail-section">
                <DetailPanel event={selectedEvent} onClose={() => setSelectedEvent(null)} />
              </div>
            )}

            {/* Event Table */}
            {data.correlations.length > 0 && (
              <EventTable events={data.correlations} onSelect={setSelectedEvent} />
            )}
          </>
        )}

        <div style={{ textAlign: 'center', padding: '12px 0', fontSize: '11px', color: '#444' }}>
          Powered by OpenTelemetry &middot; Correlates GitHub events with SigNoz telemetry
        </div>
      </div>
    </div>
  )
}
