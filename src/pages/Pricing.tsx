import { Link } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { PACKS, VIP_PLANS, formatUsd, singlePrice } from '../data/pricing'
import { PAGE_META, siteUrl } from '../seo/site'

export function Pricing() {
  const { t } = useLocale()
  const { entitlements, vip, config } = useAppState()
  const single = formatUsd(singlePrice(entitlements.firstPurchaseUsed))

  return (
    <main className="page pricing-page">
      <Seo
        {...PAGE_META.pricing}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: 'Xuanqian personalized reading',
          description: PAGE_META.pricing.description,
          brand: { '@type': 'Brand', name: 'Xuanqian' },
          offers: [
            { '@type': 'Offer', name: 'Single reading, first time', price: '1.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
            { '@type': 'Offer', name: 'Single reading', price: '2.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
            { '@type': 'Offer', name: 'Five readings', price: '9.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
            { '@type': 'Offer', name: 'Fifteen readings', price: '24.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
            { '@type': 'Offer', name: 'VIP monthly', price: '9.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
            { '@type': 'Offer', name: 'VIP yearly', price: '59.99', priceCurrency: 'USD', url: siteUrl() + '/pricing' },
          ],
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('pricing.eyebrow')}</p>
        <h1>{t('pricing.title')}</h1>
        <p className="lede">{config.demoMode ? t('pricing.ledeDemo') : config.paymentsEnabled || config.clientId ? t('pricing.ledeLive') : t('pricing.ledeUnavailable')}</p>
        <div className="price-grid">
          <article className="price-card">
            <h2>{t('pricing.free')}</h2>
            <p className="price">$0</p>
            <p>{t('pricing.freeBlurb')}</p>
            <Link className="btn btn-ghost" to="/ask">
              {t('pricing.freeCta')}
            </Link>
          </article>
          <article className="price-card featured">
            <h2>{t('pricing.single')}</h2>
            <p className="price">{single}</p>
            <p>
              {entitlements.firstPurchaseUsed
                ? t('pricing.singleRegular')
                : t('pricing.singleFirst')}
            </p>
            <Link className="btn btn-primary" to="/checkout?sku=single">
              {t('pricing.unlock')}
            </Link>
          </article>
          {PACKS.map((pack) => (
            <article className="price-card" key={pack.sku}>
              <h2>{t('pricing.' + pack.sku + '.name')}</h2>
              <p className="price">{pack.price}</p>
              <p>{t('pricing.' + pack.sku + '.blurb')}</p>
              <ul>
                <li>{t('pricing.' + pack.sku + '.f1')}</li>
                <li>{t('pricing.' + pack.sku + '.f2')}</li>
                <li>{t('pricing.' + pack.sku + '.f3')}</li>
              </ul>
              <Link className="btn btn-ghost" to={'/checkout?sku=' + pack.sku}>
                {t('pricing.choosePack')}
              </Link>
            </article>
          ))}
          {VIP_PLANS.map((plan) => (
            <article className="price-card vip-card" key={plan.sku}>
              <h2>{t('pricing.' + plan.sku + '.name')}</h2>
              <p className="price">
                {plan.price} <span>{t('pricing.' + plan.sku + '.cadence')}</span>
              </p>
              <p>{t('pricing.' + plan.sku + '.blurb')}</p>
              <ul>
                <li>{t('pricing.vip.f1')}</li>
                <li>{t('pricing.vip.f2')}</li>
                <li>{t('pricing.vip.f3')}</li>
                <li>{t('pricing.vip.f4')}</li>
                <li>{t('pricing.vip.f5')}</li>
              </ul>
              <Link className="btn btn-primary" to={'/checkout?sku=' + plan.sku}>
                {vip ? t('pricing.extendVip') : t('pricing.beginVip')}
              </Link>
            </article>
          ))}
        </div>
        <p className="fine-print">{t('pricing.finePrint')}</p>
      </section>
    </main>
  )
}
