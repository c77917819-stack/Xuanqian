import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db, getDbPath } from './db.mjs'
import { claimPaymentGrant, countSubscriptionRenewals, countSubscriptionSales, getPaymentOrder, getSubscriptionPayment, hasInitialSubscriptionPayment, markPaymentEvent, recordPaymentOrder, recordSubscriptionPayment } from './payments.mjs'
import {
  addFollowUpForUser,
  applyPurchaseToUser,
  authenticateRequest,
  clearSessionCookie,
  createDrawForUser,
  createSession,
  createUser,
  destroySession,
  getDraw,
  getEntitlements,
  getUserByEmail,
  requireUser,
  sessionCookieValue,
  unlockDrawAfterPurchase,
  unlockDrawForUser,
  userState,
  verifyPassword,
} from './auth.mjs'
import {
  checkRegisterCode,
  consumeRegisterCode,
  dropRegisterCode,
  issueRegisterCode,
} from './emailCodes.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

loadEnv(path.join(root, '.env'))

const PORT = Number(process.env.PORT || 8787)
const CLIENT_ID = process.env.PAYPAL_CLIENT_ID || ''
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || ''
const PAYPAL_MODE = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox'
const PLAN_MONTHLY = process.env.PAYPAL_PLAN_MONTHLY || ''
const PLAN_YEARLY = process.env.PAYPAL_PLAN_YEARLY || ''
const paypalConfigured = Boolean(CLIENT_ID && CLIENT_SECRET)
const demoMode = !paypalConfigured
const isProduction = process.env.NODE_ENV === 'production' || process.env.XUANQIAN_ENV === 'production'
// Demo checkout grants paid entitlements without payment. It is opt-in for local work only,
// and never available in production, so an online deploy without PayPal cannot give purchases away.
const demoCheckoutEnabled = demoMode && process.env.ALLOW_DEMO_CHECKOUT === '1' && !isProduction
const WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID || ''
const paypalBase =
  PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'

const app = express()
app.use(express.json({ limit: '256kb' }))

app.get('/api/config', (req, res) => {
  res.json({
    demoMode: demoCheckoutEnabled,
    paymentsEnabled: paypalConfigured,
    quickLogin: quickLoginEnabled(req),
    clientId: demoMode ? null : CLIENT_ID,
    currency: 'USD',
    paypalMode: PAYPAL_MODE,
    plans: {
      vip_month: PLAN_MONTHLY || null,
      vip_year: PLAN_YEARLY || null,
    },
    authRequired: true,
  })
})

app.get('/api/auth/me', (req, res) => {
  const auth = authenticateRequest(req)
  if (!auth) {
    res.json({ user: null })
    return
  }
  res.json({ user: auth.user })
})

app.post('/api/auth/register/send-code', async (req, res) => {
  let issued
  try {
    issued = issueRegisterCode(req.body?.email)
  } catch (error) {
    if (error.retryAfterSec) res.setHeader('Retry-After', String(error.retryAfterSec))
    res.status(error.status || 500).json({
      error: errorMessage(error),
      code: error.code,
      retryAfterSec: error.retryAfterSec,
    })
    return
  }
  const expiresMin = Math.round(issued.expiresInSec / 60)
  try {
    const delivery = await deliverRegisterCode(issued.email, issued.code, expiresMin)
    if (delivery === 'log') {
      console.log(
        `[email-code] registration verification code for ${issued.email}: ${issued.code} (valid ${expiresMin} min; no mail service configured, not emailed)`,
      )
    }
    res.json({
      ok: true,
      delivery,
      expiresInSec: issued.expiresInSec,
      resendAfterSec: issued.resendAfterSec,
    })
  } catch (error) {
    dropRegisterCode(issued.email)
    console.error(`[email-code] failed to send registration code to ${issued.email}: ${errorMessage(error)}`)
    res.status(502).json({ error: 'Could not send the verification email. Please try again later.', code: 'CODE_SEND_FAILED' })
  }
})

