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
          {face ? <img src={face.dataUrl} alt="" /> : <span className="priest-default-face" aria-hidden="true" />}
        </span>
        <span className="priest-robe" aria-hidden="true" />
      </div>
      <figcaption>道士 · the priest of the hall</figcaption>
    </figure>
  )
}
