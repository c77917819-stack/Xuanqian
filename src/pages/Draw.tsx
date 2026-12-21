import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { FaceUpload } from '../components/FaceUpload'
import { PriestGenderSwitch } from '../components/PriestGenderSwitch'
import { PriestPortrait } from '../components/PriestPortrait'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { QianTong, type TongPhase } from '../components/QianTong'
import { PAGE_META } from '../seo/site'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { usePriestGender } from '../lib/priestGender'
import { playAnticipate, playBambooClacks, playStickDrop, unlockAudio, vibrateShake } from '../lib/audio'
import { motionPermissionState, requestMotionPermission, subscribeShake } from '../lib/motion'

const TempleScene = lazy(() =>
  import('../components/TempleScene').then((module) => ({ default: module.TempleScene })),
)

function phaseCopy(phase: TongPhase): { title: string; titleZh?: string; lede: string; noteZh: string; noteEn: string; showSaying?: boolean } {
  switch (phase) {
    case 'incense':
      return {
        title: 'Offering Incense',
        titleZh: '上香',
        lede: 'The priest lifts the sticks, lights the tips, and places them in the burner.',
        noteZh: '慈悲',
        noteEn: 'With kindness.',
        showSaying: true,
      }
    case 'meditating':
      return {
        title: 'Sitting in Stillness',
        titleZh: '打坐',
        lede: 'After the smoke rises, the priest sits a moment — breath quiet, robe settled — before the cylinder.',
        noteZh: '道法自然 · 顺其自然',
        noteEn: 'The Dao follows what is natural.',
        showSaying: true,
      }
    case 'shaking':
      return {
        title: 'The Sticks Are Rattling',
        titleZh: '摇籤',
        lede: 'Bamboo answers bamboo. Keep your question clear and light.',
        noteZh: '慈悲',
        noteEn: 'With kindness.',
        showSaying: true,
      }
    case 'anticipating':
      return {
        title: 'One stick is choosing you',
        lede: 'A single lot rises from the cylinder.',
        noteZh: '慈悲',
        noteEn: 'With kindness.',
      }
    case 'drawing':
    case 'fallen':
      return {
        title: 'One stick answers',
        lede: 'The priest presents the lot. The scroll will open next.',
        noteZh: '贫道为你解此一籤',
        noteEn: 'This humble priest will read this lot for you.',
      }
    case 'reading':
      return {
        title: 'Reading the lot',
        lede: 'The scroll unrolls. Poem and fortune level appear first; the inner reading stays sealed until unlocked.',
        noteZh: '贫道为你解此一籤',
        noteEn: 'This humble priest will read this lot for you.',
      }
    default:
      return {
        title: 'Shake the Cylinder',
        titleZh: '摇籤',
        lede: 'Offer one question. On a phone, shake; on a computer, click or press and hold the cylinder.',
        noteZh: '慈悲',
        noteEn: 'With kindness.',
        showSaying: false,
      }
  }
}

