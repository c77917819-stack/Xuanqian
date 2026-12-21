import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { QianTong, type TongPhase } from '../components/QianTong'
import { PAGE_META } from '../seo/site'
import { useAppState } from '../context/AppState'
import { playAnticipate, playBambooClacks, playStickDrop, unlockAudio, vibrateShake } from '../lib/audio'
import { motionPermissionState, requestMotionPermission, subscribeShake } from '../lib/motion'

export function Draw() {
  const navigate = useNavigate()
  const { pending, createDraw, reduceMotion, setPendingAsk } = useAppState()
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
    if (phase === 'ready') return
    document.querySelector('.qiantong-scene')?.scrollIntoView({
      block: 'center',
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }, [phase, reduceMotion])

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
    <main className={`page draw-page phase-${phase}`}>
      <Seo {...PAGE_META.draw} />
      <Ambient intense ritual={phase !== 'ready'} draw />
      <section className="draw-stage">
        <p className="eyebrow">Step 2 of 3 · 上香搖籤</p>
        <h1>{title}</h1>
        <p className="lede">{ask.question}</p>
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
      </section>
    </main>
  )
}
