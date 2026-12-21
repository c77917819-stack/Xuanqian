import { Link } from 'react-router-dom'
import { Saying } from './Saying'

export function Footer() {
  return (
    <footer className="site-footer">
      <Saying zh="道炁长存" en="May the Dao’s spirit endure." />
      <p className="disclaimer">
        For entertainment purposes only. Xuanqian is not medical, legal, financial, or
        psychological advice. Readings are original literary lots in the manner of Taoist temple
        抽籤, not a prediction of fate and not an official temple service.
      </p>
      <p className="legal-links">
        <Link to="/library">Library</Link>
        <Link to="/faq">FAQ</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/refund">Refund policy</Link>
        <Link to="/privacy">Privacy policy</Link>
        <a href="mailto:oracle@example.com">oracle@example.com</a>
      </p>
      <p className="fine-print">
        VIP subscriptions auto-renew monthly or yearly until cancelled. Cancel before the renewal
        date to avoid the next charge. Contact the placeholder email above for cancellation help
        until live PayPal billing is connected.
      </p>
    </footer>
  )
}
