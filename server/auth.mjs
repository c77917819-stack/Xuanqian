import crypto from 'node:crypto'
import { db } from './db.mjs'

const SESSION_COOKIE = 'xq_session'
const SESSION_DAYS = 30
const STICK_COUNT = 24

export { SESSION_COOKIE }

export function newId() {
  return crypto.randomUUID()
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return { salt, hash }
}

export function verifyPassword(password, salt, expectedHash) {
  const { hash } = hashPassword(password, salt)
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(expectedHash, 'hex')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export function parseCookies(header) {
  const out = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (key) out[key] = decodeURIComponent(value)
  }
  return out
}

export function cookieSecureEnabled() {
  if (process.env.COOKIE_SECURE === '1') return true
  if (process.env.COOKIE_SECURE === '0') return false
  return process.env.NODE_ENV === 'production' || process.env.XUANQIAN_ENV === 'production'
}

function securePart() {
  return cookieSecureEnabled() ? '; Secure' : ''
}

export function sessionCookieValue(token, maxAgeSec = SESSION_DAYS * 24 * 60 * 60) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  return parts.join('; ') + securePart()
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` + securePart()
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
  db.prepare('INSERT INTO sessions(token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt)
  return { token, expiresAt }
}

export function destroySession(token) {
  if (!token) return
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
}

export function getUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(String(email || '').trim())
}

export function getUserById(id) {
  return db.prepare('SELECT id, email, created_at FROM users WHERE id = ?').get(id)
}

export function createUser(email, password) {
  const normalized = String(email || '').trim().toLowerCase()
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw Object.assign(new Error('Enter a valid email address.'), { status: 400 })
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw Object.assign(new Error('Password must be at least 8 characters.'), { status: 400 })
  }
  if (getUserByEmail(normalized)) {
    throw Object.assign(new Error('An account with this email already exists.'), { status: 409 })
  }
  const id = newId()
  const { salt, hash } = hashPassword(password)
  const createdAt = Date.now()
  db.prepare(
    'INSERT INTO users(id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, normalized, hash, salt, createdAt)
  db.prepare('INSERT INTO credits(user_id, balance, first_purchase_used) VALUES (?, 0, 0)').run(id)
  db.prepare(
    'INSERT INTO subscriptions(user_id, plan, status, expires_at) VALUES (?, NULL, ?, NULL)',
  ).run(id, 'none')
  return { id, email: normalized, created_at: createdAt }
}

export function authenticateRequest(req) {
  const cookies = parseCookies(req.headers.cookie)
  const token = cookies[SESSION_COOKIE]
  if (!token) return null
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, u.id, u.email, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token)
  if (!row) return null
  if (row.expires_at < Date.now()) {
    destroySession(token)
    return null
  }
  return {
    token,
    user: { id: row.id, email: row.email, createdAt: row.created_at },
  }
}

export function requireUser(req, res) {
  const auth = authenticateRequest(req)
  if (!auth) {
    res.status(401).json({ error: 'Sign in required' })
    return null
  }
  return auth
}

export function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function hasFreeDrawToday(userId) {
  const today = todayKey()
  const rows = db
    .prepare('SELECT at FROM draws WHERE user_id = ? AND daily = 1 ORDER BY at DESC LIMIT 32')
    .all(userId)
  return rows.some((row) => todayKey(new Date(row.at)) === today)
}

export function isVipActive(userId, now = Date.now()) {
  const sub = db.prepare('SELECT status, expires_at FROM subscriptions WHERE user_id = ?').get(userId)
  if (!sub) return false
  if (sub.status !== 'active') return false
  return Boolean(sub.expires_at && sub.expires_at > now)
}

export function getEntitlements(userId) {
  const credit = db.prepare('SELECT balance, first_purchase_used FROM credits WHERE user_id = ?').get(userId) || {
    balance: 0,
    first_purchase_used: 0,
  }
  const sub = db.prepare('SELECT plan, status, expires_at FROM subscriptions WHERE user_id = ?').get(userId)
  const vipUntil = sub?.status === 'active' && sub.expires_at ? sub.expires_at : null
  return {
    firstPurchaseUsed: Boolean(credit.first_purchase_used),
    credits: credit.balance || 0,
    vipUntil,
    vipPlan: vipUntil ? (sub?.plan === 'year' ? 'year' : 'month') : null,
  }
}

export function listDraws(userId) {
  const rows = db
    .prepare(
      `SELECT id, at, stick_number, question, category, unlocked, daily, follow_ups
       FROM draws WHERE user_id = ? ORDER BY at DESC LIMIT 200`,
    )
    .all(userId)
  return rows.map(mapDraw)
}

export function getDraw(userId, id) {
  const row = db
    .prepare(
      `SELECT id, at, stick_number, question, category, unlocked, daily, follow_ups
       FROM draws WHERE user_id = ? AND id = ?`,
    )
    .get(userId, id)
  return row ? mapDraw(row) : null
}

function mapDraw(row) {
  let followUps = []
  try {
    followUps = JSON.parse(row.follow_ups || '[]')
  } catch {
    followUps = []
  }
  return {
    id: row.id,
    at: row.at,
    stickNumber: row.stick_number,
    question: row.question,
    category: row.category,
    unlocked: Boolean(row.unlocked),
    daily: Boolean(row.daily),
    followUps,
  }
}

export function pickStickNumber() {
  return (crypto.randomInt(STICK_COUNT) % STICK_COUNT) + 1
}

export function dailyStickNumber(date = new Date()) {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  }
  return (hash % STICK_COUNT) + 1
}

export function createDrawForUser(userId, { question, category, daily = false }) {
  const vip = isVipActive(userId)
  const freeUsed = hasFreeDrawToday(userId)
  const entitlements = getEntitlements(userId)

  if (!vip && daily && freeUsed) {
    throw Object.assign(new Error('Today\'s free draw is already used.'), { status: 403, code: 'FREE_USED' })
  }
  if (!vip && !daily && freeUsed && entitlements.credits <= 0) {
    throw Object.assign(new Error('No draws remaining. Purchase credits or VIP.'), {
      status: 403,
      code: 'NO_CREDITS',
    })
  }

  const useFree = !vip && !freeUsed
  const id = newId()
  const at = Date.now()
  const stickNumber = daily || useFree ? (daily ? dailyStickNumber() : pickStickNumber()) : pickStickNumber()
  // Daily Lot and the first free draw of the day both consume the free daily slot.
  const isDailySlot = Boolean(daily || useFree)
  const unlocked = vip ? 1 : 0
  const mode = daily ? 'daily' : 'ask'
  const cleanQuestion = String(question || '').trim().slice(0, 240)
  const cleanCategory = ['love', 'career', 'wealth', 'health', 'study'].includes(category)
    ? category
    : 'career'
  if (!cleanQuestion) {
    throw Object.assign(new Error('Question is required.'), { status: 400 })
  }

  db.prepare(
    `INSERT INTO draws(id, user_id, question, stick_number, category, unlocked, daily, mode, at, follow_ups)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]')`,
  ).run(id, userId, cleanQuestion, stickNumber, cleanCategory, unlocked, isDailySlot ? 1 : 0, mode, at)

  return getDraw(userId, id)
}

