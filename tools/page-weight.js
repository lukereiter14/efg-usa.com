// How heavy every page is.  node tools/page-weight.js [out.json] [page.html ...]
// Serves this folder with gzip, as the live host does, at 390 (phone, 2x), 1366, 1920 and 2560. Every outside request is stopped.
// Per page and width: bytes to open it, bytes once scrolled to the end, layout shift, largest paint picture, and each picture's drawn width against the copy the browser took.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..'), out = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const pages = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(root).filter(f => f.endsWith('.html') && !f.startsWith('google'));
const VIEWS = [[390, 844, 2], [1366, 768, 1], [1920, 1080, 1], [2560, 1440, 1]];
(async () => {
  let log = [];
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => {
    if (e) { r.statusCode = 404; return r.end(); }
    const x = path.extname(q.url.split('?')[0]); r.setHeader('content-type', T[x] || 'application/octet-stream');
    if (/html|js|css|json|svg/.test(x)) { b = zlib.gzipSync(b); r.setHeader('content-encoding', 'gzip'); }
    log.push([q.url.slice(1), b.length]); r.end(b);
  }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), res = [];
  const sum = a => a.reduce((n, x) => n + x[1], 0);
  for (const [w, h, d] of VIEWS) for (const p of pages) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: w < 500, hasTouch: w < 500 });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const page = await ctx.newPage(); log = [];
    await page.addInitScript(() => { window.__c = 0; window.__s = []; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) { window.__c += e.value; e.sources.forEach(s => s.node && window.__s.push((s.node.nodeName + '.' + (s.node.className || '')).slice(0, 50) + ' ' + e.value.toFixed(4))); } })).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver(l => l.getEntries().forEach(e => window.__l = (e.url || e.element && e.element.tagName || '').replace(/.*\//, ''))).observe({ type: 'largest-contentful-paint', buffered: true }); });
    await page.goto(base + p, { waitUntil: 'load' }); await page.waitForTimeout(250);
    const first = log.slice(), m = await page.evaluate(() => [window.__c, window.__l]);
    await page.evaluate(async () => { document.querySelectorAll('details').forEach(d => 0); for (let y = 0; y < document.body.scrollHeight; y += innerHeight * .8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 40)); } });
    await page.waitForTimeout(150);
    const z = await page.evaluate(() => ({ cls: window.__c, src: window.__s.slice(0, 6), img: [...document.images].filter(i => i.currentSrc && i.getClientRects().length).map(i => { const r = i.getBoundingClientRect(), f = getComputedStyle(i).objectFit; const need = f === 'cover' && i.naturalHeight ? Math.max(r.width, r.height * i.naturalWidth / i.naturalHeight) : r.width; return [i.currentSrc.replace(/.*assets\//, '').replace(/\?.*/, ''), Math.round(need), i.sizes, i.loading, Math.round(r.top + scrollY)]; }) }));
    const pic = a => a.filter(x => /\.(jpg|png|webp)/.test(x[0]));
    res.push({ page: p, w, open: sum(first), openPics: sum(pic(first)), all: sum(log), allPics: sum(pic(log)), clsOpen: +m[0].toFixed(4), cls: +z.cls.toFixed(4), shift: z.src, lcp: m[1], pics: pic(log), files: log.filter(x => !/\.(jpg|png|webp)/.test(x[0])), img: z.img, bg: pic(log).map(x => x[0].replace(/.*assets\//, '').replace(/\?.*/, '')).filter(n => !z.img.some(i => i[0] === n)) });
    await ctx.close();
  }
  if (out) fs.writeFileSync(out, JSON.stringify(res));
  const kb = n => Math.round(n / 1024), avg = (a, k) => kb(a.reduce((n, x) => n + x[k], 0) / a.length);
  for (const [w] of VIEWS) {
    const a = res.filter(r => r.w === w), g = p => a.find(r => r.page === p);
    console.log(w + ': average open ' + avg(a, 'open') + ' KB, scrolled ' + avg(a, 'all') + ' KB | ' + ['index.html', 'industries.html'].filter(g).map(p => p + ' ' + kb(g(p).open) + '/' + kb(g(p).all)).join(', ') + ' | worst shift ' + Math.max(...a.map(r => r.cls)) + ' ' + a.sort((x, y) => y.cls - x.cls)[0].page);
  }
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
