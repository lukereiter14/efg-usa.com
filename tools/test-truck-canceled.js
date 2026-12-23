// Checks for truck-canceled.html, its links and its marks.  node tools/test-truck-canceled.js   (needs Playwright and Chromium)
// The form post is caught: nothing is ever sent. The people and loads are made up.
// SHOTS=folder saves pictures. DOOR=path/to/send-request.js also runs the page with the HQ saving door, against a made-up HQ.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'truck-canceled.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const SUBJECT = 'URGENT truck canceled, Website RFQ', PER_KEY = 0.33, PER_FIELD = 2;   // the same typing pace as test-quote-phone.js
const LOAD = [['commodity', 'Pump skid'], ['length_ft', '12'], ['width_ft', '7'], ['height_ft', '6'], ['weight_lb', '7500'], ['pickup_city', 'Holland, MI'], ['delivery_city', 'Toledo, OH'],
  ['Today'], ['name', 'Dana Example'], ['company', 'Sample Pumps'], ['phone', '555 010 0199']];
const parts = body => Object.fromEntries([...body.matchAll(/; name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)].map(m => [m[1], m[2]]));

// ---- the files
const html = read(PAGE), main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), words = main.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
ok(!/tel:|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/.test(main), 'no phone number in the body');
for (const re of [/24\/7/, /\bfast(er|est)?\b/i, /guarante/i, /any hour/i, /same business day/i, /\bwithin\b/i, /\bminutes?\b/i, /broker/i, /partner/i, /\bdesk\b/i, /founder/i, /\$/, /\u2014/, /trucks? (are|is) (ready|available|standing)/i, /always (reachable|open|on|here)/i, /immediately|right away|instant/i])
  ok(!re.test(words) && !re.test(html.match(/<title>.*|name="description".*/g).join(' ')), 'words the page must not use: ' + re);
