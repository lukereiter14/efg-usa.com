// Checks assets/market-note.json and open-deck-market.html. Run after every monthly change: node tools/test-market-note.js [folder for screenshots]
// The data checks run alone; the page checks need Playwright and Chromium. Serves this folder; every other request is stopped.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const D = JSON.parse(fs.readFileSync(path.join(root, 'assets/market-note.json'), 'utf8'));
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const PRICE = require('../assets/portal-market.js').price;      // one pattern for both market pages
const WORDS = ['up', 'down', 'flat', 'tight', 'loose', 'tighter', 'looser'];

(function walk(v, at) {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, at + '[' + i + ']'));
  if (v && typeof v === 'object') return Object.keys(v).forEach(k => {
    if (k[0] === '_' || k === 'url') return;
    if (k === 'dir' || k === 'lean') return ok(v[k] === '' && k === 'lean' || WORDS.includes(v[k]), at + '.' + k + ' is not a direction word: ' + v[k]);
    if (k === 'dirs') return ok(v[k].length === D.regions.columns.length && v[k].every(w => WORDS.includes(w)), at + ' ' + v.name + ' directions');
    if (k === 'src') return v[k].forEach(s => ok(D.sources[s] && /^https:/.test(D.sources[s].url) && /20\d\d/.test(D.sources[s].when), at + ' source ' + s + ' needs a name, a dated when and an https link'));
    walk(v[k], at + '.' + k);
  });
  if (typeof v === 'string') { ok(!PRICE(v), at + ' reads as a price or a percent: ' + v); ok(!/\u2014|\bbroker|\bpartner|\bfounder/i.test(v), at + ' uses a word the site does not use: ' + v); }
})(D, 'note');
D.signals.forEach(s => ok(s.src && s.src.length, s.name + ' has no source')); D.behind.rows.forEach(s => ok(s.src && s.src.length, s.name + ' has no source'));
ok(/^\d{4}-\d\d-\d\d$/.test(D.updated), 'updated must look like 2027-01-20');

(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not here: only the data was checked.'); }
  if (chromium) {
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), day = 864e5, made = new Date(D.updated + 'T12:00:00');
    async function open(w, more) {
      more = more || {};
      const c = await browser.newContext({ viewport: { width: w, height: 850 }, reducedMotion: 'reduce' }), p = await c.newPage();
      p.on('pageerror', e => ok(false, w + ' script error: ' + e.message));
      await c.route(u => !u.href.startsWith(base), r => r.abort());
      if (more.data) await c.route('**/market-note.json', r => r.fulfill({ json: more.data }));
      if (more.gone) await c.route('**/market-note.json', r => r.fulfill({ status: 404, body: '' }));
      await p.clock.setFixedTime(new Date(+made + (more.age || 0) * day));
      await p.goto(base + 'open-deck-market.html'); await p.waitForSelector('#mk:not([aria-busy])'); return p;
    }
    for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
      const p = await open(w), f = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('#mk td,#mk th,#mk p,#mk h2,#mk h3,#mk li')].filter(e => !e.closest('thead') && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.slice(0, 30)), h1: document.querySelectorAll('h1').length, cn: !!document.getElementById('mk-cn'), old: !!document.querySelector('.mk-old'), tel: document.querySelectorAll('main a[href^=tel],main a[href^=mailto]').length }));
      ok(f.over <= 0, w + ' scrolls sideways by ' + f.over); ok(!f.cut.length, w + ' cut off: ' + f.cut); ok(f.h1 === 1 && !f.tel, w + ' h1 or contact in body'); ok(f.cn === !!(D.capacityNow.checked && D.capacityNow.lean && D.capacityNow.text), w + ' CapacityNow section'); ok(!f.old, w + ' reads as old on its own day');
      if (shots) await p.screenshot({ path: path.join(shots, 'mk-' + w + '.png'), fullPage: true });
      await p.context().close();
    }
    let p = await open(1366, { age: 45 }); ok(!await p.$('.mk-old'), '45 days is still current'); await p.context().close();
    p = await open(390, { age: 47 }); ok(/Last updated/.test(await p.textContent('.mk-old')), 'an old note says last updated'); ok(!await p.$('.now'), 'an old note marks no season as now'); if (shots) await p.screenshot({ path: path.join(shots, 'mk-old.png') }); await p.context().close();
    const cn = t => Object.assign({}, D, { capacityNow: { checked: D.updated, lean: 'tight', text: t } });
    p = await open(1366, { data: cn('Trucks out of Michigan are hard to find this week.') }); ok(await p.isVisible('#mk-cn'), 'a filled CapacityNow check shows'); if (shots) await (await p.$('#mk-cn')).screenshot({ path: path.join(shots, 'mk-cn.png') }); await p.context().close();
    for (const t of ['Around $3.', 'Up 5%.', 'Around 3 dollars.', 'One dollar more.', 'Up 5 percent.', 'Ten cents more.', 'About three per mile.', 'About three a mile.', 'About 3/mi.']) { p = await open(1366, { data: cn(t) }); ok(!await p.$('#mk-cn'), 'CapacityNow stays hidden for: ' + t); await p.context().close(); }
    p = await open(390, { gone: true }); ok(/did not load/.test(await p.textContent('#mk')), 'a missing file says so'); await p.context().close();
    await browser.close(); server.close();
  }
  console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
