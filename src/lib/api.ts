import type { PublicConfig, Sku } from '../types'

export async function fetchConfig(): Promise<PublicConfig> {
  const response = await fetch('/api/config')
  if (!response.ok) {
    return {
      demoMode: true,
      clientId: null,
      currency: 'USD',
      paypalMode: 'sandbox',
      plans: { vip_month: null, vip_year: null },
    }
  }
  return (await response.json()) as PublicConfig
}

export async function demoCheckout(sku: Sku, firstPurchaseUsed: boolean) {
  const response = await fetch('/api/demo/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sku, firstPurchaseUsed }),
  })
  if (!response.ok) {
    throw new Error('Demo checkout failed')
  }
  return (await response.json()) as {
    ok: true
    demo: true
    sku: Sku
    creditsAdded: number
    vipDays: number
    amount: string
  }
}

export async function createPayPalOrder(sku: Sku, firstPurchaseUsed: boolean) {
  const response = await fetch('/api/paypal/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sku, firstPurchaseUsed }),
  })
  if (!response.ok) throw new Error('Unable to create PayPal order')
  return (await response.json()) as { id: string }
}

export async function capturePayPalOrder(orderId: string) {
  const response = await fetch('/api/paypal/capture-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  })
  if (!response.ok) throw new Error('Unable to capture PayPal order')
  return (await response.json()) as { ok: true; sku: Sku; creditsAdded: number; vipDays: number }
}

export async function createPayPalSubscription(sku: 'vip_month' | 'vip_year') {
  const response = await fetch('/api/paypal/create-subscription', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sku }),
  })
  if (!response.ok) throw new Error('Unable to create PayPal subscription')
  return (await response.json()) as { id: string }
}
