import { useEffect, useState } from 'react'
import { loadPriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'

export function PriestPortrait() {
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())

  useEffect(() => subscribePriestFace(setFace), [])

  return (
    <figure className="priest-portrait" aria-label="Taoist priest of the hall">
      <div className="priest-portrait-figure">
        <span className="priest-crown" aria-hidden="true" />
        <span className="priest-hair" aria-hidden="true" />
        <span className="priest-head" style={face ? { background: face.skin } : undefined}>
          {face ? (
            <img src={face.dataUrl} alt="" />
          ) : (
            <svg className="priest-default-face" viewBox="0 0 88 96" aria-hidden="true">
              <ellipse cx="44" cy="50" rx="34" ry="40" fill="#e0b394" />
              <ellipse cx="32" cy="58" rx="7" ry="4" fill="#d7a08c" opacity="0.45" />
              <ellipse cx="56" cy="58" rx="7" ry="4" fill="#d7a08c" opacity="0.45" />
              <path d="M24 40c4-4 12-4 16 0" fill="none" stroke="#2a211c" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M48 40c4-4 12-4 16 0" fill="none" stroke="#2a211c" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="32" cy="46" rx="6.2" ry="3.6" fill="#f7f3ee" />
              <ellipse cx="56" cy="46" rx="6.2" ry="3.6" fill="#f7f3ee" />
              <circle cx="32" cy="46.2" r="2.5" fill="#3a281f" />
              <circle cx="56" cy="46.2" r="2.5" fill="#3a281f" />
              <path d="M44 48c-1 6-2 9 0 12" fill="none" stroke="#c4927c" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M38 68c3 2 9 2 12 0" fill="none" stroke="#b56b64" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M34 74c4 8 16 8 20 0" fill="#3a2c28" opacity="0.28" />
            </svg>
          )}
        </span>
        <span className="priest-robe" aria-hidden="true" />
      </div>
      <figcaption>道士 · 准备摇籤 / The priest prepares the cylinder</figcaption>
    </figure>
  )
}
