export const SITE_NAME = 'Xuanqian'
export const SITE_NAME_ZH = '玄籤道觀'
export const DEFAULT_SITE_URL = 'https://xuanqian.example'
export const CONTACT_EMAIL = 'c77917819@gmail.com'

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
    title: '玄籤道觀 Xuanqian | Daoist Lot Drawing',
    description:
      '玄籤道觀 Xuanqian is a Daoist hall for asking one question, drawing a bamboo lot, and reading an original poem. Browse the lot library freely. Sign in to ask, draw, and keep your lots. Entertainment only.',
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
      'Free Daily Lot, single readings from $1.99, reading packs, and VIP monthly or yearly plans. Entertainment only.',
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
    a: 'VIP is $9.99 per month or $59.99 per year. It includes unlimited personalized readings, draw history, a Daily Lot, and follow-up questions. VIP auto-renews until cancelled.',
  },
  {
    q: 'How do I cancel VIP?',
    a: 'Cancel before the renewal date to avoid the next charge. Until live PayPal is connected, write to c77917819@gmail.com for cancellation help.',
  },
]

/** Chinese version of FAQ_ITEMS, shown on the homepage when the UI language is Chinese. */
export const FAQ_ITEMS_ZH = [
  {
    q: '什么是抽籤？',
    a: '抽籤是从籤筒中抽出一支带编号的竹籤的庙宇仪式。本观参照吕祖灵籤、关帝灵籤等道观籤谱的风格，籤诗为原创文字。',
  },
  {
    q: '解读是预测吗？',
    a: '不是。每一支籤都仅供娱乐，不构成医疗、法律、财务或心理方面的建议。',
  },
  {
    q: '每天免费的是什么？',
    a: '每天一次抽籤，包含籤号、吉凶等级、中文籤诗、英文意译和典故。针对你所问之事的个人解读为付费内容。',
  },
  {
    q: '个人解读多少钱？',
    a: '首次单次解读 $1.99，之后每次 $2.99。套餐为 5 次 $9.99、15 次 $24.99。',
  },
  {
    q: 'VIP 包含什么？',
    a: 'VIP 每月 $9.99 或每年 $59.99，包含无限次个人解读、抽籤记录、每日一籤和追问。VIP 会自动续费，直至取消。',
  },
  {
    q: '如何取消 VIP？',
    a: '在续费日前取消即可避免下一次扣费。在正式接入 PayPal 之前，如需取消协助，请写信至 c77917819@gmail.com。',
  },
]

/** Questions shown on the FAQ page. Kept separate from the homepage summary. */
export const FAQ_PAGE_ITEMS = [
  {
    q: 'Is this fortune-telling?',
    a: 'No. Xuanqian is for entertainment and reflection. Poems and readings are not medical, legal, or financial advice.',
  },
  {
    q: 'What is free?',
    a: 'One draw per day with the Chinese poem, English rendering, fortune level, and allusion. Personalized readings are paid.',
  },
  {
    q: 'Do I need an account?',
    a: 'Yes. Sign in to ask a question, draw a lot, and keep your records across devices.',
  },
  {
    q: 'Can I choose the Taoist?',
    a: 'Yes. Open the settings icon in the header to choose the Taoist or the priestess.',
  },
  {
    q: 'How does VIP work?',
    a: 'VIP unlocks unlimited personalized readings while active and auto-renews until cancelled.',
  },
]
