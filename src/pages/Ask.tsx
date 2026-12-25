import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { CATEGORIES } from '../data/readings'
import { unlockAudio } from '../lib/audio'
import { PAGE_META } from '../seo/site'
import type { Category } from '../types'

export function Ask() {
  const { t } = useLocale()
  const navigate = useNavigate()
  const { pending, setPendingAsk, vip, freeDrawUsedToday, entitlements } = useAppState()
  const [params] = useSearchParams()
  const initialCategory = useMemo(() => {
    const value = params.get('category')
    return CATEGORIES.some((item) => item.id === value) ? (value as Category) : 'love'
  }, [params])
  // Coming back from the draw page ("Change the question") restores the pending question and category.
  const restored = pending && pending.question ? pending : null
  const [question, setQuestion] = useState(() => restored?.question ?? '')
  const [category, setCategory] = useState<Category>(() =>
    restored && CATEGORIES.some((item) => item.id === restored.category)
      ? restored.category
      : initialCategory,
  )
  const [offering, setOffering] = useState(false)
  // A restored question stays editable, but the first focus selects it so retyping replaces it
  // instead of appending the same sentence again.
  const selectRestoredOnFocus = useRef(Boolean(restored))

  const [error, setError] = useState('')

  const blocked = !vip && freeDrawUsedToday && entitlements.credits <= 0

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (blocked) {
      navigate('/pricing')
      return
    }
    if (!question.trim()) {
      setError(t('ask.errorEmpty'))
      return
    }
    setError('')
    void unlockAudio()
    setOffering(true)
    setPendingAsk({ question: question.trim(), category })
    window.setTimeout(() => navigate('/draw'), 900)
  }

  return (
    <main className="page ask-page">
      <Seo {...PAGE_META.ask} />
      <Ambient />
      <section className="ask-layout">
        <aside className="panel ask-aside">
          <p className="eyebrow">{t('ask.asideEyebrow')}</p>
          <h2>{t('ask.asideTitle')}</h2>
          <p className="lede">{t('ask.asideBody')}</p>
          <div className="ask-incense">
            <IncenseBurner active={offering || question.length > 0} />
          </div>
        </aside>
        <div className="panel ask-first-screen">
        <p className="eyebrow">{t('ask.eyebrow')}</p>
        <h1>{t('ask.h1')}</h1>
        <Saying zh="慈悲" en={t('ask.saying')} />
        <p className="lede">{t('ask.body')}</p>
        <div className="ask-incense ask-incense-mobile">
          <IncenseBurner active={offering || question.length > 0} />
        </div>
        {blocked ? (
          <div className="notice">
            {t('ask.blocked')}
            <button type="button" className="btn btn-primary" onClick={() => navigate('/pricing')}>
              {t('ask.viewPricing')}
            </button>
          </div>
        ) : (
          <form className="ask-form" onSubmit={onSubmit}>
            <label>
              {t('ask.questionLabel')}
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onFocus={(event) => {
                  if (!selectRestoredOnFocus.current) return
                  selectRestoredOnFocus.current = false
                  event.currentTarget.select()
                }}
                placeholder={t('ask.placeholder')}
                rows={4}
                required
                maxLength={240}
              />
            </label>
            <fieldset>
              <legend>{t('ask.category')}</legend>
              <div className="category-grid">
                {CATEGORIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={'category-chip ' + (category === item.id ? 'is-active' : '')}
                    onClick={() => setCategory(item.id)}
                  >
                    <strong>{t('ask.cat.' + item.id)}</strong>
                    <span>{t('ask.cat.' + item.id + 'Hint')}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={offering}>
                {offering ? t('ask.offering') : t('ask.submit')}
              </button>
              <Link className="btn btn-ghost" to="/">
                {t('ask.back')}
              </Link>
            </div>
          </form>
        )}
        </div>
      </section>
    </main>
  )
}
