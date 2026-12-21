import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { QianTong } from '../components/QianTong'
import { Saying } from '../components/Saying'
import { PriestPortrait } from '../components/PriestPortrait'
import { HallModeBadge } from '../components/HallModeBadge'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { dailyStickNumber, getStick, STICKS } from '../data/sticks'
import { formatCountdown, msUntilNextFreeDraw } from '../lib/storage'
import { FAQ_ITEMS, PAGE_META, SITE_NAME, siteUrl } from '../seo/site'

const TempleScene = lazy(() =>
  import('../components/TempleScene').then((module) => ({ default: module.TempleScene })),
)

const PREVIEW_LOTS = [1, 5, 9, 12, 16, 20]

/** Hide obvious test junk like a lone "ww" without wiping real saved draws. */
function isDisplayableSavedQuestion(question: string) {
  const text = question.trim()
  if (!text) return false
  if (text.length <= 2 && /^[a-zA-Z0-9\u4e00-\u9fff]+$/.test(text)) return false
  if (/^(.)\1{1,3}$/u.test(text) && text.length <= 4) return false
  return true
}

export function Home() {
  const navigate = useNavigate()
  const { t, locale } = useLocale()
  const {
    vip,
    entitlements,
    createDailyDraw,
    lastDrawId,
    freeDrawUsedToday,
    draws,
    hall3d,
    reduceMotion,
    setHallFailed,
  } = useAppState()
  const origin = siteUrl()
  const needsPricing = !vip && freeDrawUsedToday && entitlements.credits <= 0
  const creditDraw = !vip && freeDrawUsedToday && entitlements.credits > 0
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
            email: 'c77917819@gmail.com',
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
          <Saying zh={t('home.welcomeZh')} en={t('home.welcomeEn')} />
          <h1 id="home-title">
            {t('home.title1')}
            <span>{t('home.title2')}</span>
          </h1>
          <p className="lede home-subtitle">
            {t('home.subtitle')}
          </p>
          <div className="home-cta-row">
            {needsPricing ? (
              <Link className="btn btn-primary" to="/pricing">
                {t('home.ctaUnlock')}
              </Link>
            ) : (
              <button type="button" className="btn btn-primary" onClick={goAsk}>
                {creditDraw ? t('home.ctaCredit') : t('home.ctaPrimary')}
              </button>
            )}
            {needsPricing ? (
              <Link className="btn btn-ghost" to="/library">
                {t('home.ctaSecondary')}
              </Link>
            ) : (
              <Link className="btn btn-ghost" to="/pricing">
                {t('home.ctaPricing')}
              </Link>
            )}
          </div>
          {lastDrawId ? (
            <div className="home-continue-last">
              <Link className="btn btn-ghost home-continue-btn" to={'/result/' + lastDrawId}>
                {t('home.continueLast')}
              </Link>
            </div>
          ) : null}
          <HallModeBadge className="hall-mode-home" />
          <p className="home-trust-line">{t('home.trustLine')}</p>
        </div>

        {hall3d ? (
          <div className="home-scene-spacer" aria-hidden="true" />
        ) : (
          <div className="hero-altar hall-altar home-2d-altar" aria-hidden="true">
            <div className="home-2d-priest-figure">
              <PriestPortrait />
            </div>
            <IncenseBurner />
            <QianTong phase="idle" />
          </div>
        )}
      </section>

      {(!lastDrawId || !freeDrawUsedToday || vip) && (
        <section className="panel home-continue" aria-label="Continue">
          {!freeDrawUsedToday ? (
            <p className="hero-note">{t('home.freeAvailable')}</p>
          ) : (
            <p className="hero-note">
              {t('home.freeDone', { countdown })} {t('home.resetNote')}
            </p>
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
              {t('home.dailyTitle')} · {getStick(dailyStickNumber()).titleEn}
            </button>
          ) : null}
        </section>
      )}

      <section className="panel home-steps" aria-labelledby="steps-title">
        <h2 id="steps-title">{t('home.stepsTitle')}</h2>
        <ol className="home-step-cards">
          <li>
            <strong>{t('home.step1')}</strong>
            <span>{t('home.step1Body')}</span>
          </li>
          <li>
            <strong>{t('home.step2')}</strong>
            <span>{t('home.step2Body')}</span>
          </li>
          <li>
            <strong>{t('home.step3')}</strong>
            <span>{t('home.step3Body')}</span>
          </li>
        </ol>
      </section>

      <section className="panel home-library-preview" aria-labelledby="preview-title">
        <h2 id="preview-title">{t('home.previewTitle')}</h2>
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
          <Link to="/library">{t('home.openLibrary')}</Link>
        </p>
      </section>

      <section className="panel home-vip-daily" aria-labelledby="daily-title">
        <h2 id="daily-title">{t('home.dailyTitle')}</h2>
        <p>
          {t('home.dailyBody')}
        </p>
        {!vip ? (
          <p className="center-note">
            <Link to="/pricing">{t('home.seeVip')}</Link>
          </p>
        ) : null}
      </section>

      <section className="panel home-pricing-line" aria-label="Pricing summary">
        <p>
          {t('home.pricingLine')}{' '}
          <Link to="/pricing">{t('home.seePricing')}</Link>
        </p>
      </section>

      <section className="panel home-trust" aria-labelledby="trust-title">
        <h2 id="trust-title">{t('home.trustTitle')}</h2>
        <ul className="home-trust-list">
          <li>{t('home.trust1')}</li>
          <li>{t('home.trust2')}</li>
          <li>{t('home.trust3')}</li>
          <li>
            <Link to="/privacy">{t('home.privacy')}</Link>
          </li>
        </ul>
      </section>

      <section className="panel home-faq" aria-labelledby="home-faq-title">
        <h2 id="home-faq-title">{t('home.faqTitle')}</h2>
        <div className="faq-list home-faq-list">
          {FAQ_ITEMS.slice(0, 5).map((item) => (
            <article key={item.q}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
        <p className="center-note">
          <Link to="/faq">{t('home.moreFaq')}</Link>
        </p>
      </section>

      {guideOpen ? (
        <aside className="home-guide-tip" aria-labelledby="guide-title">
          <div className="home-guide-card">
            <h2 id="guide-title">{t('home.guideTitle')}</h2>
            <ol>
              <li>
                {t('home.guide1')}
              </li>
              <li>
                {t('home.guide2')}
              </li>
              <li>
                {t('home.guide3')}
              </li>
            </ol>
            <button type="button" className="btn btn-primary" onClick={dismissGuide}>
              {t('home.begin')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={dismissGuide}>
              {t('home.skip')}
            </button>
          </div>
        </aside>
      ) : null}

      {/* keep draws reference quiet for returning visitors without cluttering hero */}
      {(() => {
        const visibleDraws = draws.filter((draw) => isDisplayableSavedQuestion(draw.question)).slice(0, 3)
        if (visibleDraws.length === 0) return null
        return (
          <section className="panel saved-draws" aria-labelledby="saved-title">
            <h2 id="saved-title">{t('home.savedTitle')}</h2>
            <p className="home-saved-note">{t('home.savedBrowserNote')}</p>
            <ul className="history-list">
              {visibleDraws.map((draw) => {
                const stick = getStick(draw.stickNumber)
                return (
                  <li key={draw.id}>
                    <Link to={`/result/${draw.id}`}>
                      <span className="level-seal">{stick.level}</span>
                      <span>
                        <strong>
                          Lot {stick.number} · {stick.titleEn}
                        </strong>
                        <em>{draw.question.length > 48 ? draw.question.slice(0, 48) + '…' : draw.question}</em>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            <p className="center-note">
              <Link to="/history">{t('home.openSaved')}</Link>
            </p>
          </section>
        )
      })()}
    </main>
  )
}
