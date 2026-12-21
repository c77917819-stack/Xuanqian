import type { Sku } from '../types'

export interface PriceItem {
  sku: Sku
  name: string
  price: string
  cadence?: string
  blurb: string
  features: string[]
}

export const SINGLE_FIRST = 1.99
export const SINGLE_REGULAR = 2.99

export function singlePrice(firstPurchaseUsed: boolean): number {
  return firstPurchaseUsed ? SINGLE_REGULAR : SINGLE_FIRST
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`
}

export const PACKS: PriceItem[] = [
  {
    sku: 'pack5',
    name: 'Five readings',
    price: '$9.99',
    blurb: 'Unlock five personalized interpretations.',
    features: ['5 reading credits', 'Use on any draw', 'Credits do not expire in this preview'],
  },
  {
    sku: 'pack15',
    name: 'Fifteen readings',
    price: '$24.99',
    blurb: 'A deeper pack for repeated questions.',
    features: ['15 reading credits', 'Better value per reading', 'Keep your draw history on this device'],
  },
]

export const VIP_PLANS: PriceItem[] = [
  {
    sku: 'vip_month',
    name: 'VIP monthly',
    price: '$9.99',
    cadence: 'per month',
    blurb: 'Unlimited personalized readings while the plan is active.',
    features: [
      'Unlimited personalized readings',
      'Draw history',
      'Daily fortune stick',
      'Follow-up questions',
      'Auto-renews until cancelled',
    ],
  },
  {
    sku: 'vip_year',
    name: 'VIP yearly',
    price: '$59.99',
    cadence: 'per year',
    blurb: 'The same temple privileges, billed once a year.',
    features: [
      'Unlimited personalized readings',
      'Draw history',
      'Daily fortune stick',
      'Follow-up questions',
      'Auto-renews until cancelled',
    ],
  },
]

export const SKU_LABEL: Record<Sku, string> = {
  single: 'Single reading',
  pack5: 'Five readings',
  pack15: 'Fifteen readings',
  vip_month: 'VIP monthly',
  vip_year: 'VIP yearly',
}
