import { useEffect, useState } from 'react'
import { useLocale } from '../context/Locale'
import { loadPriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'
import { usePriestGender } from '../lib/priestGender'

export function PriestPortrait() {
  const { t } = useLocale()
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())
  const [gender] = usePriestGender()
  const female = gender === 'female'

  useEffect(() => subscribePriestFace(setFace), [])

  return (
    <figure className={female ? 'priest-portrait is-priestess' : 'priest-portrait'} aria-label={female ? 'Taoist priestess of the hall' : 'Taoist priest of the hall'}>
      <div className="priest-portrait-figure">
        <svg className="priest-illustration" viewBox="0 0 200 320" role="img" aria-hidden="true">
          <defs>
            <linearGradient id="robeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1a4580" />
              <stop offset="45%" stopColor="#0c2d62" />
              <stop offset="100%" stopColor="#061a3d" />
            </linearGradient>
            <linearGradient id="sleeveGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2a5f9a" />
              <stop offset="100%" stopColor="#082450" />
            </linearGradient>
            <linearGradient id="sashGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c43b30" />
              <stop offset="100%" stopColor="#7a1c16" />
            </linearGradient>
            <radialGradient id="skinGrad" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#f2ceb4" />
              <stop offset="100%" stopColor="#d4a484" />
            </radialGradient>
            <linearGradient id="daoGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1a1714" />
              <stop offset="100%" stopColor="#0a0908" />
            </linearGradient>
          </defs>
          <ellipse cx="100" cy="304" rx="52" ry="9" fill="#000" opacity="0.25" />
          {/* ankle-length robe */}
          <path d="M54 148 C44 198 38 248 46 298 L154 298 C162 248 156 198 146 148 Z" fill="url(#robeGrad)" />
          <path d="M70 155 C66 210 64 255 68 292" stroke="#071833" strokeWidth="2.5" fill="none" opacity="0.3" />
          <path d="M100 150 C98 215 98 255 100 294" stroke="#071833" strokeWidth="2" fill="none" opacity="0.22" />
          <path d="M130 155 C134 210 136 255 132 292" stroke="#071833" strokeWidth="2.5" fill="none" opacity="0.3" />
          {/* wide sleeves */}
          <path d="M54 146 C18 162 8 214 26 258 C40 244 50 208 58 172 Z" fill="url(#sleeveGrad)" />
          <path d="M146 146 C182 162 192 214 174 258 C160 244 150 208 142 172 Z" fill="url(#sleeveGrad)" />
          <path d="M30 250 C36 258 44 260 52 254" stroke="#c9a24b" strokeWidth="1.8" fill="none" />
          <path d="M170 250 C164 258 156 260 148 254" stroke="#c9a24b" strokeWidth="1.8" fill="none" />
          {/* chest + 交领 */}
          <path d="M68 106 C74 138 82 148 100 152 C118 148 126 138 132 106 Z" fill="url(#robeGrad)" />
          <path d="M84 110 L100 150 L116 110" fill="#14366c" />
          <path d="M72 110 L100 152" stroke="#c9a24b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M128 110 L100 152" stroke="#c9a24b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M90 116 L100 138 L110 116" fill="#1e4a86" />
          {/* sash */}
          <path d="M62 166 C82 176 118 176 138 166 L136 182 C116 192 84 192 64 182 Z" fill="url(#sashGrad)" />
          <path d="M95 174 L105 174 L112 246 L88 246 Z" fill="url(#sashGrad)" />
          <circle cx="100" cy="174" r="6" fill="#c9a24b" />
          {/* hands */}
          <ellipse cx="34" cy="254" rx="11" ry="8" fill="url(#skinGrad)" />
          <ellipse cx="166" cy="254" rx="11" ry="8" fill="url(#skinGrad)" />
          {/* neck + head */}
          <rect x="90" y="92" width="20" height="18" rx="6" fill="url(#skinGrad)" />
          {female ? (
            <path
              d="M69 62 C69 40 82 30 100 30 C118 30 131 40 131 62 C131 80 124 92 112 98 C106 101 94 101 88 98 C76 92 69 80 69 62 Z"
              fill="url(#skinGrad)"
            />
          ) : (
            <ellipse cx="100" cy="66" rx="32" ry="36" fill="url(#skinGrad)" />
          )}
          {/* ears */}
          {female ? (
            <path d="M80 104 C88 112 112 112 120 104 L118 96 L82 96 Z" fill="url(#skinGrad)" />
          ) : null}
          <ellipse cx="68" cy="68" rx="5" ry="8" fill="url(#skinGrad)" />
          <ellipse cx="132" cy="68" rx="5" ry="8" fill="url(#skinGrad)" />
          {/* black 道巾 */}
          {female ? (
            <g className="priestess-hair">
              {/* side locks falling past the jaw toward the shoulders */}
              <path d="M70 56 C62 72 62 96 66 112 C68 118 76 118 77 110 C74 94 73 76 76 60 Z" fill="#15110f" />
              <path d="M130 56 C138 72 138 96 134 112 C132 118 124 118 123 110 C126 94 127 76 124 60 Z" fill="#15110f" />
              {/* hair pulled back smoothly, forehead and temples open */}
              <path d="M69 60 C67 40 80 29 100 29 C120 29 133 40 131 60 C128 48 120 41 111 41 C106 44 94 44 89 41 C80 41 72 48 69 60 Z" fill="#15110f" />
              {/* rounded woman's bun wrapped in modest black cloth, simple wooden pin */}
              <ellipse cx="100" cy="19" rx="16" ry="13" fill="#1a1613" />
              <path d="M84 21 C86 12 114 12 116 21 C116 26 84 26 84 21 Z" fill="url(#daoGrad)" />
              <path d="M85 14 C90 6 110 6 115 14 C108 11 92 11 85 14 Z" fill="#0c0a09" />
              <rect x="78" y="17.5" width="44" height="2.4" rx="1.2" fill="#b08a45" transform="rotate(-7 100 18.5)" />
            </g>
          ) : (
          <>
          <path d="M70 56 C72 36 88 26 100 26 C112 26 128 36 130 56 L124 52 C114 38 86 38 76 52 Z" fill="url(#daoGrad)" />
          <path d="M68 50 C74 28 90 22 100 22 C110 22 126 28 132 50 C122 38 110 34 100 34 C90 34 78 38 68 50 Z" fill="#0e0c0a" />
          <path d="M72 48 C84 40 116 40 128 48 C124 56 112 60 100 56 C88 60 76 56 72 48 Z" fill="#12100e" />
          <ellipse cx="100" cy="30" rx="10" ry="7" fill="#0a0908" />
          <rect x="97" y="26" width="6" height="14" rx="2" fill="#c9a24b" />
          <path d="M68 52 C62 66 62 80 68 90 C70 78 72 64 74 54 Z" fill="#12100e" />
          <path d="M132 52 C138 66 138 80 132 90 C130 78 128 64 126 54 Z" fill="#12100e" />
          </>
          )}
          {face ? (
            <image href={face.dataUrl} x="74" y="44" width="52" height="56" preserveAspectRatio="xMidYMid slice" />
          ) : (
            <g>
              {female ? (
                <g>
                  <path d="M78 51 C84 46 92 46 97 50" stroke="#2a211c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  <path d="M103 50 C108 46 116 46 122 51" stroke="#2a211c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <path d="M78 52 C84 46 92 46 96 52" stroke="#2a211c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                  <path d="M104 52 C108 46 116 46 122 52" stroke="#2a211c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                </g>
              )}
              <ellipse cx="87" cy="62" rx="7.4" ry="4.8" fill="#f7f3ee" />
              <ellipse cx="113" cy="62" rx="7.4" ry="4.8" fill="#f7f3ee" />
              <circle cx="87" cy="62.5" r="2.9" fill="#2a1c16" />
              <circle cx="113" cy="62.5" r="2.9" fill="#2a1c16" />
              <circle cx="88.3" cy="61.3" r="1" fill="#fff" opacity="0.9" />
              <circle cx="114.3" cy="61.3" r="1" fill="#fff" opacity="0.9" />
              <path d="M100 64 C98 72 98 76 100 80" stroke="#c4927c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <ellipse cx="100" cy="72" rx="3.2" ry="2.2" fill="#e0b394" opacity="0.55" />
              {female ? (
                <g>
                  <ellipse cx="80" cy="76" rx="5" ry="3" fill="#d98a84" opacity="0.28" />
                  <ellipse cx="120" cy="76" rx="5" ry="3" fill="#d98a84" opacity="0.28" />
                  <path d="M92 86 Q96 83.5 100 85.5 Q104 83.5 108 86 Q100 91.5 92 86 Z" fill="#b5605f" />
                </g>
              ) : (
                <path d="M93 86 C98 91 102 91 107 86" stroke="#b56b64" strokeWidth="2.1" fill="none" strokeLinecap="round" />
              )}
            </g>
          )}
          <ellipse cx="78" cy="296" rx="15" ry="6" fill="#14110f" />
          <ellipse cx="122" cy="296" rx="15" ry="6" fill="#14110f" />
        </svg>
      </div>
      <figcaption>{female ? t('portrait.caption.female') : t('portrait.caption')}</figcaption>
    </figure>
  )
}
