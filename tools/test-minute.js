// The one-minute rule on the longest pages: the answer stands open, the detail is folded, and nothing checked was lost on the way.
// node tools/test-minute.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
// tools/minute-keep.json holds each page's source links and anchors as they stood before the pages were folded (f0926c5). A link leaves that list only when its fact leaves the page on purpose.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), KEEP = require('./minute-keep.json');
const MOST = { 'size-weight-limits-by-state.html': 6, 'securement-guide.html': 6, 'oversize-permits-guide.html': 6, 'load-prep-guide.html': 6, 'tank-shipping-guide.html': 6, 'data-center-freight.html': 4 };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
// facts read from the regulation, held here by hand: [page, words]
const FACTS = [
  ['securement-guide.html', ['at least half its weight', 'Over 10 to 20 ft 3 2', 'Over 40 to 50 ft 6 5', 'Four is the minimum', '26,400 lb', '13,200 lb', '6,600 lb', '0.8 g forward', '5,000 lb or more', '10,000 lb or more', 'over 11,000 lb', 'decide the final securement']],
  ['oversize-permits-guide.html', ['102 in', '13.6 to 14.6 feet', '20,000 lb', '34,000 lb', '80,000 lb', '51 ft', '79,875', '8 work hours', '12 business hours', '7 business days', '10 working days', '16 ft, 15 ft, 150 ft', '25 percent on concrete and 35 percent', 'We line up the permits and the escorts with the carrier that hauls it']],
  ['load-prep-guide.html', ['8\'6" is 102 inches', '4, 6 and 8 ft', '8\' by 8\' of room']],
  ['data-center-freight.html', ['36,220 lb', '48,235 lb', '50,500 lb', '95,000 lb', 'not a rule', 'over 53 ft']],
  ['tank-shipping-guide.html', ['no room to spare', 'at least 4 tiedowns', 'at least 9,000 lb', '102 inches']]
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(b); }));
  await new Promise(d => server.listen(0, '127.0.0.1', d));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  const open = async (url, w, h, more) => {
    const c = await browser.newContext(Object.assign({ viewport: { width: w, height: h } }, more)); await c.route(u => !u.href.startsWith(base), r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errors.push(url + ' ' + e.message)); await p.goto(base + url, { waitUntil: 'load' }); await p.waitForTimeout(150); return p;
  };
  const flat = 'document.querySelector("main").textContent.replace(/\\s+/g, " ")';
  for (const f in MOST) {
    let p = await open(f, 393, 852, { reducedMotion: 'reduce' });
    const s = await p.evaluate(() => ({ h: document.querySelector('main').offsetHeight / 852, open: [...document.querySelectorAll('main details[open]')].length, folds: document.querySelectorAll('main details.f').length,
      small: [...document.querySelectorAll('main details.f>summary,main .jmp a,main select')].filter(e => e.getBoundingClientRect().height && e.getBoundingClientRect().height < 44).length,
      noname: [...document.querySelectorAll('main summary')].filter(e => !e.textContent.trim()).length, h1: document.querySelectorAll('h1').length,
      quote: [...document.querySelectorAll('main a')].filter(a => !/^https?:/.test(a.getAttribute('href')) && /send-a-load|request-a-quote|approved-vendor|portal|tel:|mailto:/.test(a.getAttribute('href'))).length,
      jump: [...document.querySelectorAll('main a[href^="#"]')].filter(a => !document.getElementById(a.getAttribute('href').slice(1))).map(a => a.getAttribute('href')),
      draw: document.querySelectorAll('main svg:not(.usm)').length, twice: (() => { const t = [...document.querySelectorAll('main p,main li,main dd')].filter(e => !e.closest('.srtab,.lim,.srpart') && !e.querySelector('p,li')).map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(x => x.length > 45); return t.filter((x, i) => t.indexOf(x) !== i); })() }));
    ok(s.h <= MOST[f], f + ' is ' + s.h.toFixed(2) + ' phone screens, at most ' + MOST[f]); ok(!s.open && s.folds > 2, f + ' opens folded, ' + s.folds + ' folds');
    ok(!s.small, f + ' has ' + s.small + ' small places to press'); ok(!s.noname && s.h1 === 1, f + ' headings'); ok(!s.quote, f + ' has a second quote, vendor, portal or contact link in the page');
    ok(!s.jump.length, f + ' links to missing places: ' + s.jump); ok(!s.draw, f + ' has a drawing'); ok(!s.twice.length, f + ' says it twice: ' + s.twice.slice(0, 2));
    // every anchor opens what it is in
    for (const id of (KEEP[f] || { ids: [] }).ids) {
      const seen = await p.evaluate(async id => { const e = document.getElementById(id); if (!e) return 'missing'; location.hash = id; await new Promise(r => setTimeout(r, 60)); for (let d = e; d; d = d.parentElement) if (d.nodeName === 'DETAILS' && !d.open) return 'shut'; const y = e.getBoundingClientRect(); return y.top < innerHeight && y.bottom > 0 ? '' : 'off screen at ' + Math.round(y.top); }, id);
      ok(!seen, f + '#' + id + ' ' + seen);
    }
    const have = await p.$$eval('main a[href^="http"]', a => a.map(x => x.getAttribute('href'))); for (const u of (KEEP[f] || { links: [] }).links) ok(have.includes(u), f + ' lost its source ' + u);
    const t = await p.evaluate(flat); for (const [g, w] of FACTS) if (g === f) for (const x of w) ok(t.replace(/(\d+ ft)(\d)(\d)/g, '$1 $2 $3').includes(x) || t.includes(x), f + ' lost "' + x + '"');
    const low = (await p.evaluate(() => document.querySelector('main').innerText + [...document.querySelectorAll('main details')].map(d => d.textContent).join(' ')));
    const bad = low.match(/\bbroker|\bpartner|\bdesk\b|\bfounder|[\u2013\u2014]|\bI\b(?! and)|\bmy\b|we pull permits|we run escorts/i); ok(!bad, f + ' wording: ' + bad);
    // paper: every fold opens, then closes again
    await p.evaluate(() => { document.querySelectorAll('main details[open]').forEach(d => { d.open = false; }); dispatchEvent(new Event('beforeprint')); }); ok(await p.locator('main details:not([open])').count() === 0, f + ' prints folded');
    await p.evaluate(() => dispatchEvent(new Event('afterprint'))); ok(await p.locator('main details[open]').count() === 0, f + ' stays open after printing');
    // the questions a search engine reads are on the page, word for word
    const ld = await p.$$eval('script[type="application/ld+json"]', a => a.map(x => JSON.parse(x.textContent)).filter(x => x['@type'] === 'FAQPage').flatMap(x => x.mainEntity.map(q => [q.name, q.acceptedAnswer.text])));
    for (const [q, a] of ld) ok(t.includes(q) && t.includes(a.replace(/\s+/g, ' ')), f + ' search data says what the page does not: ' + q);
    await p.context().close();
    // no sideways scroll and nothing cut, folds open, narrow to very wide
    for (const w of [360, 600, 720, 900, 1024, 1440, 2560, 3440]) {
      p = await open(f, w, 900); await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; }));
      const o = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('main :is(td,tbody th,p,li,dd,dt,h1,h2,h3,summary,table)')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('details:not([open])') && !e.classList.contains('vh') && r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline'; }).map(e => e.nodeName + ' ' + e.textContent.trim().slice(0, 30)).slice(0, 3)]);
      ok(o[0] <= 0 && !o[1].length, f + ' at ' + w + ': ' + JSON.stringify(o)); await p.context().close();
    }
    // no script: the folds still open by hand
    p = await open(f, 393, 852, { javaScriptEnabled: false }); await p.locator('main details.f>summary').first().click(); ok(await p.locator('main details.f').first().evaluate(d => d.open), f + ' without script'); await p.context().close();
  }
  ok(!errors.length, 'script errors: ' + errors.slice(0, 3)); await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
