import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { STICKS } from '../src/data/sticks.ts'
import { FAQ_PAGE_ITEMS, PAGE_META } from '../src/seo/site.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const siteUrl = (process.env.PUBLIC_SITE_URL || process.env.VITE_SITE_URL || 'https://xuanqian.example').replace(/\/$/, '')
const shell = readFileSync(path.join(dist, 'index.html'), 'utf8')
const assetTags = collectAssetTags(shell)
if (!assetTags.some((tag) => tag.includes('/assets/') && tag.includes('.js'))) {
  throw new Error('Prerender could not find the built JavaScript tag in dist/index.html')
}
if (assetTags.some((tag) => tag.startsWith('<script') && !tag.includes('</script>'))) {
  throw new Error('Prerender captured an unclosed script tag; the app would render a blank page')
}

const pages = [
  {
    ...PAGE_META.home,
    body: homeBody(),
    jsonLd: [
      websiteLd(),
      organizationLd(),
    ],
  },
  {
    ...PAGE_META.pricing,
    body: pricingBody(),
    jsonLd: productLd(),
  },
  {
    ...PAGE_META.library,
    body: libraryBody(),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: PAGE_META.library.title,
      url: `${siteUrl}/library`,
    },
  },
  {
    ...PAGE_META.faq,
    body: faqBody(),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_PAGE_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  },
  legalPage('terms', 'Terms', [
    'Xuanqian offers literary fortune-stick draws for entertainment purposes only.',
    'Nothing on this site is medical, legal, financial, psychological, or investment advice. Do not make health, legal, or money decisions from a lot poem.',
    'Free users may draw once per day and receive the poem and fortune level. Personalized interpretations, packs, and VIP privileges are paid features.',
    'VIP subscriptions auto-renew monthly or yearly until cancelled. Cancel before the renewal date to avoid the next charge.',
    'The poems and stories on this site are original compositions written for this project.',
  ]),
  legalPage('refund', 'Refund policy', [
    'If a paid reading fails to unlock after a successful payment, contact c77917819@gmail.com and the owner will restore the reading or refund the charge.',
    'Unused reading packs may be refunded within 7 days if no credit from that pack has been used.',
    'VIP monthly or yearly plans may be cancelled at any time. Cancellation stops the next renewal. The current paid period remains active until it ends.',
    'Because readings are digital entertainment delivered immediately, used credits are generally not refundable except where required by law.',
    'Until PayPal checkout is connected, online payment stays closed and no charge is made.',
  ]),
  legalPage('privacy', 'Privacy policy', [
    'Questions, draw history, mute settings, hall preference, and purchase state are stored in this browser’s local storage so the hall can remember your scrolls.',
    'The hall currently shows the chosen Taoist or priestess. It does not offer face-photo upload. If an earlier version saved a face copy in this browser, it is no longer shown, and clearing site data deletes it.',
    'An account stores your email, draw history, and purchase state on the server. Account records remain until you ask for them to be deleted.',
    'When PayPal is configured, PayPal processes payment details under PayPal’s own privacy policy. This site receives order status, not full card numbers.',
    'Contact: c77917819@gmail.com.',
    'Do not submit sensitive personal data in a fortune question.',
  ]),
  ...STICKS.map((stick) => ({
    title: `Lot ${stick.number} · ${stick.titleEn} · Xuanqian`,
    description: `${stick.level} ${stick.levelEn}. ${stick.poemEn[0]} ${stick.essence}.`,
    path: `/library/${stick.number}`,
    body: stickBody(stick),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: `Lot ${stick.number} · ${stick.titleEn}`,
      inLanguage: ['en', 'zh-Hant'],
      about: stick.essence,
    },
  })),
]

for (const page of pages) {
  writePage(page)
}

