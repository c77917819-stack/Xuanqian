import { Link } from 'react-router-dom'
import { useLocale } from '../context/Locale'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { STICKS } from '../data/sticks'
import { PAGE_META, siteUrl } from '../seo/site'

export function Library() {
  const { t } = useLocale()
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
          url: `${siteUrl()}/library`,
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">籤庫</p>
        <h1>Fortune stick library</h1>
        <p className="lede">
          Twenty-four original lots. Each stick keeps its number, fortune level, Chinese poem,
          English rendering, and allusion. These texts are literary entertainment, not a verdict on
          fate. <a href="/ask">Ask and draw</a> or <a href="/faq">read the FAQ</a>.
        </p>
        <ol className="library-list">
          {STICKS.map((stick) => (
            <li key={stick.number}>
              <Link to={`/library/${stick.number}`}>
                <span className="level-seal">{stick.level}</span>
                <span>
                  <strong>
                    Lot {stick.number} · {stick.title} · {stick.titleEn}
                  </strong>
                  <em>{stick.levelEn}</em>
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
