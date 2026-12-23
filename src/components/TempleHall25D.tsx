import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useAppState } from '../context/AppState'
import { IncenseBurner } from './Ambient'
import { loadPriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'
import { usePriestGender } from '../lib/priestGender'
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
  const [gender] = usePriestGender()
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())
  useEffect(() => subscribePriestFace(setFace), [])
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
    const particles = Array.from({ length: incenseActive ? 30 : 16 }, () => ({
      x: 0,
      y: Math.random(),
      r: 1.2 + Math.random() * 3.2,
      s: 0.00035 + Math.random() * 0.0007,
      a: 0.06 + Math.random() * 0.16,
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
        // smoke rises from the incense burner in the foreground
        const burner = rootRef.current?.querySelector('.hall25d-incense .hall-burner-art')
        const box = rootRef.current?.getBoundingClientRect()
        let ox = 0.5
        let oy = 0.7
        if (burner && box && box.width > 0) {
          const b = burner.getBoundingClientRect()
          ox = (b.left + b.width / 2 - box.left) / box.width
          oy = (b.top + b.height * 0.42 - box.top) / box.height
        }
        for (const p of particles) {
          p.y -= p.s
          p.x += p.drift
          if (p.y <= 0 || p.y > 1) {
            p.y = 1
            p.x = (Math.random() - 0.5) * 0.02
          }
          const rise = 1 - p.y
          const px = ox + p.x + Math.sin(rise * 9 + p.r) * 0.012 * rise
          const py = oy - rise * 0.42
          const fade = Math.sin(Math.PI * Math.min(1, rise))
          ctx.beginPath()
          ctx.fillStyle = `rgba(222, 212, 192, ${p.a * fade})`
          ctx.arc(px * canvas.width, py * canvas.height, p.r * (1 + rise * 2.2), 0, Math.PI * 2)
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
      </div>
      <div className="hall25d-layer hall25d-actor" style={layer(2)}>
        <div className={`hall25d-priest ${gender === 'female' ? 'is-female' : 'is-male'} ${reduceMotion ? '' : 'is-breathing'}`}>
          <PriestArt female={gender === 'female'} face={face} />
        </div>
      </div>
      <div className="hall25d-layer hall25d-fore" style={layer(-4)}>
        <div className="hall25d-vessels">
          <div className="hall25d-candle hall25d-candle-left">
            <span className="flame" />
            <span className="candle-glow" />
            <span className="candle-stick" />
            <span className="candle-holder" />
          </div>
          <div className={`hall25d-incense ${incenseActive ? 'is-active' : ''}`}>
            <IncenseBurner active={incenseActive} drawing="hall" />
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
            <span className="candle-stick" />
            <span className="candle-holder" />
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


/** Illustrated half-body of the young priest / priestess (blue robe, black 道巾). */
function PriestArt({ female, face }: { female: boolean; face: PriestFace | null }) {
  return (
    <div className="hall25d-priest-art">
      <img
        src={female ? '/art/priest-female.webp' : '/art/priest-male.webp'}
        alt=""
        draggable={false}
        decoding="async"
      />
      {face ? (
        <img
          className="hall25d-priest-clay"
          src={face.dataUrl}
          alt=""
          draggable={false}
          style={
            female
              ? { left: '37.5%', top: '10.5%', width: '25%' }
              : { left: '36.5%', top: '10%', width: '25%' }
          }
        />
      ) : null}
    </div>
  )
}

function FarMountains() {
  return (
    <svg className="hall25d-mountains" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="h25r-m1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b4a66" />
          <stop offset="100%" stopColor="#26324a" />
        </linearGradient>
        <linearGradient id="h25r-m2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a3650" />
          <stop offset="100%" stopColor="#1a2336" />
        </linearGradient>
        <linearGradient id="h25r-m3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a2334" />
          <stop offset="100%" stopColor="#0f1522" />
        </linearGradient>
        <radialGradient id="h25r-moon" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f6e7c4" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#e9d3a4" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#e9d3a4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="1120" cy="120" r="70" fill="url(#h25r-moon)" opacity="0.35" />
      <circle cx="1120" cy="120" r="30" fill="#f3e4bf" opacity="0.55" />
      {/* far range, pale in the dusk haze */}
      <path
        d="M0 300 L70 262 L120 280 L190 214 L240 240 L300 190 L350 222 L420 176 L470 206 L540 150 L600 196 L660 170 L720 206 L790 160 L850 198 L910 140 L970 190 L1030 168 L1100 214 L1160 186 L1230 230 L1300 200 L1370 246 L1440 222 L1440 520 L0 520 Z"
        fill="url(#h25r-m1)"
        opacity="0.75"
      />
      {/* middle range */}
      <path
        d="M0 360 C80 330 120 300 190 296 C250 292 290 330 340 336 C400 320 440 270 510 262 C570 256 610 300 660 312 C720 300 760 250 830 246 C900 244 940 290 1000 300 C1060 292 1110 262 1170 266 C1240 270 1290 312 1350 318 C1390 320 1420 312 1440 306 L1440 520 L0 520 Z"
        fill="url(#h25r-m2)"
      />
      {/* near foothills */}
      <path
        d="M0 420 C120 392 220 380 330 392 C440 404 520 372 640 370 C760 368 840 400 960 398 C1080 396 1180 372 1290 380 C1360 384 1410 394 1440 392 L1440 520 L0 520 Z"
        fill="url(#h25r-m3)"
      />
    </svg>
  )
}

/** Distant 道观 roof silhouette with upturned eaves, ridge beasts and a plaque. */
function EaveSilhouette() {
  const tiles: number[] = []
  for (let x = 96; x <= 1104; x += 16) tiles.push(x)
  const caps: number[] = []
  for (let x = 92; x <= 1108; x += 16) caps.push(x)
  const dougong: number[] = []
  for (let x = 170; x <= 1030; x += 43) dougong.push(x)
  return (
    <svg className="hall25d-eaves" viewBox="0 0 1200 250" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <defs>
        <linearGradient id="h25r-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a465c" />
          <stop offset="55%" stopColor="#28334a" />
          <stop offset="100%" stopColor="#1a2233" />
        </linearGradient>
        <linearGradient id="h25r-ridge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a5872" />
          <stop offset="100%" stopColor="#232c40" />
        </linearGradient>
        <linearGradient id="h25r-under" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a1b12" />
          <stop offset="100%" stopColor="#140d09" />
        </linearGradient>
        <linearGradient id="h25r-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5a3a24" />
          <stop offset="100%" stopColor="#2e1c11" />
        </linearGradient>
      </defs>
      {/* underside / shadowed interior below the eave */}
      <path d="M70 176 L1130 176 L1130 250 L70 250 Z" fill="url(#h25r-under)" />
      {/* dougong brackets */}
      <g fill="#3b2718">
        {dougong.map((x) => (
          <g key={x}>
            <rect x={x - 9} y={182} width={18} height={7} rx={1} />
            <rect x={x - 14} y={189} width={28} height={5} rx={1} />
            <rect x={x - 4} y={194} width={8} height={10} />
          </g>
        ))}
      </g>
      {/* architrave beam */}
      <rect x="60" y="204" width="1080" height="14" fill="url(#h25r-beam)" />
      <rect x="60" y="204" width="1080" height="2" fill="#c9a24b" opacity="0.35" />
      {/* roof body with slightly upturned corners */}
      <path
        d="M262 62 L938 62
           C1000 66 1070 92 1126 128
           C1146 140 1166 128 1176 104
           C1172 136 1150 160 1122 166
           C960 182 240 182 78 166
           C50 160 28 136 24 104
           C34 128 54 140 74 128
           C130 92 200 66 262 62 Z"
        fill="url(#h25r-roof)"
      />
      {/* tile ribs following the slope */}
      <g stroke="#4d5c78" strokeWidth="2" opacity="0.55">
        {tiles.map((x) => {
          const t = Math.abs(x - 600) / 520
          const yTop = 64 + t * t * 10
          const yBot = 176 - t * t * 8
          return <path key={x} d={`M${x} ${yTop} Q${x + (x - 600) * 0.04} ${(yTop + yBot) / 2} ${x + (x - 600) * 0.07} ${yBot}`} />
        })}
      </g>
      {/* eave edge line */}
      <path d="M30 160 C50 176 80 178 120 176 C300 186 900 186 1080 176 C1120 178 1150 176 1170 160" stroke="#0e1320" strokeWidth="5" fill="none" opacity="0.8" />
      {/* round eave-end tiles */}
      <g fill="#55647f" opacity="0.8">
        {caps.map((x) => {
          const t = Math.abs(x - 600) / 520
          return <circle key={x} cx={x} cy={176 - t * t * 9} r={4.2} />
        })}
      </g>
      {/* main ridge */}
      <path d="M250 44 L950 44 L956 64 L244 64 Z" fill="url(#h25r-ridge)" />
      <path d="M250 44 L950 44" stroke="#7c8aa6" strokeWidth="2" opacity="0.6" />
      {/* 鸱吻 ridge beasts */}
      <path d="M250 62 C236 60 226 48 230 30 C232 22 240 18 246 24 C240 30 240 40 248 44 C252 36 258 34 262 40 C258 48 256 56 262 62 Z" fill="#2c3649" />
      <path d="M950 62 C964 60 974 48 970 30 C968 22 960 18 954 24 C960 30 960 40 952 44 C948 36 942 34 938 40 C942 48 944 56 938 62 Z" fill="#2c3649" />
      {/* hanging plaque */}
      <g>
        <path d="M540 218 V226 M660 218 V226" stroke="#c9a24b" strokeWidth="2" opacity="0.6" />
        <rect x="524" y="224" width="152" height="24" rx="2" fill="#1a120c" stroke="#a8843a" strokeWidth="1.6" />
        <text x="600" y="242" textAnchor="middle" fill="#d8b25c" fontSize="18" letterSpacing="6" fontFamily="'Noto Serif SC','Songti SC',serif">
          玄觀
        </text>
      </g>
    </svg>
  )
}

function LatticeWindow({ x, y, w, h, id }: { x: number; y: number; w: number; h: number; id: string }) {
  const bars: number[] = []
  for (let bx = x + 14; bx < x + w - 6; bx += 13) bars.push(bx)
  const rows: number[] = []
  for (let by = y + 16; by < y + h - 6; by += 22) rows.push(by)
  return (
    <g>
      <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx="2" fill="#2a1b11" stroke="#5a3a22" strokeWidth="2" />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
      <g stroke="#2a1a0e" strokeWidth="2.2" opacity="0.8">
        {bars.map((bx) => (
          <path key={'v' + bx} d={`M${bx} ${y} V${y + h}`} />
        ))}
        {rows.map((by) => (
          <path key={'h' + by} d={`M${x} ${by} H${x + w}`} />
        ))}
      </g>
      {/* diamond lattice accents in the upper band */}
      <g stroke="#2a1a0e" strokeWidth="1.4" opacity="0.6">
        {bars.map((bx) => (
          <path key={'d' + bx} d={`M${bx} ${y + 16} L${bx + 13} ${y + 38} M${bx + 13} ${y + 16} L${bx} ${y + 38}`} />
        ))}
      </g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="#6b4526" strokeWidth="3" />
    </g>
  )
}

function Pillar({ x }: { x: number }) {
  return (
    <g>
      <rect x={x} y={0} width={54} height={470} fill="url(#h25r-pillar)" />
      <rect x={x + 6} y={0} width={5} height={470} fill="#a0603a" opacity="0.18" />
      <rect x={x} y={0} width={54} height={470} fill="none" stroke="#1a0f09" strokeWidth="1.5" opacity="0.6" />
      {/* gold bands */}
      <rect x={x - 2} y={26} width={58} height={8} fill="#8d6a2f" opacity="0.7" />
      <rect x={x - 2} y={440} width={58} height={6} fill="#8d6a2f" opacity="0.55" />
      {/* stone base 柱础 */}
      <path d={`M${x - 8} 470 L${x + 62} 470 L${x + 66} 486 L${x - 12} 486 Z`} fill="#4a4742" />
      <path d={`M${x - 14} 486 L${x + 68} 486 L${x + 72} 500 L${x - 18} 500 Z`} fill="#37342f" />
      <path d={`M${x - 8} 470 L${x + 62} 470`} stroke="#7a756c" strokeWidth="1.5" opacity="0.6" />
    </g>
  )
}

function HallInterior() {
  return (
    <svg className="hall25d-interior" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="h25r-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a1512" />
          <stop offset="100%" stopColor="#120e0c" />
        </linearGradient>
        <radialGradient id="h25r-win" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#ffd79a" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#e8a554" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#a5622a" stopOpacity="0.55" />
        </radialGradient>
        <linearGradient id="h25r-pillar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2a160d" />
          <stop offset="30%" stopColor="#6a3a24" />
          <stop offset="55%" stopColor="#7a4529" />
          <stop offset="80%" stopColor="#4a2716" />
          <stop offset="100%" stopColor="#24120a" />
        </linearGradient>
        <linearGradient id="h25r-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a201a" />
          <stop offset="100%" stopColor="#0e0b0a" />
        </linearGradient>
        <linearGradient id="h25r-altar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b4326" />
          <stop offset="18%" stopColor="#4e2f1b" />
          <stop offset="100%" stopColor="#26160d" />
        </linearGradient>
        <radialGradient id="h25r-winglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffbe6a" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ffbe6a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* back wall */}
      <rect x="0" y="0" width="1440" height="470" fill="url(#h25r-wall)" />
      {/* wooden wall panels */}
      <g stroke="#2a1d14" strokeWidth="2" opacity="0.9">
        {[150, 290, 430, 570, 720, 870, 1010, 1150, 1290].map((x) => (
          <path key={x} d={`M${x} 0 V470`} />
        ))}
      </g>
      <rect x="0" y="0" width="1440" height="470" fill="#000" opacity="0.12" />
      {/* warm glow around windows */}
      <ellipse cx="420" cy="220" rx="220" ry="190" fill="url(#h25r-winglow)" />
      <ellipse cx="1020" cy="220" rx="220" ry="190" fill="url(#h25r-winglow)" />
      <LatticeWindow id="h25r-win" x={330} y={110} w={180} h={220} />
      <LatticeWindow id="h25r-win" x={930} y={110} w={180} h={220} />
      {/* central hanging scroll behind the priest (landscape, no talismans) */}
      <g>
        <rect x="650" y="60" width="140" height="250" fill="#cdbf9f" opacity="0.82" />
        <rect x="650" y="60" width="140" height="250" fill="none" stroke="#3a5a78" strokeWidth="8" opacity="0.7" />
        <rect x="640" y="52" width="160" height="8" rx="3" fill="#3a2416" />
        <rect x="640" y="310" width="160" height="8" rx="3" fill="#3a2416" />
        <path d="M662 250 C690 210 706 222 724 196 C740 176 760 206 778 190 L778 300 L662 300 Z" fill="#4d5f6e" opacity="0.55" />
        <path d="M662 280 C700 256 730 270 778 250 L778 300 L662 300 Z" fill="#34434f" opacity="0.6" />
      </g>
      {/* floor */}
      <rect x="0" y="466" width="1440" height="94" fill="url(#h25r-floor)" />
      <path d="M0 466 H1440" stroke="#6b4a2e" strokeWidth="2" opacity="0.5" />
      <g stroke="#3a2a1e" strokeWidth="1.5" opacity="0.6">
        {[-600, -300, -100, 100, 300, 500, 700, 740, 940, 1140, 1340, 1540, 1740, 2040].map((x, i) => (
          <path key={i} d={`M${720 + (x - 720) * 0.55} 466 L${x} 560`} />
        ))}
      </g>
      {/* pillars */}
      <Pillar x={150} />
      <Pillar x={1236} />
      {/* altar table 香案 */}
      <g>
        <path d="M400 392 H1040 L1056 404 H384 Z" fill="#7a4d2b" />
        <rect x="392" y="404" width="656" height="62" fill="url(#h25r-altar)" />
        {/* apron panels */}
        <rect x="420" y="412" width="180" height="44" fill="none" stroke="#8a5a34" strokeWidth="1.5" opacity="0.6" />
        <rect x="630" y="412" width="180" height="44" fill="none" stroke="#8a5a34" strokeWidth="1.5" opacity="0.6" />
        <rect x="840" y="412" width="180" height="44" fill="none" stroke="#8a5a34" strokeWidth="1.5" opacity="0.6" />
        <rect x="392" y="404" width="656" height="3" fill="#c9a24b" opacity="0.35" />
        {/* legs */}
        <rect x="404" y="466" width="22" height="40" fill="#2c1a0f" />
        <rect x="1014" y="466" width="22" height="40" fill="#2c1a0f" />
        <rect x="396" y="500" width="38" height="8" rx="2" fill="#24150c" />
        <rect x="1006" y="500" width="38" height="8" rx="2" fill="#24150c" />
      </g>
    </svg>
  )
}
