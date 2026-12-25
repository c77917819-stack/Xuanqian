import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocale } from '../context/Locale'
import { getHallLoadState, subscribeHallLoad, type HallLoadStage } from '../lib/hallLoadProgress'

const STAGE_KEYS: Record<HallLoadStage, string> = {
  chunk: 'hall.load.chunk',
  code: 'hall.load.code',
  webgl: 'hall.load.webgl',
  scene: 'hall.load.scene',
  frame: 'hall.load.frame',
}

/** While a stage is in flight the bar creeps toward (but never reaches) the next stage's value. */
function stageCeiling(stage: HallLoadStage) {
  if (stage === 'chunk') return 42
  if (stage === 'code') return 59
  if (stage === 'webgl') return 83
  if (stage === 'scene') return 96
  return 99
}

/** Progress bar shown while the optional 3D hall initialises, until its first frame is rendered. */
export function HallLoadProgress({ placement }: { placement: 'home' | 'draw' }) {
  const { t } = useLocale()
  const load = useSyncExternalStore(subscribeHallLoad, getHallLoadState, getHallLoadState)
  const [shown, setShown] = useState(load.progress)
  const shownRef = useRef(load.progress)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = loadRef.current
      if (!current.active) return
      const stage: HallLoadStage = current.stage ?? 'chunk'
      let next = shownRef.current
      // Real stage reached: never lag behind it.
      if (current.progress > next) next = current.progress
      const ceiling = stageCeiling(stage)
      if (next < ceiling) next = Math.min(ceiling, next + Math.max(0.08, (ceiling - next) * 0.025))
      if (next !== shownRef.current) {
        shownRef.current = next
        setShown(next)
      }
    }, 80)
    return () => window.clearInterval(timer)
  }, [])

  // A new load started from the beginning while the bar stayed mounted: start the bar over.
  useEffect(() => {
    if (load.active && load.progress < shownRef.current && load.stage === 'chunk') {
      shownRef.current = load.progress
      setShown(load.progress)
    }
  }, [load])

  if (!load.active) return null
  const value = Math.min(99, Math.floor(Math.max(shown, load.progress)))
  const stageKey = STAGE_KEYS[load.stage ?? 'chunk']

  return (
    <div className={'hall-load-progress hall-load-' + placement} role="status" aria-live="polite">
      <div className="hall-load-head">
        <span className="hall-load-title">{t('hall.load.title')}</span>
        <span className="hall-load-percent">{value}%</span>
      </div>
      <div
        className="hall-load-track"
        role="progressbar"
        aria-label={t('hall.load.title')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div className="hall-load-fill" style={{ width: value + '%' }} />
      </div>
      <p className="hall-load-stage">{t(stageKey)}</p>
    </div>
  )
}
