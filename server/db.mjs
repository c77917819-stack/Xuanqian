import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// db.mjs is imported before index.mjs calls loadEnv, so read .env here as well.
function loadEnvEarly(file) {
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
loadEnvEarly(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), '.env'))
const root = path.resolve(__dirname, '..')
// Production can point the database at a persistent directory outside the deploy folder.
// XUANQIAN_DB_PATH=/var/lib/xuanqian/xuanqian.sqlite
const configuredDbPath = (process.env.XUANQIAN_DB_PATH || '').trim()
const dbPath = configuredDbPath ? path.resolve(configuredDbPath) : path.join(root, 'data', 'xuanqian.sqlite')

fs.mkdirSync(path.dirname(dbPath), { recursive: true })

export const db = new DatabaseSync(dbPath)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS draws (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    stick_number INTEGER NOT NULL,
    category TEXT NOT NULL,
    unlocked INTEGER NOT NULL DEFAULT 0,
    daily INTEGER NOT NULL DEFAULT 0,
    mode TEXT NOT NULL DEFAULT 'ask',
    at INTEGER NOT NULL,
    follow_ups TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS credits (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    balance INTEGER NOT NULL DEFAULT 0,
    first_purchase_used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    plan TEXT,
    status TEXT NOT NULL DEFAULT 'none',
    expires_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS payment_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sku TEXT NOT NULL,
    amount TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'created',
    capture_id TEXT,
    draw_id TEXT,
    created_at INTEGER NOT NULL,
    granted_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS subscription_payments (
    sale_id TEXT PRIMARY KEY,
    subscription_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    processed_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    processed_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_draws_user_at ON draws(user_id, at DESC);
  CREATE INDEX IF NOT EXISTS idx_draws_user_daily ON draws(user_id, daily, at);
`)

export function getDbPath() {
  return dbPath
}
