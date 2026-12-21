import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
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
import { Pricing } from './pages/Pricing'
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
              <Route path="/ask" element={<Ask />} />
              <Route path="/draw" element={<Draw />} />
              <Route path="/result/:id" element={<Result />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/history" element={<History />} />
              <Route path="/library" element={<Library />} />
              <Route path="/library/:number" element={<StickPage />} />
              <Route path="/faq" element={<Faq />} />
              <Route path="/terms" element={<Legal kind="terms" />} />
              <Route path="/refund" element={<Legal kind="refund" />} />
              <Route path="/privacy" element={<Legal kind="privacy" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AppStateProvider>
    </LocaleProvider>
  )
}
