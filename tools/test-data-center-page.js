// Checks for data-center-freight.html.   node tools/test-data-center-page.js [folder for pictures]   (needs Playwright and Chromium)
// Holds each model's figures as read from the maker's sheet, compares them with the page, and works out the trailer again.
// Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { evaluate, overLine } = require('../assets/quote-tools.js');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));

// inches (length, width, height), pounds, the host of the sheet, words the page must use for what is counted
const MODELS = {
  md500: [154.4, 71.0, 67.3, 10435, 'generac.com', /Open set, no tank/],
  kd1000: [166.3, 78.2, 86.6, 17821, 'techcomm.kohler.com', /\(wet\)/],
  md2000: [241.9, 106.8, 123.5, 36220, 'generac.com', /Open set, no tank/],
  md2000e: [373.0, 122.0, 185.3, 48235, 'generac.com', /Level 1 sound enclosure, no tank/],
  c175: [322.1, 117.5, 134.2, 50500, 'emc.cat.com', /Dry weight/],
  xv500: [594, 88, 99, 27337, 'www.carrier.com', /Whole chiller/],
  nc8403: [218, 100.75, 143.25, 7411, 'spxcooling.com', /Shipping weight/],       // sheet: W 18'2", L 8'4 3/4", H 11'11 1/4"
  pm1000: [504, 144, 144, 95000, 'www.vertiv.com', /top transport weight/],       // sheet: enclosure 42 ft x 12 ft x 12 ft
  ge2500: [96, 88, 87, 13794, 'www.gevernova.com', /Typical unit/],
  exl: [104.5, 36.0, 79.1, 4667, 'www.vertiv.com', /unpacked/]
};
const FR = { '\u00bc': .25, '\u00bd': .5, '\u00be': .75 };
function inches(s) {   // "154.4 x 71.0 x 67.3 in", "42 ft x 12 ft x 12 ft", 18'2" x 8'4¾" x 11'11¼"
  return s.replace(/ in$/, '').split(' x ').map(t => {
    let m; if ((m = t.match(/^(\d+) ft$/))) return m[1] * 12;
    if ((m = t.match(/^(\d+)'(\d+)([\u00bc-\u00be])?"$/))) return m[1] * 12 + +m[2] + (FR[m[3]] || 0);
    return parseFloat(t);
  });
}

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  async function open(width) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, reducedMotion: 'reduce' });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) errors.push('missing ' + r.url()); });
    await page.goto(base + 'data-center-freight.html', { waitUntil: 'load' }); return page;
  }
  let p = await open(1366);
  const rows = await p.$$eval('tr[data-m]', a => a.map(r => { const c = [...r.children], s = c[4].querySelector('small'), z = c[1].querySelector('small'); return { id: r.dataset.m, size: c[1].querySelector('b').textContent, about: z ? z.textContent : '', lb: c[2].textContent, counts: c[3].textContent, host: c[3].querySelector('a').hostname, trailer: c[4].querySelector('b').textContent, why: s.textContent }; }));
  eq(rows.map(r => r.id).sort(), Object.keys(MODELS).sort(), 'every model once, none unknown');
  for (const r of rows) {
    const [l, w, h, wt, host, words] = MODELS[r.id] || [], v = evaluate([{ l, w, h, wt }]);
    eq(inches(r.size), [l, w, h], r.id + ' size'); ok(r.lb === wt.toLocaleString('en-US') + ' lb', r.id + ' weight: ' + r.lb);
    if (r.about) eq(inches(r.about.replace('About ', '')), [l, w, h].map(Math.ceil), r.id + ' in feet, rounded up');
    ok(r.trailer === v.name, r.id + ' trailer: page ' + r.trailer + ', worked out ' + v.name);
    ok(overLine(v) ? r.why.startsWith(overLine(v)) : !/over legal/i.test(r.why), r.id + ' permit line: ' + r.why);
    ok(/Height is close/.test(r.why) === v.close.height, r.id + ' close height'); ok(!/room to spare/.test(r.why) || v.fit === 'yes', r.id + ' room to spare');
    ok(/needs a longer or measured deck/.test(r.why) === v.close.length, r.id + ' close length: ' + r.why);
    if (r.id === 'exl') ok(/Tarped, or on a conestoga/.test(r.why), 'the UPS row says it rides covered');
    if (r.id === 'pm1000') ok(/for the 42 ft enclosure/.test(r.counts), 'the module row says which length the trailer is for');
    ok(r.host === host && words.test(r.counts), r.id + ' source and what it counts');
  }
  ok(await p.locator('.dce tbody tr').count() === 7, 'seven kinds of equipment');
  const body = await p.$eval('main', m => m.innerText);
  ok(/not a rule/.test(body), 'order of arrival is labelled practice'); ok(await p.locator('#questions .pt').count() === 4, 'four questions');
  eq(await p.$$eval('main a', a => a.map(x => x.getAttribute('href')).filter(h => /^(tel|mailto|sms):|approved-vendor|send-a-load/.test(h))), [], 'no contact, vendor or quote link in the body');
  for (const f of ['crane-day-planner', 'project-freight', 'load-plan', 'hvac-rooftop-units-freight', 'transformers-electrical-freight']) ok(await p.locator('main a[href="' + f + '.html"]').count() > 0, 'links to ' + f);
  // the questions search engines read are the ones on the page
  const ld = await p.$$eval('script[type="application/ld+json"]', a => a.map(s => JSON.parse(s.textContent)).find(o => o['@type'] === 'FAQPage').mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
  eq(await p.$$eval('#questions .pt', a => a.map(x => [x.children[0].textContent, x.children[1].textContent])), ld, 'same questions in the search data');
  await p.context().close();
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    p = await open(w);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll at ' + w);
    ok(await p.$$eval('main td', a => a.every(c => c.scrollWidth <= c.clientWidth + 1)), 'every cell holds its words at ' + w);
    ok(await p.locator('h1').count() === 1, 'one h1 at ' + w);
    if (shots) await p.screenshot({ path: path.join(shots, 'dc-' + w + '.png'), fullPage: true });
    await p.context().close();
  }
  eq(errors, [], 'page errors');
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
