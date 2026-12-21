import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authReady } = useAppState()
  const location = useLocation()
  const { t } = useLocale()

  if (!authReady) {
    return (
      <main className="page auth-page">
        <section className="panel auth-panel">
          <p className="lede">{t('auth.checking')}</p>
        </section>
      </main>
    )
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  return <>{children}</>
}