export function Draw() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const { pending, createDraw, reduceMotion, setPendingAsk, hall3d, setHallFailed } = useAppState()
  const [gender] = usePriestGender()
  const [phase, setPhase] = useState<TongPhase>('ready')
  const [stickNumber, setStickNumber] = useState<number | undefined>()
  const [motionNote, setMotionNote] = useState(
    'Phone: shake to draw. Computer: click, press and hold, or press Enter.',
  )
  const [ask, setAsk] = useState(pending)
  const started = useRef(false)
  const holdTimer = useRef<number | null>(null)
  const resultId = useRef<string | null>(null)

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
    resultId.current = record.id

    if (reduceMotion) {
      setPhase('fallen')
      window.setTimeout(() => finishToResult(record.id), 350)
      return
    }

    setPhase('incense')
    window.setTimeout(() => setPhase('meditating'), 2200)
    window.setTimeout(() => {
      setPhase('shaking')
      playBambooClacks(1400)
      vibrateShake()
    }, 3800)
    window.setTimeout(() => {
      setPhase('anticipating')
      playAnticipate()
    }, 5200)
    window.setTimeout(() => {
      setPhase('drawing')
      playStickDrop()
    }, 5700)
    window.setTimeout(() => setPhase('fallen'), 7000)
    window.setTimeout(() => setPhase('reading'), 8200)
    window.setTimeout(() => finishToResult(record.id), 9800)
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
        setMotionNote(t('draw.shakeUnavailable'))
        return
      }
      if (state === 'prompt') {
        setMotionNote(t('draw.iphoneHint'))
        return
      }
      stop = subscribeShake(() => {
        void runSequence()
      })
    }
    void arm()
    return () => stop?.()
  }, [runSequence, t])

  const enableShake = async () => {
    const result = await requestMotionPermission()
    if (result === 'granted') {
      setMotionNote(t('draw.shakePhone'))
      subscribeShake(() => {
        void runSequence()
      })
    } else {
      setMotionNote(t('draw.motionDenied'))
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
          <h1>{t('draw.noQuestion')}</h1>
          <p>{t('draw.noQuestionBody')}</p>
          <Link className="btn btn-primary" to="/ask">
            {t('draw.askFirst')}
          </Link>
        </section>
      </main>
    )
  }

  const copy = phaseCopy(phase)
  const ledeKey: Partial<Record<TongPhase, string>> = {
    ready: 'draw.readyLede',
    incense: 'draw.incenseLede',
    meditating: 'draw.meditateLede',
    shaking: 'draw.shakeLede',
    anticipating: 'draw.shakeLede',
    drawing: 'draw.drawingLede',
    fallen: 'draw.fallenLede',
    reading: 'draw.readingLede',
  }
  const titleKey: Partial<Record<TongPhase, string>> = {
    ready: 'draw.readyTitle',
    incense: 'draw.incenseTitle',
    meditating: 'draw.meditateTitle',
    shaking: 'draw.shakeTitlePhase',
    anticipating: 'draw.shakeTitlePhase',
    drawing: 'draw.drawingTitle',
    fallen: 'draw.fallenTitle',
    reading: 'draw.readingTitle',
  }
  const localizedTitle = titleKey[phase] ? t(titleKey[phase] as string) : copy.title
  const priestess = gender === 'female'
  const ledeBase = ledeKey[phase] as string | undefined
  const localizedLede = ledeBase
    ? priestess && ['draw.incenseLede', 'draw.meditateLede', 'draw.fallenLede'].includes(ledeBase)
      ? t(ledeBase + '.female')
      : t(ledeBase)
    : copy.lede
  const stepKey: string =
    phase === 'incense'
      ? 'draw.step.incense'
      : phase === 'meditating'
        ? 'draw.step.meditate'
        : phase === 'shaking' || phase === 'anticipating'
          ? 'draw.step.shaking'
          : phase === 'ready'
            ? 'draw.step'
            : 'draw.step.result'
  const animating = phase !== 'ready'
  const showShakeEnable = phase === 'ready' && motionPermissionState() === 'prompt'

  return (
    <main className={`page draw-page phase-${phase} ${hall3d ? 'hall-3d' : ''}`}>
      <Seo {...PAGE_META.draw} />
      <PriestGenderSwitch portal className="priest-gender-draw" />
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
          <p className="eyebrow">{t(stepKey)}</p>
          <h1>{localizedTitle}</h1>
          {copy.showSaying ? <Saying zh={copy.noteZh} en={copy.noteEn} /> : null}
          <p className="lede">{localizedLede}</p>
          {phase === 'meditating' ? (
            <p className="hall-scene-note">{t('draw.meditateNote')}</p>
          ) : null}
          <p className="hero-note ask-echo">
            <span className="ask-label">{t('draw.questionLabel')}</span>
            <span className="ask-text">
              {t('ask.cat.' + ask.category)} · {ask.question.length > 90 ? ask.question.slice(0, 87) + '…' : ask.question}
            </span>
          </p>
        </div>

        {!hall3d ? (
          <div className="draw-rite">
            <PriestPortrait />
            <div className="hero-altar">
              <IncenseBurner />
              <div
                onPointerDown={onHoldStart}
                onPointerUp={onHoldEnd}
                onPointerLeave={onHoldEnd}
                onPointerCancel={onHoldEnd}
              >
                <QianTong
                  phase={phase}
                  stickNumber={stickNumber}
                  onActivate={() => {
                    void runSequence()
                  }}
                  holdHint={motionNote}
                />
              </div>
              <IncenseBurner />
            </div>
            {/* 2D mode: illustration only, no crude WebGL doll beside 2D cylinder */}
          </div>
        ) : null}

        {hall3d ? (
          <div className="draw-dock">
            <p className="hero-note draw-dock-note">{motionNote}</p>
            {showShakeEnable ? (
              <button type="button" className="btn btn-ghost draw-enable-shake" onClick={() => void enableShake()}>
                {t('draw.enableShake')}
              </button>
            ) : null}
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  void runSequence()
                }}
                disabled={animating}
              >
                {phase === 'ready' ? t('draw.shake') : t('draw.drawing')}
              </button>
              {phase === 'ready' ? (
                <Link className="btn btn-ghost draw-change-link" to="/ask">
                  {t('draw.changeQuestion')}
                </Link>
              ) : null}
            </div>
            <div className="priest-choice-row">
              <PriestGenderSwitch className="priest-gender-desktop" />
              <div className={phase === 'ready' ? 'face-upload-slot' : 'face-upload-hold'} aria-hidden={phase === 'ready' ? undefined : true}>
                {phase === 'ready' ? <FaceUpload compact /> : null}
              </div>
            </div>
          </div>
        ) : null}
        {!hall3d ? (
          <div className="priest-choice-row priest-choice-row-2d">
            <PriestGenderSwitch className="priest-gender-desktop" />
            {phase === 'ready' ? <FaceUpload compact /> : null}
          </div>
        ) : null}
      </section>
      {hall3d ? null : (
        <div className="draw-actions">
          <div className="priest-choice-row priest-choice-row-2d-bar">
            <PriestGenderSwitch />
            {phase === 'ready' ? <FaceUpload compact /> : null}
          </div>
          <p className="hero-note">{motionNote}</p>
          {showShakeEnable ? (
            <button type="button" className="btn btn-ghost draw-enable-shake" onClick={() => void enableShake()}>
              {t('draw.enableShake')}
            </button>
          ) : null}
          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void runSequence()
              }}
              disabled={animating}
            >
              {phase === 'ready' ? t('draw.shake') : t('draw.drawing')}
            </button>
            {phase === 'ready' ? (
              <Link className="btn btn-ghost draw-change-link" to="/ask">
                {t('draw.changeQuestion')}
              </Link>
            ) : null}
          </div>
        </div>
      )}
    </main>
  )
}
