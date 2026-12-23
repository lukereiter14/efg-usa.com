// Browser checks for the machine lookup and its helper on the quote form.  node tools/test-machine-page.js [folder for pictures]
// Serves this folder on a free port. Every other request is stopped and the form post is caught: nothing is ever sent.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
(async () => {
  const server = http.createServer((req, res) => fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => {
    if (err) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body);
  }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [], posts = [];
  async function open(url, width, opt) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 } }, opt));
    await ctx.route(u => !u.href.startsWith(base), route => {
      if (route.request().url().includes('web3forms')) { posts.push(route.request().postData() || ''); return route.fulfill({ contentType: 'application/json', body: '{"success":true}', headers: { 'access-control-allow-origin': '*' } }); }
      route.abort();
    });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(url + ': ' + e.message));
    await page.goto(base + url, { waitUntil: 'load' }); return page;
  }
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png'), fullPage: false }); };
  const wide = page => page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth > w ? [...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 3).map(e => e.tagName + '.' + e.className).join(' ') || 'page' : ''; });
  const field = (b, k) => { const m = new RegExp('name="' + k + '"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--').exec(b); return m ? m[1] : ''; };
  const sizes = page => page.evaluate(() => ['length_ft', 'width_ft', 'height_ft', 'weight_lb'].map(k => document.querySelector('.msgf').elements[k].value).join('|'));
  const F = '31\' 3.25"|9\' 9.5"|9\' 8.5"|49,800';

  // the size boxes: behind a tick for heavy haul, oversize or machinery on the short form, in the details on the older one
  const sizesUp = async page => { if (await page.locator('[data-heavy]').count()) { ok(!await page.isVisible('.mz-help'), 'the helper waits for machinery to be ticked'); await page.click('label[for="f-send-heavy"]'); } else await page.click('details.fx > summary'); };

  /* the lookup at every width */
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    const page = await open('machine-sizes.html', w, w === 768 ? { reducedMotion: 'reduce' } : {});
    ok(!await wide(page), w + ': sideways ' + await wide(page));
    await page.focus('#mz-q'); await page.keyboard.type('cat 320'); await page.waitForSelector('.mz-hits button');
    ok(!await wide(page), w + ': sideways with matches');
    await page.keyboard.press('Enter'); await page.waitForSelector('.mz-card:not([hidden])');
    const t = await page.textContent('.mz-card');
    ok(/Cat 320 excavator/.test(t) && /49,800 lb/.test(t) && /RGN/.test(t) && /Over 8 ft 6 in/.test(t) && /Likely over 80,000 lb/.test(t), w + ': the answer');
    ok(await page.evaluate(() => document.activeElement.classList.contains('mz-card')), w + ': focus goes to the answer');
    ok(!await wide(page), w + ': sideways with an answer');
    ok(await page.$$eval('.mz-card button,.mz-card .btn,.mz-hits button', a => a.every(b => b.getBoundingClientRect().height >= 44)), w + ': buttons are big enough');
    await page.evaluate(() => { document.querySelector('.mz').scrollIntoView(); scrollBy(0, -110); }); await page.waitForTimeout(350); await shot(page, 'lookup-' + w);
    await page.$$eval('.mz-all', a => a.forEach(d => { d.open = true; }));
    ok(!await wide(page), w + ': sideways with every table open: ' + await wide(page));
    ok(await page.$$eval('.mz-tab', a => a.every(t => t.getBoundingClientRect().right <= t.parentNode.getBoundingClientRect().right + 1)), w + ': a table is wider than its column');
    if ([360, 768, 1366, 3440].includes(w)) { await page.evaluate(() => { document.querySelector('#excavators').scrollIntoView(); }); await page.waitForTimeout(700); await shot(page, 'exc-' + w); await page.evaluate(() => { document.querySelector('#all-machines .mz-all').scrollIntoView(); scrollBy(0, -110); }); await page.waitForTimeout(700); await shot(page, 'table-' + w); await page.evaluate(() => document.querySelector('#what-changes-it').scrollIntoView()); await page.waitForTimeout(700); await shot(page, 'changes-' + w); }
    await page.context().close();
  }
  /* unknown, no, a table link, then carried to the quote form */
  let page = await open('machine-sizes.html');
  await page.focus('#mz-q'); await page.keyboard.type('Case 580'); await page.waitForFunction(() => /not on the list/.test(document.querySelector('.mz-s').textContent));
  ok(!await page.isVisible('.mz-card') && await page.locator('.mz-hits button').count() === 0, 'unknown shows no numbers');
  await page.click('#all-machines summary >> nth=0'); await page.click('a[href="#m=cat-336"]'); await page.waitForFunction(() => /Cat 336/.test(document.querySelector('.mz-card').textContent));
  await page.click('.mz-card button:has-text("No, mine is different")'); ok(/measure yours/.test(await page.textContent('.mz-after')), 'no: told to measure');
  await page.goto(base + 'machine-sizes.html#m=cat-320'); await page.reload(); await page.waitForSelector('.mz-card .mz-ask');
  await Promise.all([page.waitForURL(/send-a-load/), page.click('.mz-card .btn')]);
  await page.waitForFunction(() => /Machine picked/.test(document.querySelector('.msgf').elements.description.value));
  ok(await sizes(page) === F, 'carried: ' + await sizes(page));
  ok(await page.inputValue('#f-send-commodity') === 'Cat 320 excavator', 'carried: what it is');
  await page.evaluate(() => document.querySelector('#message').scrollIntoView()); await page.waitForTimeout(400); await shot(page, 'carried-1366');
  await page.context().close();

  /* the helper on the quote form */
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    page = await open('send-a-load.html', w);
    await sizesUp(page); ok(!await page.isVisible('#mzq-q'), w + ': the helper is optional and closed');
    await page.click('.mz-help > summary'); await page.focus('#mzq-q'); await page.keyboard.type('320'); await page.waitForFunction(() => (document.querySelector('.mz-hits b') || {}).textContent === 'Cat 320');
    ok(!await wide(page), w + ': form sideways with matches');
    await page.click('.mz-hits button >> nth=0'); ok(await sizes(page) === '|||', w + ': nothing is filled before the answer');
    ok(!await wide(page), w + ': form sideways ' + await wide(page)); await page.waitForTimeout(300); await shot(page, 'form-' + w);
    await page.click('.mz-help button:has-text("Yes, fill in the boxes")'); ok(await sizes(page) === F, w + ': filled after yes: ' + await sizes(page));
    if (w !== 390) { await page.context().close(); continue; }
    ok(await page.evaluate(() => document.activeElement.classList.contains('mz-after')), 'focus stays by the answer');
    ok(/RGN/.test(await page.textContent('.qt-sug')), 'the form names the trailer');
    // change a box by hand: the maker note goes, the other boxes stay
    await page.click('#f-send-length_ft', { clickCount: 3 }); await page.keyboard.type('33'); ok(!/Machine picked/.test(await page.inputValue('#f-send-description')), 'note goes once a size is changed');
    // no: nothing filled, what was typed stays
    await page.fill('#mzq-q', ''); await page.focus('#mzq-q'); await page.keyboard.type('Cat 336'); await page.keyboard.press('Enter'); await page.waitForSelector('.mz-help .mz-ask');
    ok(await page.locator('.mz-help button:has-text("Yes, replace the sizes I typed")').count() === 1, 'says it replaces typed sizes');
    await page.click('.mz-help button:has-text("No, mine is different")'); ok(/^33\|/.test(await sizes(page)), 'no: typed sizes stay');
    ok(!posts.length, 'Enter never sends the form');
    // start over clears it, an unknown model leaves the boxes blank
    await page.click('button:has-text("Start over")'); ok(await sizes(page) === '|||' && await page.inputValue('#mzq-q') === '', 'start over');
    if (!await page.isVisible('.mz-help')) await sizesUp(page); if (!await page.isVisible('#mzq-q')) await page.click('.mz-help > summary');
    await page.focus('#mzq-q'); await page.keyboard.type('Case 580'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    ok(await sizes(page) === '|||' && /not on the list/.test(await page.textContent('#mzq-s')), 'unknown: boxes stay blank');
    // yes, then no on another machine: what the picker filled is taken back
    const choose = async (q, b) => { await page.fill('#mzq-q', ''); await page.focus('#mzq-q'); await page.keyboard.type(q); await page.keyboard.press('Enter'); await page.waitForSelector('.mz-help .mz-ask'); await page.click('.mz-help .mz-ask button:has-text("' + b + '")'); };
    await choose('Cat 320', 'Yes'); await choose('Cat 336', 'No'); ok(await sizes(page) === '|||' && await page.inputValue('#f-send-commodity') === '' && await page.inputValue('#f-send-description') === '', 'taken back');
    await page.focus('#mzq-q'); await page.fill('#mzq-q', 'John Deere 544 P-Tier'); await page.keyboard.press('Enter'); await page.waitForSelector('.mz-help .mz-ask');
    ok(/Measure it with the bucket on/.test(await page.textContent('.mz-help .mz-less')), 'the helper asks for the bucket width'); await shot(page, 'form-bucket-390');
    await page.click('.mz-help .mz-ask button:has-text("Yes")'); ok(/bucket on/.test(await page.textContent('.mz-help .mz-after')), 'and says so again after yes');
    ok(await page.$$eval('#f-send-length_ft,#f-send-width_ft,#f-send-height_ft', a => a.every(i => i.scrollWidth <= i.clientWidth)), 'the sizes fit their boxes'); await page.locator('#f-send-width_ft').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot(page, 'form-filled-390');
    // send it: the note goes with it and no new field does
    await choose('S650', 'Yes'); await page.fill('#f-send-name', 'Test Person'); await page.fill('#f-send-phone', '616 555 0100');
    for (const [k, x] of [['pickup_city', 'Gary, IN'], ['delivery_city', 'Tulsa, OK'], ['pickup_date', '2027-03-01']]) if (await page.isVisible('#f-send-' + k)) await page.fill('#f-send-' + k, x);   // the short form needs these
    await page.click('button[type=submit]'); await page.waitForSelector('.done:not([hidden])'); const b = posts[0] || '', keys = [...b.matchAll(/name="([^"]+)"/g)].map(x => x[1]);
    ok(field(b, 'weight_lb') === '7,901' && field(b, 'commodity') === 'Bobcat S650 skid steer', 'sent: size and name');
    ok(/bobcat-s650/.test(field(b, 'description')) && /Not in the numbers: bucket/.test(field(b, 'description')) && /Still to be measured: the width with the bucket on/.test(field(b, 'description')), 'sent: the note'); ok(!keys.some(k => /mz/.test(k)), 'no new field: ' + keys);
    await page.context().close();
    // several pieces: the machine goes in its own row
    page = await open('send-a-load.html', 390); await sizesUp(page); await page.click('.qt-pieces > summary');
    const cells = page.locator('.qt-prow input'); for (const [i, x] of ['10', '8', '6', '5000'].entries()) { await cells.nth(i).click(); await page.keyboard.type(x); }
    await page.click('.mz-help > summary'); await choose('Cat 320', 'Yes, add it to my pieces');
    ok(await page.locator('.qt-prow').count() === 2 && await cells.nth(7).inputValue() === '49,800' && await page.inputValue('#f-send-weight_lb') === '54,800', 'added as a piece: ' + await sizes(page));
    await page.context().close();
  }
  /* a fast click after the last key gets the machine that was typed, not an earlier match */
  page = await open('machine-sizes.html'); await page.focus('#mz-q'); await page.keyboard.type('3'); await page.waitForSelector('.mz-hits button');
  ok(await page.evaluate(() => { const i = document.querySelector('#mz-q'); i.value = '320'; i.dispatchEvent(new Event('input', { bubbles: true })); return document.querySelector('.mz-hits b').textContent; }) === 'Cat 320', 'matches follow the last key'); await page.context().close();
  /* the list fails to load: the form still works */
  page = await open('send-a-load.html'); await page.route('**/machine-sizes.json*', r => r.abort()); await sizesUp(page); await page.click('.mz-help > summary'); await page.focus('#mzq-q'); await page.keyboard.type('320');
  await page.waitForFunction(() => /did not load/.test(document.querySelector('#mzq-s').textContent)); ok(true, 'says so'); await page.context().close();
  page = await open('machine-sizes.html', 1366, { javaScriptEnabled: false }); ok(await page.locator('noscript').count() > 0 && await page.locator('.mz-all').count() === 12 && !await page.isVisible('#mz'), 'without script the tables are there'); await page.context().close();
  ok(!errors.length, 'script errors: ' + errors.join('; '));
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
