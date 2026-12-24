// The room a page keeps for its tool: kept while the tool's script is on its way, given back when the script never comes, and close to the tool's real height.
// node tools/test-kept-room.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
// page, the script that fills the tool, what it fills, how far the kept height may be from the real one (null: the first answer from the data decides it), the one width to check when the room is only for that one (from 641 up the freight page's head photo box has a height of its own)
const TOOLS = [
  ['how-many-per-truck.html', 'truck-full.js', '#tf', 12], ['load-plan.html', 'load-plan.js', '#lp', 12], ['crane-day-planner.html', 'crane-day.js', '#cd', 20],
  ['shutdown-freight-planner.html', 'shutdown.js', '#sd', 20], ['us-trailer-sizes-metric.html', 'metric.js', '#mt-form', 12],
  ['project-freight.html', 'project-freight.js', '#pf', null], ['steel-weight-calculator.html', 'steel-calc.js', '#sc', null], ['size-weight-limits-by-state.html', 'state-limits-route.js', '#sr', null],
  ['machine-sizes.html', 'machine-sizes.js', '#mz', null], ['open-deck-market.html', 'market-note.js', '#mk', null], ['machine-moves.html', 'machine-moves.js', '.mm-kinds', null], ['index.html', 'home.js', '#home-lanes', null],
  ['resources.html', 'knowledge.js', '#kn-form', 2], ['for-your-freight.html', 'for-your-freight.js', '#fy-photo', 1, 390]
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch();
  for (const width of [390, 1366]) for (const [file, js, sel, off, only] of TOOLS) {
    if (only && only !== width) continue;
    const high = p => p.$eval(sel, e => e.getBoundingClientRect().height), at = file + ' at ' + width;
    async function open(block) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' }); let go; const held = new Promise(r => go = r);
      await ctx.route(u => !u.href.startsWith(base), r => r.abort());
      await ctx.route('**/assets/' + js + '*', async r => { if (!block) return r.continue(); await held; return r.abort(); });
      const page = await ctx.newPage(); page.setDefaultTimeout(120000); await page.goto(base + file, { waitUntil: block ? 'commit' : 'load' }); return { page, go, ctx };
    }
    const a = await open(true); await a.page.waitForSelector(sel === '#fy-photo' ? 'script[src*="' + js + '"]' : 'footer', { state: 'attached' }); // that page's script is not deferred: the page waits at it
    await a.page.waitForFunction(() => [...document.querySelectorAll('link[rel=stylesheet]')].every(l => l.sheet));
    const kept = await high(a.page); ok(kept > 60, 'room is kept while the script loads, ' + at + ': ' + kept);
    a.go(); await a.page.waitForFunction(() => document.documentElement.classList.contains('late'));
    const left = await high(a.page); ok(sel === '#mk' ? left < 400 : left === 0, 'no hole when the script never comes, ' + at + ': ' + left); await a.ctx.close();
    const b = await open(false); await b.page.waitForSelector(sel + (sel === '#mk' ? ':not([aria-busy])' : sel === '#fy-photo' ? '>*' : sel === '#home-lanes' ? '' : ':not([hidden])'), { state: 'attached' });
    const real = await high(b.page); ok(real > 60, 'the tool shows, ' + at); if (off !== null) ok(Math.abs(real - kept) <= off, 'kept ' + kept + ', real ' + real + ', ' + at);
    await b.ctx.close();
  }
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