export function unlockDrawForUser(userId, drawId) {
  const draw = getDraw(userId, drawId)
  if (!draw) {
    throw Object.assign(new Error('Draw not found'), { status: 404 })
  }
  if (draw.unlocked || isVipActive(userId)) {
    if (!draw.unlocked && isVipActive(userId)) {
      db.prepare('UPDATE draws SET unlocked = 1 WHERE id = ? AND user_id = ?').run(drawId, userId)
    }
    return getDraw(userId, drawId)
  }
  const entitlements = getEntitlements(userId)
  if (entitlements.credits <= 0) {
    throw Object.assign(new Error('No reading credits left'), { status: 403, code: 'NO_CREDITS' })
  }
  db.prepare('UPDATE credits SET balance = balance - 1 WHERE user_id = ? AND balance > 0').run(userId)
  db.prepare('UPDATE draws SET unlocked = 1 WHERE id = ? AND user_id = ?').run(drawId, userId)
  return getDraw(userId, drawId)
}

export function addFollowUpForUser(userId, drawId, question, answer) {
  const draw = getDraw(userId, drawId)
  if (!draw) {
    throw Object.assign(new Error('Draw not found'), { status: 404 })
  }
  if (!draw.unlocked && !isVipActive(userId)) {
    throw Object.assign(new Error('Unlock the reading first'), { status: 403 })
  }
  const followUps = [
    ...draw.followUps,
    { q: String(question || '').slice(0, 240), a: String(answer || '').slice(0, 2000), at: Date.now() },
  ]
  db.prepare('UPDATE draws SET follow_ups = ? WHERE id = ? AND user_id = ?').run(
    JSON.stringify(followUps),
    drawId,
    userId,
  )
  return getDraw(userId, drawId)
}

export function applyPurchaseToUser(userId, { sku, creditsAdded, vipDays }) {
  db.prepare('UPDATE credits SET first_purchase_used = 1, balance = balance + ? WHERE user_id = ?').run(
    creditsAdded || 0,
    userId,
  )
  if (vipDays > 0) {
    const current = db.prepare('SELECT expires_at FROM subscriptions WHERE user_id = ?').get(userId)
    const base = Math.max(Date.now(), current?.expires_at || 0)
    const expiresAt = base + vipDays * 24 * 60 * 60 * 1000
    const plan = sku === 'vip_year' ? 'year' : 'month'
    db.prepare(
      `INSERT INTO subscriptions(user_id, plan, status, expires_at) VALUES (?, ?, 'active', ?)
       ON CONFLICT(user_id) DO UPDATE SET plan = excluded.plan, status = 'active', expires_at = excluded.expires_at`,
    ).run(userId, plan, expiresAt)
  }
  return getEntitlements(userId)
}

export function unlockDrawAfterPurchase(userId, drawId, entitlements) {
  if (!drawId) return null
  const draw = getDraw(userId, drawId)
  if (!draw || draw.unlocked) return draw
  const vip = isVipActive(userId) || Boolean(entitlements.vipUntil && entitlements.vipUntil > Date.now())
  if (vip) {
    db.prepare('UPDATE draws SET unlocked = 1 WHERE id = ? AND user_id = ?').run(drawId, userId)
    return getDraw(userId, drawId)
  }
  if (entitlements.credits > 0) {
    db.prepare('UPDATE credits SET balance = balance - 1 WHERE user_id = ? AND balance > 0').run(userId)
    db.prepare('UPDATE draws SET unlocked = 1 WHERE id = ? AND user_id = ?').run(drawId, userId)
    return getDraw(userId, drawId)
  }
  return draw
}

export function userState(userId) {
  const entitlements = getEntitlements(userId)
  return {
    user: getUserById(userId),
    draws: listDraws(userId),
    entitlements,
    vip: isVipActive(userId),
    freeDrawUsedToday: hasFreeDrawToday(userId),
  }
}
