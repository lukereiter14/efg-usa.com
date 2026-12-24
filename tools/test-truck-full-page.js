// Browser checks for how-many-per-truck.html.  node tools/test-truck-full-page.js [folder for pictures]
// Needs Playwright and Chromium. Serves this folder; every other request is stopped. The quote form is opened, never sent.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2], PAGE = 'how-many-per-truck.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }

(async () => {
  const posts = [];
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET') posts.push(req.url);
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  async function open(width, opt) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 }, reducedMotion: 'reduce' }, opt));
    await ctx.route(u => !u.href.startsWith(base), route => { const q = route.request();
      // the quote form asks our own system one thing when it is first touched, on or off, with nothing typed in it (assets/send-request.js)
      const asks = q.url().endsWith('/rest/v1/rpc/site_request') && (q.method() === 'OPTIONS' || q.postData() === '{"p":{"ask":"open"}}');
      if (q.method() !== 'GET' && !asks) posts.push(q.url() + ' ' + q.postData()); return route.abort(); });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + PAGE, { waitUntil: 'load' });
    return page;
  }
  const out = page => page.innerText('#tf-out'), wait = page => page.waitForTimeout(550);

  // it opens on an answer, every box has a label
  let page = await open();
  ok(/115 pieces/.test(await out(page)) && /399 lb/.test(await out(page)) && /45,885 lb/.test(await out(page)) && /Ran out first\s+Weight/.test(await out(page)), 'first answer: ' + await out(page));
  for (const k of ['pipe', 'beam', 'plate', 'lumber']) {
    await page.selectOption('#tf-kind', k);
    ok(await page.$$eval('#tf input, #tf select', a => a.every(i => i.labels.length === 1 && i.labels[0].textContent.trim())), 'labels for ' + k);
    ok(await page.isVisible('#tf-size') === (k !== 'lumber') && await page.isVisible('#tf-lumber') === (k === 'lumber'), 'common sizes for ' + k);
  }

  // keyboard only: reach the first box with Tab, pick lumber, type a bundle, open the quote form with Enter. No request while typing, nothing stored.
  page = await open();
  const during = []; let i = 0;
  const at = () => page.evaluate(() => document.activeElement.id);
  while (await at() !== 'tf-kind' && i++ < 60) await page.keyboard.press('Tab');
  ok(await at() === 'tf-kind', 'Tab reaches the tool');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); await page.evaluate(() => scrollTo(0, 0));   // the two marks in the page's foot load when it is reached
  page.on('request', r => during.push(r.url()));
  await page.keyboard.type('Lumber');
  ok(await page.inputValue('#tf-kind') === 'lumber', 'picked by typing');
  for (const v of ['48', '32', '16', '2,000']) { await page.keyboard.press('Tab'); await page.keyboard.type(v); }
  await wait(page);
  ok(/18 bundles/.test(await out(page)) && /Ran out first\s+Deck room/.test(await out(page)), 'lumber: ' + await out(page));
  const LINE = '18 bundles, 48 in wide x 32 in high x 16 ft long, 2,000 lb each, 36,000 lb in all, stacked, one flatbed';
  ok(await page.innerText('#tf-line') === LINE && /does not go with the button/.test(await page.innerText('#tf-gonote')), 'a line to copy, and why');
  ok(!during.length, 'no request while typing: ' + during);
  ok(await page.evaluate(() => !/2,?000|lumber/i.test(JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.cookie)), 'nothing typed is stored');
  await page.keyboard.press('Tab'); ok(await at() === 'tf-copybtn', 'Copy comes next');
  await page.keyboard.press('Enter'); await page.waitForFunction(() => document.getElementById('tf-copied').textContent);
  ok(/Line copied|is selected/.test(await page.innerText('#tf-copied')), 'Copy answers');
  if (/is selected/.test(await page.innerText('#tf-copied'))) ok((await page.evaluate(() => String(getSelection()))).trim() === LINE, 'the line is selected');
  await page.keyboard.press('Tab');
  ok(await at() === 'tf-go', 'the link comes next');
  ok(await page.$eval('#tf-go', e => { const s = getComputedStyle(e); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }), 'the link shows it is chosen');
  await page.keyboard.press('Enter');
  await page.waitForURL(/send-a-load/); await page.waitForSelector('[name=pieces]', { state: 'attached' }); await wait(page);
  const split = page => page.evaluate(() => /more than one truck/i.test(document.body.innerText));
  ok(await page.inputValue('[name=pieces]') === '' && await page.inputValue('[name=weight_lb]') === '' && !(await split(page)), 'the plain form: no short count, no second truck');
  await page.click('details.fx summary:has-text("Add details")');
  await page.fill('textarea[name=description]', LINE); await wait(page);
  ok(!(await split(page)), 'the pasted line does not read as a second truck');

  // the form never says more than one truck for a count this page calls one flatbed
  for (const [k, size] of [['pipe', '2 in, 21 ft'], ['pipe', '12 in standard wall, 40 ft'], ['beam', 'W14x90, 40 ft'], ['plate', '1/4 in x 8 ft x 20 ft'], ['lumber', '']]) {
    page = await open();
    await page.selectOption('#tf-kind', k);
    if (size) await page.selectOption('#tf-size', { label: size });
    else { for (const [f, v] of [['w', '48'], ['h', '32'], ['l', '16'], ['wt', '4,600']]) await page.fill('#tf-' + f, v); await wait(page); ok(/10 bundles/.test(await out(page)), 'ten at 4,600 lb'); }
    ok(/on one flatbed/.test(await out(page)), 'one flatbed: ' + k + ' ' + size);
    await page.click('#tf-go'); await page.waitForURL(/send-a-load/);
    if (size) await page.waitForFunction(() => { const e = document.querySelector('[name=weight_lb]'); return e && e.value; }, null, { timeout: 8000 });
    await wait(page);
    ok(!(await split(page)), 'the form agrees on one truck: ' + k + ' ' + size);
    await page.context().close();
  }

  // steel: the count, the total and the line arrive
  page = await open();
  await page.click('#tf-go');
  await page.waitForURL(/send-a-load/); await page.waitForFunction(() => { const e = document.querySelector('[name=length_ft]'); return e && e.value; }, null, { timeout: 8000 });
  ok(await page.inputValue('[name=pieces]') === '115' && await page.inputValue('[name=weight_lb]') === '45,885' && await page.inputValue('[name=length_ft]') === '21', 'pipe on the form');
  ok(/115 x pipe or round tube, 6\.625 in outside, 0\.28 in wall, 21 ft long, 399 lb each/.test(await page.inputValue('textarea[name=description]')), 'the pipe line in the message');

  // wrong, missing and doubtful entries
  page = await open();
  await page.fill('#tf-t', 'abc'); await wait(page);
  ok(await page.getAttribute('#tf-t', 'aria-describedby') === 'tf-out' && /Check the wall/.test(await out(page)) && !(await page.isVisible('#tf-go')), 'a wrong wall is pointed to');
  await page.fill('#tf-t', ''); await wait(page); ok(/Still needed: wall/.test(await out(page)), 'a missing wall');
  await page.fill('#tf-t', '0.280'); await page.fill('#tf-l', '252'); await wait(page);
  ok(/Is the length of 252 in inches/.test(await out(page)), 'a bare 252 is asked about');
  await page.click('#tf-out button >> nth=0'); ok(/115 pieces/.test(await out(page)), 'changed to inches');
  await page.selectOption('#tf-kind', 'beam'); await page.fill('#tf-name', 'W24x76'); await wait(page);
  ok(await page.inputValue('#tf-d') === '23.9' && /15 pieces/.test(await out(page)), 'a new name brings its own depth');
  await page.fill('#tf-name', 'W40x149'); await wait(page);
  ok(await page.inputValue('#tf-d') === '' && /Still needed: flange width, depth/.test(await out(page)), 'an unknown beam asks for its sizes');
  await page.selectOption('#tf-size', { label: 'W12x26, 40 ft' }); ok(/44 pieces/.test(await out(page)), 'a common size counts at once');
  await page.fill('#tf-l', '70'); await wait(page); ok(/longer than a 53 ft deck/.test(await out(page)) && !(await page.isVisible('#tf-go')), 'too long to count');

  await page.fill('#tf-l', '50'); await wait(page); ok(/about 44,000 lb/.test(await out(page)), 'a 53 ft deck comes with its own caution');
  await page.selectOption('#tf-kind', 'plate'); await page.fill('#tf-t', '1/4'); await page.fill('#tf-w', '8'); await page.fill('#tf-l', '20'); await wait(page);
  ok(/plate width of 8 in feet/.test(await out(page)) && !(await page.isVisible('#tf-go')), 'a bare plate width of 8 is asked about');
  await page.click('#tf-out button >> nth=0'); ok(/28 pieces/.test(await out(page)), 'changed to feet, the same as the ready table');
  await page.fill('#tf-w', '8'); await wait(page); await page.click('#tf-out button >> nth=1'); ok(/337 pieces/.test(await out(page)), 'or kept in inches');
  await page.fill('#tf-t', '16 ga'); await wait(page); ok(/Gauge is not read here/.test(await out(page)), 'gauge gets a plain answer');

  await page.selectOption('#tf-kind', 'lumber');
  for (const [f, v] of [['w', '4'], ['h', '32'], ['l', '16'], ['wt', '2,000']]) await page.fill('#tf-' + f, v);
  await wait(page); ok(/bundle width of 4 in feet/.test(await out(page)) && !(await page.isVisible('#tf-go')) && !(await page.isVisible('#tf-copy')), 'a bare 4 is asked about');
  await page.click('#tf-out button >> nth=0'); ok(/18 bundles/.test(await out(page)) && await page.isVisible('#tf-copy'), 'changed to feet');
  await page.selectOption('#tf-kind', 'pipe'); ok(!(await page.isVisible('#tf-copy')) && /carries it/.test(await page.innerText('#tf-gonote')), 'the line leaves with the bundles');

  // tables without JavaScript
  page = await open(390, { javaScriptEnabled: false });
  ok(await page.locator('.tf-tab').count() === 4 && await page.locator('.tf-tab tbody tr').count() === 33, 'all the rows');
  for (const t of await page.$$('.tf-tab')) ok(await t.isVisible(), 'table shows without JavaScript');
  ok(!(await page.isVisible('#tf')) && await page.isVisible('#count noscript p, #count .lead'), 'the tool steps aside and says why');

  // no sideways scroll, for every kind; no table wider than its place
  for (const width of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    page = await open(width);
    for (const k of ['pipe', 'beam', 'plate', 'lumber']) {
      await page.selectOption('#tf-kind', k);
      if (k === 'lumber') { for (const [f, v] of [['w', '48'], ['h', '32'], ['l', '16'], ['wt', '2,000']]) await page.fill('#tf-' + f, v); await wait(page); if (shots && (width === 390 || width === 1366)) await page.locator('#count').screenshot({ path: path.join(shots, 'bundle-' + width + '.png') }); }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.tf-tab')].every(t => t.scrollWidth <= t.parentNode.clientWidth + 1)), 'no sideways scroll at ' + width + ', ' + k);
    }
    if (shots && (width === 390 || width === 1366 || width === 3440)) { await page.selectOption('#tf-kind', 'pipe'); await page.screenshot({ path: path.join(shots, 'truck-' + width + '.png'), fullPage: true }); }
    await page.context().close();
  }
  ok(!posts.length, 'nothing was sent: ' + posts); ok(!errors.length, 'page errors: ' + errors.join('; '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
