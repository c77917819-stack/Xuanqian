import puppeteer from 'puppeteer-core';

const out = '/workspace/xuanqian-local-shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'shell',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});

async function withPage(w, h, hall, fn) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate((hallMode) => {
    localStorage.setItem('xq-guide-seen', '1');
    localStorage.setItem('cinnabar-oracle-prefs', JSON.stringify({
      muted: true,
      reduceMotion: false,
      hall: hallMode,
    }));
    localStorage.setItem('cinnabar-oracle-pending', JSON.stringify({
      question: 'Will this path stay clear this season?',
      category: 'love',
    }));
  }, hall);
  await fn(page);
  await page.close();
}

async function shot(file, url, w, h, hall, fullPage=false) {
  await withPage(w, h, hall, async (page) => {
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate((hallMode) => {
      localStorage.setItem('xq-guide-seen', '1');
      localStorage.setItem('cinnabar-oracle-prefs', JSON.stringify({
        muted: true,
        reduceMotion: false,
        hall: hallMode,
      }));
      localStorage.setItem('cinnabar-oracle-pending', JSON.stringify({
        question: 'Will this path stay clear this season?',
        category: 'love',
      }));
    }, hall);
    await page.reload({ waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 3500));
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll('button')];
      const skip = btns.find((b) => /skip|begin/i.test(b.textContent || ''));
      if (skip) skip.click();
    });
    await new Promise((r) => setTimeout(r, 800));
    const path = out + '/' + file;
    await page.screenshot({ path, fullPage });
    console.log('wrote', path, 'hall', hall, w + 'x' + h);
  });
}

await shot('home-desktop.png', 'http://127.0.0.1:5173/', 1440, 900, '3d');
await shot('home-desktop-full.png', 'http://127.0.0.1:5173/', 1440, 900, '3d', true);
await shot('home-mobile.png', 'http://127.0.0.1:5173/', 390, 844, '3d');
await shot('home-narrow.png', 'http://127.0.0.1:5173/', 360, 800, '3d');
await shot('draw-3d-mobile.png', 'http://127.0.0.1:5173/draw', 390, 844, '3d');
await shot('draw-2d-mobile.png', 'http://127.0.0.1:5173/draw', 390, 844, '2d');
await shot('priest-closeup-desktop.png', 'http://127.0.0.1:5173/draw', 1440, 900, '3d');
await browser.close();
