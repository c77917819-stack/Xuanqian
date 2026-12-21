import { useEffect, useState } from 'react'
import { loadPriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'

export function PriestPortrait() {
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())

  useEffect(() => subscribePriestFace(setFace), [])

  return (
    <figure className="priest-portrait" aria-label="Taoist priest of the hall">
      <div className="priest-portrait-figure">
        <svg className="priest-illustration" viewBox="0 0 200 320" role="img" aria-hidden="true">
          <defs>
            <linearGradient id="robeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e4a86" />
              <stop offset="40%" stopColor="#0f3068" />
              <stop offset="100%" stopColor="#081f45" />
            </linearGradient>
            <linearGradient id="sleeveGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#245694" />
              <stop offset="100%" stopColor="#0a2758" />
            </linearGradient>
            <linearGradient id="sashGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c43b30" />
              <stop offset="100%" stopColor="#7a1c16" />
            </linearGradient>
            <radialGradient id="skinGrad" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#f0c9ad" />
              <stop offset="100%" stopColor="#d7a888" />
            </radialGradient>
          </defs>
          <ellipse cx="100" cy="304" rx="52" ry="9" fill="#000" opacity="0.25" />
          <path d="M56 150 C46 195 40 245 48 296 L152 296 C160 245 154 195 144 150 Z" fill="url(#robeGrad)" />
          <path d="M72 155 C68 210 66 255 70 290" stroke="#071833" strokeWidth="3" fill="none" opacity="0.35" />
          <path d="M100 152 C98 215 98 255 100 292" stroke="#071833" strokeWidth="2.5" fill="none" opacity="0.28" />
          <path d="M128 155 C132 210 134 255 130 290" stroke="#071833" strokeWidth="3" fill="none" opacity="0.35" />
          <path d="M56 148 C22 165 12 215 30 255 C42 242 52 210 60 175 Z" fill="url(#sleeveGrad)" />
          <path d="M144 148 C178 165 188 215 170 255 C158 242 148 210 140 175 Z" fill="url(#sleeveGrad)" />
          <path d="M34 248 C38 255 44 258 50 252" stroke="#c9a24b" strokeWidth="2" fill="none" />
          <path d="M166 248 C162 255 156 258 150 252" stroke="#c9a24b" strokeWidth="2" fill="none" />
          <path d="M70 108 C76 140 82 150 100 154 C118 150 124 140 130 108 Z" fill="url(#robeGrad)" />
          <path d="M86 112 L100 150 L114 112" fill="#163a72" />
          <path d="M74 112 L100 152" stroke="#c9a24b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M126 112 L100 152" stroke="#c9a24b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M92 118 L100 140 L108 118" fill="#1e4a86" />
          <path d="M62 168 C82 178 118 178 138 168 L136 184 C116 194 84 194 64 184 Z" fill="url(#sashGrad)" />
          <path d="M95 176 L105 176 L112 248 L88 248 Z" fill="url(#sashGrad)" />
          <circle cx="100" cy="176" r="6.5" fill="#c9a24b" />
          <ellipse cx="36" cy="252" rx="11" ry="8" fill="url(#skinGrad)" />
          <ellipse cx="164" cy="252" rx="11" ry="8" fill="url(#skinGrad)" />
          <rect x="90" y="94" width="20" height="18" rx="6" fill="url(#skinGrad)" />
          <ellipse cx="100" cy="68" rx="33" ry="38" fill="url(#skinGrad)" />
          <path d="M70 58 C72 38 88 28 100 28 C112 28 128 38 130 58 L124 54 C114 40 86 40 76 54 Z" fill="#14110f" />
          <path d="M68 52 C74 30 90 24 100 24 C110 24 126 30 132 52 C122 40 110 36 100 36 C90 36 78 40 68 52 Z" fill="#12100e" />
          <path d="M72 50 C84 42 116 42 128 50 C124 58 112 62 100 58 C88 62 76 58 72 50 Z" fill="#0e0c0a" />
          <rect x="97" y="28" width="6" height="16" rx="2" fill="#c9a24b" />
          <path d="M68 54 C62 68 62 82 68 92 C70 80 72 66 74 56 Z" fill="#12100e" />
          <path d="M132 54 C138 68 138 82 132 92 C130 80 128 66 126 56 Z" fill="#12100e" />
          {face ? (
            <image href={face.dataUrl} x="74" y="46" width="52" height="58" preserveAspectRatio="xMidYMid slice" />
          ) : (
            <g>
              <path d="M78 54 C84 48 92 48 96 54" stroke="#2a211c" strokeWidth="2.1" fill="none" strokeLinecap="round" />
              <path d="M104 54 C108 48 116 48 122 54" stroke="#2a211c" strokeWidth="2.1" fill="none" strokeLinecap="round" />
              <ellipse cx="87" cy="64" rx="7.2" ry="4.6" fill="#f7f3ee" />
              <ellipse cx="113" cy="64" rx="7.2" ry="4.6" fill="#f7f3ee" />
              <circle cx="87" cy="64.4" r="2.7" fill="#2a1c16" />
              <circle cx="113" cy="64.4" r="2.7" fill="#2a1c16" />
              <circle cx="88.2" cy="63.2" r="0.9" fill="#fff" opacity="0.85" />
              <circle cx="114.2" cy="63.2" r="0.9" fill="#fff" opacity="0.85" />
              <path d="M100 66 C98 74 98 78 100 82" stroke="#c4927c" strokeWidth="1.7" fill="none" strokeLinecap="round" />
              <path d="M94 88 C98 92 102 92 106 88" stroke="#b56b64" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          )}
          <ellipse cx="78" cy="296" rx="15" ry="6" fill="#14110f" />
          <ellipse cx="122" cy="296" rx="15" ry="6" fill="#14110f" />
        </svg>
      </div>
      <figcaption>道士 · 准备摇籤 / The priest prepares the cylinder</figcaption>
    </figure>
  )
}
