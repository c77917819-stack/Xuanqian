import type { Category, DrawRecord, Entitlements, PublicConfig, Sku } from '../types'

export interface AuthUser {
  id: string
  email: string
  createdAt?: number
}

export interface MeState {
  user: AuthUser | null
  draws: DrawRecord[]
  entitlements: Entitlements
  vip: boolean
  freeDrawUsedToday: boolean
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error((data as { error?: string }).error || 'Request failed') as Error & {
      status?: number
      code?: string
    }
    error.status = response.status
    error.code = (data as { code?: string }).code
    throw error
  }
  return data as T
}

export async function fetchConfig(): Promise<PublicConfig> {
  try {
    return await request<PublicConfig>('/api/config')
  } catch {
    return {
      demoMode: false,
      paymentsEnabled: false,
      quickLogin: false,
      clientId: null,
      currency: 'USD',
      paypalMode: 'sandbox',
      plans: { vip_month: null, vip_year: null },
      authRequired: true,
    }
  }
}

export async function fetchMe(): Promise<{ user: AuthUser | null }> {
  try {
    return await request<{ user: AuthUser | null }>('/api/auth/me')
  } catch {
    return { user: null }
  }
}

export async function registerAccount(email: string, password: string, code: string) {
  return request<{ user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, code }),
  })
}

export interface SendCodeResult {
  ok: true
  delivery: 'smtp' | 'log'
  expiresInSec: number
  resendAfterSec: number
}

export async function sendRegisterCode(email: string) {
  const response = await fetch('/api/auth/register/send-code', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error((data as { error?: string }).error || 'Request failed') as Error & {
      status?: number
      code?: string
      retryAfterSec?: number
    }
    error.status = response.status
    error.code = (data as { code?: string }).code
    error.retryAfterSec = (data as { retryAfterSec?: number }).retryAfterSec
    throw error
  }
  return data as SendCodeResult
}

export async function loginAccount(email: string, password: string) {
  return request<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function quickLoginAccount() {
  return request<{ user: AuthUser }>('/api/auth/quick-login', {
    method: 'POST',
    body: '{}',
  })
}

export async function logoutAccount() {
  return request<{ ok: true }>('/api/auth/logout', { method: 'POST', body: '{}' })
}

export async function fetchMeState(): Promise<MeState> {
  return request<MeState>('/api/me/state')
}

export async function createDrawRemote(input: {
  question: string
  category: Category
  daily?: boolean
}) {
  return request<{
    draw: DrawRecord
    entitlements: Entitlements
    freeDrawUsedToday: boolean
    vip: boolean
  }>('/api/draws', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function unlockDrawRemote(id: string) {
  return request<{ draw: DrawRecord; entitlements: Entitlements }>(`/api/draws/${id}/unlock`, {
    method: 'POST',
    body: '{}',
  })
}

export async function addFollowUpRemote(id: string, question: string, answer: string) {
  return request<{ draw: DrawRecord }>(`/api/draws/${id}/follow-up`, {
    method: 'POST',
    body: JSON.stringify({ question, answer }),
  })
}

export async function demoCheckout(sku: Sku, drawId?: string | null) {
  return request<{
    ok: true
    demo: true
    sku: Sku
    creditsAdded: number
    vipDays: number
    amount: string
    entitlements: Entitlements
    draw: DrawRecord | null
    state: MeState
  }>('/api/demo/checkout', {
    method: 'POST',
    body: JSON.stringify({ sku, drawId: drawId || undefined }),
  })
}

export async function createPayPalOrder(sku: Sku) {
  return request<{ id: string }>('/api/paypal/create-order', {
    method: 'POST',
    body: JSON.stringify({ sku }),
  })
}

export async function capturePayPalOrder(orderId: string, drawId?: string | null) {
  return request<{ ok: true; sku: Sku; creditsAdded: number; vipDays: number; state?: MeState }>(
    '/api/paypal/capture-order',
    {
      method: 'POST',
      body: JSON.stringify({ orderId, drawId: drawId || undefined }),
    },
  )
}

export async function createPayPalSubscription(sku: 'vip_month' | 'vip_year') {
  return request<{ id: string }>('/api/paypal/create-subscription', {
    method: 'POST',
    body: JSON.stringify({ sku }),
  })
}

export async function confirmPayPalSubscription(subscriptionId: string) {
  return request<{ ok: true; sku: Sku; creditsAdded: number; vipDays: number; state?: MeState }>(
    '/api/paypal/confirm-subscription',
    {
      method: 'POST',
      body: JSON.stringify({ subscriptionId }),
    },
  )
}
