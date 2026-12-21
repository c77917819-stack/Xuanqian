import { useLocale } from '../context/Locale'

interface SayingProps {
  zh: string
  en: string
  className?: string
}

export function Saying({ zh, en, className }: SayingProps) {
  const { locale } = useLocale()
  const cls = ['saying', className].filter(Boolean).join(' ')
  return (
    <p className={cls}>
      <span lang="zh-Hant">{zh}</span>
      {locale === 'en' ? <em>{en}</em> : null}
    </p>
  )
}

export function lotBlessing(level: string) {
  if (level === '上上' || level === '上吉') {
    return { zh: '福生无量天尊', en: 'May boundless blessings be with you' }
  }
  if (level === '中平' || level === '下' || level === '下下') {
    return { zh: '道法自然 · 顺其自然', en: 'Follow the way of nature. Let things take their course.' }
  }
  return null
}
