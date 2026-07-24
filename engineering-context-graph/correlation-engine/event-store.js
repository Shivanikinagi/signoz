class EventStore {
  constructor() {
    this.events = []
  }

  addEvent(event) {
    this.events.push({
      id: `${event.eventType}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      eventType: event.eventType,
      name: event.name,
      timestamp: event.timestamp,
      attributes: event.attributes,
      receivedAt: Date.now(),
    })
    this.events.sort((a, b) => b.timestamp - a.timestamp)
    if (this.events.length > 1000) {
      this.events = this.events.slice(0, 1000)
    }
    return this.events[0]
  }

  addEvents(events) {
    return events.map((e) => this.addEvent(e))
  }

  getEventsInWindow(after, before) {
    return this.events.filter((e) => e.timestamp >= after && e.timestamp <= before)
  }

  getEventsByType(type) {
    return this.events.filter((e) => e.eventType === type)
  }

  getAllRecent(limit = 100) {
    return this.events.slice(0, limit)
  }
}

module.exports = new EventStore()
