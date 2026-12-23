import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useAppState } from '../context/AppState'
import { IncenseBurner } from './Ambient'
import { PriestPortrait } from './PriestPortrait'
import { QianTong, type TongPhase } from './QianTong'

type HallPhase = TongPhase | 'idle'

interface TempleHall25DProps {
  variant?: 'home' | 'draw'
  phase?: HallPhase
  stickNumber?: number
  onCylinder?: () => void
  className?: string
}

/**
 * Layered 2.5D guofeng temple hall: dusk mountains / mist / eaves, mid pillars & altar,
 * foreground vessels, and a 2D priest portrait. Light parallax only — no full-body 3D doll.
 */
export function TempleHall25D({
  variant = 'home',
  phase = 'idle',
  stickNumber,
  onCylinder,
  className = '',
}: TempleHall25DProps) {
  const { reduceMotion } = useAppState()
  const rootRef = useRef<HTMLDivElement>(null)
  const smokeRef = useRef<HTMLCanvasElement>(null)
  const [parallax, setParallax] = useState({ x: 0, y: 0 })
  const [host, setHost] = useState<HTMLElement | null>(null)
  const ritual = phase !== 'idle' && phase !== 'ready'
  const showScroll = phase === 'fallen' || phase === 'reading'
  const showSeal = phase === 'reading'
  const incenseActive = phase === 'incense' || phase === 'meditating' || ritual

  useEffect(() => {
    setHost(document.getElementById(variant === 'home' ? 'temple-root' : 'ambient-root'))
  }, [variant])

  useEffect(() => {
    if (reduceMotion) {
      setParallax({ x: 0, y: 0 })
      return
    }
    const onMove = (clientX: number, clientY: number) => {
      const nx = (clientX / window.innerWidth - 0.5) * 2
      const ny = (clientY / window.innerHeight - 0.5) * 2
      setParallax({
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      })
    }
    const onPointer = (event: PointerEvent) => onMove(event.clientX, event.clientY)
    const onDevice = (event: DeviceOrientationEvent) => {
      const gx = Math.max(-1, Math.min(1, (event.gamma ?? 0) / 18))
      const gy = Math.max(-1, Math.min(1, (event.beta ?? 45) / 45 - 1))
      setParallax({ x: gx, y: gy })
    }
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('deviceorientation', onDevice)
    return () => {
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('deviceorientation', onDevice)
    }
  }, [reduceMotion])

  useEffect(() => {
    const canvas = smokeRef.current
    if (!canvas || reduceMotion) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    const particles = Array.from({ length: incenseActive ? 36 : 18 }, () => ({
      x: 0.42 + Math.random() * 0.16,
      y: 0.55 + Math.random() * 0.2,
      r: 0.8 + Math.random() * 2.2,
      s: 0.00035 + Math.random() * 0.0007,
      a: 0.08 + Math.random() * 0.22,
      drift: (Math.random() - 0.5) * 0.00035,
    }))
    const resize = () => {
      const box = rootRef.current?.getBoundingClientRect()
      canvas.width = Math.max(320, Math.floor(box?.width ?? window.innerWidth))
      canvas.height = Math.max(240, Math.floor(box?.height ?? window.innerHeight * 0.7))
    }
    resize()
    window.addEventListener('resize', resize)
    const tick = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        for (const p of particles) {
          p.y -= p.s
          p.x += p.drift
          if (p.y < 0.18) {
            p.y = 0.72
            p.x = 0.42 + Math.random() * 0.16
          }
          ctx.beginPath()
          ctx.fillStyle = `rgba(210, 198, 176, ${p.a})`
          ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [incenseActive, reduceMotion, variant])

  const layer = (depth: number): CSSProperties =>
    reduceMotion
      ? {}
      : {
          transform: `translate3d(${parallax.x * depth}px, ${parallax.y * depth * 0.55}px, 0)`,
        }

  const scene = (
    <div
      ref={rootRef}
      className={`hall25d hall25d-${variant} phase-${phase} ${ritual ? 'is-ritual' : ''} ${className}`.trim()}
      aria-hidden={variant === 'home' ? true : undefined}
    >
      <div className="hall25d-sky" />
      <div className="hall25d-layer hall25d-far" style={layer(10)}>
        <FarMountains />
        <div className="hall25d-mist hall25d-mist-a" />
        <div className="hall25d-mist hall25d-mist-b" />
        <EaveSilhouette />
      </div>
      <div className="hall25d-layer hall25d-mid" style={layer(5)}>
        <HallInterior />
        <div className="hall25d-altar-table" />
      </div>
      <div className="hall25d-layer hall25d-actor" style={layer(2)}>
        <div className={`hall25d-priest ${reduceMotion ? '' : 'is-breathing'}`}>
          <PriestPortrait />
        </div>
      </div>
      <div className="hall25d-layer hall25d-fore" style={layer(-4)}>
        <div className="hall25d-vessels">
          <div className="hall25d-candle hall25d-candle-left">
            <span className="flame" />
            <span className="candle-glow" />
          </div>
          <div className={`hall25d-incense ${incenseActive ? 'is-active' : ''}`}>
            <IncenseBurner active={incenseActive} drawing={variant === 'home' ? 'hall' : 'default'} />
          </div>
          <div className="hall25d-tong">
            <QianTong
              phase={phase === 'idle' ? 'idle' : phase}
              stickNumber={stickNumber}
              onActivate={onCylinder}
            />
          </div>
          <div className="hall25d-candle hall25d-candle-right">
            <span className="flame" />
            <span className="candle-glow" />
          </div>
        </div>
        {showScroll ? (
          <div className={`hall25d-scroll ${showSeal ? 'is-open' : 'is-unrolling'}`}>
            <div className="hall25d-scroll-rod" />
            <div className="hall25d-scroll-paper">
              <span className="hall25d-scroll-mark">籤</span>
              {showSeal ? <span className="hall25d-seal stamp-down">玄</span> : null}
            </div>
            <div className="hall25d-scroll-rod" />
          </div>
        ) : null}
      </div>
      <canvas ref={smokeRef} className="hall25d-smoke" />
      <div className="hall25d-vignette" />
    </div>
  )

  if (variant === 'draw') {
    // Draw page embeds the hall inside the rite column rather than a fixed portal.
    return scene
  }
  if (!host) return null
  return createPortal(scene, host)
}

function FarMountains() {
  return (
    <svg className="hall25d-mountains" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="hall25d-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a4558" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#121820" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect width="1200" height="320" fill="url(#hall25d-dusk)" />
      <path
        d="M0 210 C90 170 140 120 210 108 C280 140 320 180 380 188 C450 150 510 90 580 78 C660 110 720 170 790 190 C860 160 930 100 1000 92 C1080 120 1140 160 1200 170 L1200 320 L0 320 Z"
        fill="#1b2430"
      />
      <path
        d="M0 250 C100 220 170 190 250 186 C330 210 390 235 460 242 C540 220 610 180 690 176 C770 200 850 235 930 245 C1020 225 1110 200 1200 198 L1200 320 L0 320 Z"
        fill="#141b24"
        opacity="0.92"
      />
    </svg>
  )
}

function EaveSilhouette() {
  return (
    <svg className="hall25d-eaves" viewBox="0 0 800 160" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <path
        d="M40 110 C120 40 220 28 320 70 C400 20 500 20 580 70 C660 30 720 40 760 100 L740 118 L60 118 Z"
        fill="#0d1118"
      />
      <path d="M70 118 V150 M730 118 V150" stroke="#c9a24b" strokeWidth="4" opacity="0.55" />
      <path d="M90 118 H710" stroke="#c9a24b" strokeWidth="2" opacity="0.35" />
      <text x="400" y="108" textAnchor="middle" fill="#c9a24b" fontSize="22" opacity="0.7" fontFamily="serif">
        玄觀
      </text>
    </svg>
  )
}

function HallInterior() {
  return (
    <svg className="hall25d-interior" viewBox="0 0 900 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="hall25d-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0c27a" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#b8732e" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="hall25d-pillar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3a2416" />
          <stop offset="45%" stopColor="#6b4226" />
          <stop offset="100%" stopColor="#2a1810" />
        </linearGradient>
      </defs>
      {/* warm lattice windows */}
      <rect x="170" y="70" width="110" height="150" rx="4" fill="url(#hall25d-window)" />
      <rect x="620" y="70" width="110" height="150" rx="4" fill="url(#hall25d-window)" />
      <g stroke="#24180f" strokeWidth="2" opacity="0.45">
        <path d="M185 70 V220 M205 70 V220 M225 70 V220 M245 70 V220 M265 70 V220" />
        <path d="M170 100 H280 M170 130 H280 M170 160 H280 M170 190 H280" />
        <path d="M635 70 V220 M655 70 V220 M675 70 V220 M695 70 V220 M715 70 V220" />
        <path d="M620 100 H730 M620 130 H730 M620 160 H730 M620 190 H730" />
      </g>
      {/* pillars */}
      <rect x="120" y="40" width="36" height="300" fill="url(#hall25d-pillar)" />
      <rect x="744" y="40" width="36" height="300" fill="url(#hall25d-pillar)" />
      <rect x="120" y="36" width="36" height="14" rx="2" fill="#c9a24b" opacity="0.55" />
      <rect x="744" y="36" width="36" height="14" rx="2" fill="#c9a24b" opacity="0.55" />
      {/* back wall wash */}
      <path d="M180 250 Q450 210 720 250 L720 340 L180 340 Z" fill="#1a1512" opacity="0.55" />
    </svg>
  )
}
