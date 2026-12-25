import { db } from './db.mjs'

export function recordPaymentOrder({ id, userId, sku, amount, kind, drawId = null }) {
  db.prepare(
    `INSERT INTO payment_orders(id, user_id, sku, amount, currency, kind, status, draw_id, created_at)
     VALUES (?, ?, ?, ?, 'USD', ?, 'created', ?, ?)
     ON CONFLICT(id) DO NOTHING`,
  ).run(id, userId, sku, amount, kind, drawId, Date.now())
}

export function getPaymentOrder(id) {
  return db.prepare('SELECT * FROM payment_orders WHERE id = ?').get(id) || null
}

/**
 * Grant a recorded payment exactly once. Returns { granted, already, order }.
 * The caller applies entitlements only when granted is true.
 */
export function claimPaymentGrant(id, captureId = null) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const order = getPaymentOrder(id)
    if (!order) {
      db.exec('ROLLBACK')
      return { granted: false, already: false, order: null }
    }
    if (order.status === 'granted') {
      db.exec('COMMIT')
      return { granted: false, already: true, order }
    }
    db.prepare(
      "UPDATE payment_orders SET status = 'granted', capture_id = COALESCE(?, capture_id), granted_at = ? WHERE id = ? AND status <> 'granted'",
    ).run(captureId, Date.now(), id)
    db.exec('COMMIT')
    return { granted: true, already: false, order: getPaymentOrder(id) }
  } catch (error) {
    try { db.exec('ROLLBACK') } catch { /* ignore */ }
    throw error
  }
}

export function markPaymentEvent(id, eventType) {
  const existing = db.prepare('SELECT id FROM payment_events WHERE id = ?').get(id)
  if (existing) return false
  db.prepare('INSERT INTO payment_events(id, event_type, processed_at) VALUES (?, ?, ?)').run(id, eventType, Date.now())
  return true
}

export function getSubscriptionPayment(saleId) {
  return db.prepare('SELECT * FROM subscription_payments WHERE sale_id = ?').get(saleId) || null
}

export function recordSubscriptionPayment(saleId, subscriptionId, kind) {
  db.prepare(
    'INSERT INTO subscription_payments(sale_id, subscription_id, kind, processed_at) VALUES (?, ?, ?, ?) ON CONFLICT(sale_id) DO NOTHING',
  ).run(saleId, subscriptionId, kind, Date.now())
}

export function hasInitialSubscriptionPayment(subscriptionId) {
  return Boolean(
    db.prepare("SELECT sale_id FROM subscription_payments WHERE subscription_id = ? AND kind = 'initial' LIMIT 1").get(subscriptionId),
  )
}

export function countSubscriptionRenewals(subscriptionId) {
  return db
    .prepare("SELECT COUNT(*) AS n FROM subscription_payments WHERE subscription_id = ? AND kind = 'renewal'")
    .get(subscriptionId).n
}

export function countSubscriptionSales(subscriptionId) {
  return db.prepare('SELECT COUNT(*) AS n FROM subscription_payments WHERE subscription_id = ?').get(subscriptionId).n
}
