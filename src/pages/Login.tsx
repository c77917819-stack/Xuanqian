import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { loginAccount } from '../lib/api'

export function Login() {
  const { t } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refreshAuth, user, authReady } = useAppState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = params.get('next') || '/'

  if (authReady && user) {
    return <Navigate to={next} replace />
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await loginAccount(email, password)
      await refreshAuth()
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.errorGeneric'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page auth-page">
      <Seo title={t('auth.loginTitle')} description={t('auth.loginLede')} />
      <section className="panel auth-panel">
        <p className="eyebrow">{t('auth.eyebrow')}</p>
        <h1>{t('auth.loginTitle')}</h1>
        <p className="lede">{t('auth.loginLede')}</p>
        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            {t('auth.email')}
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            {t('auth.password')}
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </label>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t('auth.working') : t('auth.loginSubmit')}
          </button>
        </form>
        <p className="auth-switch">
          {t('auth.needAccount')}{' '}
          <Link to={`/register?next=${encodeURIComponent(next)}`}>{t('auth.registerLink')}</Link>
        </p>
      </section>
    </main>
  )
}
