export type Category = 'love' | 'career' | 'wealth' | 'health' | 'study'

export type FortuneLevel = '上上' | '上吉' | '中吉' | '中平' | '下' | '下下'

export type Sku =
  | 'single'
  | 'pack5'
  | 'pack15'
  | 'vip_month'
  | 'vip_year'

export interface Stick {
  number: number
  level: FortuneLevel
  levelEn: string
  title: string
  titleEn: string
  poem: [string, string, string, string]
  poemEn: [string, string, string, string]
  story: string
  essence: string
  /** Chinese allusion and image, shown when the interface language is Chinese. */
  storyZh: string
  essenceZh: string
}

export interface DrawRecord {
  id: string
  at: number
  stickNumber: number
  question: string
  category: Category
  unlocked: boolean
  daily: boolean
  followUps: { q: string; a: string; at: number }[]
}

export interface Entitlements {
  firstPurchaseUsed: boolean
  credits: number
  vipUntil: number | null
  vipPlan: 'month' | 'year' | null
}

export interface PendingAsk {
  question: string
  category: Category
}

export interface PublicConfig {
  demoMode: boolean
  paymentsEnabled?: boolean
  quickLogin?: boolean
  clientId: string | null
  currency: string
  paypalMode: 'sandbox' | 'live'
  plans: {
    vip_month: string | null
    vip_year: string | null
  }
  authRequired?: boolean
}
