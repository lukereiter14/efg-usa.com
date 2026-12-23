// node tools/test-lane-map-page.js [folder for screenshots]   Browser checks for the lane map, needs Playwright and Chromium.
// Until the real data file is here the map is drawn from a formula, marked TEST NUMBERS, handed to the browser in memory. It is not freight and never reaches the site.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = require('./make-lane-map.js'), L = require('../assets/lane-map.js'), root = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const real = fs.existsSync(T.DATA) ? JSON.parse(fs.readFileSync(T.DATA)) : null;
const D = real || T.pack({ sum: Object.fromEntries(T.CODES.map((c, k) => [c, T.STATES.flatMap((a, i) => T.STATES.map((b, j) => (i * 7919 + j * 104729 + k * 31) % 2003 < 40 ? (i * 37 + j * 91 + k * 53) % 997 : (i + j + k) % 9))])) }, { source: 'TEST NUMBERS, NOT FREIGHT', version: 'TEST', year: 2017, made: '2026-01-01' });
const M = L.model(D), FAR = L.longer(JSON.parse(fs.readFileSync(path.join(root, 'assets/us-states.json'))));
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
  const bad = p => p.evaluate(() => { const B = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()), t = B('.lm-tags text'); return { over: document.documentElement.scrollWidth - innerWidth, small: B('.lm-chip, .lm select, .lm button').filter(r => r.height < 44).length, cut: [...document.querySelectorAll('.lm button, .lm-chip, .lm h2, .lm h3, .lmt td, .lmt th, h1, h2')].filter(e => e.scrollWidth > e.clientWidth + 1 && !e.closest('.st thead')).map(e => e.outerHTML.slice(0, 60)), laps: t.some((a, i) => t.some((b, j) => j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 3 && b.top < a.bottom - 3)), tiny: t.filter(r => r.height < 9).length }; });
  const good = (f, at) => { ok(f.over <= 0, at + ' scrolls sideways by ' + f.over); ok(!f.small, at + ': ' + f.small + ' small controls'); ok(!f.cut.length, at + ' cut off: ' + f.cut); ok(!f.laps, at + ': codes overlap'); ok(!f.tiny, at + ': tiny codes'); };

  for (const w of [360, 390, 768, 1024, 1366, 1920, 2560, 3440]) {
    const p = await open('open-deck-lanes.html', w, { reducedMotion: w === 390 || w === 1920 ? 'reduce' : 'no-preference' }); await up(p); await p.evaluate(() => document.fonts.ready);
    good(await bad(p), w + ' country'); if (shots) { await p.waitForTimeout(1600); await p.screenshot({ path: shots + '/country-' + w + '.png', fullPage: true }); }
    await p.locator('.lm-chip', { hasText: 'Steel' }).click(); await p.selectOption('.lm select', 'OH'); good(await bad(p), w + ' Ohio');
    if (shots) { await p.waitForTimeout(2200); await p.screenshot({ path: shots + '/ohio-' + w + '.png', fullPage: false }); await p.locator('.lm').screenshot({ path: shots + '/ohio-map-' + w + '.png' }); }
    await p.context().close();
    const s = await open('small.html', w); await up(s); good(await bad(s), w + ' small'); ok((await text(s, '.lm-list li')).length === 5, 'small shows five'); if (shots) { await s.waitForTimeout(1600); await s.screenshot({ path: shots + '/small-' + w + '.png' }); } await s.context().close();
  }

  // what is on the map is what is in the table, for every kind of freight, and links go to that freight's page
  let p = await open('open-deck-lanes.html', 1366); await up(p);
  for (const k of L.ORDER) {
    await p.check('.lm input[value=' + k + ']'); const want = M.top(k, 8).map(l => L.tons(l.k)), got = await text(p, '.lm-list .t'); ok(got.join() === want.join(), k + ' lanes'); const lines = (await p.$$('.lm-arc')).length, all = M.drawn(k, L.DRAWN).length; ok(lines === all && (await p.$$('.lm-arc:not(.rest)')).length === want.length, k + ' lines'); ok((await p.innerText('.lm-cap')).includes('the 60 busiest lanes between states, plus each state\u2019s own busiest lane out, ' + all + ' in all. The brightest 8'), k + ' caption');
    await p.check('.lm input[value=longer]'); const long = M.drawn(k, L.DRAWN_LONG, FAR); ok((await text(p, '.lm-list .t')).join() === long.slice(0, 8).map(l => L.tons(l.k)).join() && (await p.$$('.lm-arc')).length === long.length && (await p.innerText('.lm-cap')).includes('the 40 busiest lanes between states of 500 miles or more, plus each state\u2019s own busiest lane out at that distance, ' + long.length + ' in all'), k + ' longer'); await p.check('.lm input[value=any]');
    ok((await p.$$eval('.lmt .ln', (t, i) => [...t[i].querySelectorAll('td')].map(e => e.textContent).join(), L.ORDER.indexOf(k))) === M.top(k, 10).map(l => L.tons(l.k)).join(), k + ' table'); ok(await p.getAttribute('.lm-links a', 'href') === L.FREIGHT[k].page, k + ' link');
  }
  // keyboard: arrow keys change the freight, tab reaches the state list, a lane opens its state
  await p.focus('.lm input[value=pipe]'); await p.keyboard.press('ArrowUp'); ok(await p.isChecked('.lm input[value=concrete]'), 'arrow key'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.tagName) === 'SELECT', 'tab to state');
  await p.selectOption('.lm select', 'MI'); ok(/freight=concrete&state=MI/.test(p.url()), p.url()); const v = M.state('concrete', 'MI'); ok((await text(p, '.lm-tot')).join().includes(L.tons(v.leaves)) && (await text(p, '.lm-stay'))[0].includes(L.tons(v.stays)), 'Michigan totals');
  ok((await p.$$('.lm-links a')).length === 2, 'state limits link'); await p.focus('.lm-list button'); ok(await p.$('.lm-arc.on') && await p.$('.one'), 'focus lights one lane'); await p.keyboard.press('Enter'); ok(await p.inputValue('.lm select') === v.out[0].to, 'a lane opens the other state'); ok(await p.evaluate(() => document.activeElement.tagName) === 'SELECT', 'focus is kept');
  ok((await p.innerText('.lm-cap')).includes((await p.$$('.lm-arc')).length + ' in all'), 'state caption counts its lines');
  // a mouse and the same address again
  const spot = async (q, c) => { const b = await q.locator('.lm-land path[data-s=' + c + ']').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await p.locator('.lm-map').scrollIntoViewIfNeeded(); await p.mouse.click(...await spot(p, 'CO')); ok(await p.inputValue('.lm select') === 'CO', 'click Colorado'); await p.mouse.click(...await spot(p, 'CO')); ok(await p.inputValue('.lm select') === '', 'click again for the country');
  await p.goto(base + 'open-deck-lanes.html?freight=lumber&state=ga'); await up(p); ok(await p.isChecked('.lm input[value=lumber]') && await p.inputValue('.lm select') === 'GA', 'address opens the same view');
  await p.goto(base + 'open-deck-lanes.html?lanes=longer&state=TX'); await up(p); ok(await p.isChecked('.lm input[value=longer]') && (await text(p, '.lm-list .t')).join() === ['out', 'into'].flatMap(d => M.state('all', 'TX', FAR)[d].slice(0, 5)).map(l => L.tons(l.k)).join(), 'longer lanes of one state');
  await p.goto(base + 'open-deck-lanes.html?freight=x&state=zz'); await up(p); ok(await p.isChecked('.lm input[value=all]') && await p.inputValue('.lm select') === '', 'a wrong address opens the country'); await p.context().close();
  // a thumb finds Rhode Island and Delaware on a phone
  p = await open('open-deck-lanes.html', 390, { hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); await up(p);
  for (const c of ['RI', 'DE', 'TX']) { await p.locator('.lm-map').scrollIntoViewIfNeeded(); await p.touchscreen.tap(...await spot(p, c)); ok(await p.inputValue('.lm select') === c, 'tap ' + c + ' gave ' + await p.inputValue('.lm select')); }
  ok(await p.evaluate(() => document.getAnimations().filter(a => a.effect.target.closest('.lm-arcs')).length) === 0 && await p.$$eval('.lm-arc .l', a => a.every(e => getComputedStyle(e).strokeDasharray === 'none')), 'reduced motion: still and complete'); await p.context().close();
  // on a phone a tap on any state's dot opens that state, and a tap well inside a big state does not go to its small neighbor
  for (const w of [360, 390]) {
    p = await open('open-deck-lanes.html', w, { hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); await up(p); await p.locator('.lm-map').scrollIntoViewIfNeeded();
    const US = JSON.parse(fs.readFileSync(path.join(root, 'assets/us-states.json'))), wrong = [], hit = {};
    const tap = async (x, y) => { await p.selectOption('.lm select', ''); const b = await p.locator('.lm-map svg').boundingBox(), z = b.width / 978; await p.touchscreen.tap(b.x + (x + 6) * z, b.y + y * z); return p.inputValue('.lm select'); };
    for (const c of T.STATES) { const g = await tap(US[c][1], US[c][2]); if (g !== c) wrong.push(c + ' gave ' + (g || 'nothing')); }
    ok(!wrong.length, w + ' dots: ' + wrong.join(', '));
    for (const c of ['PA', 'NY', 'VA']) { const pts = await p.$eval('.lm-land path[data-s=' + c + ']', e => { const b = e.getBBox(), s = e.ownerSVGElement, a = []; for (let x = b.x + 4; x < b.x + b.width; x += 12) for (let y = b.y + 4; y < b.y + b.height; y += 12) { const q = s.createSVGPoint(); q.x = x; q.y = y; if (e.isPointInFill(q)) a.push([x, y]); } return a; }); let y = 0; const miss = {}; for (const q of pts) { const g = await tap(...q); if (g === c) y++; else miss[g] = (miss[g] || 0) + 1; } hit[c] = y + '/' + pts.length + ' ' + JSON.stringify(miss); ok(y / pts.length >= .7, w + ' inside ' + c + ': ' + hit[c] + ' ' + JSON.stringify(miss)); }
    console.log(w + ' wide, taps inside the state that open it: ' + JSON.stringify(hit)); await p.context().close();
  }
  // motion ends by itself
  p = await open('open-deck-lanes.html', 1366); await up(p); await p.waitForTimeout(6500); ok(!await p.$('.run'), 'the map comes to rest'); await p.context().close();
  // small one carries the choice to the full page
  p = await open('small.html', 390); await up(p); await p.selectOption('.lm select', 'IN'); ok(await p.locator('.lm-links a').last().getAttribute('href') === 'open-deck-lanes.html?freight=steel&state=IN', 'small link'); await p.context().close();
  // no figures: the page says so, the small one leaves nothing behind
  give = false; p = await open('open-deck-lanes.html', 390); await p.waitForSelector('.lm-none .lnone'); ok(await p.isHidden('[data-lane-map]') && await p.$('meta[name=robots]') && !(await p.$('.lmt table')), 'page without figures'); if (shots) await p.screenshot({ path: shots + '/nodata-390.png', fullPage: true }); await p.context().close();
  p = await open('small.html', 390); await p.waitForTimeout(500); ok(await p.isHidden('[data-lane-map]'), 'small without figures'); await p.context().close();
  p = await open('open-deck-lanes.html', 390, { javaScriptEnabled: false }); ok(await p.locator('#map').innerText().then(s => /needs JavaScript/.test(s)), 'no script'); await p.context().close();
  ok(!errors.length, errors.join('; ')); await browser.close(); server.close();
  console.log((real ? 'real data' : 'TEST NUMBERS, no data file yet') + ': ' + (n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
