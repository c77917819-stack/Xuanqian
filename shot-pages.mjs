import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'

const out = '/workspace/xuanqian-local-shots'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
fs.mkdirSync(out, { recursive: true })
const executablePath = ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p))
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--use-gl=angle','--use-angle=swiftshader-webgl','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'],
})
const base = 'http://127.0.0.1:5173'

function prefs(hall, locale) {
  return {
    pref: JSON.stringify({ muted: true, reduceMotion: false, hall }),
    locale,
    pending: JSON.stringify({ question: 'Will this path stay clear this season?', category: 'love' }),
  }
}

async function seed(page, hall, locale) {
  const p = prefs(hall, locale)
  await page.evaluateOnNewDocument((pref, loc, pending) => {
    localStorage.setItem('xq-guide-seen', '1')
    localStorage.setItem('cinnabar-oracle-prefs', pref)
    localStorage.setItem('cinnabar-oracle-locale', loc)
    localStorage.setItem('cinnabar-oracle-pending', pending)
  }, p.pref, p.locale, p.pending)
}

async function shot(name, width, height, url, hall='3d', locale='en') {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1 })
  await seed(page, hall, locale)
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  const p = prefs(hall, locale)
  await page.evaluate((pref, loc, pending) => {
    localStorage.setItem('xq-guide-seen', '1')
    localStorage.setItem('cinnabar-oracle-prefs', pref)
    localStorage.setItem('cinnabar-oracle-locale', loc)
    localStorage.setItem('cinnabar-oracle-pending', pending)
  }, p.pref, p.locale, p.pending)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await sleep(3200)
  const guide = await page.$('.home-guide-card .btn-ghost, .home-guide-card .btn-primary')
  if (guide) { await guide.click(); await sleep(250) }
  await page.screenshot({ path: path.join(out, name), fullPage: false })
  const cls = await page.evaluate(() => document.querySelector('main')?.className || '')
  const lang = await page.evaluate(() => document.documentElement.lang)
  console.log('saved', name, cls, 'lang='+lang)
  await page.close()
}

await shot('home-desktop.png', 1440, 900, base+'/', '3d', 'en')
await shot('home-desktop-zh.png', 1440, 900, base+'/', '3d', 'zh')
await shot('home-mobile.png', 390, 844, base+'/', '3d', 'en')
await shot('home-mobile-zh.png', 390, 844, base+'/', '3d', 'zh')
await shot('draw-3d-mobile.png', 390, 844, base+'/draw', '3d', 'en')
await shot('draw-2d-mobile.png', 390, 844, base+'/draw', '2d', 'en')
await shot('draw-ready-desktop.png', 1440, 900, base+'/draw', '3d', 'en')
await shot('priest-closeup-desktop.png', 1440, 900, base+'/draw', '3d', 'en')
await shot('ask-desktop.png', 1440, 900, base+'/ask', '3d', 'en')
await shot('ask-mobile-zh.png', 390, 844, base+'/ask', '2d', 'zh')
await shot('pricing-desktop-zh.png', 1440, 900, base+'/pricing', '2d', 'zh')
await shot('library-mobile.png', 390, 844, base+'/library', '2d', 'en')

await browser.close()
console.log('shots done')
