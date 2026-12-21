import crypto from 'node:crypto'
import { db } from './db.mjs'
import { getUserByEmail } from './auth.mjs'

export const CODE_TTL_MS = 10 * 60 * 1000
export const RESEND_COOLDOWN_MS = 60 * 1000
export const MAX_SENDS_PER_HOUR = 5
export const MAX_ATTEMPTS = 5

// New table only; existing users/sessions are untouched.
db.exec(`
  CREATE TABLE IF NOT EXISTS email_codes (
    email TEXT PRIMARY KEY COLLATE NOCASE,
    code_salt TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    sent_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used_at INTEGER,
    window_start INTEGER NOT NULL,
    send_count INTEGER NOT NULL DEFAULT 1
  );
`)

function fail(message, status, code, extra = {}) {
  return Object.assign(new Error(message), { status, code, ...extra })
}

export function normalizeEmail(email) {
  const normalized = String(email || '').trim().toLowerCase()
  if (!normalized || normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw fail('Enter a valid email address.', 400, 'INVALID_EMAIL')
  }
  return normalized
}

function hashCode(email, code, salt) {
  return crypto.createHmac('sha256', salt).update(`${email}:${code}`).digest('hex')
}

function safeEqualHex(a, b) {
  const x = Buffer.from(String(a), 'hex')
  const y = Buffer.from(String(b), 'hex')
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/** Create a new registration code for an email. Returns the plain code (server-side only). */
export function issueRegisterCode(email, now = Date.now()) {
  const normalized = normalizeEmail(email)
  if (getUserByEmail(normalized)) {
    throw fail('An account with this email already exists.', 409, 'EMAIL_EXISTS')
  }
  const row = db.prepare('SELECT * FROM email_codes WHERE email = ? COLLATE NOCASE').get(normalized)
  let windowStart = now
  let sendCount = 1
  if (row) {
    const waitMs = row.sent_at + RESEND_COOLDOWN_MS - now
    if (waitMs > 0) {
      throw fail('Please wait before requesting another code.', 429, 'CODE_COOLDOWN', {
        retryAfterSec: Math.ceil(waitMs / 1000),
      })
    }
    if (now - row.window_start < 60 * 60 * 1000) {
      if (row.send_count >= MAX_SENDS_PER_HOUR) {
        throw fail('Too many codes requested for this email. Please try again later.', 429, 'CODE_RATE_LIMITED', {
          retryAfterSec: Math.ceil((row.window_start + 60 * 60 * 1000 - now) / 1000),
        })
      }
      windowStart = row.window_start
      sendCount = row.send_count + 1
    }
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = hashCode(normalized, code, salt)
  db.prepare(
    `INSERT INTO email_codes(email, code_salt, code_hash, expires_at, sent_at, attempts, used_at, window_start, send_count)
     VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       code_salt = excluded.code_salt,
       code_hash = excluded.code_hash,
       expires_at = excluded.expires_at,
       sent_at = excluded.sent_at,
       attempts = 0,
       used_at = NULL,
       window_start = excluded.window_start,
       send_count = excluded.send_count`,
  ).run(normalized, salt, hash, now + CODE_TTL_MS, now, windowStart, sendCount)
  db.prepare('DELETE FROM email_codes WHERE expires_at < ?').run(now - 24 * 60 * 60 * 1000)
  return { email: normalized, code, expiresInSec: CODE_TTL_MS / 1000, resendAfterSec: RESEND_COOLDOWN_MS / 1000 }
}

/** Check the code without consuming it. Returns the normalized email. */
export function checkRegisterCode(email, code, now = Date.now()) {
  const normalized = normalizeEmail(email)
  const value = String(code ?? '').trim()
  if (!value) throw fail('Enter the verification code.', 400, 'CODE_REQUIRED')
  if (getUserByEmail(normalized)) {
    throw fail('An account with this email already exists.', 409, 'EMAIL_EXISTS')
  }
  const row = db.prepare('SELECT * FROM email_codes WHERE email = ? COLLATE NOCASE').get(normalized)
  if (!row) throw fail('Request a verification code first.', 400, 'CODE_NOT_REQUESTED')
  if (row.used_at) throw fail('This verification code was already used. Request a new one.', 400, 'CODE_USED')
  if (row.expires_at < now) throw fail('The verification code has expired. Request a new one.', 400, 'CODE_EXPIRED')
  if (row.attempts >= MAX_ATTEMPTS) {
    throw fail('Too many incorrect attempts. Request a new code.', 429, 'CODE_TOO_MANY_ATTEMPTS')
  }
  if (!/^\d{6}$/.test(value) || !safeEqualHex(hashCode(normalized, value, row.code_salt), row.code_hash)) {
    db.prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE email = ? COLLATE NOCASE').run(normalized)
    throw fail('The verification code is incorrect.', 400, 'CODE_INVALID')
  }
  return normalized
}

export function consumeRegisterCode(email, now = Date.now()) {
  db.prepare('UPDATE email_codes SET used_at = ? WHERE email = ? COLLATE NOCASE').run(now, String(email).trim().toLowerCase())
}

/** Remove an unused code, e.g. when delivery failed. */
export function dropRegisterCode(email) {
  db.prepare('DELETE FROM email_codes WHERE email = ? COLLATE NOCASE AND used_at IS NULL').run(String(email).trim().toLowerCase())
}