app.post('/api/auth/register', (req, res) => {
  try {
    // Validate the code before creating anything; no user or session until it matches.
    const email = checkRegisterCode(req.body?.email, req.body?.code)
    const user = createUser(email, req.body?.password)
    consumeRegisterCode(email)
    const session = createSession(user.id)
    res.setHeader('Set-Cookie', sessionCookieValue(session.token))
    res.status(201).json({ user: { id: user.id, email: user.email, createdAt: user.created_at } })
  } catch (error) {
    res.status(error.status || 500).json({ error: errorMessage(error), code: error.code })
  }
})

app.post('/api/auth/login', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim()
    const password = String(req.body?.password || '')
    const row = getUserByEmail(email)
    if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
      res.status(401).json({ error: 'Email or password is incorrect.' })
      return
    }
    const session = createSession(row.id)
    res.setHeader('Set-Cookie', sessionCookieValue(session.token))
    res.json({ user: { id: row.id, email: row.email, createdAt: row.created_at } })
  } catch (error) {
    res.status(500).json({ error: errorMessage(error) })
  }
})

// Local default quick login: signs in only the seeded local account, and only for
// requests coming from this machine. The password never leaves the server.
const QUICK_LOGIN_EMAIL = '2444981343@qq.com'

function isLoopbackRequest(req) {
  const addr = String(req.socket?.remoteAddress || '')
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1'
}

// Quick login is a local development shortcut. It stays off unless ALLOW_QUICK_LOGIN=1,
// and it is never available in production.
function quickLoginEnabled(req) {
  return process.env.ALLOW_QUICK_LOGIN === '1' && !isProduction && isLoopbackRequest(req)
}

app.post('/api/auth/quick-login', (req, res) => {
  try {
    if (!quickLoginEnabled(req)) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    const row = getUserByEmail(QUICK_LOGIN_EMAIL)
    if (!row) {
      res.status(404).json({ error: 'The default quick-login account is not available.' })
      return
    }
    const session = createSession(row.id)
    res.setHeader('Set-Cookie', sessionCookieValue(session.token))
    res.json({ user: { id: row.id, email: row.email, createdAt: row.created_at } })
  } catch (error) {
    res.status(500).json({ error: errorMessage(error) })
  }
})

app.post('/api/auth/logout', (req, res) => {
  const auth = authenticateRequest(req)
  if (auth?.token) destroySession(auth.token)
  res.setHeader('Set-Cookie', clearSessionCookie())
  res.json({ ok: true })
})

app.get('/api/me/state', (req, res) => {
  const auth = requireUser(req, res)
  if (!auth) return
  res.json(userState(auth.user.id))
})

app.post('/api/draws', (req, res) => {
  const auth = requireUser(req, res)
  if (!auth) return
  try {
    const draw = createDrawForUser(auth.user.id, {
      question: req.body?.question,
      category: req.body?.category,
      daily: Boolean(req.body?.daily),
    })
    res.status(201).json({
      draw,
      entitlements: getEntitlements(auth.user.id),
      freeDrawUsedToday: userState(auth.user.id).freeDrawUsedToday,
      vip: userState(auth.user.id).vip,
    })
  } catch (error) {
    res.status(error.status || 500).json({ error: errorMessage(error), code: error.code })
  }
})

app.post('/api/draws/:id/unlock', (req, res) => {
  const auth = requireUser(req, res)
  if (!auth) return
  try {
    const draw = unlockDrawForUser(auth.user.id, req.params.id)
    res.json({ draw, entitlements: getEntitlements(auth.user.id) })
  } catch (error) {
    res.status(error.status || 500).json({ error: errorMessage(error), code: error.code })
  }
})

app.post('/api/draws/:id/follow-up', (req, res) => {
  const auth = requireUser(req, res)
  if (!auth) return
  try {
    const draw = addFollowUpForUser(auth.user.id, req.params.id, req.body?.question, req.body?.answer)
    res.json({ draw })
  } catch (error) {
    res.status(error.status || 500).json({ error: errorMessage(error) })
  }
})

