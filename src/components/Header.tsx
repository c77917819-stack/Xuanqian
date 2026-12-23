import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { unlockAudio } from '../lib/audio'
import { usePriestGender, type PriestGender } from '../lib/priestGender'
import { FaceUpload } from './FaceUpload'
import { loadPriestFace, savePriestFace, subscribePriestFace } from '../lib/faceLikeness'
import { webglAvailable } from '../lib/hall'

export function Header() {
  const {
    muted,
    reduceMotion,
    hall3d,
    setMutedPref,
    setReduceMotionPref,
    setHallPref,
    vip,
    entitlements,
    user,
    signOut,
  } = useAppState()
  const { locale, setLocale, t } = useLocale()
  const [priestGender, setPriestGender] = usePriestGender()
  const [open, setOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [hasFace, setHasFace] = useState(() => Boolean(loadPriestFace()))
  const settingsRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const canUse3d = webglAvailable()

  useEffect(() => subscribePriestFace((face) => setHasFace(Boolean(face))), [])

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node
      if (settingsRef.current && !settingsRef.current.contains(target)) setSettingsOpen(false)
      if (headerRef.current && !headerRef.current.contains(target)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSettingsOpen(false)
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const closeAll = () => {
    setOpen(false)
    setSettingsOpen(false)
  }

  const langSwitch = (
    <div className="lang-switch" role="group" aria-label="Language">
      <button type="button" className={locale === 'en' ? 'is-active' : undefined} onClick={() => setLocale('en')}>
        {t('lang.en')}
      </button>
      <button type="button" className={locale === 'zh' ? 'is-active' : undefined} onClick={() => setLocale('zh')}>
        {t('lang.zh')}
      </button>
    </div>
  )

  const settingsControls = (
    <>
      <button
        type="button"
        role="menuitem"
        className="settings-item"
        onClick={() => {
          void unlockAudio()
          setMutedPref(!muted)
        }}
        aria-pressed={muted}
      >
        {muted ? t('settings.soundOff') : t('settings.soundOn')}
      </button>
      <button
        type="button"
        role="menuitem"
        className="settings-item"
        onClick={() => setReduceMotionPref(!reduceMotion)}
        aria-pressed={reduceMotion}
      >
        {reduceMotion ? t('settings.motionReduced') : t('settings.motionFull')}
      </button>
      {canUse3d || hall3d ? (
        <button
          type="button"
          role="menuitem"
          className="settings-item"
          onClick={() => setHallPref(hall3d ? '2d' : '3d')}
          aria-pressed={hall3d}
        >
          {hall3d ? t('settings.view3d') : t('settings.view2d')}
        </button>
      ) : null}
      <div className="settings-gender" role="group" aria-label={t('settings.taoist')}>
        <span className="settings-gender-label">{t('settings.taoist')}</span>
        <div className="settings-gender-options">
          {(['male', 'female'] as PriestGender[]).map((value) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={priestGender === value}
              className={priestGender === value ? 'settings-item is-active' : 'settings-item'}
              onClick={() => setPriestGender(value)}
            >
              {value === 'male' ? t('priest.male') : t('priest.female')}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-face">
        <span className="settings-gender-label">{t('settings.face')}</span>
        <FaceUpload compact />
        <button
          type="button"
          role="menuitem"
          className="settings-item"
          disabled={!hasFace}
          onClick={() => savePriestFace(null)}
        >
          {t('settings.restoreTaoist')}
        </button>
      </div>
    </>
  )

  return (
    <header className="site-header" ref={headerRef}>
      <NavLink to="/" className="brand" onClick={closeAll}>
        <span className="brand-seal" aria-hidden="true">
          籤
        </span>
        <span>
          <strong>Xuanqian</strong>
          <em>玄籤道觀</em>
        </span>
      </NavLink>
      <div className="header-right">
        {vip ? <span className="vip-pill">VIP</span> : null}
        {!vip && entitlements.credits > 0 ? (
          <span className="credit-pill">{entitlements.credits} {t('credits')}</span>
        ) : null}
        <div className="header-settings" ref={settingsRef}>
          <button
            type="button"
            className="icon-btn settings-toggle"
            aria-expanded={settingsOpen}
            aria-haspopup="true"
            aria-controls="header-settings-menu"
            title={t('nav.settings')}
            aria-label={t('nav.settings')}
            onClick={() => {
              setSettingsOpen((value) => !value)
              setOpen(false)
            }}
          >
            <span aria-hidden="true">⚙</span>
          </button>
          {settingsOpen ? (
            <div id="header-settings-menu" className="settings-menu" role="menu">
              {settingsControls}
              <div className="settings-lang">
                <span className="settings-gender-label">{t('nav.language')}</span>
                {langSwitch}
              </div>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => {
            setOpen((value) => !value)
            setSettingsOpen(false)
          }}
        >
          {open ? t('nav.close') : t('nav.menu')}
        </button>
      </div>
      <nav id="site-nav" className={`site-nav ${open ? 'is-open' : ''}`} aria-label={t('nav.menu')}>
        <NavLink to="/library" onClick={closeAll}>
          {t('nav.library')}
        </NavLink>
        <NavLink to="/pricing" onClick={closeAll}>
          {t('nav.pricing')}
        </NavLink>
        <NavLink to="/history" onClick={closeAll}>
          {t('nav.history')}
        </NavLink>
        <NavLink to="/faq" onClick={closeAll}>
          {t('nav.faq')}
        </NavLink>
        {user ? (
          <button
            type="button"
            className="nav-text-btn"
            onClick={() => {
              closeAll()
              void signOut()
            }}
          >
            {t('auth.logout')}
          </button>
        ) : (
          <NavLink to="/login" onClick={closeAll}>
            {t('auth.loginLink')}
          </NavLink>
        )}
        {/* Phones: the settings icon lives inside the menu, so the top bar stays Logo + Menu. */}
        <div className="menu-settings">
          <span className="settings-gender-label">{t('nav.settings')}</span>
          {settingsControls}
          <div className="settings-lang">
            <span className="settings-gender-label">{t('nav.language')}</span>
            {langSwitch}
          </div>
        </div>
      </nav>
    </header>
  )
}
