const express = require('express')
const crypto = require('crypto')

const app = express()
const PORT = process.env.PORT || 4000

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'checkout-service' })
})

app.get('/checkout', async (req, res) => {
  const isSlow = req.query.slow !== undefined

  if (isSlow) {
    await sleep(2500 + Math.random() * 1000)
    return res.json({ status: 'completed', duration_ms: 3000, note: 'slow query detected' })
  }

  await sleep(100 + Math.random() * 150)
  res.json({ status: 'completed', duration_ms: 200 })
})

app.get('/products', async (_req, res) => {
  await sleep(50 + Math.random() * 100)
  res.json({
    products: [
      { id: 1, name: 'Widget', price: 9.99 },
      { id: 2, name: 'Gadget', price: 19.99 },
      { id: 3, name: 'Doohickey', price: 29.99 },
    ],
  })
})

app.get('/slow', async (_req, res) => {
  await sleep(3000 + Math.random() * 2000)
  res.json({ status: 'completed', duration_ms: 4000 })
})

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

app.listen(PORT, () => {
  console.log(`checkout-service listening on port ${PORT}`)
})