app.post('/api/demo/checkout', (req, res) => {
  if (!demoCheckoutEnabled) {
    res.status(403).json({
      error: demoMode
        ? 'Checkout is unavailable because payment is not configured.'
        : 'Demo checkout is disabled because PayPal is configured.',
      code: 'CHECKOUT_UNAVAILABLE',
    })
    return
  }
  const auth = requireUser(req, res)
  if (!auth) return
  const sku = req.body?.sku
  // Server decides first-purchase pricing — never trust the client flag.
  const entitlementsBefore = getEntitlements(auth.user.id)
  const item = catalogItem(sku, entitlementsBefore.firstPurchaseUsed)
  if (!item) {
    res.status(400).json({ error: 'Unknown sku' })
    return
  }
  const entitlements = applyPurchaseToUser(auth.user.id, {
    sku,
    creditsAdded: item.creditsAdded,
    vipDays: item.vipDays,
  })
  const drawId = req.body?.drawId ? String(req.body.drawId) : null
  if (drawId) {
    unlockDrawAfterPurchase(auth.user.id, drawId, getEntitlements(auth.user.id))
  }
  res.json({
    ok: true,
    demo: true,
    sku,
    creditsAdded: item.creditsAdded,
    vipDays: item.vipDays,
    amount: item.amount,
    entitlements: getEntitlements(auth.user.id),
    draw: drawId ? getDraw(auth.user.id, drawId) : null,
    state: userState(auth.user.id),
  })
})

app.post('/api/paypal/create-order', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const auth = requireUser(req, res)
  if (!auth) return
  const sku = req.body?.sku
  const entitlements = getEntitlements(auth.user.id)
  const item = catalogItem(sku, entitlements.firstPurchaseUsed)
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
            custom_id: `${sku}:${auth.user.id}`,
            amount: { currency_code: 'USD', value: item.amount },
          },
        ],
      },
    })
    if (!order.id) throw new Error('PayPal did not return an order id')
    recordPaymentOrder({
      id: order.id,
      userId: auth.user.id,
      sku,
      amount: item.amount,
      kind: 'order',
      drawId: req.body?.drawId ? String(req.body.drawId) : null,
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
  const auth = requireUser(req, res)
  if (!auth) return
  const orderId = String(req.body?.orderId || '')
  if (!orderId) {
    res.status(400).json({ error: 'Missing orderId' })
    return
  }
  const stored = getPaymentOrder(orderId)
  if (!stored || stored.kind !== 'order' || stored.user_id !== auth.user.id) {
    res.status(404).json({ error: 'Order not found' })
    return
  }
  try {
    const result = await settleCapturedOrder(stored, req.body?.drawId ? String(req.body.drawId) : null)
    res.json(result)
  } catch (error) {
    res.status(error.status || 502).json({ error: errorMessage(error) })
  }
})

app.post('/api/paypal/create-subscription', async (req, res) => {
  if (demoMode) {
    res.status(400).json({ error: 'PayPal is not configured' })
    return
  }
  const auth = requireUser(req, res)
  if (!auth) return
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
        custom_id: `${sku}:${auth.user.id}`,
        application_context: {
          brand_name: 'Xuanqian',
          user_action: 'SUBSCRIBE_NOW',
          shipping_preference: 'NO_SHIPPING',
        },
      },
    })
    if (!subscription.id) throw new Error('PayPal did not return a subscription id')
    recordPaymentOrder({
      id: subscription.id,
      userId: auth.user.id,
      sku,
      amount: catalogItem(sku, true).amount,
      kind: 'subscription',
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
  const auth = requireUser(req, res)
  if (!auth) return
  const subscriptionId = String(req.body?.subscriptionId || '')
  if (!subscriptionId) {
    res.status(400).json({ error: 'Missing subscriptionId' })
    return
  }
  const stored = getPaymentOrder(subscriptionId)
  if (!stored || stored.kind !== 'subscription' || stored.user_id !== auth.user.id) {
    res.status(404).json({ error: 'Subscription not found' })
    return
  }
  try {
    const result = await settleSubscription(stored)
    res.json(result)
  } catch (error) {
    res.status(error.status || 502).json({ error: errorMessage(error) })
  }
})

