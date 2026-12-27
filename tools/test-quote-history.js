// EFG Portal, quote history: the switch, the list, one quote, and its answer, in the public sample; and that the real portal shows none of it.  node tools/test-quote-history.js   (needs Playwright and Chromium)
// Everything outside this folder is caught and answered here. No real portal, form or person is touched.  SHOTS=folder saves pictures and stops there.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, read = f => fs.readFileSync(path.join(root, f), 'utf8');

// ================================================================ the files
const js = read('assets/quote-page.js'), css = read('assets/quote-page.css'), sample = read('portal-sample.html'), real = read('portal.html');
ok(!/fetch\(|XMLHttpRequest|https?:|Storage|\bstyle=|\son\w+="/.test(js), 'quote-page.js asks nobody, keeps nothing on the device, and has no inline style or handler (the real portal refuses them)');
ok(!/\u2014|broker|guarantee/i.test(js + css + read('assets/portal-sample.js')), 'no em dash, and none of the words we never use');
ok(/quote-page\.js\?v=\d+/.test(sample) && /quote-page\.css\?v=\d+/.test(sample) && !/quote-page/.test(real) && !/history|EFGQuotes/i.test(read('assets/portal.js').match(/EFGApp\.make\(\{[\s\S]*?\n  \}\);/)[0]), 'the sample loads it, the real portal does not and names no history');
const ver = s => /portal-app\.js\?v=(\d+)/.exec(s)[1]; ok(ver(sample) === ver(real), 'both pages load the same frame');

(async () => {
  const server = http.createServer((q, r) => { const f = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(root, f), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], out = [];
  const open = async (w, h = '', opt = {}) => { const c = await browser.newContext({ viewport: { width: w, height: w < 700 ? 852 : 900 }, reducedMotion: 'reduce', ...opt }); await c.route(u => !u.href.startsWith(base) && !/^(blob|data):/.test(u.href), r => { out.push(r.request().url()); return r.abort(); }); const p = await c.newPage(); p.on('pageerror', e => noise.push(String(e))); p.on('console', m => { if (/Content Security Policy|Refused/i.test(m.text())) noise.push(m.text()); }); await p.goto(base + '/portal-sample.html' + h); await p.waitForSelector('#pt-view > *'); await p.waitForTimeout(80); return p; };
  const go = async (p, h, see) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector(see); await p.waitForTimeout(40); }, text = (p, s) => p.innerText(s), rows = p => p.$$eval('.qp-r', a => a.map(x => x.getAttribute('href').split('/').pop()).join()), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const LIST = '#qp-list', FORM = '.qp-sw + .pt-card #pt-qf', ONE = '.qp-one';

  if (process.env.SHOTS) {
    fs.mkdirSync(process.env.SHOTS, { recursive: true });
    for (const dark of [0, 1]) for (const w of dark ? [393, 1440] : [360, 393, 768, 1440]) {
      const p = await open(w, '', { colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: w < 700 ? 2 : 1 }), snap = async (name, all) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(process.env.SHOTS, name + '-' + w + (dark ? '-dark' : '') + '.png'), fullPage: !!all }); };
      await snap('home', 1); await go(p, '#/quotes', FORM); await snap('form'); await go(p, '#/quotes/history', LIST); await snap('history', 1); await go(p, '#/quotes/9018', ONE); await snap('one', 1); await p.click('#qp-no'); await snap('pass'); await go(p, '#/quotes/9012', ONE); await snap('ended', 1); await p.context().close();
    }
    await browser.close(); server.close(); return;
  }

  // ================================================================ both are there from the first moment
  let p = await open(360);
  ok(await text(p, '#ap-q .qp-hist') === 'See quote history' && await p.locator('#ap-q .qp-hist').count() === 1 && !/\$/.test(await text(p, '#pt-view')), 'Home: one link to the history, and no rate');
  await p.click('#ap-q .qp-hist'); await p.waitForSelector(LIST); ok(await p.evaluate(() => location.hash) === '#/quotes/history' && await p.title() === 'Sample: Quote history | EFG Portal' && await p.evaluate(() => document.activeElement.textContent) === 'Quote history', 'it opens the history, and the focus is on its heading');
  ok(await p.getAttribute('#pt-nav a[data-v=quotes]', 'aria-current') === 'page', 'Quotes stays marked in the menu');
  await p.click('#pt-nav a[data-v=quotes]'); await p.waitForSelector(FORM);
  const tabs = await p.$$eval('.qp-sw a', a => a.map(x => { const r = x.getBoundingClientRect(); return { t: x.innerText.replace(/\s+/g, ' ').trim(), top: r.top, h: r.height, b: r.bottom, on: x.getAttribute('aria-current') }; }));
  ok(/^Request a quote$/.test(tabs[0].t) && /^Quote history 8/.test(tabs[1].t) && tabs[0].on === 'page' && !tabs[1].on, 'the switch: both names, and how many quotes: ' + JSON.stringify(tabs));
  ok(tabs.every(t => t.b < 300 && t.h >= 44) && tabs[0].top === tabs[1].top, 'on a 360 phone both stand side by side at the top, big enough for a thumb');
  await p.click('.qp-sw a:nth-child(2)'); await p.waitForSelector(LIST);

  // ================================================================ the list
  ok(await rows(p) === '9018,9017,9016,9015,9014,9013,9012,9011', 'eight, newest first: ' + await rows(p));
  ok(await text(p, '.qp-in') === 'This includes the quotes we sent you by email.' && await p.locator('.qp-r .qp-mail').count() === 4, 'the line about email, and four marked');
  ok(/^8 quotes\. These are examples, and the rates are made up\.$/.test(await text(p, '.pt-count')), 'it says that they are made up');
  ok(await p.$$eval('.qp-r', a => a.every(x => /\bto\b/.test(x.innerText) && /(Flatbed|Step deck|RGN|Hotshot)/.test(x.innerText) && /Quoted \w{3} \d/i.test(x.innerText) && /\$(\d)[\1,]+\b/.test(x.innerText) && /(Waiting for you|Booked|Not booked|Ended)/.test(x.innerText) && x.getBoundingClientRect().height >= 44)), 'each has lane, trailer, date, a rate of one digit over and over, and where it stands');
  for (const [f, want] of [['wait', '9018,9016'], ['booked', '9017,9015,9014'], ['past', '9013,9012,9011'], ['all', '9018,9017,9016,9015,9014,9013,9012,9011']]) { await p.click('.pt-filter [data-f=' + f + ']'); ok(await rows(p) === want && await p.locator('.pt-filter [aria-pressed=true]').count() === 1, 'filter ' + f + ': ' + await rows(p)); }
  ok(await p.$$eval('.pt-filter button', a => a.map(x => x.textContent).join()) === 'All,Waiting for you,Booked,Past', 'the four filters');
  for (const [q, want] of [['kansas', '9016'], ['9014', '9014'], ['Q-9014', '9014'], ['quote 9014', '9014'], ['steel', '9018,9017,9014'], ['Toledo', '9018,9016'], ['Gary to Columbus', '9018'], ['cleveland, oh', '9015'], ['PO-10341', '9014'],
    ['gary columbus', '9018'], ['Gary - Columbus', '9018'], ['Gary-Columbus', '9018'], ['columbus gary', '9018'], ['columbus to gary', '9018'], ['gary toledo', '9018'], ['coils steel', '9018'], ['press frame rgn', '9016'], ['steel 9014', '9014'], ['detroit po-10341', '9014'], ['gary tulsa', ''], ['flatbed la', ''], ['<b>x', '']]) { await p.fill('#qp-q', q); ok(await rows(p) === want, 'search ' + q + ': ' + await rows(p)); }
  ok(/No quote matches \u201c<b>x\u201d\./.test(await text(p, LIST)), 'nothing found is said, with the words as typed'); await p.click('#qp-clear'); ok((await rows(p)).split(',').length === 8 && await p.evaluate(() => document.activeElement.id) === 'qp-q', 'and one press shows all');
  ok(await p.$$eval('.pt-filter button', a => new Set(a.map(x => x.getBoundingClientRect().top)).size) === 1 && await p.$$eval('.qp-r', a => new Set(a.map(x => Math.round(x.querySelector('.qp-c5').getBoundingClientRect().right))).size) === 1, 'on a phone the filters stand in one row and the rates in one line');
  await p.fill('#qp-q', 'steel'); ok(/^3 quotes found\./.test(await text(p, '.pt-count')), 'a search says found'); await p.click('.pt-filter [data-f=booked]'); ok(await rows(p) === '9017,9014' && /^2 quotes booked\./.test(await text(p, '.pt-count')), 'filter and search together: ' + await text(p, '.pt-count')); await p.click('.qp-r[href$="9014"]'); await p.waitForSelector(ONE); await p.click('.pt-back'); await p.waitForSelector(LIST); ok(await rows(p) === '9017,9014' && await p.inputValue('#qp-q') === 'steel', 'coming back, the search is still there');
  ok(await p.$eval('#qp-q', x => parseFloat(getComputedStyle(x).fontSize) >= 16 && x.labels.length === 1), 'the search has a label and letters an iPhone does not zoom in on'); await p.context().close();

  // ================================================================ one quote
  p = await open(393, '#/quotes/9018'); await p.waitForSelector(ONE); let t = await text(p, ONE);
  ok(/Example rate, made up/i.test(t) && /\$2,222\b/.test(t) && /Waiting for you/.test(t) && /Good until/.test(t) && /Stop 2\s+Delivery, Toledo, OH, 4 pieces/.test(t), 'one quote: its rate, where it stands, its three stops');
  ok((await p.$$eval('.qp-inc dl > div', a => a.map(x => x.children[0].textContent + ': ' + x.children[1].textContent).join('|'))) === 'Detention: $50 an hour after the third hour|Layover: $250|Truck ordered not used: $150' && /What the rate includes/.test(t) && /Fuel and tarps are included\./.test(t) && await text(p, '.qp-inc h4') === 'Not included', 'what the rate does not hold, word for word');
  ok(await text(p, '#qp-book') === 'Accept this quote' && !/\bbook this|book it/i.test(js), 'the button says Accept, never Book');
  await p.click('#qp-book'); ok(/Accept this quote\?/.test(await text(p, '#qp-pan')) && await text(p, '#qp-yes') === 'Yes, accept' && /Nothing is booked until we confirm\./.test(await text(p, '#qp-pan')), 'Accept asks once more'); await p.click('#qp-back'); ok(await p.isVisible('#qp-book') && await p.evaluate(() => document.activeElement.id) === 'qp-book', 'Go back goes back');
  await p.click('#qp-book'); await p.click('#qp-yes'); await p.waitForSelector('.qp-chip[data-k=on]'); t = await text(p, '.qp-do'); ok(/This is the sample\. Nothing was sent\./.test(t) && /You said yes/.test(await text(p, ONE)) && !await p.$('#qp-book'), 'a yes: nothing was sent, and it cannot be pressed twice');
  await go(p, '#/quotes/9016', ONE); await p.click('#qp-no'); await p.click('.qp-why [data-r=price]'); await p.click('#qp-send'); await p.waitForSelector('.qp-chip[data-k=off]'); t = await text(p, '.qp-do'); ok(/Nothing was sent\./.test(t) && /You passed on this one\. Your reason: the rate\./.test(t) && await text(p, '#qp-book') === 'Accept this quote after all', 'a pass: nothing was sent');
  await go(p, '#/quotes/history', LIST); ok(/You said yes/.test(await text(p, '.qp-r[href$="9018"]')) && /Not booked/.test(await text(p, '.qp-r[href$="9016"]')), 'the list knows both');
  for (const [f, want, says] of [['booked', '9017,9015,9014', '3 quotes booked.'], ['wait', '', '0 quotes waiting for you.'], ['past', '9016,9013,9012,9011', '4 quotes from the past.'], ['all', '9018,9017,9016,9015,9014,9013,9012,9011', '8 quotes.']]) { await p.click('.pt-filter [data-f=' + f + ']'); ok(await rows(p) === want && (await text(p, '#qp-count')) === says, 'after a yes and a pass, ' + f + ': a yes is not counted as booked: ' + await rows(p) + ' ' + await text(p, '#qp-count')); }
  await go(p, '#/home', '#ap-q .btn'); ok(/No quote is waiting for your answer/.test(await text(p, '#ap-q')), 'and so does Home');
  await go(p, '#/quotes/9015', ONE); ok(await p.getAttribute('.qp-do a.btn', 'href') === '#/load/SAMPLE-2' && !await p.$('#qp-book'), 'a booked one leads to its load');
  await go(p, '#/quotes/9012', ONE); ok(/This quote has ended/.test(await text(p, '.qp-do')) && !await p.$('#qp-book'), 'an ended one cannot be booked'); await p.click('#qp-like'); await p.waitForSelector(FORM); ok(await p.inputValue('[name=pickup_city]') === 'Milwaukee, WI' && !await p.inputValue('[name=pickup_date]') && /quote 9012/.test(await text(p, '.pt-carried')) && !/\$2,222/.test(await p.innerHTML('#pt-view')), 'it fills the request, with no old day and no old rate'); await p.click('.pt-carried a'); await p.waitForSelector(ONE);
  await go(p, '#/quotes/77', '.pt-card'); ok(/can\u2019t find that quote/.test(await text(p, '#pt-view')), 'a number nobody knows'); await go(p, '#/quotes/all', LIST); await go(p, '#/quotes/new', FORM); await go(p, '#/quotes/rush', FORM); ok(await p.isChecked('#q-urgent'), 'the other addresses still work'); await p.context().close();

  // ================================================================ the place in the list
  p = await open(360, '#/quotes/history', { reducedMotion: 'no-preference' }); await p.waitForSelector(LIST); const y = () => p.evaluate(() => Math.round(scrollY)), last = '.qp-r[href$="9011"]';
  for (const way of ['the browser', 'the link']) { await p.locator(last).scrollIntoViewIfNeeded(); await p.waitForTimeout(60); const was = await y(); await p.click(last); await p.waitForSelector(ONE); const top = await y(); if (way === 'the link') await p.click('.pt-back'); else await p.goBack(); await p.waitForSelector(LIST); await p.waitForTimeout(150); ok(was > 200 && top < 100 && Math.abs(await y() - was) < 3 && await p.evaluate(() => document.activeElement.getAttribute('href')) === '#/quotes/9011', 'back by ' + way + ': the same place, on the same quote: ' + [was, top, await y()]); }
  await p.click(last); await p.waitForSelector(ONE); await go(p, '#/home', '#ap-q .btn'); await go(p, '#/quotes/history', LIST); await p.waitForTimeout(100); ok(await y() < 100, 'coming from another screen, the list starts at the top: ' + await y()); await p.context().close();

  // ================================================================ every width, dark, and by keyboard
  for (const w of [360, 393, 768, 1440]) for (const colorScheme of ['light', 'dark']) { p = await open(w, '', { colorScheme }); for (const [h, see] of [['#/home', '#ap-q .btn'], ['#/quotes', FORM], ['#/quotes/history', LIST], ['#/quotes/9018', ONE], ['#/quotes/9011', ONE]]) { await go(p, h, see); ok(await wide(p) <= 0, w + ' ' + colorScheme + ' ' + h + ': no sideways scroll'); const small = await p.$$eval('.qp-sw a,.qp button,.qp a.btn,.pt-back,.qp-hist,.ap-ql a', a => a.filter(x => x.getClientRects().length && x.getBoundingClientRect().height < 44).map(x => x.textContent)); ok(!small.length, w + ' ' + h + ': all big enough to press: ' + small); } await p.context().close(); }
  p = await open(1440, '#/quotes/history'); await p.waitForSelector(LIST); await p.focus('.qp-sw a:first-child'); const seen = []; for (let i = 0; i < 7; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => { const a = document.activeElement; return (a.id || a.textContent.slice(0, 12)) + (getComputedStyle(a).outlineStyle === 'solid' ? '' : ' NO-RING'); })); } ok(/^Quote histor,qp-q,All,Waiting for ,Booked,Past,Gary, IN to/.test(seen.join()) && !/NO-RING/.test(seen.join()), 'by keyboard, in order and each one seen: ' + seen); await p.keyboard.press('Enter'); await p.waitForSelector(ONE); ok(await p.evaluate(() => document.activeElement.tagName) === 'H2', 'Enter opens the quote'); await p.context().close();

  // ================================================================ made for the real portal too: off, silent or empty is the form and nothing else
  p = await open(1440, '#/account'); for (const [name, src] of [['off', '{on:false}'], ['empty', '{on:true,quotes:[]}'], ['no answer', 'null']]) {
    const r = await p.evaluate(async s => { const v = document.createElement('div'); v.innerHTML = '<p>form</p>'; let form = 0; const g = eval('(' + s + ')'), q = EFGQuotes.make({ view: v, app: { now: () => () => true, mount: h => { v.innerHTML = h; } }, form: () => { form++; }, source: { quotes: () => g ? Promise.resolve(g) : Promise.reject(new Error('x')) } }); q.bar(); await new Promise(r => setTimeout(r, 20)); const bar = v.innerHTML; q.route(['quotes', 'history']); q.route(['quotes', '12']); await new Promise(r => setTimeout(r, 20)); return { bar, form, after: v.innerHTML }; }, src);
    ok(r.bar === '<p>form</p>' && r.form === 2 && r.after === '<p>form</p>', name + ': no switch, no list, no word: ' + JSON.stringify(r)); }
  { const r = await p.evaluate(async () => { const v = document.createElement('div'); document.body.appendChild(v); const app = { now: () => () => true, mount: h => { v.innerHTML = h; } }, q = EFGQuotes.make({ view: v, app, form() {}, source: { quotes: () => Promise.resolve({ on: true, quotes: [{ quote: 5, version: 1, stands: 'taken', pickup: '<img src=x>', delivery: 'Erie, PA', total_cents: 123450 }] }) } }); q.route(['quotes', 'history']); await new Promise(r => setTimeout(r, 20)); const t = v.innerText, h = v.innerHTML; v.remove(); return { t, img: /<img/.test(h) }; }); ok(!r.img && !/email|made up|Example/i.test(r.t) && /You said yes/.test(r.t) && /\$1,234\.50/.test(r.t), 'with office data: no word about email or samples unless the office says so, and nothing in it runs'); }
  await p.context().close();
  ok(!out.length, 'nothing was asked outside: ' + out.slice(0, 3)); ok(!noise.length, 'no error and nothing refused: ' + [...new Set(noise)].join(' | '));
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.stack); process.exit(1); });
