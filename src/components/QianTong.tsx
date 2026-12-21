import type { CSSProperties } from 'react'

export type TongPhase =
  | 'idle'
  | 'ready'
  | 'incense'
  | 'meditating'
  | 'shaking'
  | 'anticipating'
  | 'drawing'
  | 'fallen'
  | 'reading'

interface QianTongProps {
  phase: TongPhase
  stickNumber?: number
  onActivate?: () => void
  holdHint?: string
}

const STICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export function QianTong({ phase, stickNumber, onActivate, holdHint }: QianTongProps) {
  const showStick =
    phase === 'anticipating' || phase === 'drawing' || phase === 'fallen' || phase === 'reading'
  return (
    <div className={`qiantong-scene phase-${phase}`}>
      <button
        type="button"
        className="qiantong-hit"
        onClick={onActivate}
        aria-label={holdHint ?? '籤筒, fortune cylinder with bamboo sticks'}
      >
        <div className="qiantong">
          <div className="lot-sticks" aria-hidden="true">
            {STICKS.map((index) => (
              <span
                key={index}
                className="lot-stick"
                style={{ '--i': index, '--n': STICKS.length } as CSSProperties}
              >
                <i />
              </span>
            ))}
          </div>
          <div className="tong-body">
            <div className="tong-rim" />
            <div className="tong-mouth" />
            <div className="tong-band tong-band-top" />
            <div className="tong-crest">
              <span>籤</span>
              <small>筒</small>
            </div>
            <div className="tong-band tong-band-bottom" />
            <div className="tong-base" />
          </div>
        </div>
        {showStick ? (
          <div
            className={`drawn-stick ${phase === 'anticipating' ? 'is-rising' : ''} ${
              phase === 'fallen' || phase === 'reading' ? 'is-fallen' : ''
            }`}
          >
            <span className="drawn-stick-no">{stickNumber ?? '·'}</span>
          </div>
        ) : null}
      </button>
    </div>
  )
}
