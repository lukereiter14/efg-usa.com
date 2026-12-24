// Browser checks for shutdown-freight-planner.html.   node tools/test-shutdown-page.js [folder for pictures]   (needs Playwright and Chromium)
// Serves this folder; every other request is written down and stopped. The page's clock is set to March 1, 2027.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', url = base + 'shutdown-freight-planner.html';
  const browser = await chromium.launch(), errors = [], asked = [];
  async function open(width, o) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 844 : 900 }, acceptDownloads: true, timezoneId: 'America/Detroit', locale: 'en-US' }, o));
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    ctx.on('request', q => asked.push(q.method() + ' ' + q.url() + ' ' + (q.postData() || '')));
    const page = await ctx.newPage(); if (!o) await page.clock.setFixedTime(new Date('2027-03-01T22:30:00-05:00'));
    page.on('pageerror', e => errors.push(e.message)); await page.goto(url, { waitUntil: 'load' }); return page;
  }
  const shot = async (p, name) => { if (!shots) return; for (let y = 0, h = await p.evaluate(() => document.body.scrollHeight); y < h; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(60); } await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, name + '.png'), fullPage: true }); };
  const col = (p, i) => p.$$eval('#sd-tb tr', (a, i) => a.map(r => r.children[i].firstChild.textContent), i);
  const dates = p => p.$$eval('#sd-tb td[data-d]', a => a.map(t => t.dataset.d));
  const box = (p, i, k) => p.locator('.sd-row').nth(i).locator('.sd-' + k + ' input');
  const put = async (p, i, v) => { while (await p.locator('.sd-row').count() <= i) await p.click('#sd-add'); for (const k of ['name', 'needed', 'spare', 'road']) if (v[k] != null) await box(p, i, k).fill(v[k]); for (const k of ['before', 'oversize']) if (v[k]) await p.locator('.sd-row').nth(i).locator('[id$=' + k + ']').check(); };
  const file = async p => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#sd-ics')]); return fs.readFileSync(await d.path(), 'utf8'); };
  const starts = s => [...s.matchAll(/^DTSTART;VALUE=DATE:(\d{4})(\d\d)(\d\d)\r$/gm)].map(m => m.slice(1).join('-'));

  // by keyboard alone: Tab, letters, Space, Enter. A date box takes month, day, year.
  let p = await open(1366);
  eq(await p.$$eval('main input[inputmode=numeric]', a => a.map(i => [i.value, i.placeholder])), Array(7).fill(['', 'your number']), 'day counts start empty with the hint');
  await shot(p, 'empty-1366');
  const to = async sel => { for (let i = 0; i < 80; i++) { if (await p.evaluate(s => document.activeElement.matches(s), sel)) return true; await p.keyboard.press('Tab'); } ok(false, 'Tab never reaches ' + sel); return false; };
  await p.focus('#main');
  await to('#sd-start'); await p.keyboard.type('04122027'); await to('#sd-end'); await p.keyboard.type('04232027'); await to('#sd-book'); await p.keyboard.type('5');
  await to('.sd-row:nth-child(1) .sd-name input'); await p.keyboard.type('Zebra pump'); await to('.sd-row:nth-child(1) .sd-needed input'); await p.keyboard.type('04122027');
  await to('.sd-row:nth-child(1) .sd-spare input'); await p.keyboard.type('2'); await to('.sd-row:nth-child(1) .sd-road input'); await p.keyboard.type('3');
  eq(await dates(p), ['2027-03-29', '2027-04-02', '2027-04-05', '2027-04-08', '2027-04-12'], 'the worked plan, by keyboard');
  await to('.sd-row:nth-child(1) [id$=oversize]'); await p.keyboard.press('Space');
  ok(await p.locator('.sd-row').nth(0).locator('.sd-over').isVisible() && await p.locator('.sd-row').nth(1).locator('.sd-over').isHidden(), 'oversize shows its one line');
  eq(await p.$$eval('.sd-row:nth-child(1) .sd-over a', a => a.map(x => x.getAttribute('href'))), ['oversize-permits-guide.html', 'size-weight-limits-by-state.html'], 'and both links');
  await p.focus('#main'); await to('#sd-close'); await p.keyboard.type('04022027'); await p.keyboard.press('Enter');
  eq(await dates(p), ['2027-03-26', '2027-04-01', '2027-04-05', '2027-04-08', '2027-04-12'], 'a closed date moves two of them'); ok(await p.evaluate(() => document.activeElement.id) === 'sd-close', 'ready for the next closed date');
  await p.focus('#main'); await to('#sd-sat'); await p.keyboard.press('Space'); eq((await dates(p))[3], '2027-04-09', 'Saturdays count'); await p.keyboard.press('Space');
  await to('#sd-ics'); { const [d] = await Promise.all([p.waitForEvent('download'), p.keyboard.press('Enter')]); eq(starts(fs.readFileSync(await d.path(), 'utf8')), await dates(p), 'the calendar file by keyboard'); }
  ok(await p.$$eval('main input', a => a.length > 10 && a.every(i => i.labels.length === 1 && i.labels[0].textContent.trim())), 'every box has a label');
  ok(await p.$$eval('main input[placeholder="your number"]', a => a.every(i => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(i); c.font = s.fontSize + ' ' + s.fontFamily; return c.measureText(i.placeholder).width <= i.clientWidth - 24; })), 'the hint fits its box');

  // a needed date that is not a working day: asked, never moved
  await put(p, 1, { name: '<img src=x onerror=window.bad=1>', needed: '2027-04-18', spare: '1', road: '1' });
  const ask = p.locator('.sd-row').nth(1).locator('.sd-ask');
  ok(/Sunday, April 18, 2027 is not a working day/.test(await ask.textContent()) && await box(p, 1, 'needed').inputValue() === '2027-04-18' && (await col(p, 0)).length === 1, 'says so, asks, and leaves it out until answered');
  ok(/your answer about Sun, Apr 18, 2027/.test(await p.textContent('#sd-wait')) && await p.isVisible('#sd-part'), 'and the result says what is left out');
  await ask.locator('[data-k=keep]').click(); eq((await dates(p)).slice(5), ['2027-04-08', '2027-04-14', '2027-04-15', '2027-04-16', '2027-04-18'], 'kept on Sunday'); ok(/Needed on a day off, kept on purpose: .*\(Sun, Apr 18, 2027\)/.test(await p.textContent('#sd-flags')), 'and the page to hand on says it was a choice'); ok(await ask.isHidden(), 'asked once');
  await p.reload(); ok(await ask.isHidden() && (await dates(p)).length === 10, 'the answer is kept too');
  await box(p, 1, 'needed').fill('2027-04-25'); ok(await ask.isVisible(), 'a new Sunday is a new question'); await ask.locator('[data-k=use]').click(); ok(await box(p, 1, 'needed').inputValue() === '2027-04-23' && await ask.isHidden(), 'use Friday, on a press');
  await box(p, 1, 'needed').fill('2027-04-02'); ok(/on your closed list/.test(await ask.textContent()), 'a closed date asks too');
  ok(!(await p.evaluate(() => window.bad)) && await p.locator('#dates img').count() === 0, 'typed text is only text');

  // flags, order, today
  await put(p, 1, { name: 'Zebra motor', needed: '2027-04-13', spare: '0', road: '0', before: true }); await put(p, 2, { name: 'Zebra valve', needed: '2027-04-08', spare: '0', road: '25' });
  eq(await col(p, 0), ['Zebra valve', 'Zebra pump', 'Zebra motor'], 'next due first'); const fl = await p.$$eval('#sd-flags li', a => a.map(x => x.textContent));
  ok(fl.length === 3 && /^Already past: Zebra valve \(truck booked\)/.test(fl[0]) && /Zebra motor \(Tue, Apr 13, 2027\)/.test(fl[1]) && /^More than one delivery on a day. Thu, Apr 8, 2027: Zebra valve and Zebra pump/.test(fl[2]), 'three flags: ' + JSON.stringify(fl));
  ok(/today, Mon, Mar 1, 2027/.test(await p.textContent('#sd-tb')) === false && await p.locator('#sd-tb .sd-tag', { hasText: 'Past' }).count() === 1, 'one date says Past, late on March 1 in Detroit');
  eq(starts(await file(p)).sort(), (await dates(p)).sort(), 'the calendar file holds the dates in the table'); await shot(p, 'flags-1366');

  // kept here, gone after Clear
  const before = await dates(p); await p.reload(); eq(await dates(p), before, 'kept after a reload'); ok(await box(p, 0, 'name').inputValue() === 'Zebra pump' && await p.locator('#sd-closed li').count() === 1, 'every box too');
  const a = await file(p), b = await file(p), ids = s => s.match(/^UID:.*$/gm).sort().join(); ok(ids(a) === ids(b) && /SEQUENCE:4/.test(b), 'same ids, next number');
  await p.click('#sd-eg'); ok(await p.isVisible('#sd-ask'), 'asks before the example replaces a plan'); await p.click('#sd-no'); eq(await dates(p), before, 'and keeps it');
  await p.click('#sd-clear'); await p.click('#sd-yes'); ok(await p.evaluate(() => localStorage.length) === 0 && await p.isHidden('#sd-res') && await p.isDisabled('#sd-ics') && await p.isDisabled('#sd-print'), 'Clear takes it all'); ok(!/Zebra/.test(await p.evaluate(() => document.documentElement.outerHTML)), 'nothing left on the page');
  await p.reload(); ok(await p.isHidden('#sd-res') && await box(p, 0, 'name').inputValue() === '', 'nor after a reload');

  // words for what is wrong
  await p.fill('#sd-book', '1.5'); ok(await p.isVisible('#sd-book-e') && await p.getAttribute('#sd-book', 'aria-invalid') === 'true', 'half a day is refused'); await p.fill('#sd-book', '5');
  await put(p, 0, { name: 'A', needed: '2027-04-12' }); ok(/A still needs spare days and days on the road/.test(await p.textContent('#sd-wait')), 'says what is needed');
  await p.fill('#sd-start', '2027-04-12'); await p.fill('#sd-end', '2027-04-01'); ok(await p.isVisible('#sd-end-e'), 'an outage can not end before it starts');
  await p.fill('#sd-close', '2027-04-05'); await p.focus('#sd-book'); ok(/Not counted yet/.test(await p.textContent('#sd-close-e')), 'a closed date that was not added says so'); await p.click('#sd-closeb'); ok(await p.isHidden('#sd-close-e') && await p.locator('#sd-closed li').count() === 1, 'then it is added');
  await p.click('#sd-closed button'); ok(await p.isHidden('#sd-closed'), 'and removed');

  // the example, marked everywhere until it is theirs
  await p.click('#sd-clear'); await p.click('#sd-yes'); await p.click('#sd-eg'); ok(await p.locator('.sd-mark:visible').count() === 2 && (await dates(p)).length === 20, 'the example is marked, and whole');
  await shot(p, 'example-1366'); await box(p, 0, 'name').fill('My pump'); ok(await p.isVisible('#sd-ed') && /SUMMARY:Example/.test(await file(p)), 'typed over, still marked'); await p.click('#sd-use'); ok(await p.locator('.sd-mark:visible').count() === 0 && !/Example/.test(await file(p)), 'until it is their plan');

  // paper: ten pieces, long names, every flag
  await p.click('#sd-clear'); await p.click('#sd-yes'); await p.fill('#sd-start', '2027-04-12'); await p.fill('#sd-end', '2027-04-23'); await p.fill('#sd-book', '5');
  await p.fill('#sd-end', '2027-04-14');
  for (let i = 0; i < 10; i++) await put(p, i, { name: ('Piece ' + (i + 1) + ' heat exchanger bundle with a long name for the paper').slice(0, 40), needed: '2027-04-' + (12 + i % 5), spare: '1', road: i % 3 ? '3' : '30', before: true, oversize: true });
  const pages = async name => { const b = await p.pdf({ preferCSSPageSize: true, printBackground: true }); if (shots) fs.writeFileSync(path.join(shots, name + '.pdf'), b); return (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; };
  await box(p, 9, 'needed').fill('2027-04-18'); await p.locator('.sd-row').nth(9).locator('[data-k=keep]').click();
  eq((await p.$$('#sd-flags li')).length, 5, 'every kind of flag at once');
  eq(await pages('print-10'), 1, 'one page with 10 long pieces and flags'); await p.emulateMedia({ media: 'print' });
  const paper = await p.evaluate(() => document.body.innerText); ok(/efg-usa\.com/.test(paper) && /A plan, not a promise/.test(paper) && !/616|@|Request a quote|Load an example|Laydown/.test(paper) && (await dates(p)).length === 50, 'the table and the web address, nothing else'); await p.emulateMedia({ media: null });
  await p.context().close();

  for (const w of [360, 390, 768, 1001, 1366, 1920, 2560, 3440]) {
    p = await open(w); await p.click('#sd-eg'); if ([390, 1366].includes(w)) await shot(p, 'example-' + w); await box(p, 1, 'name').fill('W'.repeat(40)); await box(p, 2, 'needed').fill('2027-05-09');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'no sideways scroll at ' + w);
    ok(await p.$$eval('main button,main .btn,main .sd-tick', a => a.filter(b => b.offsetParent).every(b => b.getBoundingClientRect().height >= 44)), 'big enough to press at ' + w);
    ok(await p.$$eval('#sd-tb tr', a => a.length === 3 && a.every(r => [...r.children].every(c => c.scrollWidth <= c.clientWidth + 1))), 'every date fits at ' + w);
    ok(await p.$eval('#sd-tb tr', r => getComputedStyle(r).display) === (w < 901 ? 'grid' : 'table-row'), 'cards on a phone, a table on a desk at ' + w);
    if ([360, 390, 768, 1920, 3440].includes(w)) await shot(p, 'ask-' + w); if (w === 390) { eq(await p.pdf({ preferCSSPageSize: true }).then(b => (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length), 1, 'a phone prints one page'); }
    await p.context().close();
  }
  p = await open(1366, { javaScriptEnabled: false }); ok(await p.isVisible('noscript p') && !await p.isVisible('#take-it'), 'without script it says so'); await p.context().close();
  const src = fs.readFileSync(path.join(root, 'shutdown-freight-planner.html'), 'utf8'), main = src.slice(src.indexOf('<main'), src.indexOf('</main>')); ok((main.match(/project-freight\.html|send-a-load\.html/g) || []).length === 1, 'one quote link'); ok((main.match(/<li><b>/g) || []).length <= 6, 'six practice lines or fewer');
  eq(asked.filter(a => !a.startsWith('GET ' + base) && !/^GET (blob|data):/.test(a)), [], 'nothing asked outside');
  ok(!asked.some(a => /Zebra|exchanger|2027-04/i.test(decodeURIComponent(a))), 'no request carries typed text');
  eq(errors, [], 'script errors');
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
