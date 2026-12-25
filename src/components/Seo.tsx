import { useEffect } from 'react'
import { SITE_NAME, siteUrl, type PageMeta } from '../seo/site'
import { useLocale } from '../context/Locale'

interface SeoProps extends PageMeta {
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
  image?: string
}

function upsertMeta(selector: string, create: () => HTMLElement, content: string, attr = 'content') {
  let node = document.head.querySelector(selector)
  if (!node) {
    node = create()
    document.head.appendChild(node)
  }
  node.setAttribute(attr, content)
}

export function Seo({ title, description, path, index = true, jsonLd, image }: SeoProps) {
  const { locale } = useLocale()
  useEffect(() => {
    const origin = siteUrl()
    const canonical = `${origin}${path === '/' ? '/' : path}`
    const ogImage = image ?? `${origin}/og-cover.png`

    document.title = title
    document.documentElement.lang = locale === 'zh' ? 'zh-Hans' : 'en'

    upsertMeta('meta[name="description"]', () => {
      const meta = document.createElement('meta')
      meta.setAttribute('name', 'description')
      return meta
    }, description)

    upsertMeta('meta[name="robots"]', () => {
      const meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      return meta
    }, index ? 'index,follow' : 'noindex,nofollow')

    let canonicalLink = document.head.querySelector('link[rel="canonical"]')
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.setAttribute('rel', 'canonical')
      document.head.appendChild(canonicalLink)
    }
    canonicalLink.setAttribute('href', canonical)

    const pairs: [string, string][] = [
      ['og:title', title],
      ['og:description', description],
      ['og:type', 'website'],
      ['og:url', canonical],
      ['og:image', ogImage],
      ['og:site_name', SITE_NAME],
      ['og:locale', locale === 'zh' ? 'zh_CN' : 'en_US'],
    ]
    for (const [property, content] of pairs) {
      upsertMeta(`meta[property="${property}"]`, () => {
        const meta = document.createElement('meta')
        meta.setAttribute('property', property)
        return meta
      }, content)
    }

    const twitter: [string, string][] = [
      ['twitter:card', 'summary_large_image'],
      ['twitter:title', title],
      ['twitter:description', description],
      ['twitter:image', ogImage],
    ]
    for (const [name, content] of twitter) {
      upsertMeta(`meta[name="${name}"]`, () => {
        const meta = document.createElement('meta')
        meta.setAttribute('name', name)
        return meta
      }, content)
    }

    const existing = document.getElementById('json-ld')
    if (existing) existing.remove()
    if (jsonLd) {
      const script = document.createElement('script')
      script.id = 'json-ld'
      script.type = 'application/ld+json'
      script.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(script)
    }
  }, [description, image, index, locale, path, title, JSON.stringify(jsonLd ?? null)])

  return null
}
