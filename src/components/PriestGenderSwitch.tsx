import { useId } from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '../context/Locale'
import { usePriestGender, type PriestGender } from '../lib/priestGender'

interface PriestGenderSwitchProps {
  className?: string
  /** Render into document.body so fixed positioning is not trapped by filtered ancestors. */
  portal?: boolean
}

/** Small switch: who receives the visitor, 男道士 (default) or 女道士. Stored in this browser only. */
export function PriestGenderSwitch({ className = '', portal = false }: PriestGenderSwitchProps) {
  const { t } = useLocale()
  const [gender, setGender] = usePriestGender()
  const labelId = useId()
  const options: { value: PriestGender; label: string }[] = [
    { value: 'male', label: t('priest.male') },
    { value: 'female', label: t('priest.female') },
  ]
  const node = (
    <div className={('priest-gender ' + className).trim()} role="group" aria-labelledby={labelId}>
      <span className="priest-gender-label" id={labelId}>
        {t('priest.choose')}
      </span>
      <div className="priest-gender-options">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={gender === option.value ? 'is-active' : undefined}
            aria-pressed={gender === option.value}
            onClick={() => setGender(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
  if (portal && typeof document !== 'undefined') return createPortal(node, document.body)
  return node
}
