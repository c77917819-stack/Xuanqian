import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchConfig } from '../lib/api'
import { setMuted, unlockAudio } from '../lib/audio'
import { prefersReducedMotion } from '../lib/motion'
import {
  hasFreeDrawToday,
  isVipActive,
  loadDraws,
  loadEntitlements,
  loadLastDrawId,
  loadPending,
  loadPrefs,
  saveDraws,
  saveEntitlements,
  saveLastDrawId,
  savePending,
  savePrefs,
  type HallPref,
} from '../lib/storage'
import { resolveHall3d } from '../lib/hall'
import type { Category, DrawRecord, Entitlements, PendingAsk, PublicConfig, Sku } from '../types'
import { dailyStickNumber, pickStickNumber } from '../data/sticks'

interface AppStateValue {
  draws: DrawRecord[]
  entitlements: Entitlements
  pending: PendingAsk | null
  muted: boolean
  reduceMotion: boolean
  hall3d: boolean
  hallPref: HallPref
  config: PublicConfig
  vip: boolean
  freeDrawUsedToday: boolean
  lastDrawId: string | null
  setMutedPref: (muted: boolean) => void
  setReduceMotionPref: (reduce: boolean) => void
  setHallPref: (hall: HallPref) => void
  setHallFailed: (failed: boolean) => void
  setPendingAsk: (pending: PendingAsk | null) => void
  createDraw: (question: string, category: Category, daily?: boolean) => DrawRecord | null
  createDailyDraw: () => DrawRecord | null
  unlockDraw: (id: string) => boolean
  addFollowUp: (id: string, question: string, answer: string) => void
  applyPurchase: (sku: Sku, creditsAdded: number, vipDays: number) => void
  completeCheckout: (sku: Sku, creditsAdded: number, vipDays: number, drawId?: string | null) => void
  getDraw: (id: string) => DrawRecord | undefined
}

