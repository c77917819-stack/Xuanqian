import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Saying, lotBlessing } from '../components/Saying'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { buildFollowUp, buildFollowUpZh, buildReading, buildReadingZh } from '../data/readings'
import { formatUsd, singlePrice } from '../data/pricing'
import { getStick, relatedSticks } from '../data/sticks'
import { playSealStamp } from '../lib/audio'
import { downloadShareCard } from '../lib/shareCard'

export function Result() {
  const { t, locale } = useLocale()
  const { id } = useParams()
  const navigate = useNavigate()
  const { getDraw, unlockDraw, vip, entitlements, reduceMotion, addFollowUp } = useAppState()
  const draw = id ? getDraw(id) : undefined
  const stick = draw ? getStick(draw.stickNumber) : null
  const [stamped, setStamped] = useState(reduceMotion)
  const [followUp, setFollowUp] = useState('')

  useEffect(() => {
    if (!stick) return
    if (reduceMotion) {
      setStamped(true)
      return
    }
    setStamped(false)
    const delay = stick.poem.join('').length * 55 + 360
    const stampTimer = window.setTimeout(() => {
      setStamped(true)
      playSealStamp()
    }, delay)
    return () => window.clearTimeout(stampTimer)
  }, [reduceMotion, stick])

  if (!draw || !stick) {
    return (
      <main className="page">
        <section className="panel">
          <h1>{t('result.missing')}</h1>
          <Link to="/">{t('result.backHall')}</Link>
        </section>
      </main>
    )
  }

  const unlocked = draw.unlocked || vip
  const reading = locale === 'zh' ? buildReadingZh(stick, draw.category, draw.question) : buildReading(stick, draw.category, draw.question)
  const price = formatUsd(singlePrice(entitlements.firstPurchaseUsed))
  let charIndex = 0

  return (
    <main className="page result-page">
      <Seo
        title={`Lot ${stick.number} · ${stick.levelEn} · Xuanqian`}
        description={`Your drawn lot: ${stick.titleEn}. ${stick.poemEn[0]}`}
        path={`/result/${draw.id}`}
        index={false}
      />
      <Ambient />
      <div className="result-layout">
      <article className={`scroll ${stamped ? 'is-stamped' : ''}`}>
        <div className="scroll-rod scroll-rod-top" />
        <div className="scroll-paper">
          <p className="eyebrow">{t('stick.lotNo', { n: stick.number })}</p>
          <div className="fortune-row">
            <span className="level-seal">{stick.level}</span>
            <div>
              <h1>{locale === 'zh' ? stick.level : stick.levelEn}</h1>
              <p>
                {locale === 'zh' ? stick.title : stick.title + ' · ' + stick.titleEn}
              </p>
            </div>
          </div>
          <div className="poem-block" lang="zh-Hant">
            {stick.poem.map((line) => (
              <p key={line} className="poem-zh">
                {line.split('').map((char) => {
                  const index = charIndex
                  charIndex += 1
                  return (
                    <span
                      key={`${line}-${index}`}
                      className="ink-char"
                      style={{ animationDelay: `${index * 55}ms` }}
                    >
                      {char}
                    </span>
                  )
                })}
              </p>
            ))}
          </div>
          <div className="poem-en">
            {stick.poemEn.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <section className="story">
            <h2>{t('result.allusion')}</h2>
            <p>{locale === 'zh' ? stick.storyZh : stick.story}</p>
          </section>
          <div className={`cinnabar-stamp ${stamped ? 'stamp-down' : ''}`} aria-hidden="true">
            靈
          </div>
          {stamped ? <Saying className="stamp-saying" zh="急急如律令" en="Swiftly, as the law commands." /> : null}
        </div>
        <div className="scroll-rod scroll-rod-bottom" />
      </article>

      <section className="panel reading-panel">
        <p className="eyebrow">
          {t('ask.cat.' + draw.category)} · {draw.question}
        </p>
        <h2>{t('result.reading')}</h2>
        <Saying zh="贫道为你解此一籤" en="This humble priest will read this lot for you." />
        {lotBlessing(stick.level) ? (
          <Saying zh={lotBlessing(stick.level)!.zh} en={lotBlessing(stick.level)!.en} />
        ) : null}
        {unlocked ? (
          <div className="reading-body">
            <p>{reading.overview}</p>
            <p>{reading.answer}</p>
            <p>
              <strong>{locale === 'zh' ? '建议：' : 'Counsel.'}</strong> {reading.guidance}
            </p>
            <p>
              <strong>{locale === 'zh' ? '留意：' : 'Caution.'}</strong> {reading.caution}
            </p>
            <p>
              <strong>{locale === 'zh' ? '践行：' : 'Practice.'}</strong> {reading.practice}
            </p>
            <p>
              <strong>{locale === 'zh' ? '时机：' : 'Timing.'}</strong> {reading.timing}
            </p>
            {vip ? (
              <form
                className="follow-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!followUp.trim()) return
                  void addFollowUp(draw.id, followUp.trim(), locale === 'zh' ? buildFollowUpZh(stick, draw.question, followUp) : buildFollowUp(stick, draw.question, followUp))
                  setFollowUp('')
                }}
              >
                <label>
                  {t('result.askAgain')}
                  <textarea
                    value={followUp}
                    onChange={(event) => setFollowUp(event.target.value)}
                    rows={3}
                    maxLength={200}
                  />
                </label>
                <button type="submit" className="btn btn-ghost">
                  {locale === 'zh' ? '收取追问说明' : 'Receive a follow-up note'}
                </button>
              </form>
            ) : null}
            {draw.followUps.map((item) => (
              <blockquote key={item.at}>
                <strong>{item.q}</strong>
                <p>{item.a}</p>
              </blockquote>
            ))}
          </div>
        ) : (
          <div className="paywall">
            <div className="paywall-veil" aria-hidden="true">
              <p>{reading.overview}</p>
              <p>{reading.answer}</p>
              <p>{reading.guidance}</p>
            </div>
            <div className="paywall-scroll">
              <p className="eyebrow">{t('result.sealed')}</p>
              <h3>{t('result.unlockTitle')} {price}</h3>
              {!entitlements.firstPurchaseUsed ? <p>{t('result.firstPriceNote')}</p> : null}
                            <div className="unlock-sticky">
<button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (entitlements.credits > 0 && (await unlockDraw(draw.id))) return
                  navigate(`/checkout?sku=single&draw=${draw.id}`)
                }}
              >
                {entitlements.credits > 0 ? t('result.useCredit') : (t('result.unlockTitle') + ' ' + price)}
              </button>
              <Link to="/pricing">{t('result.seePacks')}</Link>
              </div>
            </div>
          </div>
        )}
      </section>
      </div>
      <section className="panel result-hooks">
        <h2>{t('result.keep')}</h2>
        <div className="action-row">
          <button type="button" className="btn btn-primary" onClick={() => void downloadShareCard(stick, draw.question)}>
            {t('result.saveCard')}
          </button>
          <Link className="btn btn-ghost" to="/ask">
            {t('result.askAgain')}
          </Link>
          <Link className="btn btn-ghost" to={`/library/${stick.number}`}>
            {t('result.viewLot')}
          </Link>
        </div>
        <h3>{t('result.related')}</h3>
        <ul className="related-list">
          {relatedSticks(stick).map((item) => (
            <li key={item.number}>
              <Link to={`/library/${item.number}`}>
                {locale === 'zh' ? `第 ${item.number} 籤 · ${item.title} · ${item.level}` : `Lot ${item.number} · ${item.titleEn} · ${item.level}`}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="center-note">
        <Link to="/ask">{t('result.askAgain')}</Link>
        {' · '}
        <Link to="/library">{t('faq.browseLibrary')}</Link>
        {' · '}
        <Link to="/faq">{t('nav.faq')}</Link>
        {' · '}
        <Link to="/">{t('result.backHall')}</Link>
      </p>
    </main>
  )
}
