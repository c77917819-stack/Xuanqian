import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { RequireAuth } from './components/RequireAuth'
import { AppStateProvider } from './context/AppState'
import { LocaleProvider } from './context/Locale'
import { Ask } from './pages/Ask'
import { Checkout } from './pages/Checkout'
import { Draw } from './pages/Draw'
import { Faq } from './pages/Faq'
import { History } from './pages/History'
import { Home } from './pages/Home'
import { Legal } from './pages/Legal'
import { Library } from './pages/Library'
import { Login } from './pages/Login'
import { NotFound } from './pages/NotFound'
import { Pricing } from './pages/Pricing'
import { Register } from './pages/Register'
import { Result } from './pages/Result'
import { StickPage } from './pages/StickPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <LocaleProvider>
    <AppStateProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="app-shell">
          <div id="ambient-root" />
          <div id="temple-root" />
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <Header />
          <div id="main">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/ask" element={<RequireAuth><Ask /></RequireAuth>} />
              <Route path="/draw" element={<RequireAuth><Draw /></RequireAuth>} />
              <Route path="/result/:id" element={<RequireAuth><Result /></RequireAuth>} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
              <Route path="/history" element={<RequireAuth><History /></RequireAuth>} />
              <Route path="/library" element={<Library />} />
              <Route path="/library/:number" element={<StickPage />} />
              <Route path="/faq" element={<Faq />} />
              <Route path="/terms" element={<Legal kind="terms" />} />
              <Route path="/refund" element={<Legal kind="refund" />} />
              <Route path="/privacy" element={<Legal kind="privacy" />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AppStateProvider>
    </LocaleProvider>
  )
}
