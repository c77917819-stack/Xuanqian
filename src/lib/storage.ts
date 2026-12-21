import type { DrawRecord, Entitlements, PendingAsk } from '../types'

const KEYS = {
  draws: 'cinnabar-oracle-draws',
  entitlements: 'cinnabar-oracle-entitlements',
  pending: 'cinnabar-oracle-pending',
  prefs: 'cinnabar-oracle-prefs',
  lastDraw: 'cinnabar-oracle-last-draw',
} as const

export type HallPref = 'auto' | '2d' | '3d'

export interface Prefs {
  muted: boolean
  reduceMotion: boolean
  hall: HallPref
}

const DEFAULT_ENTITLEMENTS: Entitlements = {
  firstPurchaseUsed: false,
  credits: 0,
  vipUntil: null,
  vipPlan: null,
}

const DEFAULT_PREFS: Prefs = {
  muted: false,
  reduceMotion: false,
  hall: 'auto',
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadDraws(): DrawRecord[] {
  return readJson<DrawRecord[]>(KEYS.draws, [])
}

export function saveDraws(draws: DrawRecord[]) {
  writeJson(KEYS.draws, draws)
}

export function loadEntitlements(): Entitlements {
  return { ...DEFAULT_ENTITLEMENTS, ...readJson<Partial<Entitlements>>(KEYS.entitlements, {}) }
}

export function saveEntitlements(entitlements: Entitlements) {
  writeJson(KEYS.entitlements, entitlements)
}

export function loadPending(): PendingAsk | null {
  return readJson<PendingAsk | null>(KEYS.pending, null)
}

export function savePending(pending: PendingAsk | null) {
  if (!pending) {
    localStorage.removeItem(KEYS.pending)
    return
  }
  writeJson(KEYS.pending, pending)
}

const HALL_MIGRATION_KEY = 'xuanqian-hall-default-3d-v1'

export function loadPrefs(): Prefs {
  const stored = readJson<Partial<Prefs>>(KEYS.prefs, {})
  let hall: HallPref = stored.hall === '2d' || stored.hall === '3d' || stored.hall === 'auto' ? stored.hall : 'auto'
  // One-time migration: a stored 2D choice may be left over from the old behaviour that forced 2D
  // (reduced motion / weak device). Reset it once so existing browsers open in 3D. After this,
  // an explicit 2D choice is remembered.
  try {
    if (!localStorage.getItem(HALL_MIGRATION_KEY)) {
      if (hall === '2d') {
        hall = 'auto'
        writeJson(KEYS.prefs, { ...DEFAULT_PREFS, ...stored, hall })
      }
      localStorage.setItem(HALL_MIGRATION_KEY, '1')
    }
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_PREFS, ...stored, hall }
}

export function savePrefs(prefs: Prefs) {
  writeJson(KEYS.prefs, prefs)
}

export function loadLastDrawId(): string | null {
  return localStorage.getItem(KEYS.lastDraw)
}

export function saveLastDrawId(id: string) {
  localStorage.setItem(KEYS.lastDraw, id)
}

export function todayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function hasFreeDrawToday(draws: DrawRecord[]): boolean {
  const today = todayKey()
  return draws.some((draw) => draw.daily && todayKey(new Date(draw.at)) === today)
}

export function isVipActive(entitlements: Entitlements, now = Date.now()): boolean {
  return Boolean(entitlements.vipUntil && entitlements.vipUntil > now)
}

export function msUntilNextFreeDraw(now = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return Math.max(0, next.getTime() - now.getTime())
}

export function formatCountdown(ms: number): string {
  const total = Math.floor(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function drawStreak(draws: DrawRecord[]): number {
  const days = new Set(draws.map((draw) => todayKey(new Date(draw.at))))
  let streak = 0
  const cursor = new Date()
  if (!days.has(todayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (days.has(todayKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
