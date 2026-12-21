import { useMemo, useState, type FormEvent } from 'react'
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
  const { setPendingAsk, vip, freeDrawUsedToday, entitlements } = useAppState()
  const [params] = useSearchParams()
  const initialCategory = useMemo(() => {
    const value = params.get('category')
    return CATEGORIES.some((item) => item.id === value) ? (value as Category) : 'love'
  }, [params])
  const [question, setQuestion] = useState('')
  const [category, setCategory] = useState<Category>(initialCategory)
  const [offering, setOffering] = useState(false)
  const [error, setError] = useState('')

  const blocked = !vip && freeDrawUsedToday && entitlements.credits <= 0

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (blocked) {
      navigate('/pricing')
      return
    }
    if (!question.trim()) {
      setError('Write one question before you approach the cylinder.')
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
          <p className="eyebrow">香煙</p>
          <h2>The burner is lit</h2>
          <p className="lede">Smoke rises while the question is written. Keep one matter only.</p>
          <div className="ask-incense">
            <IncenseBurner active={offering || question.length > 0} />
          </div>
        </aside>
        <div className="panel ask-first-screen">
        <p className="eyebrow">Step 1 of 3 · 問事</p>
        <h1>Offer incense, then ask</h1>
        <Saying zh="慈悲" en="With kindness. Ask one matter only." />
        <p className="lede">
          Write one question. Choose the hall it belongs to. The smoke carries the asking; the
          cylinder answers with a stick.
        </p>
        <div className="ask-incense ask-incense-mobile">
          <IncenseBurner active={offering || question.length > 0} />
        </div>
        {blocked ? (
          <div className="notice">
            Today’s free draw is complete. Unlock a reading pack or VIP to ask again.
            <button type="button" className="btn btn-primary" onClick={() => navigate('/pricing')}>
              View pricing
            </button>
          </div>
        ) : (
          <form className="ask-form" onSubmit={onSubmit}>
            <label>
              Your question
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What should I understand about this path?"
                rows={4}
                required
                maxLength={240}
              />
            </label>
            <fieldset>
              <legend>Category</legend>
              <div className="category-grid">
                {CATEGORIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`category-chip ${category === item.id ? 'is-active' : ''}`}
                    onClick={() => setCategory(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <span>{item.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={offering}>
                {offering ? 'Smoke is rising…' : 'Take this question to the cylinder'}
              </button>
              <Link className="btn btn-ghost" to="/">
                Back to the hall
              </Link>
            </div>
          </form>
        )}
        </div>
      </section>
    </main>
  )
}