app.post('/api/paypal/webhook', async (req, res) => {
  if (demoMode || !WEBHOOK_ID) {
    res.status(503).json({ error: 'PayPal webhook is not configured' })
    return
  }
  try {
    const verified = await verifyPayPalWebhook(req)
    if (!verified) {
      res.status(400).json({ error: 'Webhook signature could not be verified' })
      return
    }
    const event = req.body || {}
    const eventId = String(event.id || '')
    const eventType = String(event.event_type || '')
    if (!eventId) {
      res.status(400).json({ error: 'Missing event id' })
      return
    }
    const seen = db.prepare('SELECT id FROM payment_events WHERE id = ?').get(eventId)
    if (seen) {
      res.json({ ok: true, duplicate: true })
      return
    }
    await handlePayPalWebhookEvent(eventType, event.resource || {})
    markPaymentEvent(eventId, eventType)
    res.json({ ok: true })
  } catch (error) {
    res.status(502).json({ error: errorMessage(error) })
  }
})


const CLIENT_ROUTES = new Set(['/login', '/register', '/ask', '/draw', '/checkout', '/history'])

function isClientRoute(clean) {
  if (CLIENT_ROUTES.has(clean)) return true
  return /^\/result\/[^/]+$/.test(clean)
}

const dist = path.join(root, 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { extensions: ['html'], index: 'index.html', redirect: false }))
  // Missing built files must 404. Falling back to index.html made a stale script URL return HTML.
  app.get(/^\/(assets|models|art)\//, (_req, res) => {
    res.status(404).type('text/plain').send('Not found')
  })
  app.get(['/og-cover.png', '/og-cover.svg', '/favicon.svg', '/robots.txt', '/sitemap.xml'], (_req, res) => {
    res.status(404).type('text/plain').send('Not found')
  })
  app.get(/^(?!\/api).*/, (req, res) => {
    const clean = req.path.replace(/\/$/, '') || '/'
    const prerendered =
      clean === '/'
        ? path.join(dist, 'index.html')
        : path.join(dist, clean.replace(/^\//, ''), 'index.html')
    if (fs.existsSync(prerendered)) {
      res.status(clean === '/404' ? 404 : 200).sendFile(prerendered)
      return
    }
    // App routes that are rendered only in the browser still return the shell.
    // A missing lot keeps the shell so the library page can say the lot was not found.
    // Any other missing page gets the not-found document, still with status 404.
    if (isClientRoute(clean) || /^\/library\/[^/]+$/.test(clean)) {
      // These routes reuse the homepage shell. Mark that first HTML noindex so a crawler
      // that does not run JavaScript does not treat login, checkout, or a missing lot as the homepage.
      const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
      const html = shell
        .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="noindex,nofollow" />')
        .replace(/\s*<link rel="canonical" href="[^"]*"\s*\/?>/, '')
        .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')
      res.status(isClientRoute(clean) ? 200 : 404).type('html').send(html)
      return
    }
    const missing = path.join(dist, '404', 'index.html')
    res.status(404).sendFile(fs.existsSync(missing) ? missing : path.join(dist, 'index.html'))
  })
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `Xuanqian server on http://127.0.0.1:${PORT} (${paypalConfigured ? 'paypal' : demoCheckoutEnabled ? 'demo' : 'payments-unavailable'} mode) db=${getDbPath()}`,
  )
})


function paymentResult(stored, extra = {}) {
  const item = catalogItem(stored.sku, true)
  return {
    ok: true,
    sku: stored.sku,
    creditsAdded: item ? item.creditsAdded : 0,
    vipDays: item ? item.vipDays : 0,
    state: userState(stored.user_id),
    ...extra,
  }
}

function grantStoredPayment(stored, captureId, drawId) {
  const claim = claimPaymentGrant(stored.id, captureId)
  if (!claim.order) {
    throw Object.assign(new Error('Order not found'), { status: 404 })
  }
  if (claim.granted) {
    const item = catalogItem(stored.sku, true)
    if (!item) throw Object.assign(new Error('Captured order sku is unknown'), { status: 400 })
    applyPurchaseToUser(stored.user_id, {
      sku: stored.sku,
      creditsAdded: item.creditsAdded,
      vipDays: item.vipDays,
    })
    const unlockId = drawId || stored.draw_id
    if (unlockId) unlockDrawAfterPurchase(stored.user_id, unlockId, getEntitlements(stored.user_id))
  }
  return paymentResult(claim.order, { alreadyGranted: claim.already })
}

