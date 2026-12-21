import { useLocale } from '../context/Locale'
import { useEffect, useId, useMemo, useState } from 'react'
import {
  CLAY_PRESETS,
  clayFaceFromPhoto,
  clayFaceFromPreset,
  loadPriestFace,
  savePriestFace,
  subscribePriestFace,
  type ClayPresetId,
  type PriestFace,
} from '../lib/faceLikeness'

interface FaceUploadProps {
  compact?: boolean
}

export function FaceUpload({ compact = false }: FaceUploadProps) {
  const { t } = useLocale()
  const inputId = useId()
  const [face, setFace] = useState<PriestFace | null>(() => loadPriestFace())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribePriestFace(setFace), [])

  const thumbs = useMemo(
    () => CLAY_PRESETS.map((preset) => ({ id: preset.id, face: clayFaceFromPreset(preset.id) })),
    [],
  )

  const choose = (id: ClayPresetId) => {
    setError('')
    savePriestFace(clayFaceFromPreset(id))
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const next = await clayFaceFromPhoto(file)
      savePriestFace(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('face.photoFailed'))
    } finally {
      setBusy(false)
    }
  }

  const restore = () => {
    savePriestFace(null)
    setError('')
  }

  const picker = (
    <div className="clay-face-picker" role="group" aria-label={t('face.choose')}>
      {thumbs.map(({ id, face: preset }) => {
        const active = face?.style === id
        return (
          <button
            key={id}
            type="button"
            className={active ? 'clay-face-option is-active' : 'clay-face-option'}
            aria-pressed={active}
            aria-label={t('face.style.' + id)}
            title={t('face.style.' + id)}
            onClick={() => choose(id)}
          >
            <img src={preset.dataUrl} alt="" />
          </button>
        )
      })}
      {face?.style === 'photo' ? (
        <span className="clay-face-option is-active clay-face-from-photo" title={t('face.style.photo')}>
          <img src={face.dataUrl} alt={t('face.style.photo')} />
        </span>
      ) : null}
    </div>
  )

  const photoButton = (
    <>
      <label className="text-link clay-face-photo" htmlFor={inputId} title={t('face.photoHint')}>
        {busy ? t('face.reading') : t('face.fromPhoto')}
      </label>
      <input
        id={inputId}
        className="face-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void onFile(file)
        }}
      />
    </>
  )

  if (compact) {
    return (
      <div className="face-upload face-upload-compact clay-face">
        {picker}
        <div className="clay-face-actions">
          {photoButton}
          {face ? (
            <button type="button" className="text-link face-remove-link" onClick={restore}>
              {t('face.restore')}
            </button>
          ) : null}
        </div>
        <p className="fine-print clay-face-note">{t('face.hint')}</p>
        {error ? (
          <p className="face-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section className="face-upload clay-face" aria-labelledby={inputId + '-title'}>
      <h2 id={inputId + '-title'}>{t('face.become')}</h2>
      <p>{t('face.body')}</p>
      <div className="face-upload-row">
        {picker}
        {photoButton}
        {face ? (
          <button type="button" className="btn btn-ghost" onClick={restore}>
            {t('face.restore')}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="face-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="fine-print">{t('face.privacy')}</p>
      )}
    </section>
  )
}
