import { Link, useParams } from 'react-router-dom'
import { useLocale } from '../context/Locale'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { getStick, STICKS } from '../data/sticks'
import { siteUrl } from '../seo/site'

export function StickPage() {
  const { t, locale } = useLocale()
  const { number } = useParams()
  const stickNumber = Number(number)
  const stick = STICKS.find((item) => item.number === stickNumber)

  if (!stick) {
    return (
      <main className="page">
        <Seo title={locale === 'zh' ? `${t('stick.missing')} · 玄籤道觀` : `${t('stick.missing')} · Xuanqian`} description={t('stick.missing')} path="/library" index={false} />
        <Ambient />
        <section className="panel not-found-panel">
          <h1>{t('stick.missing')}</h1>
          <Link to="/library">{t('stick.missingBack')}</Link>
        </section>
      </main>
    )
  }

  const title = `Lot ${stick.number} · ${stick.titleEn} · Xuanqian`
  const description = `${stick.level} ${stick.levelEn}. ${stick.poemEn[0]} ${stick.essence}.`
  const path = `/library/${stick.number}`
  const nearby = getStick(stick.number === STICKS.length ? 1 : stick.number + 1)

  return (
    <main className="page stick-page">
      <Seo
        title={title}
        description={description}
        path={path}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CreativeWork',
          name: title,
          description,
          url: `${siteUrl()}${path}`,
          inLanguage: ['en', 'zh-Hant'],
          about: stick.essence,
        }}
      />
      <Ambient />
      <article className="scroll is-stamped">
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
                {line}
              </p>
            ))}
          </div>
          <div className="poem-en">
            {stick.poemEn.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <section className="story">
            <h2>{t('stick.allusion')}</h2>
            <p>{locale === 'zh' ? stick.storyZh : stick.story}</p>
            <p>
              <strong>{t('stick.image')}</strong> {locale === 'zh' ? stick.essenceZh : stick.essence}{locale === 'zh' ? '。' : '.'}
            </p>
          </section>
          <div className="cinnabar-stamp stamp-down" aria-hidden="true">
            靈
          </div>
        </div>
        <div className="scroll-rod scroll-rod-bottom" />
      </article>
      <p className="center-note">
        <Link to="/library">{t('stick.allLots')}</Link>
        {' · '}
        <Link to={`/library/${nearby.number}`}>{t('stick.nextLot')}</Link>
        {' · '}
        <Link to="/ask">{t('stick.askDraw')}</Link>
      </p>
    </main>
  )
}
