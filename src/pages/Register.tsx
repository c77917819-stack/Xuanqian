import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { registerAccount, sendRegisterCode } from '../lib/api'

type ApiError = Error & { status?: number; code?: string; retryAfterSec?: number }

const ERROR_KEYS: Record<string, string> = {
  INVALID_EMAIL: 'auth.invalidEmail',
  EMAIL_EXISTS: 'auth.emailExists',
  CODE_COOLDOWN: 'auth.codeCooldown',
  CODE_RATE_LIMITED: 'auth.codeRateLimited',
  CODE_SEND_FAILED: 'auth.codeSendFailed',
  CODE_REQUIRED: 'auth.codeRequired',
  CODE_NOT_REQUESTED: 'auth.codeNotRequested',
  CODE_USED: 'auth.codeUsed',
  CODE_EXPIRED: 'auth.codeExpired',
  CODE_TOO_MANY_ATTEMPTS: 'auth.codeTooManyAttempts',
  CODE_INVALID: 'auth.codeInvalid',
}

export function Register() {
  const { t } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refreshAuth, user, authReady } = useAppState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const next = params.get('next') || '/'

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  if (authReady && user) {
    return <Navigate to={next} replace />
  }

  function describe(err: unknown) {
    const apiError = err as ApiError
    const key = apiError?.code ? ERROR_KEYS[apiError.code] : undefined
    if (key) {
      if (apiError.code === 'CODE_COOLDOWN' && apiError.retryAfterSec) {
        return t(key, { seconds: apiError.retryAfterSec })
      }
      return t(key)
    }
    return err instanceof Error && err.message ? err.message : t('auth.errorGeneric')
  }

  async function onSendCode() {
    setError('')
    setNotice('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('auth.invalidEmail'))
      return
    }
    setSending(true)
    try {
      const result = await sendRegisterCode(email)
      setCooldown(result.resendAfterSec || 60)
      setNotice(
        result.delivery === 'smtp'
          ? t('auth.codeSentMail', { email: email.trim() })
          : t('auth.codeSentLog'),
      )
    } catch (err) {
      const apiError = err as ApiError
      if (apiError?.code === 'CODE_COOLDOWN' && apiError.retryAfterSec) setCooldown(apiError.retryAfterSec)
      setError(describe(err))
    } finally {
      setSending(false)
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError(t('auth.passwordMismatch'))
      return
    }
    if (!code.trim()) {
      setError(t('auth.codeRequired'))
      return
    }
    setBusy(true)
    try {
      await registerAccount(email, password, code.trim())
      await refreshAuth()
      navigate(next, { replace: true })
    } catch (err) {
      setError(describe(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page auth-page">
      <Seo title={t('auth.registerTitle')} description={t('auth.registerLede')} path="/register" index={false} />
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
          <div className="auth-code-field">
            <label htmlFor="register-code">{t('auth.code')}</label>
            <div className="auth-code-row">
              <input
                id="register-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder={t('auth.codePlaceholder')}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
              <button
                type="button"
                className="btn btn-ghost auth-code-send"
                onClick={onSendCode}
                disabled={sending || cooldown > 0 || !email.trim()}
              >
                {sending
                  ? t('auth.working')
                  : cooldown > 0
                    ? t('auth.resendIn', { seconds: cooldown })
                    : notice
                      ? t('auth.resendCode')
                      : t('auth.sendCode')}
              </button>
            </div>
            {notice ? (
              <p className="auth-code-notice" role="status">
                {notice}
              </p>
            ) : null}
          </div>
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
