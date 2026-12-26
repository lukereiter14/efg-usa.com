// node tools/test-lane-map-page.js [folder for screenshots]   Browser checks for the lane map, needs Playwright and Chromium.
// Until the real data file is here the map is drawn from a formula, marked TEST NUMBERS, handed to the browser in memory. It is not freight and never reaches the site.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = require('./make-lane-map.js'), L = require('../assets/lane-map.js'), root = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const real = fs.existsSync(T.DATA) ? JSON.parse(fs.readFileSync(T.DATA)) : null;
const D = real || T.pack({ sum: Object.fromEntries(T.CODES.map((c, k) => [c, T.STATES.flatMap((a, i) => T.STATES.map((b, j) => (i * 7919 + j * 104729 + k * 31) % 2003 < 40 ? (i * 37 + j * 91 + k * 53) % 997 : (i + j + k) % 9))])) }, { source: 'TEST NUMBERS, NOT FREIGHT', version: 'TEST', year: 2017, made: '2026-01-01' });
const M = L.model(D);
(async () => {
  let give = true;
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u), send = b => { r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(b); };
    if (u === '/assets/lane-map-data.json') return give ? send(JSON.stringify(D)) : (r.statusCode = 404, r.end());
    if (u === '/small.html') return send('<!doctype html><meta name=viewport content="width=device-width"><link rel=stylesheet href=assets/site.css><link rel=stylesheet href=assets/look.css><link rel=stylesheet href=assets/lane-map.css><section class="band dark"><div class=pad><div class=in><div data-lane-map=small data-freight=steel hidden></div></div></div></section><script src=assets/lane-map.js></script>');
    if (u === '/open-deck-lanes.html') return send(T.page(fs.readFileSync(T.PAGE, 'utf8'), give ? D : null));
    fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } send(b); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  const open = async (url, w, more) => { const c = await browser.newContext(Object.assign({ viewport: { width: w, height: w < 700 ? 800 : 900 } }, more)); await c.route(u => !u.href.startsWith(base), r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => errors.push(url + ' ' + e.message)); await p.goto(base + url, { waitUntil: 'load' }); return p; };
  const up = p => p.waitForSelector('.lm:not([hidden]) .lm-arc', { state: 'attached' });
  const text = (p, s) => p.$$eval(s, a => a.map(e => e.textContent));
  const bad = p => p.evaluate(() => { const B = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()), t = B('.lm-tags text'); return { over: document.documentElement.scrollWidth - innerWidth, small: B('.lm-links a').filter(r => r.height < 44).length, cut: [...document.querySelectorAll('.lm li, .lm h2, .lm h3, .lmt td, .lmt th, h1, h2')].filter(e => e.scrollWidth > e.clientWidth + 1 && !e.closest('.st thead')).map(e => e.outerHTML.slice(0, 60)), laps: t.some((a, i) => t.some((b, j) => j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 3 && b.top < a.bottom - 3)), tiny: t.filter(r => r.height < 9).length }; });
  const good = (f, at) => { ok(f.over <= 0, at + ' scrolls sideways by ' + f.over); ok(!f.small, at + ': ' + f.small + ' small controls'); ok(!f.cut.length, at + ' cut off: ' + f.cut); ok(!f.laps, at + ': codes overlap'); ok(!f.tiny, at + ': tiny codes'); };

  for (const w of [360, 390, 768, 1024, 1366, 1920, 2560, 3440]) {
    const p = await open('open-deck-lanes.html', w, { reducedMotion: w === 390 || w === 1920 ? 'reduce' : 'no-preference' }); await up(p); await p.evaluate(() => document.fonts.ready);
    good(await bad(p), w + ' country'); if (shots) { await p.waitForTimeout(1600); await p.screenshot({ path: shots + '/country-' + w + '.png', fullPage: true }); }
    await p.context().close();
    const s = await open('small.html', w); await up(s); good(await bad(s), w + ' small'); ok((await text(s, '.lm-list li')).length === 5, 'small shows five'); if (shots) { await s.waitForTimeout(1600); await s.screenshot({ path: shots + '/small-' + w + '.png' }); } await s.context().close();
  }

  // what is on the map is what is in the table, and the only thing to press is the kind of freight (Luke, Dec 26)
  let p = await open('open-deck-lanes.html', 1366); await up(p);
  { const want = M.top('all', 8).map(l => L.tons(l.k)), all = M.drawn('all', L.DRAWN).length; ok((await text(p, '.lm-list .t')).join() === want.join(), 'lanes'); ok((await p.$$('.lm-arc')).length === all && (await p.$$('.lm-arc:not(.rest)')).length === want.length, 'lines');
    ok((await p.innerText('.lm-cap')).includes('the 60 busiest lanes between states, plus each state\u2019s own busiest lane out, ' + all + ' in all. The brightest 8'), 'caption'); ok(await p.getAttribute('.lm-links a', 'href') === L.FREIGHT.all.page, 'link'); }
  for (const k of L.ORDER) ok((await p.$$eval('.lmt .ln', (t, i) => [...t[i].querySelectorAll('td')].map(e => e.textContent).join(), L.ORDER.indexOf(k))) === M.top(k, 10).map(l => L.tons(l.k)).join(), k + ' table');
  ok(await p.locator('main input, main select, main form').count() === 0 && await p.locator('main button').count() === 6, 'nothing to fill in, six freight buttons');
  for (const k of L.ORDER.slice(1).concat('all')) {
    await p.locator('.lm-pick button').nth(L.ORDER.indexOf(k)).click();
    const top = L.model(D).top(k, 1)[0];
    ok((await p.innerText('.lm-list h3')) === L.FREIGHT[k].name && (await p.innerText('.lm-list li .t')) === L.tons(top.k) && await p.locator('.lm-list li').count() === 8 && await p.locator('.lm-pick [aria-pressed=true]').count() === 1, 'pick ' + k);
  }
  await p.locator('.lm-list li').first().hover(); ok(await p.$('.lm-arc.on') && await p.$('.one'), 'a mouse over a row lights its lane');
  await p.goto(base + 'open-deck-lanes.html?freight=lumber&state=ga'); await up(p); ok((await text(p, '.lm-list .t')).join() === M.top('all', 8).map(l => L.tons(l.k)).join(), 'an old link with a choice in it still opens the map'); await p.context().close();
  p = await open('open-deck-lanes.html', 390, { reducedMotion: 'reduce' }); await up(p);
  ok(await p.evaluate(() => document.getAnimations().filter(a => a.effect.target.closest('.lm-arcs')).length) === 0 && await p.$$eval('.lm-arc .l', a => a.every(e => getComputedStyle(e).strokeDasharray === 'none')), 'reduced motion: still and complete'); await p.context().close();
  // motion ends by itself
  p = await open('open-deck-lanes.html', 1366); await up(p); await p.waitForTimeout(6500); ok(!await p.$('.run'), 'the map comes to rest'); await p.context().close();
  // the small one shows its freight and leads to the full page
  p = await open('small.html', 390); await up(p); ok((await text(p, '.lm-list .t')).join() === M.top('steel', 5).map(l => L.tons(l.k)).join() && await p.locator('.lm-links a').last().getAttribute('href') === 'open-deck-lanes.html', 'small one'); await p.context().close();
  // no figures: the page says so, the small one leaves nothing behind
  give = false; p = await open('open-deck-lanes.html', 390); await p.waitForSelector('.lm-none .lnone'); ok(await p.isHidden('[data-lane-map]') && await p.$('meta[name=robots]') && !(await p.$('.lmt table')), 'page without figures'); if (shots) await p.screenshot({ path: shots + '/nodata-390.png', fullPage: true }); await p.context().close();
  p = await open('small.html', 390); await p.waitForTimeout(500); ok(await p.isHidden('[data-lane-map]'), 'small without figures'); await p.context().close();
  p = await open('open-deck-lanes.html', 390, { javaScriptEnabled: false }); ok(await p.locator('#map').innerText().then(s => /needs JavaScript/.test(s)), 'no script'); await p.context().close();
  ok(!errors.length, errors.join('; ')); await browser.close(); server.close();
  console.log((real ? 'real data' : 'TEST NUMBERS, no data file yet') + ': ' + (n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
