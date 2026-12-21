import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { registerAccount } from '../lib/api'

export function Register() {
  const { t } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refreshAuth, user, authReady } = useAppState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = params.get('next') || '/'

  if (authReady && user) {
    return <Navigate to={next} replace />
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError(t('auth.passwordMismatch'))
      return
    }
    setBusy(true)
    try {
      await registerAccount(email, password)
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
      <Seo title={t('auth.registerTitle')} description={t('auth.registerLede')} />
      <section className="panel auth-panel">
        <p className="eyebrow">{t('auth.eyebrow')}</p>
        <h1>{t('auth.registerTitle')}</h1>
        <p className="lede">{t('auth.registerLede')}</p>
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
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </label>
          <label>
            {t('auth.confirmPassword')}
            <input
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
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
            {busy ? t('auth.working') : t('auth.registerSubmit')}
          </button>
        </form>
        <p className="auth-switch">
          {t('auth.haveAccount')}{' '}
          <Link to={`/login?next=${encodeURIComponent(next)}`}>{t('auth.loginLink')}</Link>
        </p>
      </section>
    </main>
  )
}
