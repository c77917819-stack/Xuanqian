import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getDbPath } from './db.mjs'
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
const demoMode = !(CLIENT_ID && CLIENT_SECRET)
const paypalBase =
  PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'

const app = express()
app.use(express.json({ limit: '256kb' }))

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

app.post('/api/auth/quick-login', (req, res) => {
  try {
    if (!isLoopbackRequest(req)) {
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
  if (!demoMode) {
    res.status(403).json({ error: 'Demo checkout is disabled because PayPal is configured.' })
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
    const custom = unit?.payments?.captures?.[0]?.custom_id || unit?.custom_id || ''
    const sku = String(custom).split(':')[0]
    const item = catalogItem(sku, true)
    if (!item) {
      res.status(400).json({ error: 'Captured order sku is unknown' })
      return
    }
    applyPurchaseToUser(auth.user.id, {
      sku,
      creditsAdded: item.creditsAdded,
      vipDays: item.vipDays,
    })
    const drawId = req.body?.drawId ? String(req.body.drawId) : null
    if (drawId) unlockDrawAfterPurchase(auth.user.id, drawId, getEntitlements(auth.user.id))
    res.json({
      ok: true,
      sku,
      creditsAdded: item.creditsAdded,
      vipDays: item.vipDays,
      state: userState(auth.user.id),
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
    const custom = String(subscription.custom_id || '')
    const sku = custom.startsWith('vip_year') || custom === 'vip_year' ? 'vip_year' : 'vip_month'
    applyPurchaseToUser(auth.user.id, {
      sku,
      creditsAdded: 0,
      vipDays: sku === 'vip_year' ? 365 : 31,
    })
    res.json({
      ok: true,
      sku,
      creditsAdded: 0,
      vipDays: sku === 'vip_year' ? 365 : 31,
      state: userState(auth.user.id),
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
  console.log(
    `Xuanqian server on http://127.0.0.1:${PORT} (${demoMode ? 'demo' : 'paypal'} mode) db=${getDbPath()}`,
  )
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

/**
 * Deliver a registration code. Uses SMTP only if SMTP_HOST is configured in the environment
 * and nodemailer is installed; otherwise the code is written to the server log.
 * Returns 'smtp' or 'log'.
 */
async function deliverRegisterCode(email, code, expiresMin) {
  const host = process.env.SMTP_HOST
  if (!host) return 'log'
  let nodemailer
  try {
    nodemailer = await import('nodemailer')
  } catch {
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