const AppStateContext = createContext<AppStateValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [draws, setDraws] = useState<DrawRecord[]>(() => loadDraws())
  const [entitlements, setEntitlements] = useState<Entitlements>(() => loadEntitlements())
  const [pending, setPending] = useState<PendingAsk | null>(() => loadPending())
  const [prefs, setPrefs] = useState(() => loadPrefs())
  const [systemReduce, setSystemReduce] = useState(() =>
    typeof window === 'undefined' ? false : prefersReducedMotion(),
  )
  const [clientReady, setClientReady] = useState(false)
  const [hallFailed, setHallFailed] = useState(false)
  const [config, setConfig] = useState<PublicConfig>({
    demoMode: true,
    clientId: null,
    currency: 'USD',
    paypalMode: 'sandbox',
    plans: { vip_month: null, vip_year: null },
  })
  const [lastDrawId, setLastDrawId] = useState<string | null>(() => loadLastDrawId())

  useEffect(() => {
    void fetchConfig().then(setConfig)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setSystemReduce(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const reduceMotion = prefs.reduceMotion || systemReduce

  useEffect(() => {
    setClientReady(true)
  }, [])

  // Reduced motion (system or in-site) calms animation but does not switch the hall to 2D.
  // Only an explicit 2D choice, missing WebGL, a weak device (auto) or a failed scene does.
  const hall3d = resolveHall3d({
    ready: clientReady,
    hallPref: prefs.hall,
    failed: hallFailed,
  })

  useEffect(() => {
    setMuted(prefs.muted)
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
    document.documentElement.classList.toggle('is-muted', prefs.muted)
  }, [prefs.muted, reduceMotion])

  const persistDraws = useCallback((next: DrawRecord[]) => {
    setDraws(next)
    saveDraws(next)
  }, [])

  const persistEntitlements = useCallback((next: Entitlements) => {
    setEntitlements(next)
    saveEntitlements(next)
  }, [])

  const vip = isVipActive(entitlements)
  const freeDrawUsedToday = hasFreeDrawToday(draws)

  const setMutedPref = useCallback((muted: boolean) => {
    setPrefs((current) => {
      const next = { ...current, muted }
      savePrefs(next)
      return next
    })
    void unlockAudio()
  }, [])

  const setReduceMotionPref = useCallback((reduce: boolean) => {
    setPrefs((current) => {
      const next = { ...current, reduceMotion: reduce }
      savePrefs(next)
      return next
    })
  }, [])

  const setHallPref = useCallback((hall: HallPref) => {
    setHallFailed(false)
    setPrefs((current) => {
      const next = { ...current, hall }
      savePrefs(next)
      return next
    })
  }, [])

  const setPendingAsk = useCallback((next: PendingAsk | null) => {
    setPending(next)
    savePending(next)
  }, [])

  const createDraw = useCallback(
    (question: string, category: Category, daily = false) => {
      if (!vip && !daily && freeDrawUsedToday && entitlements.credits <= 0) {
        return null
      }
      if (!vip && daily && freeDrawUsedToday) {
        return null
      }
      const record: DrawRecord = {
        id: crypto.randomUUID(),
        at: Date.now(),
        stickNumber: daily ? dailyStickNumber() : pickStickNumber(),
        question,
        category,
        unlocked: vip,
        daily: daily || (!vip && !freeDrawUsedToday),
        followUps: [],
      }
      persistDraws([record, ...draws])
      setLastDrawId(record.id)
      saveLastDrawId(record.id)
      return record
    },
    [draws, entitlements.credits, freeDrawUsedToday, persistDraws, vip],
  )

  const createDailyDraw = useCallback(() => {
    return createDraw('Daily fortune stick', 'career', true)
  }, [createDraw])

  const unlockDraw = useCallback(
    (id: string) => {
      const target = draws.find((draw) => draw.id === id)
      if (!target) return false
      if (target.unlocked || vip) {
        if (!target.unlocked && vip) {
          persistDraws(draws.map((draw) => (draw.id === id ? { ...draw, unlocked: true } : draw)))
        }
        return true
      }
      if (entitlements.credits <= 0) return false
      persistEntitlements({ ...entitlements, credits: entitlements.credits - 1 })
      persistDraws(draws.map((draw) => (draw.id === id ? { ...draw, unlocked: true } : draw)))
      return true
    },
    [draws, entitlements, persistDraws, persistEntitlements, vip],
  )

  const addFollowUp = useCallback(
    (id: string, question: string, answer: string) => {
      persistDraws(
        draws.map((draw) =>
          draw.id === id
            ? { ...draw, followUps: [...draw.followUps, { q: question, a: answer, at: Date.now() }] }
            : draw,
        ),
      )
    },
    [draws, persistDraws],
  )

  const applyPurchase = useCallback(
    (sku: Sku, creditsAdded: number, vipDays: number) => {
      const next: Entitlements = {
        ...entitlements,
        firstPurchaseUsed: true,
        credits: entitlements.credits + creditsAdded,
      }
      if (vipDays > 0) {
        const base = Math.max(Date.now(), entitlements.vipUntil ?? 0)
        next.vipUntil = base + vipDays * 24 * 60 * 60 * 1000
        next.vipPlan = sku === 'vip_year' ? 'year' : 'month'
      }
      persistEntitlements(next)
    },
    [entitlements, persistEntitlements],
  )

  const completeCheckout = useCallback(
    (sku: Sku, creditsAdded: number, vipDays: number, drawId?: string | null) => {
      const next: Entitlements = {
        ...entitlements,
        firstPurchaseUsed: true,
        credits: entitlements.credits + creditsAdded,
      }
      if (vipDays > 0) {
        const base = Math.max(Date.now(), entitlements.vipUntil ?? 0)
        next.vipUntil = base + vipDays * 24 * 60 * 60 * 1000
        next.vipPlan = sku === 'vip_year' ? 'year' : 'month'
      }

      let nextDraws = draws
      if (drawId) {
        const target = draws.find((draw) => draw.id === drawId)
        if (target && !target.unlocked) {
          const vipNow = vipDays > 0 || isVipActive(next)
          if (vipNow) {
            nextDraws = draws.map((draw) => (draw.id === drawId ? { ...draw, unlocked: true } : draw))
          } else if (next.credits > 0) {
            next.credits -= 1
            nextDraws = draws.map((draw) => (draw.id === drawId ? { ...draw, unlocked: true } : draw))
          }
        }
      }

      persistEntitlements(next)
      if (nextDraws !== draws) persistDraws(nextDraws)
    },
    [draws, entitlements, persistDraws, persistEntitlements],
  )

  const getDraw = useCallback((id: string) => draws.find((draw) => draw.id === id), [draws])

  const value = useMemo<AppStateValue>(
    () => ({
      draws,
      entitlements,
      pending,
      muted: prefs.muted,
      reduceMotion,
      hall3d,
      hallPref: prefs.hall,
      config,
      vip,
      freeDrawUsedToday,
      lastDrawId,
      setMutedPref,
      setReduceMotionPref,
      setHallPref,
      setHallFailed,
      setPendingAsk,
      createDraw,
      createDailyDraw,
      unlockDraw,
      addFollowUp,
      applyPurchase,
      completeCheckout,
      getDraw,
    }),
    [
      addFollowUp,
      applyPurchase,
      completeCheckout,
      config,
      createDailyDraw,
      createDraw,
      draws,
      entitlements,
      freeDrawUsedToday,
      getDraw,
      lastDrawId,
      pending,
      prefs.muted,
      hall3d,
      prefs.hall,
      reduceMotion,
      setHallPref,
      setMutedPref,
      setPendingAsk,
      setReduceMotionPref,
      unlockDraw,
      vip,
    ],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const value = useContext(AppStateContext)
  if (!value) {
    throw new Error('useAppState must be used within AppStateProvider')
  }
  return value
}
