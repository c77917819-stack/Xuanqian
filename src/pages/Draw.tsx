import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { FaceUpload } from '../components/FaceUpload'
import { PriestPortrait } from '../components/PriestPortrait'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { QianTong, type TongPhase } from '../components/QianTong'
import { PAGE_META } from '../seo/site'
import { useAppState } from '../context/AppState'
import { playAnticipate, playBambooClacks, playStickDrop, unlockAudio, vibrateShake } from '../lib/audio'
import { webglAvailable } from '../lib/hall'
import { motionPermissionState, requestMotionPermission, subscribeShake } from '../lib/motion'

const PriestStage = lazy(() =>
  import('../components/PriestStage').then((module) => ({ default: module.PriestStage })),
)
const TempleScene = lazy(() =>
  import('../components/TempleScene').then((module) => ({ default: module.TempleScene })),
)

export function Draw() {
  const navigate = useNavigate()
  const { pending, createDraw, reduceMotion, setPendingAsk, hall3d, setHallFailed } = useAppState()
  const [phase, setPhase] = useState<TongPhase>('ready')
  const [stickNumber, setStickNumber] = useState<number | undefined>()
  const [motionNote, setMotionNote] = useState(
    'Phone: shake to draw. Computer: click, press and hold, or press Enter.',
  )
  const [ask, setAsk] = useState(pending)
  const started = useRef(false)
  const holdTimer = useRef<number | null>(null)

  useEffect(() => {
    if (pending) setAsk(pending)
  }, [pending])

  useEffect(() => {
    if (!pending && !started.current) navigate('/ask', { replace: true })
  }, [navigate, pending])

  const finishToResult = useCallback(
    (id: string) => {
      navigate(`/result/${id}`)
    },
    [navigate],
  )

  const runSequence = useCallback(async () => {
    const current = ask ?? pending
    if (started.current || !current) return
    started.current = true
    await unlockAudio()

    const record = createDraw(current.question, current.category)
    if (!record) {
      started.current = false
      navigate('/pricing')
      return
    }
    setStickNumber(record.stickNumber)
    setPendingAsk(null)

    if (reduceMotion) {
      setPhase('fallen')
      window.setTimeout(() => finishToResult(record.id), 350)
      return
    }

    setPhase('shaking')
    playBambooClacks(1400)
    vibrateShake()
    window.setTimeout(() => {
      setPhase('anticipating')
      playAnticipate()
    }, 1400)
    window.setTimeout(() => {
      setPhase('drawing')
      playStickDrop()
    }, 1900)
    window.setTimeout(() => {
      setPhase('fallen')
    }, 3200)
    window.setTimeout(() => {
      finishToResult(record.id)
    }, 4500)
  }, [ask, createDraw, finishToResult, navigate, pending, reduceMotion, setPendingAsk])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        const target = event.target as HTMLElement | null
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'A' || target.tagName === 'TEXTAREA')) {
          return
        }
        event.preventDefault()
        void runSequence()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [runSequence])

  useEffect(() => {
    let stop: (() => void) | undefined
    const arm = async () => {
      const state = motionPermissionState()
      if (state === 'unsupported') {
        setMotionNote('Shake is not available here. Click, hold, or press Enter on the cylinder.')
        return
      }
      if (state === 'prompt') {
        setMotionNote('On iPhone, tap Enable shake first. Tap and hold also work.')
        return
      }
      stop = subscribeShake(() => {
        void runSequence()
      })
    }
    void arm()
    return () => stop?.()
  }, [runSequence])

  const enableShake = async () => {
    const result = await requestMotionPermission()
    if (result === 'granted') {
      setMotionNote('Shake the phone to rattle the sticks.')
      subscribeShake(() => {
        void runSequence()
      })
    } else {
      setMotionNote('Motion permission was declined. Tap or press and hold the cylinder.')
    }
  }

  const onHoldStart = () => {
    if (started.current) return
    holdTimer.current = window.setTimeout(() => {
      void runSequence()
    }, 420)
  }

  const onHoldEnd = () => {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  if (!ask) {
    return (
      <main className="page">
        <section className="panel">
          <h1>No question is waiting</h1>
          <p>Write a question first, then return to the cylinder.</p>
          <Link className="btn btn-primary" to="/ask">
            Ask a question
          </Link>
        </section>
      </main>
    )
  }

  const title =
    phase === 'ready'
      ? 'Shake the 籤筒'
      : phase === 'shaking'
        ? 'The sticks are rattling'
        : phase === 'anticipating'
          ? 'One stick is choosing you'
          : 'One stick answers'

  return (
    <main className={`page draw-page phase-${phase} ${hall3d ? 'hall-3d' : ''}`}>
      <Seo {...PAGE_META.draw} />
      {hall3d ? (
        <Suspense fallback={null}>
          <TempleScene
            variant="draw"
            phase={phase}
            stickNumber={stickNumber}
            reduceMotion={reduceMotion}
            onFail={() => setHallFailed(true)}
            onCylinder={() => {
              void runSequence()
            }}
          />
        </Suspense>
      ) : (
        <Ambient intense ritual={phase !== 'ready'} draw />
      )}
      <section className="draw-stage">
        <div className={hall3d ? 'draw-banner' : undefined}>
        <p className="eyebrow">Step 2 of 3 · 上香搖籤</p>
        <h1>{title}</h1>
        <p className="lede">{ask.question}</p>
        {phase === 'ready' ? <Saying zh="道友吉祥" en="Blessings, friend." /> : null}
        {phase === 'shaking' || phase === 'anticipating' ? (
          <Saying zh="慈悲" en="With kindness." />
        ) : null}
        {phase === 'drawing' || phase === 'fallen' ? (
          <Saying zh="贫道为你解此一签" en="This humble priest will read this lot for you." />
        ) : null}
        {hall3d ? (
          <p className="hall-scene-note">The priest stands by the 籤筒. Tap the cylinder in the hall, or use the button below.</p>
        ) : null}
        </div>
        {hall3d ? null : (
          <div className="draw-rite">
            {webglAvailable() ? (
              <Suspense fallback={<div className="priest-stage priest-fallback" aria-hidden="true" />}>
                <PriestStage phase={phase} stickNumber={stickNumber} reduceMotion={reduceMotion} />
              </Suspense>
            ) : (
              <PriestPortrait />
            )}
            <div className="hero-altar">
              <IncenseBurner active />
              <div
                className="tong-controls"
                onPointerDown={onHoldStart}
                onPointerUp={onHoldEnd}
                onPointerLeave={onHoldEnd}
              >
                <QianTong
                  phase={phase}
                  stickNumber={stickNumber}
                  onActivate={() => {
                    void runSequence()
                  }}
                  holdHint="Shake, tap, hold, or press Enter to draw a fortune stick"
                />
              </div>
              <IncenseBurner active />
            </div>
          </div>
        )}
        {hall3d ? (
          <div className="draw-dock">
            <p className="hero-note">{motionNote}</p>
            {motionPermissionState() === 'prompt' ? (
              <button type="button" className="btn btn-ghost" onClick={() => void enableShake()}>
                Enable shake
              </button>
            ) : null}
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  void runSequence()
                }}
                disabled={phase !== 'ready'}
              >
                {phase === 'ready' ? 'Shake the cylinder' : 'Drawing…'}
              </button>
              {phase === 'ready' ? (
                <Link className="btn btn-ghost" to="/ask">
                  Change the question
                </Link>
              ) : null}
            </div>
            <div className={phase === 'ready' ? undefined : 'face-upload-hold'} aria-hidden={phase === 'ready' ? undefined : true}>
              <FaceUpload />
            </div>
          </div>
        ) : null}
        {!hall3d && phase === 'ready' ? <FaceUpload /> : null}
      </section>
      {hall3d ? null : (
        <div className="draw-actions">
          <p className="hero-note">{motionNote}</p>
          {motionPermissionState() === 'prompt' ? (
            <button type="button" className="btn btn-ghost" onClick={() => void enableShake()}>
              Enable shake
            </button>
          ) : null}
          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void runSequence()
              }}
              disabled={phase !== 'ready'}
            >
              {phase === 'ready' ? 'Shake the cylinder' : 'Drawing…'}
            </button>
            {phase === 'ready' ? (
              <Link className="btn btn-ghost" to="/ask">
                Change the question
              </Link>
            ) : null}
          </div>
        </div>
      )}
    </main>
  )
}
