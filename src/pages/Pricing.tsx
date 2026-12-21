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
            { '@type': 'Offer', name: 'Single reading, first time', price: '1.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
            { '@type': 'Offer', name: 'Single reading', price: '2.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
            { '@type': 'Offer', name: 'Five readings', price: '9.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
            { '@type': 'Offer', name: 'Fifteen readings', price: '24.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
            { '@type': 'Offer', name: 'VIP monthly', price: '9.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
            { '@type': 'Offer', name: 'VIP yearly', price: '59.99', priceCurrency: 'USD', url: `${siteUrl()}/pricing` },
          ],
        }}
      />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">Offerings</p>
        <h1>{t('pricing.title')}</h1>
        <p className="lede">
          The poem is free once a day. The personalized reading is a paid scroll. Checkout is{' '}
          {config.demoMode ? 'in demo mode until PayPal is configured' : 'handled by PayPal'}.
        </p>
        <div className="price-grid">
          <article className="price-card">
            <h2>Free</h2>
            <p className="price">$0</p>
            <p>1 draw per day, poem and fortune level only.</p>
            <Link className="btn btn-ghost" to="/ask">
              Draw today’s free lot
            </Link>
          </article>
          <article className="price-card featured">
            <h2>Single reading</h2>
            <p className="price">{single}</p>
            <p>
              {entitlements.firstPurchaseUsed
                ? 'Regular price $2.99.'
                : 'First time $1.99, then $2.99.'}
            </p>
            <Link className="btn btn-primary" to="/checkout?sku=single">
              Unlock a reading
            </Link>
          </article>
          {PACKS.map((pack) => (
            <article className="price-card" key={pack.sku}>
              <h2>{pack.name}</h2>
              <p className="price">{pack.price}</p>
              <p>{pack.blurb}</p>
              <ul>
                {pack.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link className="btn btn-ghost" to={`/checkout?sku=${pack.sku}`}>
                Choose pack
              </Link>
            </article>
          ))}
          {VIP_PLANS.map((plan) => (
            <article className="price-card vip-card" key={plan.sku}>
              <h2>{plan.name}</h2>
              <p className="price">
                {plan.price} <span>{plan.cadence}</span>
              </p>
              <p>{plan.blurb}</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link className="btn btn-primary" to={`/checkout?sku=${plan.sku}`}>
                {vip ? 'Extend VIP' : 'Begin VIP'}
              </Link>
            </article>
          ))}
        </div>
        <p className="fine-print">
          VIP auto-renews until cancelled. For entertainment purposes only. Not medical, legal, or
          financial advice.
        </p>
      </section>
    </main>
  )
}
