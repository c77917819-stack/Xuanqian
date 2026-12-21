import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

loadEnv(path.join(root, '.env'))

const PORT = Number(process.env.PORT || 8787)
const CLIENT_ID = process.env.PAYPAL_CLIENT_ID || ''
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || ''
const PAYPAL_MODE = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox'
const PLAN_MONTHLY = process.env.PAYPAL_PLAN_MONTHLY || ''
const PLAN_YEARLY = process.env.PAYPAL_PLAN_YEARLY || ''
const demoMode = !(CLIENT_ID && CLIENT_SECRET)
const paypalBase =
  PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'

const app = express()
app.use(express.json())

app.get('/api/config', (_req, res) => {
  res.json({
    demoMode,
    clientId: demoMode ? null : CLIENT_ID,
    currency: 'USD',
    paypalMode: PAYPAL_MODE,
    plans: {
      vip_month: PLAN_MONTHLY || null,
      vip_year: PLAN_YEARLY || null,
    },
  })
})

app.post('/api/demo/checkout', (req, res) => {
  if (!demoMode) {
    res.status(403).json({ error: 'Demo checkout is disabled because PayPal is configured.' })
    return
  }
  const sku = req.body?.sku
  const firstPurchaseUsed = Boolean(req.body?.firstPurchaseUsed)
  const item = catalogItem(sku, firstPurchaseUsed)
  if (!item) {
    res.status(400).json({ error: 'Unknown sku' })
    return
  }
  res.json({
    ok: true,
    demo: true,
    sku,
    creditsAdded: item.creditsAdded,
    vipDays: item.vipDays,
    amount: item.amount,
  })
})

app.post('/api/paypal/create-order', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const sku = req.body?.sku
  const firstPurchaseUsed = Boolean(req.body?.firstPurchaseUsed)
  const item = catalogItem(sku, firstPurchaseUsed)
  if (!item || item.vipDays > 0) {
    res.status(400).json({ error: 'This sku is not a one-time order' })
    return
  }
  try {
    const order = await paypalFetch('/v2/checkout/orders', {
      method: 'POST',
      body: {
        intent: 'CAPTURE',
        purchase_units: [
          {
            description: item.description,
            custom_id: sku,
            amount: { currency_code: 'USD', value: item.amount },
          },
        ],
      },
    })
    res.json({ id: order.id })
  } catch (error) {
    res.status(502).json({ error: errorMessage(error) })
  }
})

app.post('/api/paypal/capture-order', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const orderId = req.body?.orderId
  if (!orderId) {
    res.status(400).json({ error: 'Missing orderId' })
    return
  }
  try {
    const captured = await paypalFetch(`/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      body: {},
    })
    const unit = captured.purchase_units?.[0]
    const sku = unit?.payments?.captures?.[0]?.custom_id || unit?.custom_id
    const item = catalogItem(sku, true)
    if (!item) {
      res.status(400).json({ error: 'Captured order sku is unknown' })
      return
    }
    res.json({
      ok: true,
      sku,
      creditsAdded: item.creditsAdded,
      vipDays: item.vipDays,
    })
  } catch (error) {
    res.status(502).json({ error: errorMessage(error) })
  }
})

app.post('/api/paypal/create-subscription', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const sku = req.body?.sku
  const planId = sku === 'vip_year' ? PLAN_YEARLY : sku === 'vip_month' ? PLAN_MONTHLY : ''
  if (!planId) {
    res.status(400).json({ error: 'PayPal plan ID is not configured for this VIP sku' })
    return
  }
  try {
    const subscription = await paypalFetch('/v1/billing/subscriptions', {
      method: 'POST',
      body: {
        plan_id: planId,
        custom_id: sku,
        application_context: {
          brand_name: 'Xuanqian',
          user_action: 'SUBSCRIBE_NOW',
          shipping_preference: 'NO_SHIPPING',
        },
      },
    })
    res.json({ id: subscription.id })
  } catch (error) {
    res.status(502).json({ error: errorMessage(error) })
  }
})

app.post('/api/paypal/confirm-subscription', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const subscriptionId = req.body?.subscriptionId
  if (!subscriptionId) {
    res.status(400).json({ error: 'Missing subscriptionId' })
    return
  }
  try {
    const subscription = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}`, {
      method: 'GET',
    })
    const active = subscription.status === 'ACTIVE' || subscription.status === 'APPROVED'
    if (!active) {
      res.status(400).json({ error: `Subscription status is ${subscription.status}` })
      return
    }
    const sku = subscription.custom_id === 'vip_year' ? 'vip_year' : 'vip_month'
    res.json({
      ok: true,
      sku,
      creditsAdded: 0,
      vipDays: sku === 'vip_year' ? 365 : 31,
    })
  } catch (error) {
    res.status(502).json({ error: errorMessage(error) })
  }
})

const dist = path.join(root, 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { extensions: ['html'], index: 'index.html', redirect: false }))
  app.get(/^(?!\/api).*/, (req, res) => {
    const clean = req.path.replace(/\/$/, '') || '/'
    const prerendered =
      clean === '/'
        ? path.join(dist, 'index.html')
        : path.join(dist, clean.replace(/^\//, ''), 'index.html')
    if (fs.existsSync(prerendered)) {
      res.sendFile(prerendered)
      return
    }
    res.sendFile(path.join(dist, 'index.html'))
  })
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Xuanqian server on http://127.0.0.1:${PORT} (${demoMode ? 'demo' : 'paypal'} mode)`)
})

function catalogItem(sku, firstPurchaseUsed) {
  switch (sku) {
    case 'single':
      return {
        amount: firstPurchaseUsed ? '2.99' : '1.99',
        creditsAdded: 1,
        vipDays: 0,
        description: 'Xuanqian single reading',
      }
    case 'pack5':
      return { amount: '9.99', creditsAdded: 5, vipDays: 0, description: 'Xuanqian five readings' }
    case 'pack15':
      return { amount: '24.99', creditsAdded: 15, vipDays: 0, description: 'Xuanqian fifteen readings' }
    case 'vip_month':
      return { amount: '9.99', creditsAdded: 0, vipDays: 31, description: 'Xuanqian VIP monthly' }
    case 'vip_year':
      return { amount: '59.99', creditsAdded: 0, vipDays: 365, description: 'Xuanqian VIP yearly' }
    default:
      return null
  }
}

async function paypalFetch(route, { method, body }) {
  const token = await paypalToken()
  const response = await fetch(`${paypalBase}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || data.error_description || `PayPal ${response.status}`)
  }
  return data
}

async function paypalToken() {
  const auth = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')
  const response = await fetch(`${paypalBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error_description || 'Unable to authenticate with PayPal')
  }
  return data.access_token
}

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    const key = trimmed.slice(0, index).trim()
    const value = trimmed.slice(index + 1).trim()
    if (!(key in process.env)) process.env[key] = value
  }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : 'PayPal request failed'
}
