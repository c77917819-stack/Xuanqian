import { Link } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { PAGE_META } from '../seo/site'
import { categoryLabel } from '../data/readings'
import { getStick } from '../data/sticks'

export function History() {
  const { draws, vip } = useAppState()

  return (
    <main className="page history-page">
      <Seo {...PAGE_META.history} />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">This device</p>
        <h1>Saved draws</h1>
        <p className="lede">
          Draws stay on this device. VIP adds daily sticks and follow-up notes. Nothing here is a
          prediction of fate.
        </p>
        {!vip ? (
          <div className="notice">
            You can reopen any saved scroll. VIP adds daily fortune sticks and follow-up questions.
            <Link className="btn btn-primary" to="/pricing">
              View VIP
            </Link>
          </div>
        ) : null}
        {draws.length === 0 ? (
          <div className="notice">
            No sticks have been drawn on this device yet.
            <Link className="btn btn-primary" to="/ask">
              Ask and draw
            </Link>
          </div>
        ) : (
          <ul className="history-list">
            {draws.map((draw) => {
              const stick = getStick(draw.stickNumber)
              return (
                <li key={draw.id}>
                  <Link to={`/result/${draw.id}`}>
                    <span className="level-seal">{stick.level}</span>
                    <span>
                      <strong>
                        Lot {stick.number} · {stick.titleEn}
                      </strong>
                      <em>
                        {categoryLabel(draw.category)} · {new Date(draw.at).toLocaleString()}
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
