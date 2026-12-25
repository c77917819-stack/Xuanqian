import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Saying } from '../components/Saying'
import { TempleHall25D } from '../components/TempleHall25D'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { HallLoadProgress } from '../components/HallLoadProgress'
import { loadTempleScene } from '../lib/loadTempleScene'
import { endHallLoad } from '../lib/hallLoadProgress'
import { dailyStickNumber, getStick } from '../data/sticks'
import { formatCountdown, msUntilNextFreeDraw } from '../lib/storage'
import { FAQ_ITEMS, FAQ_ITEMS_ZH, PAGE_META, SITE_NAME, siteUrl } from '../seo/site'

const TempleScene = lazy(() => loadTempleScene().then((module) => ({ default: module.TempleScene })))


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
  const faqItems = locale === 'zh' ? FAQ_ITEMS_ZH : FAQ_ITEMS
  const {
    vip,
    entitlements,
    createDailyDraw,
    lastDrawId,
    freeDrawUsedToday,
    draws,
    user,
    hall3d,
    reduceMotion,
    setHallFailed,
  } = useAppState()
  const origin = siteUrl()
  const needsPricing = !vip && freeDrawUsedToday && entitlements.credits <= 0
  const creditDraw = !vip && freeDrawUsedToday && entitlements.credits > 0
  const [countdown, setCountdown] = useState(() => formatCountdown(msUntilNextFreeDraw()))
  const [sceneReady, setSceneReady] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  // Pause and fade the fixed 3D hall once the content area below the hero has moved up past
  // roughly the middle of the viewport. On phones the content starts inside the first screen,
  // so "content intersects" alone would hide the hero scene.
  useEffect(() => {
    const target = contentRef.current
    if (!target) return
    let raf = 0
    const check = () => {
      raf = 0
      const top = target.getBoundingClientRect().top
      setPastHero(top < window.innerHeight * 0.5)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    const observer =
      typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(schedule, { threshold: [0, 0.5, 1] })
    observer?.observe(target)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer?.disconnect()
    }
  }, [sceneReady])

  useEffect(() => {
    if (!hall3d) {
      setSceneReady(true)
      endHallLoad()
    } else {
      // Entering the 3D hall (also after the initial 2.5D first paint): show loading until its first frame.
      setSceneReady(false)
    }
  }, [hall3d])

  // Leaving the homepage while the 3D hall is still loading: drop the progress bar.
  useEffect(() => () => endHallLoad(), [])

  useEffect(() => {
    document.body.classList.toggle('home-past-hero', pastHero)
    return () => document.body.classList.remove('home-past-hero')
  }, [pastHero])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(msUntilNextFreeDraw()))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const goAsk = () => {
    navigate('/ask')
  }

  return (
    <main
      className={`page home-page ${hall3d ? 'hall-3d' : 'hall-25d'} ${sceneReady ? 'scene-ready' : 'scene-loading'} ${
        pastHero ? 'past-hero' : ''
      }`}
    >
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
            mainEntity: faqItems.slice(0, 5).map((item) => ({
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
              paused={pastHero}
            />
          </Suspense>
          {!sceneReady ? <HallLoadProgress placement="home" /> : null}
        </>
      ) : (
        <TempleHall25D variant="home" phase="idle" />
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
            <Link className="home-secondary-link" to="/library">
              {t('home.ctaSecondary')}
            </Link>
          </div>
          <p className="home-trust-line">{t('home.trustLine')}</p>
          <p className="home-entertainment">{t('home.entertainment')}</p>
        </div>

        {hall3d ? (
          <div className="home-scene-spacer" aria-hidden="true" />
        ) : (
          <div className="home-scene-spacer home-25d-spacer" aria-hidden="true" />
        )}
      </section>

      <div className="home-content" ref={contentRef}>
      <div className="home-content-inner">
      <section className="home-hall-guide" aria-labelledby="home-hall-title">
        <h2 id="home-hall-title">{t('home.hallTitle')}</h2>
        <p className="home-hall-lead">{t('home.hallLead')}</p>
        <ol className="home-feature-entries">
          <li>
            <span className="home-step-num" aria-hidden="true">{locale === 'zh' ? '一' : '1'}</span>
            <div>
              <h3>{t('home.featAskTitle')}</h3>
              <p>{t('home.featAskBody')}</p>
              <Link to="/ask">{t('home.featAskCta')}</Link>
            </div>
          </li>
          <li>
            <span className="home-step-num" aria-hidden="true">{locale === 'zh' ? '二' : '2'}</span>
            <div>
              <h3>{t('home.featLibTitle')}</h3>
              <p>{t('home.featLibBody')}</p>
              <Link to="/library">{t('home.featLibCta')}</Link>
            </div>
          </li>
          <li>
            <span className="home-step-num" aria-hidden="true">{locale === 'zh' ? '三' : '3'}</span>
            <div>
              <h3>{t('home.featLoginTitle')}</h3>
              <p>{t('home.featLoginBody')}</p>
              {user ? (
                <Link to="/history">{t('home.featHistoryCta')}</Link>
              ) : (
                <Link to="/login">{t('home.featLoginCta')}</Link>
              )}
            </div>
          </li>
        </ol>
      </section>
      <section className="home-section home-continue" aria-label="Continue">
          {lastDrawId ? (
            <p className="home-continue-last">
              <Link className="home-quiet-link" to={'/result/' + lastDrawId}>
                {t('home.continueLast')}
              </Link>
            </p>
          ) : null}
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
              className="home-quiet-link home-daily-btn"
              onClick={() => {
                void (async () => {
                  const draw = await createDailyDraw()
                  if (draw) navigate('/result/' + draw.id)
                })()
              }}
            >
              {t('home.dailyTitle')} ·{' '}
              {locale === 'zh' ? getStick(dailyStickNumber()).title : getStick(dailyStickNumber()).titleEn}
            </button>
          ) : null}
      </section>

      </div>
      </div>

      {/* keep draws reference quiet for returning visitors without cluttering hero */}
      {(() => {
        const visibleDraws = draws.filter((draw) => isDisplayableSavedQuestion(draw.question)).slice(0, 3)
        if (visibleDraws.length === 0) return null
        return (
          <section className="home-section saved-draws" aria-labelledby="saved-title">
            <h2 id="saved-title">{t('home.savedTitle')}</h2>
            <p className="home-saved-note">{t('home.savedBrowserNote')}</p>
            <ul className="history-list">
              {visibleDraws.map((draw) => {
                const stick = getStick(draw.stickNumber)
                return (
                  <li key={draw.id}>
                    <Link to={`/result/${draw.id}`}>
                      <span className="home-lot-level">{locale === 'zh' ? stick.level : stick.levelEn}</span>
                      <span>
                        <strong>
                          {locale === 'zh'
                            ? '第' + stick.number + '籤 · ' + stick.title
                            : 'Lot ' + stick.number + ' · ' + stick.titleEn}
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
