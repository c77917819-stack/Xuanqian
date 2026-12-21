import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ambient, IncenseBurner } from '../components/Ambient'
import { QianTong } from '../components/QianTong'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { CATEGORIES } from '../data/readings'
import { dailyStickNumber, getStick } from '../data/sticks'
import { unlockAudio } from '../lib/audio'
import { drawStreak, formatCountdown, msUntilNextFreeDraw } from '../lib/storage'
import { PAGE_META, SITE_NAME, siteUrl } from '../seo/site'

const TempleScene = lazy(() =>
  import('../components/TempleScene').then((module) => ({ default: module.TempleScene })),
)

export function Home() {
  const navigate = useNavigate()
  const { vip, createDailyDraw, lastDrawId, freeDrawUsedToday, draws, setPendingAsk, hall3d, reduceMotion, setHallFailed } =
    useAppState()
  const origin = siteUrl()
  const [countdown, setCountdown] = useState(() => formatCountdown(msUntilNextFreeDraw()))
  const streak = drawStreak(draws)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(msUntilNextFreeDraw()))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main className={`page home-page ${hall3d ? 'hall-3d' : ''}`}>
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
        ]}
      />
      {hall3d ? (
        <Suspense fallback={null}>
          <TempleScene
            variant="home"
            reduceMotion={reduceMotion}
            onFail={() => setHallFailed(true)}
            onCylinder={() => {
              void unlockAudio()
              navigate('/ask')
            }}
          />
        </Suspense>
      ) : (
        <Ambient intense />
      )}
      <section className="hero hall">
        <div className="hall-copy">
          <p className="eyebrow">玄籤道觀 · 呂祖靈籤意 · a quiet question</p>
          <Saying zh="道友吉祥" en="Blessings, friend." />
          <h1>
            Ask the bamboo.
            <span>Draw one stick.</span>
          </h1>
          <p className="lede">
            Enter the dark hall, offer one question, and shake the 籤筒. One numbered stick answers
            with an original 籤詩, an English rendering, and a fortune level.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void unlockAudio()
              navigate('/ask')
            }}
          >
            Ask & Draw
          </button>
          <div className="hook-row">
            <p className="hero-note">
              {freeDrawUsedToday
                ? `Today’s free draw is complete. Next free draw in ${countdown}.`
                : 'One free draw today: poem and fortune level. The personalized reading is optional.'}
            </p>
            <p className="hero-note">Draw streak: {streak} day{streak === 1 ? '' : 's'}.</p>
          </div>
          <div className="category-shortcuts" aria-label="Draw by category">
            {CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="category-chip"
                onClick={() => {
                  setPendingAsk(null)
                  navigate(`/ask?category=${item.id}`)
                }}
              >
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </button>
            ))}
          </div>
          {lastDrawId ? (
            <Link className="text-link" to={`/result/${lastDrawId}`}>
              Return to the last scroll
            </Link>
          ) : null}
          {vip ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                const draw = createDailyDraw()
                if (draw) navigate(`/result/${draw.id}`)
              }}
            >
              Draw today’s VIP stick · {getStick(dailyStickNumber()).title}
            </button>
          ) : null}
        </div>
        {hall3d ? (
          <p className="hall-scene-note">The 籤筒 stands in the hall. Tap it, or use Ask & Draw.</p>
        ) : (
          <div className="hero-altar hall-altar">
            <IncenseBurner />
            <QianTong phase="idle" />
            <IncenseBurner />
          </div>
        )}
        <aside className="ritual-grid hall-rite" aria-labelledby="rite-title">
          <h2 id="rite-title">The rite</h2>
          <ol>
            <li>
              <strong>問事</strong>
              <span>Write one question and choose love, career, wealth, health, or study.</span>
            </li>
            <li>
              <strong>搖籤</strong>
              <span>On a phone, shake to draw. On a computer, click or press and hold the cylinder.</span>
            </li>
            <li>
              <strong>出籤</strong>
              <span>One stick leaps free. The scroll unrolls, the poem appears, and the seal stamps.</span>
            </li>
            <li>
              <strong>解籤</strong>
              <span>Read the allusion freely. Unlock the personalized reading only if you want it.</span>
            </li>
          </ol>
          <p className="center-note">
            <Link to="/library">Browse the fortune-stick library</Link>
            {' · '}
            <Link to="/faq">Read the FAQ</Link>
            {' · '}
            <Link to="/pricing">See pricing</Link>
          </p>
        </aside>
      </section>
      {draws.length > 0 ? (
        <section className="saved-draws" aria-labelledby="saved-title">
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
