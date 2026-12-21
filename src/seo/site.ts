export const SITE_NAME = 'Xuanqian'
export const SITE_NAME_ZH = '玄籤道觀'
export const DEFAULT_SITE_URL = 'https://xuanqian.example'
export const CONTACT_EMAIL = 'oracle@example.com'

export function siteUrl(): string {
  const fromEnv = import.meta.env.VITE_SITE_URL
  if (typeof fromEnv === 'string' && fromEnv.trim()) return fromEnv.replace(/\/$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return DEFAULT_SITE_URL
}

export interface PageMeta {
  title: string
  description: string
  path: string
  index?: boolean
}

export const PAGE_META: Record<string, PageMeta> = {
  home: {
    title: 'Xuanqian · Taoist Temple Fortune Sticks',
    description:
      'Ask a question in a Taoist-style hall, shake the bamboo cylinder, and draw an original temple lot with a Chinese poem, English rendering, and fortune level. For entertainment purposes only.',
    path: '/',
  },
  ask: {
    title: 'Ask the Cylinder · Xuanqian',
    description:
      'Write one question, choose love, career, wealth, health, or study, and offer it to the fortune-stick cylinder.',
    path: '/ask',
    index: false,
  },
  draw: {
    title: 'Shake and Draw · Xuanqian',
    description: 'Shake the 籤筒 and draw one bamboo fortune stick.',
    path: '/draw',
    index: false,
  },
  pricing: {
    title: 'Pricing · Xuanqian Readings and VIP',
    description:
      'Free daily fortune stick, single readings from $1.99, reading packs, and VIP monthly or yearly plans. Entertainment only.',
    path: '/pricing',
  },
  library: {
    title: 'Fortune Stick Library · Xuanqian',
    description:
      'Browse 24 original temple lots with fortune level, Chinese poem, English translation, and allusion.',
    path: '/library',
  },
  faq: {
    title: 'FAQ · Xuanqian Temple Lots',
    description:
      'Answers about 抽籤, free daily draws, personalized readings, VIP renewal, and the entertainment disclaimer.',
    path: '/faq',
  },
  history: {
    title: 'Saved Draws · Xuanqian',
    description: 'Reopen fortune-stick draws saved on this device.',
    path: '/history',
    index: false,
  },
  checkout: {
    title: 'Checkout · Xuanqian',
    description: 'Unlock a reading or VIP plan. Demo checkout is labeled until PayPal is configured.',
    path: '/checkout',
    index: false,
  },
  terms: {
    title: 'Terms · Xuanqian',
    description: 'Terms of use for Xuanqian. For entertainment purposes only.',
    path: '/terms',
  },
  refund: {
    title: 'Refund Policy · Xuanqian',
    description: 'Refund and cancellation policy for readings, packs, and VIP subscriptions.',
    path: '/refund',
  },
  privacy: {
    title: 'Privacy Policy · Xuanqian',
    description: 'How Xuanqian stores questions, draw history, and payment status.',
    path: '/privacy',
  },
}

export const FAQ_ITEMS = [
  {
    q: 'What is 抽籤?',
    a: '抽籤 is a temple rite of drawing one numbered bamboo stick from a cylinder. This hall is styled after Taoist temple lots such as 呂祖靈籤 and 關帝靈籤, with original literary verses for overseas visitors.',
  },
  {
    q: 'Is a reading a prediction?',
    a: 'No. Every lot is for entertainment purposes only. It is not medical, legal, financial, or psychological advice.',
  },
  {
    q: 'What is free each day?',
    a: 'One draw per day includes the stick number, fortune level, Chinese poem, English rendering, and allusion. The personalized reading of your question is a paid scroll.',
  },
  {
    q: 'How much is a personalized reading?',
    a: 'The first single reading is $1.99, then $2.99. Packs are 5 readings for $9.99 and 15 readings for $24.99.',
  },
  {
    q: 'What does VIP include?',
    a: 'VIP is $9.99 per month or $59.99 per year. It includes unlimited personalized readings, draw history, a daily fortune stick, and follow-up questions. VIP auto-renews until cancelled.',
  },
  {
    q: 'How do I cancel VIP?',
    a: 'Cancel before the renewal date to avoid the next charge. Until live PayPal is connected, write to oracle@example.com for cancellation help.',
  },
]