function captureAmount(captured) {
  const unit = captured.purchase_units?.[0]
  const capture = unit?.payments?.captures?.[0]
  return {
    status: captured.status,
    captureStatus: capture?.status,
    captureId: capture?.id || null,
    value: capture?.amount?.value || unit?.amount?.value || '',
    currency: capture?.amount?.currency_code || unit?.amount?.currency_code || '',
    custom: capture?.custom_id || unit?.custom_id || '',
  }
}

async function settleCapturedOrder(stored, drawId) {
  if (stored.status === 'granted') return paymentResult(stored, { alreadyGranted: true })
  let captured
  try {
    captured = await paypalFetch(`/v2/checkout/orders/${encodeURIComponent(stored.id)}/capture`, {
      method: 'POST',
      body: {},
    })
  } catch (error) {
    // A repeated capture is rejected by PayPal. Read the order and grant only if it is already completed.
    captured = await paypalFetch(`/v2/checkout/orders/${encodeURIComponent(stored.id)}`, { method: 'GET' })
  }
  const info = captureAmount(captured)
  if (info.status !== 'COMPLETED' || (info.captureStatus && info.captureStatus !== 'COMPLETED')) {
    throw Object.assign(new Error(`Order status is ${info.status || 'unknown'}`), { status: 400 })
  }
  if (info.currency && info.currency !== stored.currency) {
    throw Object.assign(new Error('Captured currency does not match the order'), { status: 400 })
  }
  if (info.value && info.value !== stored.amount) {
    throw Object.assign(new Error('Captured amount does not match the order'), { status: 400 })
  }
  const customUser = String(info.custom).split(':')[1]
  if (customUser && customUser !== stored.user_id) {
    throw Object.assign(new Error('Captured order belongs to another account'), { status: 403 })
  }
  return grantStoredPayment(stored, info.captureId, drawId)
}

async function settleSubscription(stored) {
  if (stored.status === 'granted') return paymentResult(stored, { alreadyGranted: true })
  const subscription = await paypalFetch(`/v1/billing/subscriptions/${encodeURIComponent(stored.id)}`, {
    method: 'GET',
  })
  const active = subscription.status === 'ACTIVE'
  if (!active) {
    throw Object.assign(new Error(`Subscription status is ${subscription.status}`), { status: 400 })
  }
  const custom = String(subscription.custom_id || '')
  const customUser = custom.split(':')[1]
  if (customUser && customUser !== stored.user_id) {
    throw Object.assign(new Error('Subscription belongs to another account'), { status: 403 })
  }
  const planId = subscription.plan_id || ''
  const expectedPlan = stored.sku === 'vip_year' ? PLAN_YEARLY : PLAN_MONTHLY
  if (expectedPlan && planId && planId !== expectedPlan) {
    throw Object.assign(new Error('Subscription plan does not match the selected VIP sku'), { status: 400 })
  }
  return grantStoredPayment(stored, stored.id, null)
}

async function verifyPayPalWebhook(req) {
  const headers = req.headers
  const result = await paypalFetch('/v1/notifications/verify-webhook-signature', {
    method: 'POST',
    body: {
      transmission_id: headers['paypal-transmission-id'],
      transmission_time: headers['paypal-transmission-time'],
      cert_url: headers['paypal-cert-url'],
      auth_algo: headers['paypal-auth-algo'],
      transmission_sig: headers['paypal-transmission-sig'],
      webhook_id: WEBHOOK_ID,
      webhook_event: req.body,
    },
  })
  return result.verification_status === 'SUCCESS'
}

async function handlePayPalWebhookEvent(eventType, resource) {
  if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
    const orderId = resource.supplementary_data?.related_ids?.order_id
    if (!orderId) return
    const stored = getPaymentOrder(orderId)
    if (!stored || stored.kind !== 'order') return
    const value = resource.amount?.value
    const currency = resource.amount?.currency_code
    if (currency && currency !== stored.currency) return
    if (value && value !== stored.amount) return
    if (resource.status && resource.status !== 'COMPLETED') return
    grantStoredPayment(stored, resource.id || null, null)
    return
  }
  if (eventType === 'BILLING.SUBSCRIPTION.ACTIVATED') {
    const stored = getPaymentOrder(resource.id)
    if (!stored || stored.kind !== 'subscription') return
    if (resource.status && resource.status !== 'ACTIVE') return
    grantStoredPayment(stored, stored.id, null)
    return
  }
  // Subscription renewals arrive as a completed sale tied to the subscription id.
  // The first sale is the opening payment, which activation or confirmation already grants.
  if (eventType === 'PAYMENT.SALE.COMPLETED') {
    await handleSubscriptionSale(resource)
  }
}

