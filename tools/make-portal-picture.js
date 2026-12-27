// The picture beside the log in: one load found by its town in portal-sample.html, a sample load, light and dark, wide and phone.
// node tools/make-portal-picture.js   (needs Playwright, Chromium and Python with Pillow). It ends above the first line with a date, so it does not grow old. Run it again when the list or the frame changes, and set the sizes it prints in portal.html.
'use strict';
const { chromium } = require('playwright'), { execFileSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'efg-'));
  for (const [name, width, scale] of [['efg-portal-login', 696, 2.25], ['efg-portal-login-phone', 393, 2]]) for (const colorScheme of ['light', 'dark']) {
    const p = await browser.newPage({ viewport: { width, height: 1400 }, deviceScaleFactor: scale, colorScheme });
    await p.goto('http://127.0.0.1:' + server.address().port + '/portal-sample.html#/loads'); await p.waitForSelector('#pt-list li'); await p.evaluate(() => document.fonts.ready); await p.fill('#pt-q', 'Tulsa'); await p.evaluate(() => { document.activeElement.blur(); document.querySelectorAll('#ap-you,#ap-asked,#pt-view > .ap-h > :not(h2),#ap-loads ~ *').forEach(e => { e.style.display = 'none'; }); });
    const height = await p.evaluate(() => { const r = q => document.querySelector('#pt-list .pt-load ' + q).getBoundingClientRect(), a = r('.c-rt').bottom, b = r('.c-day').top; if (b < a) throw new Error('the dates stand beside the route: take the picture narrower'); return 2 * Math.floor((a + b) / 4); });
    const png = path.join(tmp, 'a.png'), out = path.join(root, 'assets/img', name + (colorScheme === 'dark' ? '-dark' : '') + '.webp');
    await p.screenshot({ path: png, clip: { x: 0, y: 0, width, height } });
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=86,method=6)', png, out]);
    console.log(path.basename(out), width * scale + ' x ' + height * scale, fs.statSync(out).size + ' bytes'); await p.close();
  }
  await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true });
})();
