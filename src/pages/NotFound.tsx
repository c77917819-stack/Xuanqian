import { Link } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { useLocale } from '../context/Locale'

export function NotFound() {
  const { t } = useLocale()
  return (
    <main className="page">
      <Seo
        title={t('notFound.title')}
        description={t('notFound.body')}
        path="/404"
        index={false}
      />
      <Ambient />
      <section className="panel not-found-panel">
        <p className="eyebrow">{t('notFound.eyebrow')}</p>
        <h1>{t('notFound.heading')}</h1>
        <p className="lede">{t('notFound.body')}</p>
        <div className="not-found-actions">
          <Link className="btn btn-primary" to="/">
            {t('notFound.home')}
          </Link>
          <Link className="btn" to="/library">
            {t('notFound.library')}
          </Link>
        </div>
      </section>
    </main>
  )
}
