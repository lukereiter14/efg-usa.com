// us-trailer-sizes-metric.html in Chromium: keyboard, labels, no JavaScript, what leaves the page, the hand-off to the quote form, every width.
// node tools/test-metric-page.js      Nothing is sent: every outside request is stopped and written down. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'us-trailer-sizes-metric.html', SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), part = (h, a, b) => h.slice(h.indexOf(a), h.indexOf(b));
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

const html = read(PAGE), other = read('port-of-baltimore-pickup.html'), plan = read('load-plan.html');
ok(!/lfeeder|ldfdr|cloudflareinsights|<script[^>]+src="https?:/.test(html), 'no visitor counter and no outside script');
ok(part(html, '<header', '</header>') === part(other, '<header', '</header>') && part(html, '<footer', '</footer>') === part(other, '<footer', '</footer>'), 'header and footer are the same as the others');
for (const re of [/assets\/site\.js\?v=(\d+)/, /assets\/site\.css\?v=(\d+)/, /assets\/look\.css\?v=(\d+)/, /quote-tools\.js\?v=(\d+)/, /quote-tools\.css\?v=(\d+)/]) ok((html.match(re) || [])[1] === (plan.match(re) || [0, 0])[1], 'same version: ' + re);
ok(!/localStorage|sessionStorage|cookie|fetch\(|XMLHttpRequest|sendBeacon/.test(read('assets/metric.js')), 'the page script stores and sends nothing');

(async () => {
  const asked = [], server = http.createServer((req, res) => {
    asked.push(req.method + ' ' + req.url + ' ' + JSON.stringify(req.headers));
    const f = decodeURIComponent(req.url.split('?')[0]);
    fs.readFile(path.join(root, f), (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => (function go(p) { server.once('error', () => go(p + 1)); server.listen(p, '127.0.0.1', r); })(19431));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [], outside = [];
  async function open(width, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 780 : 900 }, reducedMotion: 'reduce' }, opts));
    await ctx.route(u => !u.href.startsWith(base), r => { outside.push(r.request().url()); return r.abort(); });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + PAGE, { waitUntil: 'load' }); return page;
  }
  const fill = async (page, v) => { for (const k in v) await page.fill('#mt-' + k, v[k]); await page.waitForTimeout(550); }, out = async page => (await page.innerText('#mt-out')).replace(/\u00a0/g, ' ');
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true }); };

  { // keyboard only, from the top of the page to the quote link
    const page = await open(1366), at = () => page.evaluate(() => { const e = document.activeElement; return e.id || e.value || e.tagName; });
    let hops = 0; do { await page.keyboard.press('Tab'); } while (await at() !== 'mm' && ++hops < 80);
    ok(await at() === 'mm', 'Tab reaches the size switch'); ok(await page.evaluate(() => getComputedStyle(document.activeElement.nextElementSibling).outlineStyle) === 'solid', 'focus shows on the switch');
    await page.keyboard.press('ArrowRight'); ok(await page.innerText('#mt-l-u') === 'cm', 'arrows change the unit'); await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Tab'); ok(await at() === 'kg', 'then the weight switch'); await page.keyboard.press('Tab');
    for (const v of ['6000', '2500', '2900', '1.200']) { await page.keyboard.type(v); if (v !== '1.200') await page.keyboard.press('Tab'); }
    await page.waitForTimeout(550);
    ok(/weight can be read more than one way/.test(await out(page)) && await page.isHidden('#mt-go') && !/Step deck|Flatbed/.test(await out(page)), '1.200 is asked about: ' + await out(page));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'ask-1366.png'), fullPage: false });
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    ok(await page.inputValue('#mt-wt') === '1200 kg' && await at() === 'mt-wt', 'the answer goes in the box and the keyboard stays there');
    await page.keyboard.press('Control+A'); await page.keyboard.type('12000'); await page.keyboard.press('Enter'); await page.waitForTimeout(50);
    const t = await out(page); ok(/Step deck/.test(t) && t.includes('19 ft 8.2 in x 8 ft 2.4 in x 9 ft 6.2 in, 26,455 lb') && /Nothing over legal/.test(t), 'the answer: ' + t);
    ok(await page.innerText('#mt-h-us') === '9 ft 6.2 in' && await page.innerText('#mt-wt-us') === '26,455 lb', 'under the boxes');
    ok(page.url() === base + PAGE, 'nothing in the address');
    // the shared site.js notes which page the visit started on. Nothing else may be there.
    const kept = await page.evaluate(() => Object.assign({ cookie: document.cookie }, localStorage, sessionStorage)); ok(Object.keys(kept).every(k => k === 'efg-from' || k === 'cookie' && !kept.cookie) && !/6000|2500|2900|1200/.test(JSON.stringify(kept)), 'stored: ' + JSON.stringify(kept));
    await page.waitForTimeout(300); ok(!outside.length, 'a request left the page: ' + outside); ok(!asked.some(a => /6000|2500|2900|12000|26455/.test(a) || !/^GET/.test(a)), 'nothing typed was asked for');
    await page.keyboard.press('Tab'); ok(await at() === 'mt-clear', 'Clear'); await page.keyboard.press('Tab'); ok(await at() === 'mt-link', 'then the quote link');
    ok(await page.getAttribute('#mt-link', 'href') === 'send-a-load.html#load=236.25,98.5,114.25,26455', 'link: ' + await page.getAttribute('#mt-link', 'href'));
    await page.keyboard.press('Enter'); await page.waitForLoadState('load'); await page.waitForTimeout(500);
    const got = await page.evaluate(() => { const f = {}; document.querySelectorAll('.msg input').forEach(i => { if (/^(length|width|height)_ft$|^weight_lb$/.test(i.name)) f[i.name] = i.value; }); return f; }), Q = require('../assets/quote-tools.js');
    ok(Q.parseSize(got.length_ft || '').inches === 236.25 && Q.parseSize(got.width_ft || '').inches === 98.5 && Q.parseSize(got.height_ft || '').inches === 114.25 && Q.parseWeight(got.weight_lb || '').lb === 26455, 'the quote form holds them: ' + JSON.stringify(got));
    ok(!asked.some(a => /236\.25|26455/.test(a)), 'the hand-off is not in any request'); await page.context().close();
  }
  { // sizes in cm left on mm: asked about, no quote link, and one press puts it right
    const page = await open(390); await fill(page, { l: '600', w: '250', h: '290', wt: '12000' });
    ok(/heavier than solid lead/.test(await out(page)) && await page.isHidden('#mt-go'), 'too heavy for its size: ' + await out(page)); await shot(page, 'cm-390');
    await page.click('#mt-out button'); ok(/Step deck/.test(await out(page)) && await page.isVisible('#mt-go') && await page.evaluate(() => document.activeElement.value) === 'cm', 'in cm it is the step deck machine'); await page.context().close();
  }
  { // one unit switch, one answer; one pick settles every size box written the same way; the old link never outlives a change
    const page = await open(1366); await fill(page, { l: '6', w: '2,5', h: '2.9', wt: '12' });
    await page.locator('label:has(> [name=mt-size][value=m])').click(); await page.locator('label:has(> [name=mt-weight][value=t])').click();
    ok(/19 ft 8\.2 in x 8 ft 2\.4 in x 9 ft 6\.2 in, 26,455 lb/.test(await out(page)), 'meters and tonnes');
    await page.fill('#mt-h', '3'); ok(await page.isHidden('#mt-go'), 'the link goes as soon as a box changes');
    for (const u of ['size][value=mm', 'weight][value=kg']) await page.locator('label:has(> [name=mt-' + u + '])').click(); await fill(page, { l: '6.000', w: '2.500', h: '2.900', wt: '12.000' });
    await page.click('#mt-l-us button:first-of-type'); ok(await page.inputValue('#mt-w') === '2500 mm' && await page.inputValue('#mt-h') === '2900 mm' && await page.inputValue('#mt-wt') === '12.000', 'sizes settled together, the weight still asked');
    await page.click('#mt-wt-us button:first-of-type'); await page.waitForTimeout(50); ok(await page.isVisible('#mt-go'), 'link is back');
    await fill(page, { l: '20 ft' }); ok(/Can't read that/.test(await page.innerText('#mt-l-us')) && await page.getAttribute('#mt-l', 'aria-invalid') === 'true' && await page.isHidden('#mt-go'), 'feet are not guessed at');
    await page.click('#mt-clear'); ok(await page.inputValue('#mt-l') === '' && /Type the size/.test(await out(page)), 'cleared'); await page.context().close();
  }
  { // every box and button has a name
    const page = await open(1366); await fill(page, { l: '6.000' });
    const bare = await page.$$eval('#mt-form input, #mt-form button', a => a.filter(e => !(e.labels && e.labels.length && e.labels[0].innerText.trim()) && !(e.getAttribute('aria-label') || e.innerText || '').trim()).map(e => e.id || e.outerHTML)); ok(!bare.length, 'no label: ' + bare);
    ok(await page.$$eval('#mt-form fieldset', a => a.every(f => f.querySelector('legend').innerText.trim())), 'both switches are named'); ok(await page.$$eval('#mt-form input[aria-describedby]', a => a.every(i => document.getElementById(i.getAttribute('aria-describedby')))), 'the US size is tied to its box'); await page.context().close();
  }
  { // no JavaScript
    const page = await open(390, { javaScriptEnabled: false });
    ok(await page.isVisible('.mt-tab') && /16\.15 m 53 ft/.test((await page.innerText('.mt-tab')).replace(/\s+/g, ' ')) && await page.isVisible('noscript p') && await page.isHidden('#mt-form'), 'the table reads without JavaScript'); await page.context().close();
  }
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) for (const v of [{}, { l: '6000', w: '2500', h: '2900', wt: '12000' }, { l: '19500', w: '3650', h: '4200', wt: '48.500,5' }, { l: '6.000', w: '6', h: 'abc', wt: '12 tons' }]) {
    const page = await open(w); await fill(page, v);
    const r = await page.evaluate(() => { const W = document.documentElement.clientWidth, seen = e => e.offsetParent && e.getBoundingClientRect().width; return { side: document.documentElement.scrollWidth - W, bad: [...document.querySelectorAll('main *')].filter(e => seen(e) && e.getBoundingClientRect().right > W + 1).map(e => e.className || e.tagName).slice(0, 5), small: [...document.querySelectorAll('#mt-form button, #mt-form a, #mt-form label:has(> input)')].filter(b => seen(b) && b.getBoundingClientRect().height < 43).length }; });
    ok(r.side <= 0 && !r.bad.length, w + ' ' + JSON.stringify(v) + ': runs off the side ' + JSON.stringify(r)); ok(!r.small, w + ': small buttons');
    if (v.l) await shot(page, 'metric-' + w + '-' + v.l); await page.context().close();
  }
  ok(!errors.filter(e => !/ERR_FAILED/.test(e)).length, 'errors: ' + [...new Set(errors)].slice(0, 5).join(' | '));
  await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' failed' : 'All ' + n + ' metric page checks pass.'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
