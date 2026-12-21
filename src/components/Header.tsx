import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAppState } from '../context/AppState'
import { unlockAudio } from '../lib/audio'

export function Header() {
  const { muted, reduceMotion, hall3d, setMutedPref, setReduceMotionPref, setHallPref, vip, entitlements } =
    useAppState()
  const [open, setOpen] = useState(false)

  return (
    <header className="site-header">
      <NavLink to="/" className="brand" onClick={() => setOpen(false)}>
        <span className="brand-seal" aria-hidden="true">
          籤
        </span>
        <span>
          <strong>Xuanqian</strong>
          <em>玄籤道觀</em>
        </span>
      </NavLink>
      <button
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <nav id="site-nav" className={`site-nav ${open ? 'is-open' : ''}`}>
        <NavLink to="/library" onClick={() => setOpen(false)}>
          Library
        </NavLink>
        <NavLink to="/pricing" onClick={() => setOpen(false)}>
          Pricing
        </NavLink>
        <NavLink to="/faq" onClick={() => setOpen(false)}>
          FAQ
        </NavLink>
        <NavLink to="/history" onClick={() => setOpen(false)}>
          Saved draws
        </NavLink>
      </nav>
      <div className="header-tools">
        {vip ? <span className="vip-pill">VIP</span> : null}
        {!vip && entitlements.credits > 0 ? (
          <span className="credit-pill">{entitlements.credits} credits</span>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            void unlockAudio()
            setMutedPref(!muted)
          }}
          aria-pressed={muted}
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setReduceMotionPref(!reduceMotion)}
          aria-pressed={reduceMotion}
        >
          {reduceMotion ? 'Allow motion' : 'Reduce motion'}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setHallPref(hall3d ? '2d' : '3d')}
          aria-pressed={hall3d}
          disabled={reduceMotion}
        >
          {hall3d ? '2D hall' : '3D hall'}
        </button>
      </div>
    </header>
  )
}
