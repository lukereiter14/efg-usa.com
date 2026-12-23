// Browser checks for crane-day-planner.html.   node tools/test-crane-day-page.js [folder for pictures]   (needs Playwright and Chromium)
// Serves this folder; every other request is written down and stopped.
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
  const base = 'http://127.0.0.1:' + server.address().port + '/', url = base + 'crane-day-planner.html';
  const browser = await chromium.launch(), errors = [], asked = [];
  async function open(width, o) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 844 : 900 }, acceptDownloads: true }, o));
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    ctx.on('request', q => asked.push(q.method() + ' ' + q.url() + ' ' + (q.postData() || '')));
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(url, { waitUntil: 'load' }); return page;
  }
  const shot = async (p, name, o) => { if (shots) await p.screenshot(Object.assign({ path: path.join(shots, name + '.png'), fullPage: true }, o)); };
  const col = (p, i) => p.$$eval('#cd-tb tr', (a, i) => a.map(r => r.children[i].textContent), i);
  const day = { date: '2027-03-04', open: '06:30', close: '15:30', first: '07:00', perPick: '15', between: '10', early: '20', breakStart: '12:00', breakEnd: '12:30', hold: '1' };

  let p = await open(1366);
  eq(await p.$$eval('#cd input[inputmode=numeric]:not([id^=cd-t]):not(#cd-hold)', a => a.map(i => [i.value, i.placeholder])), [1, 2, 3].map(() => ['', "your crew's number"]), 'minutes start empty with the hint');
  ok(await p.$$eval('#cd-perPick,#cd-between,#cd-early', a => a.every(i => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(i); c.font = s.fontSize + ' ' + s.fontFamily; return c.measureText(i.placeholder).width <= i.clientWidth - 24; })), 'the hint fits its box');
  ok(await p.$$eval('main input,main textarea', a => a.every(i => i.labels.length === 1)), 'every box has a label');
  await shot(p, 'empty-1366');
  // the worked example, typed by hand, with text that must never leave or be read as markup
  for (const [k, v] of Object.entries(day)) await p.fill('#cd-' + k, v);
  for (let i = 0; i < 6; i++) { if (i > 2) await p.click('#cd-add'); const r = p.locator('.cd-row').nth(i); await r.locator('.cd-name input').fill(i ? 'Zebra' + i : '<img src=x onerror=window.bad=1>'); await r.locator('.cd-load input').fill('Secretload' + i); await r.locator('.cd-picks input').fill('4'); }
  await p.fill('#cd-s-contact', 'Zoltan 5550100'); await p.fill('#cd-s-address', 'Hiddenstreet 9, Town'); await p.fill('#cd-s-pin', '42.9634, -85.6681');
  eq(await col(p, 2), ['6:40 AM', '7:50 AM', '9:00 AM', '10:10 AM', '11:20 AM', '1:00 PM'], 'arrivals'); eq((await col(p, 4))[5], '2:20 PM', 'last one clear');
  ok(!(await p.evaluate(() => window.bad)) && await p.locator('#times img').count() === 0, 'typed text is only text');
  ok(await p.getAttribute('#cd-map a', 'href') === 'https://www.google.com/maps/search/?api=1&query=42.9634%2C-85.6681', 'map link');
  let [dl] = await Promise.all([p.waitForEvent('download'), p.click('#cd-ics')]);
  const ics = fs.readFileSync(await dl.path(), 'utf8');
  eq([...ics.matchAll(/^DTSTART:(.*)\r$/gm)].map(m => m[1]), ['0640', '0750', '0900', '1010', '1120', '1300'].map(t => '20270304T' + t + '00'), 'the calendar file'); const ids = s => [...s.matchAll(/^UID:(.*)\r$/gm)].map(m => m[1]).join(); ok(new Set(ids(ics).split(',')).size === 6, 'six ids');
  // order: by button, and focus follows the truck
  await p.locator('.cd-row').nth(1).locator('[data-k=down]').focus(); await p.keyboard.press('Enter');
  eq((await col(p, 0)).slice(1, 3), ['Zebra2', 'Zebra1'], 'moved down'); ok(await p.evaluate(() => document.activeElement.dataset.k === 'down' && document.activeElement.closest('li').querySelector('input').value === 'Zebra1'), 'focus follows');
  await p.locator('.cd-row').nth(2).locator('[data-k=up]').click(); eq((await col(p, 0)).slice(1, 3), ['Zebra1', 'Zebra2'], 'and back up');
  await p.setViewportSize({ width: 1366, height: 2400 });   // both rows in view
  const grip = async i => { const x = await p.locator('.cd-row').nth(i).locator('.cd-grip').boundingBox(); return [x.x + 20, x.y + 26]; };
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500); const g5 = await grip(5), g1 = await grip(1);
  await p.mouse.move(...g5); await p.mouse.down(); await p.mouse.move(g5[0] + 8, g5[1] - 20, { steps: 5 }); await p.mouse.move(...g1, { steps: 8 }); await p.mouse.up(); await p.setViewportSize({ width: 1366, height: 900 }); eq((await col(p, 0)).slice(1, 3), ['Zebra5', 'Zebra1'], 'dragged');
  // kept on this device, and gone after Clear
  await p.reload(); eq((await col(p, 0))[1], 'Zebra5', 'kept after a reload'); ok(await p.inputValue('#cd-s-contact') === 'Zoltan 5550100', 'the site sheet too');
  [dl] = await Promise.all([p.waitForEvent('download'), p.click('#cd-ics')]); const again = fs.readFileSync(await dl.path(), 'utf8'); ok(ids(again).split(',').sort().join() === ids(ics).split(',').sort().join() && /SEQUENCE:2/.test(again), 'same ids, next number');
  await p.click('#cd-eg'); ok(await p.isVisible('#cd-ask') && await p.inputValue('#cd-s-contact') === 'Zoltan 5550100', 'asks before the example replaces a plan'); await p.click('#cd-no');
  await p.click('#cd-clear'); await p.click('#cd-yes'); ok(await p.evaluate(() => localStorage.length) === 0 && await p.inputValue('#cd-s-contact') === '' && !await p.isVisible('#cd-res'), 'clear takes it all'); ok(!/Zoltan|Zebra/.test(await p.evaluate(() => document.documentElement.outerHTML)), 'nothing left on the page');
  // words for what is wrong
  await p.fill('#cd-first', '07:00'); ok(/Still needed: minutes for each pick/.test(await p.textContent('#cd-wait')), 'says what is needed');
  await p.fill('#cd-perPick', '1.5'); ok(await p.getAttribute('#cd-perPick', 'aria-invalid') === 'true' && await p.isVisible('#cd-perPick-e'), 'half a minute is refused');
  await p.fill('#cd-s-pin', '95, 10'); ok(await p.isVisible('#cd-s-pin-e') && !await p.isVisible('#cd-map'), 'a pin off the earth is refused');
  // the example, one button
  await p.click('#cd-clear'); await p.click('#cd-yes'); await p.click('#cd-eg'); ok(await p.locator('.cd-mark:visible').count() === 2 && /Example, not a real job/.test(await p.textContent('.cd-mark')), 'the example is marked'); eq((await col(p, 2))[5], '1:00 PM', 'and is the worked one');
  await shot(p, 'example-1366');
  // typed over, the example is someone's work: both buttons ask, also after a reload
  ok(await p.isVisible('#cd-as') && !await p.isVisible('#cd-ed'), 'untouched, the plain note');
  await p.fill('.cd-row:nth-child(1) .cd-name input', 'My real truck'); await p.fill('#cd-s-contact', 'Zoltan 5550100');
  ok(await p.isVisible('#cd-ed') && !await p.isVisible('#cd-as'), 'the note says it was changed'); await p.reload(); ok(await p.isVisible('#cd-ed'), 'and still does after a reload'); await shot(p, 'edited-1366');
  for (const b of ['#cd-clear', '#cd-eg']) { await p.click(b); ok(await p.isVisible('#cd-ask') && await p.inputValue('#cd-s-contact') === 'Zoltan 5550100', b + ' asks first'); await p.click('#cd-no'); eq((await col(p, 0))[0], 'My real truck', b + ' keeps it'); }
  await p.click('#cd-eg'); await p.click('#cd-yes'); ok(await p.inputValue('#cd-s-contact') === '' && await p.isVisible('#cd-as'), 'a fresh example on yes');
  for (const [what, go] of [['a site box alone', () => p.fill('#cd-s-gear', 'Boots')], ['a move', () => p.click('.cd-row:nth-child(1) [data-k=down]')], ['a remove', () => p.click('.cd-row:nth-child(1) [data-k=rm]')], ['an add', () => p.click('#cd-add')]]) { await go(); ok(await p.isVisible('#cd-ed'), what + ' counts as a change'); await p.click('#cd-eg'); await p.click('#cd-yes'); ok(await p.isVisible('#cd-as'), 'fresh again'); }
  // and it can become a plan of their own
  const file = async () => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#cd-ics')]); return fs.readFileSync(await d.path(), 'utf8'); };
  await p.fill('.cd-row:nth-child(1) .cd-name input', 'My real truck'); ok(/Example\, not a real job/.test((await file()).replace(/\\/g, '')), 'marked in the calendar until then');
  await p.click('#cd-use'); ok(await p.locator('.cd-mark:visible').count() === 0 && await p.evaluate(() => document.activeElement.id) === 'cd-date' && !/Example, not/.test((await file()).replace(/\\/g, '')), 'use this as my plan drops the mark everywhere');
  await p.click('#cd-clear'); ok(await p.isVisible('#cd-ask'), 'then Clear asks'); await p.click('#cd-no');
  // a year that is not a year
  for (const v of ['12027-03-14', '0002-03-14']) { await p.fill('#cd-date', v); await p.locator('#cd-date').blur(); ok(await p.isDisabled('#cd-ics') && await p.isVisible('#cd-date-e') && await p.isVisible('#cd-res'), v + ' makes no calendar file'); }
  await p.fill('#cd-date', '2027-03-04'); ok(await p.isEnabled('#cd-ics') && !await p.isVisible('#cd-date-e'), 'a real date does'); ok(/delete its old event by hand/.test(await p.textContent('#take-it')), 'says a removed truck leaves its event');
  await p.click('#cd-clear'); await p.click('#cd-yes'); await p.click('#cd-eg');
  // paper
  const pages = async () => { const b = await p.pdf({ preferCSSPageSize: true, printBackground: true }); if (shots) fs.writeFileSync(path.join(shots, 'print.pdf'), b); return (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; };
  eq(await pages(), 2, 'two pages'); await p.emulateMedia({ media: 'print' });
  const paper = await p.evaluate(() => document.body.innerText); ok((paper.match(/efg-usa\.com/g) || []).length === 2 && !/616|@|Request a quote|Load an example/.test(paper) && /Example, not a real job/.test(paper), 'the web address at the foot, no phone or email');
  ok(await p.$$eval('.cd-blank', a => a.length === 3 && a.every(e => parseFloat(getComputedStyle(e).borderBottomWidth) > 0)), 'blanks are lines'); await p.emulateMedia({ media: null });
  await p.click('#cd-clear'); eq(await pages(), 1, 'no times: the site sheet alone'); await p.context().close();

  for (const w of [360, 390, 768, 1001, 1366, 1920, 2560, 3440]) {
    p = await open(w); await p.click('#cd-eg'); await p.fill('.cd-row:nth-child(2) input', 'W'.repeat(60)); await p.fill('#cd-hold', '0');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'no sideways scroll at ' + w);
    ok(await p.$$eval('main button,main .btn', a => a.filter(b => b.offsetParent).every(b => b.getBoundingClientRect().height >= 44)), 'buttons big enough at ' + w);
    ok(await p.$$eval('.cd-ax .cd-h', a => { const r = a.filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return r.every((x, i) => !i || x.left >= r[i - 1].right); }), 'hours do not touch at ' + w);
    if (w < 641) ok(await p.$eval('#cd-tb tr:nth-child(2)', r => r.children[0].getBoundingClientRect().width > r.clientWidth - 40), 'a long name spans the card at ' + w);
    if ([360, 390, 768, 1920, 3440].includes(w)) await shot(p, 'flags-' + w); await p.context().close();
  }
  p = await open(1366, { javaScriptEnabled: false }); ok(await p.isVisible('noscript p') && !await p.isVisible('#take-it'), 'without script it says so'); await p.context().close();
  const out = asked.filter(a => !a.startsWith('GET ' + base) && !/^GET (blob|data):/.test(a)); eq(out, [], 'nothing asked outside');
  ok(!asked.some(a => /Zebra|Secretload|Zoltan|Hiddenstreet|42\.96/i.test(decodeURIComponent(a))), 'no request carries typed text');
  for (const f of ['precast-freight', 'hvac-rooftop-units-freight', 'project-freight']) ok(fs.readFileSync(path.join(root, f + '.html'), 'utf8').split('href="crane-day-planner.html"').length === 2, 'one link from ' + f);
  eq(errors, [], 'script errors');
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
