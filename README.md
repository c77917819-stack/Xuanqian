# Xuanqian · 玄籤道觀

Overseas Taoist-style temple-lot drawing site (抽籤, in the manner of 呂祖靈籤 and 關帝靈籤) for entertainment. The UI is English. Each lot shows an original Chinese poem, an English rendering, the fortune level, and the allusion. Personalized readings unlock after checkout.

## Layouts

The hall is responsive. Phones use a single column with the cylinder centered and shake-to-draw. Tablets widen the altar and grids. Desktop uses a three-part hall: the question and rite sit beside a larger central 籤筒, and pricing, library, ask, and result pages use the wider screen.

Set `PUBLIC_SITE_URL` and `VITE_SITE_URL` to the live domain before launch so canonical URLs, Open Graph tags, and the sitemap point at the real host. The current placeholder is `https://xuanqian.example`.

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. The API server listens on port `8787` and Vite proxies `/api`.

Production-style preview:

```bash
npm run preview
```

Then open `http://127.0.0.1:4173`.

## Demo checkout

If `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` are empty, checkout runs in **demo mode**. The demo button simulates a successful payment and unlocks the reading. No real charge is made.

## Go live with PayPal (paypal.cn)

The owner needs to provide:

1. PayPal REST app **client ID** and **secret** from the China PayPal / PayPal developer account that will receive funds.
2. `PAYPAL_MODE=live` for real charges, or `sandbox` while testing.
3. Two subscription **plan IDs**: VIP monthly `$9.99` and VIP yearly `$59.99`.
4. A public HTTPS site URL and PayPal webhook/return handling if subscriptions must survive beyond this browser preview.
5. Confirmation that the paypal.cn account can accept the intended overseas checkout flow and currency (`USD` in this build).

Copy `.env.example` to `.env` and fill the values. Never commit secrets.

This preview stores unlocks in the browser. A live shop should also persist orders on the server and verify PayPal webhooks before granting VIP.

## Pricing

- Free: 1 draw per day, poem and fortune level only
- Single reading: first time `$1.99`, then `$2.99`
- Packs: 5 readings `$9.99`, 15 readings `$24.99`
- VIP: `$9.99/month` or `$59.99/year` — unlimited personalized readings, history, daily fortune stick, follow-up questions

VIP auto-renews until cancelled.

## Entertainment notice

For entertainment purposes only. Not medical, legal, financial, or psychological advice.
