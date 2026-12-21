import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { FAQ_ITEMS, PAGE_META, siteUrl } from '../seo/site'

export function Faq() {
  const meta = PAGE_META.faq
  return (
    <main className="page faq-page">
      <Seo
        {...meta}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          url: `${siteUrl()}/faq`,
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">問答</p>
        <h1>Questions before the incense</h1>
        <p className="lede">
          The path is simple: ask, shake, read the poem, then decide whether to unlock a personal
          reading. <a href="/library">Browse the library</a> or <a href="/pricing">see pricing</a>.
        </p>
        <div className="faq-list">
          {FAQ_ITEMS.map((item) => (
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
