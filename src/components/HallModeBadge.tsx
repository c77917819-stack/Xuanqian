import { useLocale } from '../context/Locale'
import { useAppState } from '../context/AppState'
import { webglAvailable } from '../lib/hall'

/** Shown on the home and draw pages while the hall is rendered in 2D, with a way back to 3D when WebGL works. */
export function HallModeBadge({ className = '' }: { className?: string }) {
  const { t } = useLocale()
  const { hall3d, setHallPref } = useAppState()
  if (hall3d) return null
  const canUse3d = webglAvailable()
  return (
    <div className={('hall-mode-badge ' + className).trim()} role="status">
      <span className="hall-mode-dot" aria-hidden="true" />
      <span>{t('hall.mode2d')}</span>
      {canUse3d ? (
        <button type="button" className="hall-mode-switch" onClick={() => setHallPref('3d')}>
          {t('hall.switch3d')}
        </button>
      ) : (
        <span className="hall-mode-note">{t('hall.no3d')}</span>
      )}
    </div>
  )
}
