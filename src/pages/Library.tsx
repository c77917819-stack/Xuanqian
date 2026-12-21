import { Link } from 'react-router-dom'
import { useLocale } from '../context/Locale'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { STICKS } from '../data/sticks'
import { PAGE_META, siteUrl } from '../seo/site'

export function Library() {
  const { t, locale } = useLocale()
  const meta = PAGE_META.library
  return (
    <main className="page library-page">
      <Seo
        {...meta}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: meta.title,
          description: meta.description,
          url: siteUrl() + '/library',
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('library.eyebrow')}</p>
        <h1>{t('library.h1')}</h1>
        <p className="lede">
          {t('library.body')}{' '}
          <Link to="/ask">{t('library.ask')}</Link> · <Link to="/faq">{t('library.faq')}</Link>
        </p>
        <ol className="library-list">
          {STICKS.map((stick) => (
            <li key={stick.number}>
              <Link to={'/library/' + stick.number}>
                <span className="level-seal">{stick.level}</span>
                <span>
                  <strong>
                    {t('library.lot')} {stick.number} ·{' '}
                    {locale === 'zh' ? stick.title : stick.titleEn}
                  </strong>
                  <em>{locale === 'zh' ? stick.level : stick.levelEn}</em>
                  <span lang="zh-Hant">{stick.poem[0]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
