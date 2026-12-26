// The portal picture on Home: a sample load with its map, from portal-sample.html, wide and phone.
// node tools/make-home-picture.js   (needs Playwright, Chromium and Python with Pillow). The lines with a time and the contact card are left out: dates grow old, and the headshot stands on Who we are only.
'use strict';
const { chromium } = require('playwright'), { execFileSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'efg-'));
  for (const [name, width, scale] of [['efg-portal-sample', 756, 2], ['efg-portal-sample-phone', 393, 2.3]]) {
    const p = await browser.newPage({ viewport: { width, height: 1400 }, deviceScaleFactor: scale });
    await p.goto('http://127.0.0.1:' + server.address().port + '/portal-sample.html#/load/SAMPLE-3'); await p.waitForSelector('.lp-map'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
    const height = await p.evaluate(() => {
      const main = document.querySelector('main'), map = document.querySelector('.lp-map');
      const pic = document.querySelector('main img[src*="luke"], main img[src*="head"], main .ap-who img, main img'); let card = pic; while (card && card.parentElement && !card.nextElementSibling?.querySelector?.('button') && !card.querySelector('button')) card = card.parentElement; if (card && !card.contains(map)) card.style.display = 'none';
      const walk = [...main.querySelectorAll('p,span,div,small')].filter(x => !x.contains(map) && !x.querySelector('h1,h2') && /\d:\d\d [AP]M/.test(x.textContent)); for (const x of walk) if (x.getBoundingClientRect().top < map.getBoundingClientRect().bottom) x.style.display = 'none';
      return Math.floor(map.getBoundingClientRect().bottom) + 6; });
    const png = path.join(tmp, 'a.png'); await p.screenshot({ path: png, clip: { x: 0, y: 0, width, height } });
    for (const ext of name.endsWith('phone') ? ['webp'] : ['webp', 'jpg']) execFileSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");print(i.size);i.save(sys.argv[2],quality=86,**({"method":6} if sys.argv[2].endswith("webp") else {"optimize":True,"progressive":True}))', png, path.join(root, 'assets/img', name + '.' + ext)], { stdio: 'inherit' });
    await p.close();
  }
  await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true });
})();
