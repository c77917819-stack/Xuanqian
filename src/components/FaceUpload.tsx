import { useLocale } from '../context/Locale'
import { useEffect, useId, useState } from 'react'
import { loadPriestFace, processFaceFile, savePriestFace, subscribePriestFace, type PriestFace } from '../lib/faceLikeness'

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

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const next = await processFaceFile(file)
      savePriestFace(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That photo could not be used.')
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    return (
      <div className="face-upload face-upload-compact">
        <label className="btn btn-ghost face-compact-btn" htmlFor={inputId} title="Upload a front-facing photo. Processed in this browser only.">
          {busy ? '…' : face ? t('draw.changeFace') : t('draw.uploadFace')}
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
        {face ? (
          <button
            type="button"
            className="text-link face-remove-link"
            onClick={() => {
              savePriestFace(null)
              setError('')
            }}
          >
            Remove
          </button>
        ) : null}
        {error ? (
          <p className="face-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section className="face-upload" aria-labelledby={`${inputId}-title`}>
      <h2 id={`${inputId}-title`}>Become the Taoist</h2>
      <p>
        Upload a front-facing photo and the priest’s face will follow it. The robe, hat, and draw stay the same.
        The photo is processed in this browser and is not sent to a server.
      </p>
      <div className="face-upload-row">
        {face ? <img className="face-preview" src={face.dataUrl} alt="Uploaded face preview" /> : null}
        <label className="btn btn-ghost" htmlFor={inputId}>
          {busy ? 'Reading photo…' : face ? 'Use a different photo' : 'Upload your face'}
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
        {face ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              savePriestFace(null)
              setError('')
            }}
          >
            Remove photo
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="face-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="fine-print">JPG, PNG, or WebP, up to 8 MB. The choice stays on this device until you remove it.</p>
      )}
    </section>
  )
}
