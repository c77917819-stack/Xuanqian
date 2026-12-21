import { Link } from 'react-router-dom'
import { Saying } from './Saying'
import { useLocale } from '../context/Locale'

export function Footer() {
  const { t } = useLocale()
  return (
    <footer className="site-footer">
      <Saying zh="道炁长存" en={t('footer.endure')} />
      <p className="disclaimer">{t('footer.disclaimer')}</p>
      <p className="legal-links">
        <Link to="/library">{t('nav.library')}</Link>
        <Link to="/faq">{t('nav.faq')}</Link>
        <Link to="/terms">{t('footer.terms')}</Link>
        <Link to="/refund">{t('footer.refund')}</Link>
        <Link to="/privacy">{t('footer.privacy')}</Link>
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
