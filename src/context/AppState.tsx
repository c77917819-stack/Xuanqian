import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  addFollowUpRemote,
  createDrawRemote,
  demoCheckout,
  fetchConfig,
  fetchMe,
  fetchMeState,
  logoutAccount,
  unlockDrawRemote,
  type AuthUser,
} from '../lib/api'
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

interface AppStateValue {
  user: AuthUser | null
  authReady: boolean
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
  refreshAuth: () => Promise<void>
  signOut: () => Promise<void>
  createDraw: (question: string, category: Category, daily?: boolean) => Promise<DrawRecord | null>
  createDailyDraw: () => Promise<DrawRecord | null>
  unlockDraw: (id: string) => Promise<boolean>
  addFollowUp: (id: string, question: string, answer: string) => Promise<void>
  applyPurchase: (sku: Sku, creditsAdded: number, vipDays: number) => void
  completeCheckout: (
    sku: Sku,
    creditsAdded: number,
    vipDays: number,
    drawId?: string | null,
  ) => Promise<void>
  getDraw: (id: string) => DrawRecord | undefined
}

const DEFAULT_ENTITLEMENTS: Entitlements = {
  firstPurchaseUsed: false,
  credits: 0,
  vipUntil: null,
  vipPlan: null,
}

const AppStateContext = createContext<AppStateValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authReady, setAuthReady] = useState(false)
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
    demoMode: false,
    clientId: null,
    currency: 'USD',
    paypalMode: 'sandbox',
    plans: { vip_month: null, vip_year: null },
    authRequired: true,
  })
  const [lastDrawId, setLastDrawId] = useState<string | null>(() => loadLastDrawId())
  const [serverVip, setServerVip] = useState<boolean | null>(null)
  const [serverFreeUsed, setServerFreeUsed] = useState<boolean | null>(null)

  const applyServerState = useCallback(
    (state: {
      draws: DrawRecord[]
      entitlements: Entitlements
      vip?: boolean
      freeDrawUsedToday?: boolean
      user?: AuthUser | null
    }) => {
      setDraws(state.draws)
      saveDraws(state.draws)
      setEntitlements(state.entitlements)
      saveEntitlements(state.entitlements)
      if (typeof state.vip === 'boolean') setServerVip(state.vip)
      if (typeof state.freeDrawUsedToday === 'boolean') setServerFreeUsed(state.freeDrawUsedToday)
      if (state.user) setUser(state.user)
      if (state.draws[0]?.id) {
        setLastDrawId(state.draws[0].id)
        saveLastDrawId(state.draws[0].id)
      }
    },
    [],
  )

  const refreshAuth = useCallback(async () => {
    const me = await fetchMe()
    setUser(me.user)
    if (me.user) {
      try {
        const state = await fetchMeState()
        applyServerState({
          draws: state.draws,
          entitlements: state.entitlements,
          vip: state.vip,
          freeDrawUsedToday: state.freeDrawUsedToday,
          user: state.user
            ? { id: state.user.id, email: state.user.email, createdAt: (state.user as AuthUser).createdAt }
            : me.user,
        })
      } catch {
        /* keep cached */
      }
    } else {
      setServerVip(null)
      setServerFreeUsed(null)
      setDraws([])
      saveDraws([])
      setEntitlements(DEFAULT_ENTITLEMENTS)
      saveEntitlements(DEFAULT_ENTITLEMENTS)
    }
    setAuthReady(true)
  }, [applyServerState])

  useEffect(() => {
    void fetchConfig().then(setConfig)
    void refreshAuth()
  }, [refreshAuth])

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

  const vip = serverVip ?? isVipActive(entitlements)
  const freeDrawUsedToday = serverFreeUsed ?? hasFreeDrawToday(draws)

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

  const signOut = useCallback(async () => {
    try {
      await logoutAccount()
    } catch {
      /* ignore */
    }
    setUser(null)
    setServerVip(null)
    setServerFreeUsed(null)
    persistDraws([])
    persistEntitlements(DEFAULT_ENTITLEMENTS)
    setLastDrawId(null)
  }, [persistDraws, persistEntitlements])

  const createDraw = useCallback(
    async (question: string, category: Category, daily = false) => {
      if (!user) return null
      try {
        const result = await createDrawRemote({ question, category, daily })
        const nextDraws = [result.draw, ...draws.filter((d) => d.id !== result.draw.id)]
        persistDraws(nextDraws)
        persistEntitlements(result.entitlements)
        setServerVip(result.vip)
        setServerFreeUsed(result.freeDrawUsedToday)
        setLastDrawId(result.draw.id)
        saveLastDrawId(result.draw.id)
        return result.draw
      } catch {
        return null
      }
    },
    [draws, persistDraws, persistEntitlements, user],
  )

  const createDailyDraw = useCallback(async () => {
    return createDraw('Daily Lot', 'career', true)
  }, [createDraw])

  const unlockDraw = useCallback(
    async (id: string) => {
      if (!user) return false
      try {
        const result = await unlockDrawRemote(id)
        persistDraws(draws.map((draw) => (draw.id === id ? result.draw : draw)))
        persistEntitlements(result.entitlements)
        return true
      } catch {
        return false
      }
    },
    [draws, persistDraws, persistEntitlements, user],
  )

  const addFollowUp = useCallback(
    async (id: string, question: string, answer: string) => {
      if (!user) return
      try {
        const result = await addFollowUpRemote(id, question, answer)
        persistDraws(draws.map((draw) => (draw.id === id ? result.draw : draw)))
      } catch {
        /* ignore */
      }
    },
    [draws, persistDraws, user],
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
        setServerVip(true)
      }
      persistEntitlements(next)
    },
    [entitlements, persistEntitlements],
  )

  const completeCheckout = useCallback(
    async (sku: Sku, _creditsAdded: number, _vipDays: number, drawId?: string | null) => {
      if (!user) return
      if (config.demoMode) {
        const result = await demoCheckout(sku, drawId)
        applyServerState({
          draws: result.state.draws,
          entitlements: result.state.entitlements,
          vip: result.state.vip,
          freeDrawUsedToday: result.state.freeDrawUsedToday,
          user,
        })
        return
      }
      // Non-demo path: caller already captured PayPal; refresh from server.
      const state = await fetchMeState()
      applyServerState({
        draws: state.draws,
        entitlements: state.entitlements,
        vip: state.vip,
        freeDrawUsedToday: state.freeDrawUsedToday,
        user,
      })
    },
    [applyServerState, config.demoMode, user],
  )

  const getDraw = useCallback((id: string) => draws.find((draw) => draw.id === id), [draws])

  const value = useMemo<AppStateValue>(
    () => ({
      user,
      authReady,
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
      refreshAuth,
      signOut,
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
      authReady,
      completeCheckout,
      config,
      createDailyDraw,
      createDraw,
      draws,
      entitlements,
      freeDrawUsedToday,
      getDraw,
      hall3d,
      lastDrawId,
      pending,
      prefs.hall,
      prefs.muted,
      reduceMotion,
      refreshAuth,
      setHallPref,
      setMutedPref,
      setPendingAsk,
      setReduceMotionPref,
      signOut,
      unlockDraw,
      user,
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
