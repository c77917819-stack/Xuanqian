import { Link } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { PAGE_META } from '../seo/site'
import { getStick } from '../data/sticks'

export function History() {
  const { t } = useLocale()
  const { draws, vip } = useAppState()

  return (
    <main className="page history-page">
      <Seo {...PAGE_META.history} />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('history.device')}</p>
        <h1>{t('history.title')}</h1>
        <p className="lede">{t('history.lede')}</p>
        {!vip ? (
          <div className="notice">
            {t('history.vipNotice')}
            <Link className="btn btn-primary" to="/pricing">
              {t('history.viewVip')}
            </Link>
          </div>
        ) : null}
        {draws.length === 0 ? (
          <div className="notice">
            {t('history.emptyBody')}
            <Link className="btn btn-primary" to="/ask">
              {t('history.emptyAsk')}
            </Link>
          </div>
        ) : (
          <ul className="history-list">
            {draws.map((draw) => {
              const stick = getStick(draw.stickNumber)
              return (
                <li key={draw.id}>
                  <Link to={'/result/' + draw.id}>
                    <span className="level-seal">{stick.level}</span>
                    <span>
                      <strong>
                        {t('library.lot')} {stick.number} · {stick.titleEn}
                      </strong>
                      <em>
                        {t('ask.cat.' + draw.category)} · {new Date(draw.at).toLocaleString()}
                      </em>
                      <span>{draw.question}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
