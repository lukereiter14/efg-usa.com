// Checks for the carrier sign-up on carriers.html.  node tools/test-carriers.js   (needs Playwright and Chromium)
// The form post is caught: nothing is ever sent. The people are made up. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'carriers.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const parts = body => Object.fromEntries([...body.matchAll(/; name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)].map(m => [m[1], m[2]]));
const html = fs.readFileSync(path.join(root, PAGE), 'utf8'), quote = fs.readFileSync(path.join(root, 'send-a-load.html'), 'utf8');
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), words = main.replace(/<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
ok(!/tel:|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}|approved-vendor/.test(main), 'no phone number or vendor link in the body');
for (const re of [/broker/i, /partner/i, /\bdesk\b/i, /founder/i, /\$/, /\u2014/, /guarante/i, /call ?back/i, /business day/i, /\bminutes?\b/i, /quick pay/i, /dry van|reefer/i]) ok(!re.test(words), 'words the page must not use: ' + re);
for (const re of [/data-endpoint="([^"]+)"/, /name="access_key" value="([^"]+)"/]) ok(html.match(re) && html.match(re)[1] === quote.match(re)[1], 'same as the quote page: ' + re);
ok(!/name="[^"]*(tax|ein|bank|routing|account|insurance)[^"]*"/i.test(main), 'never asks for tax, bank or insurance');

(async () => {
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let posts = [], answer = 'ok';
  async function open(width) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, reducedMotion: 'reduce' });
    await ctx.route(u => !u.href.startsWith(base), async route => {
      if (!route.request().url().includes('web3forms')) return route.abort();
      posts.push(route.request().postData() || ''); await new Promise(r => setTimeout(r, 150));
      if (answer === 'down') return route.abort();
      return route.fulfill({ status: answer === 'ok' ? 200 : 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":' + (answer === 'ok') + '}' });
    });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + PAGE, { waitUntil: 'load' });
    return page;
  }
  const shot = (page, name, sel) => process.env.SHOTS && (sel ? page.locator(sel).screenshot({ path: path.join(process.env.SHOTS, name) }) : page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: true }));
  const active = page => page.evaluate(() => document.activeElement.name || document.activeElement.className);
  const send = page => page.click('.msgf button[type=submit]');

  for (const w of [360, 390, 768, 1024, 1366, 1920, 2560, 3440]) {
    const page = await open(w);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways scroll');
    const small = await page.evaluate(() => [...document.querySelectorAll('.cs-tile span')].filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent));
    ok(!small.length, w + ': trailer names fit ' + small);
    if (process.env.SHOTS) { await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); }); await shot(page, 'car-' + w + '.png'); }
    await page.context().close();
  }

  { // empty, half filled, wrong, refused, dead line: nothing sent early and nothing lost
    const page = await open(390);
    await send(page);
    ok(!posts.length && await active(page) === 'company' && await page.locator('.msgf .err:visible').count() === 4 && await page.locator('.pair.bad').count() === 1, 'empty: four fields and the contact line are marked, company has the focus');
    await shot(page, 'car-errors-390.png', '.msg');
    await page.fill('[name=company]', 'Sample Hauling'); await page.fill('[name=usdot_number]', '12AB'); await send(page);
    ok(!posts.length && await active(page) === 'usdot_number', 'a wrong USDOT number is caught');
    for (const good of ['DOT 1234567', 'USDOT# 1234567', '1234567']) { await page.fill('[name=usdot_number]', good); await send(page); ok(await active(page) === 'trailers', good + ' is taken, then the trailers are asked for'); }
    await page.locator('.cs-tile', { hasText: 'RGN' }).click(); ok(await page.locator('#f-cs-trailers-e').isHidden(), 'a tap clears the trailer mark');
    await page.locator('.cs-tile', { hasText: 'Hotshot' }).click();
    await page.fill('[name=name]', 'Dana Example'); await send(page);
    ok(!posts.length && await active(page) === 'phone', 'asks for a phone or an email');
    await page.fill('[name=email]', 'dana@example.com');
    await page.click('.msgf summary'); await page.fill('[name=trucks]', '4'); await page.fill('[name=home_base]', 'Toledo, OH'); await page.fill('[name=lanes]', 'Midwest to Texas');
    await page.locator('.cs-gear .ck', { hasText: 'Tarps' }).click(); await page.locator('.cs-gear .ck', { hasText: 'Ramps' }).click();
    await shot(page, 'car-full-390.png', '.msg');
    for (answer of ['no', 'down']) {
      await send(page); await page.waitForSelector('.fail[role=alert]:not([hidden])');
      ok(await page.inputValue('[name=lanes]') === 'Midwest to Texas' && await page.locator('[name=trailers]:checked').count() === 2, answer + ': what was typed stays');
    }
    await shot(page, 'car-failed-390.png', '.msg');
    answer = 'ok'; posts = [];
    await page.evaluate(() => { const b = document.querySelector('.msgf button[type=submit]'); b.click(); b.click(); });
    await page.waitForSelector('.done:not([hidden])');
    const p = parts(posts[0]);
    ok(posts.length === 1, 'two presses are one post, got ' + posts.length);
    ok(p.subject === 'Carrier sign-up: Dana Example at Sample Hauling' && p.form === 'carrier' && p.source === 'Carrier sign-up form', 'marks ' + JSON.stringify(p));
    ok(p.trailers === 'RGN, Hotshot' && p.gear === 'Tarps, Ramps' && p.usdot_number === '1234567' && p.trucks === '4' && p.home_base === 'Toledo, OH' && !('botcheck' in p), 'arrives as typed');
    await shot(page, 'car-sent-390.png', '.msg');
    await page.click('.again'); ok(await page.inputValue('[name=company]') === '' && await page.locator('[name=trailers]:checked').count() === 0 && await page.inputValue('[name=source]') === 'Carrier sign-up form', 'another starts clean');
    await page.context().close();
  }
  { // keyboard only, then a robot
    const page = await open(1366); posts = [];
    await page.focus('[name=company]'); await page.keyboard.type('Sample Hauling'); await page.keyboard.press('Tab'); await page.keyboard.type('7654321'); await page.keyboard.press('Tab'); await page.keyboard.press('Space');
    await shot(page, 'car-tiles-1366.png', '.cs-trailers');
    for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
    ok(await active(page) === 'name', 'Tab goes through the trailers to the name'); await page.keyboard.type('Dana Example'); await page.keyboard.press('Tab'); await page.keyboard.type('555 010 0199'); await page.keyboard.press('Enter');
    await page.waitForSelector('.done:not([hidden])'); ok(posts.length === 1 && parts(posts[0]).trailers === 'Flatbed', 'keyboard only sends one'); await shot(page, 'car-sent-1366.png', '#carrier-interest');
    await page.click('.again'); posts = [];
    await page.fill('[name=company]', 'x'); await page.fill('[name=usdot_number]', '1'); await page.locator('.cs-tile').first().click(); await page.fill('[name=name]', 'x'); await page.fill('[name=phone]', '5550100199');
    await page.evaluate(() => { document.querySelector('[name=botcheck]').checked = true; }); await send(page); await page.waitForSelector('.done:not([hidden])'); ok(!posts.length, 'a robot sends nothing');
    await page.context().close();
  }
  ok(!errors.length, 'no script errors: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log(n - fail + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
