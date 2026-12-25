import { Link } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { useLocale } from '../context/Locale'
import { PAGE_META, siteUrl } from '../seo/site'

const FAQ_KEYS = [1, 2, 3, 4, 5] as const

export function Faq() {
  const { t, locale } = useLocale()
  const meta = PAGE_META.faq
  const items = FAQ_KEYS.map((n) => ({
    q: t('faq.q' + n),
    a: t('faq.a' + n),
  }))
  return (
    <main className="page faq-page">
      <Seo
        {...meta}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          url: siteUrl() + '/faq',
          mainEntity: items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('faq.eyebrow')}</p>
        <h1>{t('faq.h1')}</h1>
        <p className="lede">
          {t('faq.body')}{' '}
          <Link to="/library">{t('faq.browseLibrary')}</Link> {locale === 'zh' ? '或' : 'or'}{' '}
          <Link to="/pricing">{t('faq.seePricing')}</Link>{locale === 'zh' ? '。' : '.'}
        </p>
        <div className="faq-list">
          {items.map((item) => (
            <article key={item.q}>
              <h2>{item.q}</h2>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
