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
        <a href="mailto:c77917819@gmail.com">c77917819@gmail.com</a>
      </p>
      <p className="fine-print footer-renewal">
        VIP subscriptions auto-renew monthly or yearly until cancelled. Cancel before the renewal
        date to avoid the next charge. For cancellation help, contact{' '}
        <a href="mailto:c77917819@gmail.com">c77917819@gmail.com</a>.
      </p>
    </footer>
  )
}
