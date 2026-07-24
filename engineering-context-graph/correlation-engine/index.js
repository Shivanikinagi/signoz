const express = require('express')
const cors = require('cors')
const eventStore = require('./event-store')
const { correlate } = require('./correlation')
const signoz = require('./signoz-querier')

const app = express()
app.use(cors())
app.use(express.json())

app.post('/api/events', (req, res) => {
  const { events } = req.body
  if (!events || !Array.isArray(events)) {
    return res.status(400).json({ error: 'events array required' })
  }
  const added = eventStore.addEvents(events)
  res.json({ status: 'ok', stored: added.length })
})

app.post('/api/events/single', (req, res) => {
  const event = req.body
  if (!event || !event.eventType || !event.timestamp) {
    return res.status(400).json({ error: 'event with eventType and timestamp required' })
  }
  const added = eventStore.addEvent(event)
  res.json({ status: 'ok', event: added })
})

app.get('/api/events', (req, res) => {
  const limit = parseInt(req.query.limit) || 100
  const events = eventStore.getAllRecent(limit)
  res.json({ events })
})

app.get('/api/correlate', (req, res) => {
  const {
    anomalyTimestamp,
    serviceName,
    windowMinutes,
    minConfidence,
    maxResults,
  } = req.query

  if (!anomalyTimestamp) {
    return res.status(400).json({ error: 'anomalyTimestamp (epoch ms) is required' })
  }

  const result = correlate(parseInt(anomalyTimestamp), {
    serviceName,
    windowMinutes: parseInt(windowMinutes) || 20,
    minConfidence: parseInt(minConfidence) || 0,
    maxResults: parseInt(maxResults) || 10,
  })

  res.json(result)
})

app.get('/api/correlate/now', (req, res) => {
  const result = correlate(Date.now(), {
    serviceName: req.query.serviceName,
    windowMinutes: parseInt(req.query.windowMinutes) || 20,
  })
  res.json(result)
})

app.get('/api/services', async (_req, res) => {
  const services = await signoz.getServices()
  res.json({ services, connected: services.length > 0 })
})

app.get('/api/anomalies', async (req, res) => {
  const { service, window: windowMin } = req.query
  const anomalies = await signoz.detectAnomalies(service, parseInt(windowMin) || 20)
  res.json({ anomalies, count: anomalies.length })
})

app.get('/api/alerts', async (_req, res) => {
  const alerts = await signoz.getAlerts()
  res.json({ alerts })
})

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    storedEvents: eventStore.getAllRecent().length,
  })
})

const PORT = process.env.PORT || 4002
app.listen(PORT, () => {
  console.log(`correlation engine listening on port ${PORT}`)
})
