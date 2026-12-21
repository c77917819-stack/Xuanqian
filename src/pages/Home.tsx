import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { QianTong } from '../components/QianTong'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { dailyStickNumber, getStick, STICKS } from '../data/sticks'
import { formatCountdown, msUntilNextFreeDraw } from '../lib/storage'
import { FAQ_ITEMS, PAGE_META, SITE_NAME, siteUrl } from '../seo/site'

const TempleScene = lazy(() =>
  import('../components/TempleScene').then((module) => ({ default: module.TempleScene })),
)

const PREVIEW_LOTS = [1, 5, 9, 12, 16, 20]

export function Home() {
  const navigate = useNavigate()
  const {
    vip,
    createDailyDraw,
    lastDrawId,
    freeDrawUsedToday,
    draws,
    hall3d,
    reduceMotion,
    setHallFailed,
  } = useAppState()
  const origin = siteUrl()
  const [countdown, setCountdown] = useState(() => formatCountdown(msUntilNextFreeDraw()))
  const [guideOpen, setGuideOpen] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(msUntilNextFreeDraw()))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem('xq-guide-seen')
      if (!seen) setGuideOpen(true)
    } catch {
      /* ignore */
    }
  }, [])

  const dismissGuide = () => {
    setGuideOpen(false)
    try {
      window.localStorage.setItem('xq-guide-seen', '1')
    } catch {
      /* ignore */
    }
  }

  const goAsk = () => {
    navigate('/ask')
  }

  return (
    <main className={`page home-page ${hall3d ? 'hall-3d' : ''} ${sceneReady ? 'scene-ready' : 'scene-loading'}`}>
      <Seo
        {...PAGE_META.home}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: SITE_NAME,
            url: `${origin}/`,
            inLanguage: 'en',
            description: PAGE_META.home.description,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: SITE_NAME,
            url: `${origin}/`,
            email: 'oracle@example.com',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQ_ITEMS.slice(0, 5).map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          },
        ]}
      />

      {hall3d ? (
        <>
          <div className="home-scene-skeleton" aria-hidden="true">
            <div className="skeleton-gate" />
            <div className="skeleton-priest" />
            <div className="skeleton-smoke" />
          </div>
          <Suspense fallback={null}>
            <TempleScene
              variant="home"
              phase="idle"
              reduceMotion={reduceMotion}
              onFail={() => setHallFailed(true)}
              onReady={() => setSceneReady(true)}
            />
          </Suspense>
        </>
      ) : (
        <Ambient intense />
      )}

      <section className="hero hall home-hero" aria-labelledby="home-title">
        <div className="hall-copy home-hero-copy">
          <Saying zh="道友吉祥" en="Blessings, friend." />
          <h1 id="home-title">
            Draw a Lot. Read a Poem.
            <span>Pause for a Moment.</span>
          </h1>
          <p className="lede home-subtitle">
            A Daoist-inspired lot-drawing experience for fun and reflection. Not fortune-telling.
          </p>
          <div className="home-cta-row">
            <button type="button" className="btn btn-primary" onClick={goAsk}>
              Ask a Question &amp; Draw
            </button>
            <Link className="btn btn-ghost" to="/library">
              Browse the Lot Library
            </Link>
          </div>
          <p className="home-trust-line">Free daily draw · No sign-up required · Entertainment only</p>
        </div>

        {hall3d ? (
          <p className="hall-scene-note home-scene-spacer" aria-hidden="true">
            Courtyard scene
          </p>
        ) : (
          <div className="hero-altar hall-altar home-2d-altar" aria-hidden="true">
            <div className="home-2d-gate">山門</div>
            <IncenseBurner />
            <div className="home-2d-priest" title="Priest silhouette">道</div>
            <QianTong phase="idle" />
            <IncenseBurner />
          </div>
        )}
      </section>

      {(lastDrawId || !freeDrawUsedToday || vip) && (
        <section className="panel home-continue" aria-label="Continue">
          {lastDrawId ? (
            <Link className="text-link" to={`/result/${lastDrawId}`}>
              Continue last draw
            </Link>
          ) : null}
          {!freeDrawUsedToday ? (
            <p className="hero-note">Today’s free draw is still available.</p>
          ) : (
            <p className="hero-note">Today’s free draw is complete. Next free draw in {countdown}.</p>
          )}
          {vip ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                const draw = createDailyDraw()
                if (draw) navigate(`/result/${draw.id}`)
              }}
            >
              VIP daily stick · {getStick(dailyStickNumber()).titleEn}
            </button>
          ) : null}
        </section>
      )}

      <section className="panel home-steps" aria-labelledby="steps-title">
        <h2 id="steps-title">Three quiet steps</h2>
        <ol className="home-step-cards">
          <li>
            <strong>1 · Write a question</strong>
            <span>One honest question. Choose a category on the ask page.</span>
          </li>
          <li>
            <strong>2 · Offer incense &amp; shake</strong>
            <span>Light incense with respect, then shake the bamboo cylinder.</span>
          </li>
          <li>
            <strong>3 · Read the poem</strong>
            <span>See the lot number, fortune level, and original poem. Unlock a reading if you wish.</span>
          </li>
        </ol>
      </section>

      <section className="panel home-library-preview" aria-labelledby="preview-title">
        <h2 id="preview-title">A few lots from the library</h2>
        <ul className="home-lot-grid">
          {PREVIEW_LOTS.map((number) => {
            const stick = getStick(number) ?? STICKS[number - 1]
            if (!stick) return null
            return (
              <li key={stick.number}>
                <Link to={`/library/${stick.number}`}>
                  <span className="level-seal">{stick.level}</span>
                  <strong>
                    Lot {stick.number} · {stick.titleEn}
                  </strong>
                  <em>{stick.poemEn[0]}</em>
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="center-note">
          <Link to="/library">Open the full lot library</Link>
        </p>
      </section>

      <section className="panel home-vip-daily" aria-labelledby="daily-title">
        <h2 id="daily-title">VIP daily stick</h2>
        <p>
          VIP guests may draw one fixed stick each day, automatically unlocked. It is a quiet benefit,
          not the main path into the hall.
        </p>
        {!vip ? (
          <p className="center-note">
            <Link to="/pricing">See VIP plans</Link>
          </p>
        ) : null}
      </section>

      <section className="panel home-pricing-line" aria-label="Pricing summary">
        <p>
          Free daily draw · first reading $1.99 · VIP unlimited ·{' '}
          <Link to="/pricing">See pricing</Link>
        </p>
      </section>

      <section className="panel home-trust" aria-labelledby="trust-title">
        <h2 id="trust-title">Why this hall</h2>
        <ul className="home-trust-list">
          <li>Original Chinese poems with English renderings — literary lots, not copied temple text.</li>
          <li>For entertainment and reflection only — not fate prediction, not medical or legal advice.</li>
          <li>Face photos for likeness stay on your device; they are not uploaded.</li>
          <li>
            <Link to="/privacy">Read the privacy policy</Link>
          </li>
        </ul>
      </section>

      <section className="panel home-faq" aria-labelledby="home-faq-title">
        <h2 id="home-faq-title">Quick questions</h2>
        <div className="faq-list home-faq-list">
          {FAQ_ITEMS.slice(0, 5).map((item) => (
            <article key={item.q}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
        <p className="center-note">
          <Link to="/faq">More in the FAQ</Link>
        </p>
      </section>

      {guideOpen ? (
        <aside className="home-guide-tip" aria-labelledby="guide-title">
          <div className="home-guide-card">
            <h2 id="guide-title">A light guide</h2>
            <ol>
              <li>
                <strong>Ask</strong> — write one question.
              </li>
              <li>
                <strong>Shake</strong> — offer incense, then draw one stick.
              </li>
              <li>
                <strong>Read</strong> — enjoy the poem; unlock a reading only if you want it.
              </li>
            </ol>
            <button type="button" className="btn btn-primary" onClick={dismissGuide}>
              Begin
            </button>
            <button type="button" className="btn btn-ghost" onClick={dismissGuide}>
              Skip
            </button>
          </div>
        </aside>
      ) : null}

      {/* keep draws reference quiet for returning visitors without cluttering hero */}
      {draws.length > 0 ? (
        <section className="panel saved-draws" aria-labelledby="saved-title">
          <h2 id="saved-title">Saved draws on this device</h2>
          <ul className="history-list">
            {draws.slice(0, 3).map((draw) => {
              const stick = getStick(draw.stickNumber)
              return (
                <li key={draw.id}>
                  <Link to={`/result/${draw.id}`}>
                    <span className="level-seal">{stick.level}</span>
                    <span>
                      <strong>
                        Lot {stick.number} · {stick.titleEn}
                      </strong>
                      <em>{draw.question}</em>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className="center-note">
            <Link to="/history">Open all saved draws</Link>
          </p>
        </section>
      ) : null}
    </main>
  )
}
