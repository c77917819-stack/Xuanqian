import { useEffect, useState } from 'react'
import { useLocale } from '../context/Locale'
import { loadPriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'
import { usePriestGender } from '../lib/priestGender'

/** High-quality-leaning 2D guofeng half-body: blue robe, black wrapped 道巾, adult proportions. */
export function PriestPortrait() {
  const { t } = useLocale()
  const [gender] = usePriestGender()
  const female = gender === 'female'
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())

  useEffect(() => subscribePriestFace(setFace), [])

  return (
    <figure className={`priest-portrait ${female ? 'is-female' : 'is-male'} ${face ? 'has-clay-face' : ''}`}>
      <div className="priest-portrait-frame">
        <svg viewBox="0 0 200 320" role="img" aria-label={female ? t('portrait.caption.female') : t('portrait.caption')}>
          <defs>
            <linearGradient id="robeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d6fa8" />
              <stop offset="42%" stopColor="#2a5688" />
              <stop offset="100%" stopColor="#1a3a5c" />
            </linearGradient>
            <linearGradient id="robeShade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#12263d" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#12263d" stopOpacity="0" />
              <stop offset="100%" stopColor="#0c1828" stopOpacity="0.4" />
            </linearGradient>
            <linearGradient id="daoGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a2622" />
              <stop offset="100%" stopColor="#0c0a09" />
            </linearGradient>
            <radialGradient id="skinGrad" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor={face?.skin ?? '#efd0b6'} />
              <stop offset="70%" stopColor={face?.skin ?? '#e0b394'} />
              <stop offset="100%" stopColor="#c99478" />
            </radialGradient>
            <linearGradient id="collarGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f3ebdd" />
              <stop offset="100%" stopColor="#d5c7ad" />
            </linearGradient>
          </defs>

          {/* soft ground shadow */}
          <ellipse cx="100" cy="302" rx="54" ry="8" fill="#0a0c10" opacity="0.45" />

          {/* robe body — adult torso, soft sleeve curves (not boards) */}
          <path
            className="priest-robe"
            d="M58 118
               C48 150 40 190 36 236
               C34 258 48 274 70 278
               L130 278
               C152 274 166 258 164 236
               C160 190 152 150 142 118
               C132 108 120 102 100 100
               C80 102 68 108 58 118 Z"
            fill="url(#robeGrad)"
          />
          <path
            d="M58 118
               C48 150 40 190 36 236
               C34 258 48 274 70 278
               L130 278
               C152 274 166 258 164 236
               C160 190 152 150 142 118
               C132 108 120 102 100 100
               C80 102 68 108 58 118 Z"
            fill="url(#robeShade)"
          />
          {/* sleeve drapes */}
          <path d="M58 130 C44 168 38 210 42 248" stroke="#1a3558" strokeWidth="3" fill="none" opacity="0.45" />
          <path d="M142 130 C156 168 162 210 158 248" stroke="#1a3558" strokeWidth="3" fill="none" opacity="0.45" />
          {/* white cross collar */}
          <path d="M86 108 L100 168 L114 108 Z" fill="url(#collarGrad)" opacity="0.95" />
          <path d="M78 112 C90 148 90 148 100 168" stroke="#f3ebdd" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M122 112 C110 148 110 148 100 168" stroke="#f3ebdd" strokeWidth="5" fill="none" strokeLinecap="round" />
          {/* dark waist sash — ink, not bright red */}
          <path d="M62 208 C80 200 120 200 138 208 C136 218 64 218 62 208 Z" fill="#1a1612" opacity="0.85" />
          <path d="M94 206 V230" stroke="#c9a24b" strokeWidth="1.4" opacity="0.7" />

          {/* hands resting — refined, not finger sticks */}
          <ellipse cx="56" cy="248" rx="10" ry="7" fill="url(#skinGrad)" />
          <ellipse cx="144" cy="248" rx="10" ry="7" fill="url(#skinGrad)" />

          {/* neck */}
          <rect x="90" y="96" width="20" height="16" rx="6" fill="url(#skinGrad)" />

          {/* head */}
          {female ? (
            <ellipse cx="100" cy="68" rx="30" ry="34" fill="url(#skinGrad)" />
          ) : (
            <ellipse cx="100" cy="70" rx="29" ry="33" fill="url(#skinGrad)" />
          )}

          {/* ears */}
          <ellipse cx="70" cy="74" rx="4.5" ry="7" fill="url(#skinGrad)" />
          <ellipse cx="130" cy="74" rx="4.5" ry="7" fill="url(#skinGrad)" />

          {/* black 道巾 / hair */}
          {female ? (
            <g className="priestess-hair">
              <path d="M72 58 C64 76 64 100 68 116 C70 122 78 122 79 114 C76 96 75 78 78 62 Z" fill="#15110f" />
              <path d="M128 58 C136 76 136 100 132 116 C130 122 122 122 121 114 C124 96 125 78 122 62 Z" fill="#15110f" />
              <path
                d="M71 62 C69 42 82 30 100 30 C118 30 131 42 129 62 C126 50 118 42 110 42 C105 45 95 45 90 42 C82 42 74 50 71 62 Z"
                fill="#15110f"
              />
              <ellipse cx="100" cy="22" rx="15" ry="12" fill="#1a1613" />
              <path d="M85 24 C87 14 113 14 115 24 C115 28 85 28 85 24 Z" fill="url(#daoGrad)" />
              <rect x="80" y="18" width="40" height="2.2" rx="1.1" fill="#b08a45" transform="rotate(-6 100 19)" />
            </g>
          ) : (
            <g className="priest-dao-jin">
              {/* black 道巾 wrapped over the hair: flat-topped cap, no hanging side tails */}
              <path
                d="M73 60
                   C72 44 76 33 84 30
                   L116 30
                   C124 33 128 44 127 60
                   C120 52 80 52 73 60 Z"
                fill="url(#daoGrad)"
              />
              {/* crown top, slightly lighter so the wrap reads as cloth */}
              <path
                d="M84 30 C90 27.5 110 27.5 116 30 C118 33 116 36 112 36.5 L88 36.5 C84 36 82 33 84 30 Z"
                fill="#1d1916"
              />
              {/* front band of the wrap across the forehead */}
              <path
                d="M73 58 C72 50 76 45 82 44 C92 42.5 108 42.5 118 44 C124 45 128 50 127 58 C118 52 82 52 73 58 Z"
                fill="#161310"
              />
              <path d="M76 52 C88 48.5 112 48.5 124 52" stroke="#2c2722" strokeWidth="1" fill="none" opacity="0.8" />
              {/* short hair at the temples, tucked under the cloth */}
              <path d="M73 58 C71.5 63 71.5 68 73 72 C75 70 76 64 76.5 59 Z" fill="#15110f" />
              <path d="M127 58 C128.5 63 128.5 68 127 72 C125 70 124 64 123.5 59 Z" fill="#15110f" />
            </g>
          )}

          {/* face: clay overlay or drawn features — no glasses */}
          {face ? (
            <image
              href={face.dataUrl}
              x="72"
              y="42"
              width="56"
              height="56"
              preserveAspectRatio="xMidYMid slice"
              clipPath="inset(0% round 28px)"
            />
          ) : (
            <g className="priest-face-features">
              {/* brows */}
              <path
                d={female ? 'M82 66 Q90 62 96 65' : 'M82 68 Q90 64 96 67'}
                stroke="#2a221c"
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={female ? 'M104 65 Q110 62 118 66' : 'M104 67 Q110 64 118 68'}
                stroke="#2a221c"
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
              />
              {/* eyes with soft lids */}
              <g className="priest-eyes">
                <ellipse cx="88" cy="74" rx="4.2" ry="2.6" fill="#1a1410" />
                <ellipse cx="112" cy="74" rx="4.2" ry="2.6" fill="#1a1410" />
                <circle cx="89.2" cy="73.4" r="1.1" fill="#f3ebdd" opacity="0.7" />
                <circle cx="113.2" cy="73.4" r="1.1" fill="#f3ebdd" opacity="0.7" />
              </g>
              {/* nose */}
              <path d="M100 76 C98 82 98 86 100 88" stroke="#c4927c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              {female ? (
                <g>
                  <ellipse cx="80" cy="82" rx="5" ry="3" fill="#d98a84" opacity="0.28" />
                  <ellipse cx="120" cy="82" rx="5" ry="3" fill="#d98a84" opacity="0.28" />
                  <path d="M92 92 Q96 89.5 100 91.5 Q104 89.5 108 92 Q100 97 92 92 Z" fill="#b5605f" />
                </g>
              ) : (
                <path d="M93 92 C98 96.5 102 96.5 107 92" stroke="#b56b64" strokeWidth="2" fill="none" strokeLinecap="round" />
              )}
            </g>
          )}
        </svg>
      </div>
      <figcaption>{female ? t('portrait.caption.female') : t('portrait.caption')}</figcaption>
    </figure>
  )
}
