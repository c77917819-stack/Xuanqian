import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Ambient } from '../components/Ambient'
import { Saying } from '../components/Saying'
import { Seo } from '../components/Seo'
import { useAppState } from '../context/AppState'
import { useLocale } from '../context/Locale'
import { PAGE_META } from '../seo/site'
import { formatUsd, singlePrice } from '../data/pricing'
import {
  capturePayPalOrder,
  createPayPalOrder,
  createPayPalSubscription,
  demoCheckout,
} from '../lib/api'
import type { Sku } from '../types'

const SKUS: Sku[] = ['single', 'pack5', 'pack15', 'vip_month', 'vip_year']

declare global {
  interface Window {
    paypal?: {
      Buttons: (options: Record<string, unknown>) => { render: (selector: string) => Promise<void> }
    }
  }
}

export function Checkout() {
  const { t } = useLocale()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { config, entitlements, completeCheckout, lastDrawId } = useAppState()
  const sku = (SKUS.includes(params.get('sku') as Sku) ? params.get('sku') : 'single') as Sku
  const drawId = params.get('draw') ?? lastDrawId
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const amount = useMemo(() => {
    if (sku === 'single') return formatUsd(singlePrice(entitlements.firstPurchaseUsed))
    if (sku === 'pack5') return '$9.99'
    if (sku === 'pack15') return '$24.99'
    if (sku === 'vip_month') return '$9.99'
    return '$59.99'
  }, [entitlements.firstPurchaseUsed, sku])

  const finish = async (creditsAdded: number, vipDays: number) => {
    await completeCheckout(sku, creditsAdded, vipDays, drawId)
    if (vipDays > 0) {
      setStatus('vip')
      return
    }
    setStatus('done')
    window.setTimeout(() => {
      navigate(drawId ? `/result/${drawId}` : '/pricing')
    }, 700)
  }

  useEffect(() => {
    if (config.demoMode || !config.clientId) return
    const scriptId = 'paypal-sdk'
    const existing = document.getElementById(scriptId)
    const boot = () => {
      if (!window.paypal) return
      const host = document.getElementById('paypal-button-host')
      if (!host) return
      host.innerHTML = ''
      const isSub = sku === 'vip_month' || sku === 'vip_year'
      void window.paypal
        .Buttons({
          createOrder: isSub
            ? undefined
            : async () => {
                const order = await createPayPalOrder(sku)
                return order.id
              },
          createSubscription: isSub
            ? async () => {
                const sub = await createPayPalSubscription(sku)
                return sub.id
              }
            : undefined,
          onApprove: async (data: { orderID?: string; subscriptionID?: string }) => {
            if (isSub) {
              if (!data.subscriptionID) return
              const confirmed = await fetch('/api/paypal/confirm-subscription', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subscriptionId: data.subscriptionID }),
              })
              if (!confirmed.ok) throw new Error('Unable to confirm subscription')
              const payload = (await confirmed.json()) as { creditsAdded: number; vipDays: number }
              finish(payload.creditsAdded, payload.vipDays)
              return
            }
            if (!data.orderID) return
            const captured = await capturePayPalOrder(data.orderID, drawId)
            finish(captured.creditsAdded, captured.vipDays)
          },
        })
        .render('#paypal-button-host')
    }
    if (existing) {
      boot()
      return
    }
    const script = document.createElement('script')
    script.id = scriptId
    const intent = sku === 'vip_month' || sku === 'vip_year' ? 'subscription' : 'capture'
    const vault = intent === 'subscription' ? '&vault=true' : ''
    script.src = `https://www.paypal.com/sdk/js?client-id=${config.clientId}&currency=USD&intent=${intent}${vault}`
    script.onload = boot
    document.body.appendChild(script)
  }, [config.clientId, config.demoMode, entitlements.firstPurchaseUsed, sku])

  return (
    <main className="page checkout-page">
      <p className="checkout-back">
        <Link className="checkout-back-link" to="/pricing">{t('checkout.backPricing')}</Link>
        {drawId ? (
          <>
            <span className="checkout-back-sep" aria-hidden="true" />
            <Link className="checkout-back-link" to={`/result/${drawId}`}>{t('checkout.backReading')}</Link>
          </>
        ) : null}
      </p>
      <Seo {...PAGE_META.checkout} />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('checkout.eyebrow')}</p>
        <h1>{sku === 'single' ? t('pricing.single') : t('pricing.' + sku + '.name')}</h1>
        <p className="price">{amount}</p>
        {config.demoMode ? (
          <div className="demo-banner">{t('checkout.demoBanner')}</div>
        ) : config.clientId ? (
          <p>{t('checkout.payBody')}</p>
        ) : (
          <div className="demo-banner">{t('checkout.unavailable')}</div>
        )}
        {config.demoMode ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void demoCheckout(sku, drawId)
                .then((result) => finish(result.creditsAdded, result.vipDays))
                .catch(() => setStatus('demoFailed'))
                .finally(() => setBusy(false))
            }}
          >
            {busy ? t('checkout.sealing') : t('checkout.demoButton', { amount })}
          </button>
        ) : config.clientId ? (
          <div id="paypal-button-host" />
        ) : null}
        {status === 'vip' ? (
          <div className="notice">
            <Saying zh="道炁长存" en="May the Dao’s spirit endure. VIP is active." />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(drawId ? `/result/${drawId}` : '/pricing')}
            >
              {t('checkout.continue')}
            </button>
          </div>
        ) : status ? (
          <p className="notice">{status === 'demoFailed' ? t('checkout.demoFailed') : status === 'done' ? t('checkout.done') : status}</p>
        ) : null}
        <p className="fine-print">
          {t('checkout.renewBefore')}
          <Link to="/refund">{t('checkout.refundLink')}</Link>
          {t('checkout.renewAnd')}
          <Link to="/terms">{t('checkout.termsLink')}</Link>
          {t('checkout.renewAfter')}
        </p>
      </section>
    </main>
  )
}
