// Every photo shows in a browser that reads srcset but not WebP (Safari before 14): the copies come back undecodable here, and each picture has to end on its jpg.
// node tools/test-photo-fallback.js [page.html ...]   (needs Playwright and Chromium). Serves this folder; every other request is stopped. for-your-freight.html draws its photos itself: tools/test-company-page.js has the same check.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let n = 0, fail = 0, seen = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const PAGES = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(root).filter(f => /\.html$/.test(f) && /\.webp/.test(fs.readFileSync(path.join(root, f), 'utf8')));
(async () => {
  let good = false, copies = 0;
  const server = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0])), webp = /\.webp$/.test(f); if (webp) copies++;
    fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(webp && !good ? 'not a picture' : b); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch();
  async function look(file, width) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const p = await ctx.newPage(); await p.goto(base + file, { waitUntil: 'load' });
    if (await p.$('.wk-play')) { await p.click('.wk-play'); await p.click('.wk-play'); }      // the walkthrough's pictures come when Play is pressed
    await p.evaluate(() => document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }));
    const settled = () => [...document.images].every(i => i.complete && (i.naturalWidth || !/webp/.test(i.getAttribute('srcset') || '')));
    await p.waitForFunction(settled, null, { timeout: 20000 }).catch(() => {});
    const r = await p.evaluate(() => [...document.images].filter(i => !i.hasAttribute('data-src')).map(i => ({ src: i.currentSrc || i.src, w: i.naturalWidth, set: i.hasAttribute('srcset') }))); await ctx.close(); return r;
  }
  for (const f of PAGES) for (const width of f === 'index.html' ? [390, 1366] : [1366]) {
    const a = await look(f, width), bad = a.filter(i => !i.w); seen += a.length;
    ok(!bad.length, f + ' at ' + width + ': ' + bad.length + ' of ' + a.length + ' broken, first ' + (bad[0] || {}).src);
  }
  ok(copies > 0, 'the pages asked for WebP copies, so the test tests something');
  good = true; const fine = await look(PAGES[0], 1366); ok(fine.some(i => i.set && /\.webp/.test(i.src)), 'a browser with WebP keeps its copies');
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed, ' + seen + ' pictures'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