function completedSubscriptionCycles(subscription) {
  const cycles = subscription?.billing_info?.cycle_executions
  if (!Array.isArray(cycles) || cycles.length === 0) return null
  // Only regular billing cycles count. A trial cycle is not a paid renewal.
  const regular = cycles.filter((cycle) => !cycle.tenure_type || cycle.tenure_type === 'REGULAR')
  if (regular.length === 0) return null
  return regular.reduce((sum, cycle) => sum + (Number(cycle.cycles_completed) || 0), 0)
}

async function handleSubscriptionSale(resource) {
  const subscriptionId = String(resource.billing_agreement_id || '')
  const saleId = String(resource.id || '')
  if (!subscriptionId || !saleId) return
  if (resource.state && String(resource.state).toLowerCase() !== 'completed') return
  const stored = getPaymentOrder(subscriptionId)
  if (!stored || stored.kind !== 'subscription') return
  if (getSubscriptionPayment(saleId)) return
  const currency = resource.amount?.currency || resource.amount?.currency_code
  const value = resource.amount?.total || resource.amount?.value
  if (currency && currency !== stored.currency) return
  if (value && value !== stored.amount) return

  if (stored.status !== 'granted') {
    grantStoredPayment(stored, stored.id, null)
    recordSubscriptionPayment(saleId, subscriptionId, 'initial')
    return
  }

  const subscription = await paypalFetch(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: 'GET',
  })
  // The subscription lookup is async, so check again before deciding.
  if (getSubscriptionPayment(saleId)) return
  const completed = completedSubscriptionCycles(subscription)
  let renewal
  if (completed !== null) {
    // PayPal does not promise webhook order. A late first-payment sale can arrive after a renewal,
    // so compare how many renewals the cycle count says were paid with how many were already applied.
    renewal = countSubscriptionRenewals(subscriptionId) < Math.max(0, completed - 1)
  } else {
    // Without a cycle count, the sales recorded so far stand in for the paid cycles.
    renewal = countSubscriptionSales(subscriptionId) >= 1 || hasInitialSubscriptionPayment(subscriptionId)
  }
  if (!renewal) {
    recordSubscriptionPayment(saleId, subscriptionId, 'initial')
    return
  }
  const item = catalogItem(stored.sku, true)
  if (!item || item.vipDays <= 0) return
  recordSubscriptionPayment(saleId, subscriptionId, 'renewal')
  applyPurchaseToUser(stored.user_id, {
    sku: stored.sku,
    creditsAdded: 0,
    vipDays: item.vipDays,
  })
}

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

/**
 * Deliver a registration code. Uses SMTP only if SMTP_HOST is configured in the environment
 * and nodemailer is installed; otherwise the code is written to the server log.
 * Returns 'smtp' or 'log'.
 */
async function deliverRegisterCode(email, code, expiresMin) {
  const host = process.env.SMTP_HOST
  if (!host) {
    if (isProduction) {
      throw Object.assign(new Error('Email delivery is not configured.'), { status: 503, code: 'CODE_SEND_FAILED' })
    }
    return 'log'
  }
  let nodemailer
  try {
    nodemailer = await import('nodemailer')
  } catch {
    if (isProduction) {
      throw Object.assign(new Error('Email delivery is not configured.'), { status: 503, code: 'CODE_SEND_FAILED' })
    }
    console.warn('[email-code] SMTP_HOST is set but nodemailer is not installed; writing the code to the log instead.')
    return 'log'
  }
  const port = Number(process.env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
  })
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || `no-reply@${host}`,
    to: email,
    subject: 'Xuanqian registration verification code / 玄籤注册验证码',
    text: `Your Xuanqian verification code is ${code}. It expires in ${expiresMin} minutes.\n\n您的玄籤注册验证码是 ${code}，${expiresMin} 分钟内有效。`,
  })
  console.log(`[email-code] registration verification code emailed to ${email}`)
  return 'smtp'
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
  return error instanceof Error ? error.message : 'Request failed'
}
