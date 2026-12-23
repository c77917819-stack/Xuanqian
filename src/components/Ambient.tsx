import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAppState } from '../context/AppState'

export function Ambient({
  intense = false,
  ritual = false,
  draw = false,
}: {
  intense?: boolean
  ritual?: boolean
  draw?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { reduceMotion } = useAppState()
  const [host, setHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    setHost(document.getElementById('ambient-root'))
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || reduceMotion) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    const count = window.innerWidth < 700 ? (intense ? 28 : 16) : intense ? 48 : 28
    const particles = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.6,
      s: 0.0004 + Math.random() * 0.0008,
      a: 0.15 + Math.random() * 0.45,
      drift: (Math.random() - 0.5) * 0.0004,
    }))

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const tick = () => {
      if (document.hidden) {
        raf = requestAnimationFrame(tick)
        return
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (const p of particles) {
        p.y -= p.s
        p.x += p.drift
        if (p.y < -0.02) p.y = 1.02
        if (p.x < 0) p.x = 1
        if (p.x > 1) p.x = 0
        ctx.beginPath()
        ctx.fillStyle = `rgba(201, 162, 75, ${p.a})`
        ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [host, intense, reduceMotion])

  const scene = (
    <div className={`ambient ${intense ? 'ambient-intense' : ''} ${ritual ? 'ambient-ritual' : ''} ${draw ? 'ambient-draw' : ''}`} aria-hidden="true">
      <div className="ink-wash" />
      <Mountains />
      <Paifang />
      <div className="bagua-wrap">
        <Bagua />
      </div>
      <Talisman className="talisman talisman-left" />
      <Talisman className="talisman talisman-right" />
      <Cloud className="cloud cloud-a" />
      <Cloud className="cloud cloud-b" />
      <Cloud className="cloud cloud-c" />
      <div className="candle candle-left">
        <span className="flame" />
        <span className="candle-glow" />
      </div>
      <div className="candle candle-right">
        <span className="flame" />
        <span className="candle-glow" />
      </div>
      <div className="whisk" />
      <canvas ref={canvasRef} className="particle-canvas" />
    </div>
  )

  if (!host) return null
  return createPortal(scene, host)
}

function Cloud({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 240 80" fill="none">
      <path
        d="M28 52c8-18 28-22 40-12 8-16 34-18 46-4 10-12 34-10 40 6 16-2 28 10 24 22H36c-12 0-16-8-8-12z"
        fill="currentColor"
      />
    </svg>
  )
}

function Mountains() {
  return (
    <svg className="ink-mountains" viewBox="0 0 1200 280" preserveAspectRatio="none">
      <path d="M0 220 C60 190 100 140 140 124 C180 140 200 170 230 180 C270 160 300 90 340 74 C390 100 430 170 470 190 C510 180 550 110 590 94 C640 120 680 180 720 200 C770 180 810 100 860 84 C910 110 940 160 980 170 C1060 150 1130 120 1200 112 L1200 280 L0 280 Z" fill="currentColor" />
      <path d="M0 250 C70 230 120 185 180 172 C230 190 260 212 300 220 C360 200 400 150 460 142 C520 165 570 215 620 230 C680 210 730 160 790 152 C850 170 910 210 960 220 C1040 200 1130 170 1200 162 L1200 280 L0 280 Z" fill="currentColor" opacity="0.55" />
    </svg>
  )
}

function Paifang() {
  return (
    <svg className="paifang" viewBox="0 0 640 120">
      <path d="M40 78 H600" stroke="currentColor" strokeWidth="3" />
      <path d="M70 78 V118 M570 78 V118" stroke="currentColor" strokeWidth="6" />
      <path d="M20 78 C80 18 160 18 220 62 C280 8 360 8 420 62 C480 18 560 18 620 78" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M250 78 V48 H390 V78" fill="none" stroke="currentColor" strokeWidth="2" />
      <text x="320" y="70" textAnchor="middle" fill="currentColor" fontSize="18">玄觀</text>
    </svg>
  )
}

function Talisman({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 70 160">
      <rect x="8" y="8" width="54" height="144" rx="3" fill="#c9a24b" opacity="0.16" stroke="#c9a24b" strokeWidth="1.4" />
      <path d="M35 22 V138 M22 40 H48 M22 62 H48 M26 86 H44 M28 110 H42" stroke="#b3261e" strokeWidth="1.6" />
      <circle cx="35" cy="22" r="3" fill="#b3261e" />
    </svg>
  )
}

export function Bagua() {
  return (
    <svg className="bagua" viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <g className="taiji">
        <circle cx="100" cy="100" r="28" fill="#F3EBDD" />
        <path d="M100 72a28 28 0 0 1 0 56 14 14 0 0 1 0-28 14 14 0 0 0 0-28z" fill="#0E0F12" />
        <circle cx="100" cy="86" r="4.2" fill="#0E0F12" />
        <circle cx="100" cy="114" r="4.2" fill="#F3EBDD" />
      </g>
      {TRIGRAMS.map((trigram, index) => {
        const angle = (index * 45 - 90) * (Math.PI / 180)
        const x = 100 + Math.cos(angle) * 62
        const y = 100 + Math.sin(angle) * 62
        return (
          <g key={trigram} transform={`translate(${x} ${y}) rotate(${index * 45})`}>
            {trigram.split('').map((bit, line) => (
              <g key={`${trigram}-${line}`} transform={`translate(0 ${line * 5 - 5})`}>
                {bit === '1' ? (
                  <rect x="-10" y="0" width="20" height="2.2" fill="currentColor" />
                ) : (
                  <>
                    <rect x="-10" y="0" width="8" height="2.2" fill="currentColor" />
                    <rect x="2" y="0" width="8" height="2.2" fill="currentColor" />
                  </>
                )}
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

const TRIGRAMS = ['111', '110', '101', '100', '011', '010', '001', '000']

export function IncenseBurner({ active = false, drawing = 'default' }: { active?: boolean; drawing?: 'default' | 'hall' }) {
  if (drawing === 'hall') {
    return (
      <div className={`incense incense-hall ${active ? 'incense-active' : ''}`} aria-hidden="true">
        <div className="smoke-stack">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <HallBurnerArt />
      </div>
    )
  }
  return (
    <div className={`incense ${active ? 'incense-active' : ''}`} aria-hidden="true">
      <div className="smoke-stack">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="sticks-thin">
        <i />
        <i />
        <i />
      </div>
      <div className="burner">
        <div className="burner-bowl" />
        <div className="burner-foot" />
      </div>
    </div>
  )
}

/** Homepage foreground 香炉: round bowl, wide rim, two ears, three short legs, upright incense. */
function HallBurnerArt() {
  return (
    <svg className="hall-burner-art" viewBox="0 0 80 150" width="64" height="120">
      <defs>
        <linearGradient id="xqHallBurnerGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0bd66" />
          <stop offset="0.45" stopColor="#c9a24b" />
          <stop offset="1" stopColor="#7a5c28" />
        </linearGradient>
        <linearGradient id="xqHallBurnerSide" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6d5424" />
          <stop offset="0.35" stopColor="#c9a24b" />
          <stop offset="0.7" stopColor="#e6d3a1" />
          <stop offset="1" stopColor="#8d6a2f" />
        </linearGradient>
      </defs>
      {/* incense sticks standing in the bowl */}
      <g strokeLinecap="round">
        <line x1="37" y1="104" x2="31" y2="66" stroke="#d8b46a" strokeWidth="2.2" />
        <line x1="40" y1="104" x2="40" y2="60" stroke="#e6c985" strokeWidth="2.2" />
        <line x1="43" y1="104" x2="49" y2="66" stroke="#d8b46a" strokeWidth="2.2" />
        <line x1="31.6" y1="71" x2="31" y2="66" stroke="#b3261e" strokeWidth="2.6" />
        <line x1="40" y1="65" x2="40" y2="60" stroke="#b3261e" strokeWidth="2.6" />
        <line x1="48.4" y1="71" x2="49" y2="66" stroke="#b3261e" strokeWidth="2.6" />
      </g>
      {/* side ears */}
      <path d="M17 106c-7-1-9-8-5-12 2-2 5-1 5 1" fill="none" stroke="#a8843a" strokeWidth="3" strokeLinecap="round" />
      <path d="M63 106c7-1 9-8 5-12-2-2-5-1-5 1" fill="none" stroke="#a8843a" strokeWidth="3" strokeLinecap="round" />
      {/* three short legs */}
      <path d="M24 130c-1 5-2 9-3 13 0 2 1 3 3 3h3c1-4 2-8 2-12z" fill="#7a5c28" stroke="#5e471d" strokeWidth="0.8" />
      <path d="M56 130c1 5 2 9 3 13 0 2-1 3-3 3h-3c-1-4-2-8-2-12z" fill="#7a5c28" stroke="#5e471d" strokeWidth="0.8" />
      <path d="M36.5 133h7l0.5 11c0 1.5-1 2.5-2.5 2.5h-3c-1.5 0-2.5-1-2.5-2.5z" fill="#8d6a2f" stroke="#5e471d" strokeWidth="0.8" />
      {/* round bowl body */}
      <path d="M16 107c0 16 9 27 24 27s24-11 24-27z" fill="url(#xqHallBurnerSide)" stroke="#6d5424" strokeWidth="0.9" />
      <path d="M22 119c4 7 10 10 18 10" fill="none" stroke="#f1dfa8" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
      {/* wide rim */}
      <rect x="13" y="101" width="54" height="7" rx="3.5" fill="url(#xqHallBurnerGold)" stroke="#6d5424" strokeWidth="0.9" />
      <ellipse cx="40" cy="102" rx="25" ry="3" fill="#e6d3a1" stroke="#8d6a2f" strokeWidth="0.8" />
      <ellipse cx="40" cy="102.4" rx="20" ry="1.8" fill="#5a431c" />
    </svg>
  )
}