writeFileSync(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((page) => `  <url><loc>${siteUrl}${page.path === '/' ? '/' : page.path}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
)

writeFileSync(
  path.join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /draw\nDisallow: /checkout\nDisallow: /history\nDisallow: /result\nDisallow: /ask\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
)

writeOgCover()

function writePage(page) {
  const canonical = `${siteUrl}${page.path === '/' ? '/' : page.path}`
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <meta name="robots" content="${page.robots || 'index,follow'}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="en" href="${canonical}" />
    <link rel="alternate" hreflang="x-default" href="${canonical}" />
    <meta property="og:title" content="${escapeHtml(page.title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${siteUrl}/og-cover.png" />
    <meta property="og:site_name" content="Xuanqian" />
    <meta property="og:locale" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(page.title)}" />
    <meta name="twitter:description" content="${escapeHtml(page.description)}" />
    <meta name="twitter:image" content="${siteUrl}/og-cover.png" />
    <meta name="theme-color" content="#0E0F12" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@500;700&family=Outfit:wght@300;400;500;600&display=swap" />
    <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@500;700&family=Outfit:wght@300;400;500;600&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
    <noscript><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@500;700&family=Outfit:wght@300;400;500;600&display=swap" rel="stylesheet" /></noscript>
    ${page.jsonLd ? `<script type="application/ld+json">${JSON.stringify(page.jsonLd)}</script>` : ''}
    ${assetTags.join('\n    ')}
  </head>
  <body>
    <div id="root">${page.body}</div>
    <noscript>Xuanqian needs JavaScript for the animated draw. The poem library and pricing remain readable here.</noscript>
  </body>
</html>
`
  const targetDir = page.path === '/' ? dist : path.join(dist, page.path.replace(/^\//, ''))
  mkdirSync(targetDir, { recursive: true })
  writeFileSync(path.join(targetDir, 'index.html'), html)
}

function homeBody() {
  return `<main>
    <p>道友吉祥 · Blessings, friend.</p>
    <h1>玄籤道觀 Xuanqian · Ask one question, draw a lot, read a poem.</h1>
    <p>玄籤道觀 is a Daoist hall. Ask one question, shake the fortune-stick cylinder, and read an original temple lot with a Chinese poem, English rendering, and fortune level. The lot library is open without signing in. Asking, drawing, and viewing a result require signing in, and signed-in draws are saved to the account. For entertainment purposes only.</p>
    <p><a href="/ask">Ask and draw</a> · <a href="/library">Fortune stick library</a> · <a href="/login">Sign in</a> · <a href="/faq">FAQ</a></p>
    <h2>The rite</h2>
    <ol>
      <li>Write one question and choose love, career, wealth, health, or study.</li>
      <li>Shake the phone, or tap the cylinder until the bamboo rattles.</li>
      <li>One stick leaps free. The scroll unrolls and the cinnabar seal stamps.</li>
      <li>Read the poem and allusion. Unlock the personalized reading if you wish.</li>
    </ol>
  </main>`
}

function pricingBody() {
  return `<main>
    <h1>Pricing</h1>
    <p>The poem is free once a day. Personalized readings are paid. For entertainment purposes only.</p>
    <ul>
      <li>Free: 1 draw per day, poem and fortune level only.</li>
      <li>Single reading: first time $1.99, then $2.99.</li>
      <li>5 readings: $9.99.</li>
      <li>15 readings: $24.99.</li>
      <li>VIP: $9.99/month or $59.99/year. Unlimited personalized readings, history, daily fortune stick, and follow-up questions. Auto-renews until cancelled.</li>
    </ul>
  </main>`
}

function libraryBody() {
  return `<main>
    <h1>Fortune stick library</h1>
    <p>Twenty-four original lots with fortune level, Chinese poem, English translation, and allusion.</p>
    <ol>
      ${STICKS.map(
        (stick) =>
          `<li><a href="/library/${stick.number}">Lot ${stick.number} · ${escapeHtml(stick.title)} · ${escapeHtml(stick.titleEn)}</a> — ${escapeHtml(stick.level)} ${escapeHtml(stick.levelEn)}. <span lang="zh-Hant">${escapeHtml(stick.poem.join(' '))}</span></li>`,
      ).join('\n')}
    </ol>
  </main>`
}

function stickBody(stick) {
  return `<main>
    <article>
      <p>Lot ${stick.number}</p>
      <h1>${escapeHtml(stick.levelEn)} · ${escapeHtml(stick.title)} · ${escapeHtml(stick.titleEn)}</h1>
      <p>${escapeHtml(stick.level)} · ${escapeHtml(stick.levelEn)}</p>
      <div lang="zh-Hant">${stick.poem.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>
      ${stick.poemEn.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}
      <h2>Allusion</h2>
      <p>${escapeHtml(stick.story)}</p>
      <p>Image: ${escapeHtml(stick.essence)}.</p>
      <p><a href="/library">All lots</a> · <a href="/">Ask and draw</a></p>
    </article>
  </main>`
}

function faqBody() {
  return `<main>
    <h1>Questions before the incense</h1>
    ${FAQ_PAGE_ITEMS.map((item) => `<article><h2>${escapeHtml(item.q)}</h2><p>${escapeHtml(item.a)}</p></article>`).join('\n')}
  </main>`
}

function legalPage(kind, title, paragraphs) {
  return {
    ...PAGE_META[kind],
    body: `<main><h1>${title}</h1>${paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}</main>`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: title },
  }
}

function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Xuanqian',
    url: `${siteUrl}/`,
    inLanguage: 'en',
  }
}

function organizationLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Xuanqian',
    url: `${siteUrl}/`,
    email: 'c77917819@gmail.com',
  }
}

function productLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Xuanqian personalized reading',
    offers: [
      { '@type': 'Offer', name: 'Single reading, first time', price: '1.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Single reading', price: '2.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Five readings', price: '9.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Fifteen readings', price: '24.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'VIP monthly', price: '9.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'VIP yearly', price: '59.99', priceCurrency: 'USD' },
    ],
  }
}

function writeOgCover() {
  const source = path.join(root, 'scripts', 'og-cover.png')
  if (!existsSync(source)) throw new Error('Missing scripts/og-cover.png')
  copyFileSync(source, path.join(dist, 'og-cover.png'))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><image href="/og-cover.png" width="1200" height="630" /></svg>`
  writeFileSync(path.join(dist, 'og-cover.svg'), svg)
}

function collectAssetTags(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="\/assets\/[^"]+"[^>]*>\s*<\/script>/g)].map((match) => match[0])
  const links = [...html.matchAll(/<link\b[^>]*\bhref="\/assets\/[^"]+"[^>]*>/g)].map((match) => match[0])
  return [...scripts, ...links]
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

writePage({
  title: 'Page not found · Xuanqian',
  description: 'This hall does not have that page.',
  path: '/404',
  robots: 'noindex,nofollow',
  body: `<main><h1>Page not found</h1><p>This hall does not have that page.</p><p><a href="/">Return to the hall</a> · <a href="/library">Fortune stick library</a></p></main>`,
})
