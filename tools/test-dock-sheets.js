// node tools/test-dock-sheets.js [folder for screenshots]   The load sheets and the vendor file: facts, rules, print. Needs Playwright, Chromium and pdftotext.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { SHEETS, pages } = require('./make-dock-sheets.js'), H = require('./page-parse.js'), root = path.join(__dirname, '..'), shots = process.argv[2];
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), main = f => H.all(H.parse(read(f)), 'main')[0];
const flat = s => s.replace(/[’‘]/g, "'").replace(/[”“]/g, '"').replace(/\s+/g, ' '), text = f => flat(H.text(main(f)));
const TY = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml', pdf: 'application/pdf' };

// the figures are the ones the trailer pages and the equipment page already carry
{
  const eq = text('equipment.html');
  for (const s of SHEETS) { const own = eq + ' ' + text(s.page); for (const [k, v] of s.deck) for (const x of v.match(/\d[\d,]*(?:'(?:\d+"?)?|(?= lb| to))/g) || []) ok(own.includes(x), s.id + ': ' + k + ' ' + x + ' is not on ' + s.page + ' or equipment.html'); }
  const guide = read('securement-guide.html');
  for (const f of new Set(read('dock-load-sheets.html').match(/section-393\.\d+/g))) ok(guide.includes(f) || read('flatbed-freight.html').includes(f), f + ' is not a rule the site already links');
}
// 49 CFR 393.110: one tiedown to 5' and 1,100 lb, two to 10', then one more for each 10' or part of it
for (const s of SHEETS.filter(s => s.count)) for (const m of s.count.matchAll(/<th scope="row">Over (\d+)', up to (\d+)'<\/th><td>(\d)<\/td>/g)) ok(+m[3] === (+m[2] <= 10 ? 2 : 2 + Math.ceil((+m[2] - 10) / 10)), s.id + ' tiedowns to ' + m[2]);
ok(!SHEETS.find(s => s.id === 'rgn').count, 'a machine on an RGN follows 393.130, not the count by length');

// the vendor page says what the capability sheet and the vetting page say
{
  const cap = flat(execFileSync('pdftotext', ['-layout', path.join(root, 'assets/efg-capability-sheet.pdf'), '-'], { encoding: 'utf8' })), v = text('vendor-file.html'), site = ['approved-vendor.html', 'carrier-vetting.html', 'credit.html', 'how-we-work.html'].map(text).join(' ');
  for (const x of ['486031', '4448286', '488510', 'Resolve Logistics Inc']) ok(v.includes(x) && (cap + site).includes(x), 'vendor file: ' + x);
  for (const x of ['24 to 48 hours', 'twice a day', 'efg-usa.com/credit']) ok(v.includes(x), 'vendor file says ' + x);
  ok(/24 to 48 hours/.test(site) && /twice a day/i.test(site + cap), 'both stand elsewhere on the site');
}
// the owner's rules, in the page and not only in the voice test
for (const f of Object.keys(pages)) {
  const t = text(f), m = main(f), links = H.all(m, 'a').map(a => a.attrs.href);
  ok(!/[\u2013\u2014]|broker|partner|\bdesk\b|founder|pull permits|run escorts/i.test(t.replace(/Luke Reiter, President[^e]*?luke\.reiter@efg-usa\.com/, '')), f + ' has a word the owner does not use');
  ok(!links.some(h => /^(tel|mailto|sms):|portal|send-a-load|approved-vendor/.test(h)) && !/Request a quote/i.test(t), f + ' has a second quote, contact or portal link');
  ok(!/<img/.test(H.all(m, 'img').length ? '<img' : ''), f + ' needs no picture');
  for (const i of H.all(m, 'input')) ok(i.attrs['aria-label'] || i.attrs.type === 'checkbox' || H.all(m, 'label').some(l => l.attrs.for === i.attrs.id), f + ' input without a label');
  ok(!H.all(m, 'form').length, f + ' has nothing to send');
}
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TY[f.split('.').pop()] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch(), errs = [];
  const open = async (u, w, more) => { const c = await b.newContext(Object.assign({ viewport: { width: w, height: w < 700 ? 852 : 900 } }, more)), p = await c.newPage(); p.sent = []; p.on('request', q => { if (q.method() !== 'GET') p.sent.push(q.url()); }); p.on('pageerror', e => errs.push(u + ' ' + e.message)); await p.route(x => !x.href.startsWith(base), r => r.abort()); await p.goto(base + u, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); return p; };
  const count = buf => (buf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;
  for (const w of [360, 393, 768, 1440, 3440]) for (const f of Object.keys(pages)) {
    const p = await open(f, w); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), f + ' scrolls sideways at ' + w);
    if (shots) await p.screenshot({ path: shots + '/' + f + '-' + w + '.png', fullPage: true }); await p.context().close();
  }
  // each sheet: shown alone, one letter page from a phone and from a computer, with room to spare, and the PDF in the folder says the same
  const all = SHEETS.map(s => ['dock-load-sheets.html#' + s.id, '#' + s.id, 'load-sheet-' + s.id]).concat([['vendor-file.html', '#vendor-file', 'efg-vendor-file']]);
  for (const [u, id, pdf] of all) for (const w of [393, 1440]) {
    const p = await open(u, w); ok(await p.locator('.sh:visible').count() === 1 && await p.isVisible(id), u + ' shows one sheet');
    ok((await p.getAttribute('[data-pdf]', 'href').catch(() => null) || 'x' + pdf).includes(pdf), u + ' offers its own PDF');
    ok(count(await p.pdf({ format: 'Letter', preferCSSPageSize: true, printBackground: true })) === 1, u + ' prints on one page from ' + w);
    // the paper is laid out at its own width (8.5in less the margins): the last line of the sheet must end above the foot, with nothing cut
    await p.setViewportSize({ width: 710, height: 970 }); await p.emulateMedia({ media: 'print' });
    const room = await p.evaluate(s => { const a = document.querySelector(s), f = a.querySelector('footer').getBoundingClientRect(), l = [...a.querySelectorAll('.out .ln')].pop().getBoundingClientRect(); return { gap: f.top - l.bottom, cut: a.scrollHeight - a.clientHeight, bars: [...document.querySelectorAll('header.sh-top, .btn, .pk')].filter(e => e.offsetParent).length }; }, id);
    ok(room.gap >= 14 && room.cut <= 1 && !room.bars, u + ' on paper: ' + JSON.stringify(room)); await p.context().close();
    if (w === 1440) { const words = s => flat(s).toLowerCase().replace(/[^a-z0-9]+/g, ''), t = words(execFileSync('pdftotext', ['-raw', path.join(root, 'assets/sheets', pdf + '.pdf'), '-'], { encoding: 'utf8' })), m = H.all(main(u.split('#')[0]), x => x.attrs && x.attrs.id === id.slice(1))[0]; for (const x of H.all(m, y => ['h2', 'h3', 'dd', 'li', 'label', 'th'].includes(y.tag))) ok(t.includes(words(H.text(x))), pdf + '.pdf is behind the page: ' + H.text(x).slice(0, 50) + ' (run make-dock-sheets.js --pdf)'); }
  }
  // from a trailer page every sheet opens at the top of the page, each time, also when the pictures and fonts come late
  for (const s of SHEETS) for (let i = 0; i < 3; i++) { const p = await open(s.page, 393, { isMobile: true, hasTouch: true }); await p.locator(`main a[href="dock-load-sheets.html#${s.id}"]`).evaluate(a => a.click()); await p.waitForURL('**/dock-load-sheets.html#' + s.id); await p.waitForLoadState('load'); await p.waitForTimeout(500); ok(await p.evaluate(() => scrollY) === 0 && await p.isVisible('#' + s.id), s.id + ' lands at ' + await p.evaluate(() => scrollY)); await p.context().close(); }
  // what is typed goes to the same line on the next sheet and nowhere else
  { const p = await open('dock-load-sheets.html', 1440); await p.getByLabel('Load or PO number').first().fill('TEST 1'); await p.click('.pk a[href="#rgn"]'); ok(await p.locator('#rgn').getByLabel('Load or PO number').inputValue() === 'TEST 1', 'typed text follows'); ok(await p.locator('.pk [aria-current]').innerText() === 'RGN', 'the pick is marked');
    ok(!p.sent.length && await p.evaluate(() => !(JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.cookie).includes('TEST')), 'nothing sent, nothing kept');
    await p.evaluate(() => { window.print = () => { window.printed = 1; }; }); await p.click('[data-print]'); ok(await p.evaluate(() => window.printed), 'the button prints'); await p.context().close(); }
  // no script: every sheet is there, and each prints on a page of its own
  { const p = await open('dock-load-sheets.html', 1440, { javaScriptEnabled: false }); ok(await p.locator('.sh:visible').count() === 5 && await p.isHidden('[data-print]'), 'no script: five sheets'); ok(count(await p.pdf({ format: 'Letter', preferCSSPageSize: true })) === 5, 'no script: five pages'); await p.context().close(); }
  // the pages that lead here still do
  for (const [f, h] of SHEETS.map(s => [s.page, 'dock-load-sheets.html#' + s.id]).concat([['load-prep-guide.html', 'dock-load-sheets.html'], ['securement-guide.html', 'dock-load-sheets.html'], ['approved-vendor.html', 'vendor-file.html']])) ok(read(f).split(`href="${h}"`).length === 2, f + ' links once to ' + h);
  ok(!errs.length, errs.join('; ')); await b.close(); srv.close(); console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