ok(/not a booking/.test(words) && /No truck is booked yet/.test(words) && /if we can't cover it, we say so/i.test(words), 'says plainly that nothing is booked');
const names = f => { const h = read(f), b = h.slice(h.indexOf('class="msgf"')), e = b.slice(0, b.indexOf('</form>')); return [...new Set([...e.matchAll(/(?:input|select|textarea)[^>]* name="([^"]+)"/g)].map(m => m[1]))]; };
const quote = names('send-a-load.html'), mine = names(PAGE);
ok(mine.filter(x => !quote.includes(x)).join() === 'urgent', 'the same field names as the quote form and one more, urgent: ' + mine.filter(x => !quote.includes(x)));
const one = (f, re) => (read(f).match(re) || [])[1];
for (const re of [/data-endpoint="([^"]+)"/, /name="access_key" value="([^"]+)"/, /name="source" value="([^"]+)"/, /data-to="([^"]+)"/, /assets\/site\.js\?v=(\d+)/, /assets\/site\.css\?v=(\d+)/, /assets\/look\.css\?v=(\d+)/]) ok(one(PAGE, re) && one(PAGE, re) === one('send-a-load.html', re), 'same as the quote page: ' + re);
for (const f of ['index.html', 'hotshot-freight.html']) {
  const h = read(f), inMain = h.slice(h.indexOf('<main'), h.indexOf('</main>'));
  ok(inMain.split('truck-canceled.html').length === 2 && h.split('truck-canceled.html').length === 2, f + ' links to it once, in the page and not in the header');
}
ok(!html.slice(html.indexOf('<header'), html.indexOf('</header>')).includes('truck-canceled'), 'not in the header');
ok(read('sitemap.xml').includes('/' + PAGE), 'in the sitemap');
const doc = read('tools/URGENT-MARKS.md');
ok(doc.includes(SUBJECT + ': ') && doc.includes('`Truck canceled`') && html.includes('name="urgent" value="Truck canceled"') && html.split('"' + SUBJECT + '"').length === 3, 'the marks on the page are the marks in URGENT-MARKS.md');

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let posts = [], saved = [], answer = 'ok', tz = 'America/New_York';
  async function open(width, opts, prep) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 740 : 900 }, reducedMotion: 'reduce', timezoneId: tz }, opts));
    await ctx.route(u => !u.href.startsWith(base), route => {
      const r = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (r.url().includes('hq.example')) { if (r.method() === 'POST') saved.push(JSON.parse(r.postData()).p); return route.fulfill({ contentType: 'application/json', headers: cors, body: '{"ok":true}' }); }
      if (!r.url().includes('web3forms')) return route.abort();
      posts.push(r.postData() || '');
      if (answer === 'down') return route.abort();
      return route.fulfill({ status: answer === 'ok' ? 200 : 500, contentType: 'application/json', headers: cors, body: '{"success":' + (answer === 'ok') + '}' });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    if (prep) await prep(page);
    await page.goto(base + PAGE, { waitUntil: 'load' });
    return page;
  }
  const active = page => page.evaluate(() => document.activeElement.name || document.activeElement.textContent.trim().slice(0, 30));
  const wait = page => page.waitForSelector('.done:not([hidden])');

  // twenty requests by keyboard only, each one post with the marks and the load
  for (let i = 0; i < 20; i++) {
    const page = await open(i % 2 ? 390 : 360), id = 'request ' + (i + 1); posts = [];
    await page.focus('[name=commodity]');
    let keys = 0;
    for (const [name, v] of LOAD) {
      for (let k = 0; k < 6 && await active(page) !== name; k++) await page.keyboard.press('Tab');
      ok(await active(page) === name, id + ': Tab reaches ' + name + ', got ' + await active(page));
      if (v) { await page.keyboard.type(v); keys += v.length + 1; await page.keyboard.press('Tab'); } else { await page.keyboard.press('Enter'); keys += 2; }
    }
    const secs = keys * PER_KEY + (LOAD.length + 1) * PER_FIELD;
    ok(secs < 60, id + ' takes ' + secs.toFixed(0) + ' s'); if (!i) console.log('whole form, modelled: ' + secs.toFixed(0) + ' s');
    await page.focus('button[type=submit]'); await page.keyboard.press('Enter'); await wait(page);
    const p = parts(posts[0] || '');
    ok(posts.length === 1, id + ': one post, got ' + posts.length);
    ok(p.subject === SUBJECT + ': Dana Example at Sample Pumps' && p.urgent === 'Truck canceled' && p.source === 'Request a quote page', id + ': marks ' + JSON.stringify(p));
    ok(LOAD.every(([k, v]) => !v || p[k] === v), id + ': the load arrives as typed');
    ok(p.pickup_date === new Date().toLocaleDateString('en-CA', { timeZone: tz }), id + ': today is ' + p.pickup_date);
    ok(!('botcheck' in p) && Object.keys(p).every(k => mine.includes(k) || ['came_from', 'subject'].includes(k)), id + ': no other field ' + Object.keys(p));
    await page.context().close();
  }

  // typed for real at that pace
  {
    const page = await open(390), t0 = Date.now(); posts = [];
    for (const [name, v] of LOAD) {
      if (v) { await page.focus('[name=' + name + ']'); await page.keyboard.type(v, { delay: PER_KEY * 1000 }); } else await page.click('.tc-day');
      await page.waitForTimeout(PER_FIELD * 1000);
    }
    await page.click('button[type=submit]'); await wait(page);
    const secs = (Date.now() - t0) / 1000; console.log('typed for real: ' + secs.toFixed(0) + ' s'); ok(secs < 60, 'typed for real in ' + secs.toFixed(0) + ' s');
    await page.waitForTimeout(1500);                                        // the scroll back up to the card
    const at = await page.evaluate(() => { const r = document.querySelector('.done h2').getBoundingClientRect(), h = document.querySelector('header.hd').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, header: Math.max(0, h.bottom), high: innerHeight }; });
    ok(at.top >= at.header && at.bottom < at.high, 'after sending, the sent message is on the screen: ' + JSON.stringify(at));
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'tc-sent-390.png') });
    await page.click('.again');
    await page.waitForFunction(() => document.querySelector('.tc-day').getAttribute('aria-pressed') === 'false', null, { timeout: 2000 }).catch(() => {});   // the button clears just after the reset
    ok(await page.inputValue('[name=commodity]') === '' && await page.getAttribute('.tc-day', 'aria-pressed') === 'false' && await page.inputValue('[name=urgent]') === 'Truck canceled', 'another load starts clean and keeps the mark');
    await page.context().close();
  }

  // what is missing, a refusal, a dead line, a robot, a double press
  {
    const page = await open(390); posts = [];
    await page.click('button[type=submit]');
    ok(!posts.length, 'an empty form is not sent');
    await page.fill('[name=name]', 'Dana Example'); await page.click('button[type=submit]');
    ok(!posts.length && await active(page) === 'phone' && await page.locator('.pair.bad').count() === 1, 'asks for a phone or an email');
    await page.fill('[name=phone]', '5550100199'); await page.fill('[name=commodity]', 'Pump skid');
    for (answer of ['no', 'down']) {
      await page.click('button[type=submit]'); await page.waitForSelector('.fail:not([hidden])');
      ok(await page.inputValue('[name=commodity]') === 'Pump skid', answer + ': what was typed stays');
      ok(!/\d{3}-\d{4}/.test(await page.textContent('.fail')), answer + ': no phone number in the error');
    }
    answer = 'ok'; posts = [];
    await page.evaluate(() => { const b = document.querySelector('button[type=submit]'); b.click(); b.click(); }); await wait(page);
    ok(posts.length === 1 && parts(posts[0]).subject === SUBJECT + ': Dana Example', 'two presses are one post, and no company reads well');
    await page.context().close();
    const robot = await open(390); posts = [];
    await robot.fill('[name=name]', 'x'); await robot.fill('[name=phone]', '5550100199'); await robot.evaluate(() => { document.querySelector('[name=botcheck]').checked = true; });
    await robot.click('button[type=submit]'); await wait(robot);
    ok(!posts.length, 'the trap field sends nothing'); await robot.context().close();
  }

  // the visitor's own day, late in the evening, when the UTC day has moved on
  for (const zone of ['America/Los_Angeles', 'Pacific/Kiritimati']) {
    tz = zone;
    const page = await open(390, {}, p => p.clock.install({ time: new Date('2027-01-01T06:30:00Z') }));
    await page.click('text=Tomorrow');
    ok(await page.inputValue('[name=pickup_date]') === (zone.startsWith('Am') ? '2027-01-01' : '2027-01-02'), zone + ': tomorrow is ' + await page.inputValue('[name=pickup_date]'));
    await page.context().close();
  }
  tz = 'America/New_York';

  // without script the form still posts, with its marks
  {
    const page = await open(390, { javaScriptEnabled: false }); posts = [];
    await page.fill('[name=name]', 'Dana Example'); await page.fill('[name=phone]', '5550100199');
    await page.click('button[type=submit]'); await page.waitForTimeout(500);
    const q = new URLSearchParams(posts[0] || '');
    ok(posts.length === 1 && q.get('subject') === SUBJECT && q.get('urgent') === 'Truck canceled', 'no script: ' + posts[0]);
    await page.context().close();
  }

  // the HQ saving door, when its file is given
  if (process.env.DOOR) {
    const page = await open(390, {}, async p => { await p.addInitScript(() => { window.EFG_HQ = { url: 'https://hq.example', key: 'k' }; }); });
    await page.addScriptTag({ content: fs.readFileSync(process.env.DOOR, 'utf8') }); posts = []; saved = [];
    await page.fill('[name=name]', 'Dana Example'); await page.fill('[name=phone]', '5550100199'); await page.fill('[name=pickup_city]', 'Holland, MI');
    await page.click('button[type=submit]'); await wait(page); await page.waitForTimeout(300);
    const s = saved[0] || { fields: {} };
    ok(s.form === 'quote' && s.page === '/' + PAGE && s.fields.urgent === 'Truck canceled' && s.fields.pickup_city === 'Holland, MI', 'the door saves it as an urgent quote: ' + JSON.stringify(s));
    ok(new RegExp('^' + SUBJECT + ': Dana Example \\[W-[A-Z2-9]{6}\\]$').test(parts(posts[0] || '').subject), 'and the mail carries the reference: ' + parts(posts[0] || '').subject);
    await page.context().close();
  }

  // every width: no sideways scroll, targets a thumb can hit, labels on all, the first box in the first screen on a phone
  for (const width of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    const page = await open(width);
    const r = await page.evaluate(() => {
      const c = [...document.querySelectorAll('.msg input,.msg button')].filter(e => e.type !== 'hidden' && !e.closest('.hp') && e.offsetParent);
      return { wide: document.documentElement.scrollWidth - innerWidth, small: c.filter(e => { const b = e.getBoundingClientRect(); return b.height < 44 || b.width < 44 || parseFloat(getComputedStyle(e).fontSize) < 16; }).map(e => e.name || e.textContent),
        bare: c.filter(e => e.tagName === 'INPUT' && !(e.labels && e.labels[0] && e.labels[0].textContent.trim())).map(e => e.name), first: document.querySelector('[name=commodity]').getBoundingClientRect().bottom, high: innerHeight };
    });
    ok(r.wide <= 0, width + ': sideways scroll ' + r.wide); ok(!r.small.length, width + ': small ' + r.small); ok(!r.bare.length, width + ': no label ' + r.bare);
    if (width < 700) ok(r.first < r.high, width + ': the first box is in the first screen, at ' + Math.round(r.first) + ' of ' + r.high);
    if (process.env.SHOTS) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } scrollTo(0, 0); });
      await page.screenshot({ path: path.join(process.env.SHOTS, 'tc-' + width + '.png'), fullPage: true });
    }
    await page.context().close();
  }
  ok(!errors.length, 'script errors: ' + errors.join(' / '));
  await browser.close(); server.close();
  console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
