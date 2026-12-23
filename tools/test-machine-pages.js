// The machine move pages in a real browser: five kinds sent, the seller's link, the saved copy, every width.  node tools/test-machine-pages.js   (needs Playwright and Chromium)
// The form post is caught: nothing is ever sent. The people and machines are made up. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), HUB = 'machine-moves.html', PAGES = [HUB, 'branch-transfers.html', 'auction-pickup.html', 'seller-to-buyer.html'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const parts = body => Object.fromEntries([...body.matchAll(/; name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)].map(m => [m[1], m[2].replace(/\r\n/g, '\n')]));

// ---- the files
for (const p of PAGES) {
  const html = read(p), main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), body = main.replace(/<p class="fail"[\s\S]*?<\/p>/, ''), words = (html.match(/<title>.*|name="description".*/g).join(' ') + body).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  ok(!/tel:|mailto:|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}|approved-vendor/.test(body), p + ': no number, address or vendor link in the body');
  for (const re of [/\bfast(er|est)?\b/i, /\bquick/i, /same[- ]day/i, /guarante/i, /any hour/i, /same business day/i, /call(s|ed)? back|callback/i, /broker/i, /partner/i, /\bdesk\b/i, /founder/i, /\$/, /\u2014/, /\bprices?\b|\bpriced\b|\bcost/i, /ritchie|ironplanet|gov ?planet|purple wave|bigiron|copart|proxibid|auctiontime/i, /cheap|afford|save money/i])
    ok(!re.test(words), p + ': words the page must not use: ' + re + ' ' + (words.match(re) || ''));
  ok(read('sitemap.xml').includes('/' + p), p + ': in the sitemap');
  ok(html.includes('<link rel="canonical" href="https://efg-usa.com/' + p + '">') && (html.match(/<h1/g) || []).length === 1, p + ': canonical and one h1');
  for (const m of main.matchAll(/href="([a-z0-9-]+\.html)[^"]*"/g)) ok(fs.existsSync(path.join(root, m[1])), p + ': link goes somewhere: ' + m[1]);
}
const names = f => { const h = read(f), b = h.slice(h.indexOf('class="msgf"')), e = b.slice(0, b.indexOf('</form>')); return [...new Set([...e.matchAll(/<(?:input|select|textarea)[^>]* name="([^"]+)"/g)].map(m => m[1]))]; };
const quote = names('send-a-load.html');
ok(names(HUB).every(x => quote.includes(x)), 'no field the quote form does not send: ' + names(HUB).filter(x => !quote.includes(x)));
const one = (f, re) => (read(f).match(re) || [])[1];
for (const re of [/data-endpoint="([^"]+)"/, /name="access_key" value="([^"]+)"/, /name="source" value="([^"]+)"/, /data-to="([^"]+)"/, /assets\/site\.js\?v=(\d+)/, /assets\/quote-tools\.js\?v=(\d+)/, /assets\/site\.css\?v=(\d+)/, /assets\/look\.css\?v=(\d+)/]) ok(one(HUB, re) && one(HUB, re) === one('send-a-load.html', re), 'same as the quote page: ' + re);

const CASES = [
  ['branch', { units: 'Unit 4417, Unit 4420', back: 'Yes' }, 'Branch transfer', 'Needed there by'],
  ['dealer', { stock: 'S-118', trade: 'No', pays: 'The customer' }, 'Dealer sale', 'Needed there by'],
  ['auction', { lot: '207', paid: 'Paid and released', hours: '8 to 3' }, 'Auction pickup', 'Last day to pick it up'],
  ['private', { paid: 'Yes', room: 'Not sure' }, 'Private sale', 'Needed there by'],
  ['seller', { pays: 'The buyer', room: 'Yes' }, 'Seller to buyer', 'Needed there by']
];
(async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.url);
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let posts = [], answer = 'ok', outside = [];
  async function open(url, width, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 740 : 900 }, reducedMotion: 'reduce', timezoneId: 'America/New_York' }, opts));
    await ctx.route(u => !u.href.startsWith(base), route => {
      const r = route.request();
      if (!r.url().includes('web3forms')) { outside.push(r.url()); return route.abort(); }
      posts.push(r.postData() || '');
      if (answer === 'down') return route.abort();
      return route.fulfill({ status: answer === 'ok' ? 200 : 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":' + (answer === 'ok') + '}' });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(url + ': ' + e.message));
    await page.goto(base + url, { waitUntil: 'load' });
    return page;
  }
  const active = page => page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim().slice(0, 30));
  const wait = page => page.waitForSelector('.done:not([hidden])');
  const day = k => new Date(Date.now() + k * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const BY = day(20);
  async function basics(page) {
    await page.fill('#mm-machine', '2018 Bobcat S650'); await page.fill('#mm-from', 'Holland, MI'); await page.fill('#mm-to', 'Toledo, OH');
    await page.fill('#mm-release', 'Pat, 555 010 0142'); await page.selectOption('#mm-pu', 'Forklift'); await page.selectOption('#mm-de', 'It drives off'); await page.fill('#mm-by', BY);
    await page.fill('#mm-name', 'Dana Example'); await page.fill('#mm-phone', '555 010 0199');
  }
  const SIX = ['Machine: 2018 Bobcat S650', 'From: Holland, MI', 'To: Toledo, OH', 'Who releases it: Pat, 555 010 0142', 'Loading help at pickup: Forklift', 'Unloading help at delivery: It drives off'];

  // the five kinds, each one post with everything it must carry
  for (const [k, answers, name, by] of CASES) {
    const page = await open(HUB, k === 'branch' ? 1366 : 390); posts = [];
    await page.check('#mm-k-' + k, { force: true }); await basics(page);
    ok(await page.locator('.mm-extra [data-k]').count() === Object.keys(answers).length, k + ': only its own questions show');
    for (const a in answers) { const s = '#mm-x-' + a; if (await page.evaluate(q => document.querySelector(q).tagName, s) === 'SELECT') await page.selectOption(s, answers[a]); else await page.fill(s, answers[a]); }
    if (process.env.SHOTS) await page.locator('.msg').screenshot({ path: path.join(process.env.SHOTS, 'mm-form-' + k + '.png') });
    await page.click('button[type=submit]'); await wait(page);
    const p = parts(posts[0] || ''), L = (p.description || '').split('\n');
    ok(posts.length === 1, k + ': one post, got ' + posts.length);
    for (const x of ['Kind of move: ' + name, by + ': ' + BY, ...SIX]) ok(L.includes(x), k + ' carries "' + x + '": ' + L.join(' | '));
    for (const a in answers) ok(L.some(x => x.endsWith(': ' + answers[a])), k + ' carries ' + a);
    ok(p.commodity === '2018 Bobcat S650' && p.pickup_city === 'Holland, MI' && p.delivery_city === 'Toledo, OH' && p.load_method === 'Forklift, Drives on', k + ': the usual fields too');
    ok(k === 'auction' ? !('delivery_date' in p) : p.delivery_date === BY, k + ': a pickup deadline is never sent as a delivery date: ' + p.delivery_date);
    ok(p.subject === 'Website RFQ: Dana Example' && p.source === 'Request a quote page', k + ': lands where quotes land: ' + p.subject);
    ok(Object.keys(p).every(x => quote.includes(x) || ['came_from', 'subject'].includes(x)) && !('mm-kind' in p) && !('botcheck' in p), k + ': no new field ' + Object.keys(p));
    ok(await page.evaluate(() => localStorage.getItem('efg-machine-draft')) === null, k + ': the saved copy is gone after sending');
    const said = await page.innerText('.done');
    ok(/within the hour during business hours/.test(said) && /7:30 AM/.test(said) && /No truck is booked yet/.test(said) && /Send it when we reply/.test(said), k + ': the sent words');
    await page.click('.again');
    ok(await page.inputValue('#mm-machine') === '' && !(await page.textContent('.err#mm-by-e')), k + ': another starts clean');
    await page.context().close();
  }

  // what stops a send, and what never does
  {
    const page = await open(HUB, 390); posts = [];
    await page.click('button[type=submit]');
    ok(!posts.length && await active(page) === 'mm-machine' && await page.locator('.msgf .err:not([hidden])').count() === 5 && await page.locator('.pair.bad').count() === 1, 'an empty form shows all it needs at once and goes to the first');
    await page.fill('#mm-machine', 'Lathe'); ok(await page.isHidden('#mm-machine-e'), 'a mark goes when the box is filled');
    await page.fill('#mm-from', 'A, MI'); await page.fill('#mm-to', 'B, OH'); await page.fill('#mm-by', day(-3)); await page.fill('#mm-name', 'Dana Example');
    await page.click('button[type=submit]');
    ok(!posts.length && await active(page) === 'mm-by' && /passed/.test(await page.textContent('#mm-by-e')), 'a past date is refused');
    await page.fill('#mm-by', ''); await page.check('#mm-flex', { force: true }); await page.click('button[type=submit]');
    ok(!posts.length && await active(page) === 'mm-phone', 'then a phone or an email');
    await page.fill('#mm-email', 'dana@example.com'); await page.fill('#mm-note', 'x', { force: true }).catch(() => {});
    for (answer of ['no', 'down']) { await page.click('button[type=submit]'); await page.waitForSelector('.fail:not([hidden])'); ok(await page.inputValue('#mm-machine') === 'Lathe' && !/Machine move/.test(await page.inputValue('#mm-note')), answer + ': what was typed stays, and only that'); }
    answer = 'ok'; posts = []; await page.click('button[type=submit]'); await wait(page);
    const d = parts(posts[0]).description;
    ok(posts.length === 1 && /Kind of move: not answered/.test(d) && /Who releases it: not answered/.test(d) && /Needed there by: no fixed date/.test(d), 'the rest never stops it, and what is open is said: ' + d);
    await page.context().close();
  }

  // the saved copy, and changing the kind
  {
    const page = await open(HUB + '?move=auction', 390);
    ok(await page.isChecked('#mm-k-auction') && await page.isVisible('#mm-x-lot'), 'a link from the auction page picks the kind');
    await page.selectOption('#mm-x-paid', 'Not paid yet'); ok(/waits until the yard releases/.test(await page.textContent('.mm-hint')), 'not released: it says the truck waits');
    await page.fill('#mm-x-lot', '207'); await page.fill('#mm-machine', 'Case 580');
    await page.click('.fx summary'); await page.fill('#mm-length_ft', '23'); await page.fill('#mm-width_ft', '7.5'); await page.fill('#mm-height_ft', '9'); await page.fill('#mm-weight_lb', '15,000'); await page.press('#mm-weight_lb', 'Tab');
    ok(/On paper: step deck/.test(await page.textContent('.mm-fit')), 'the load checker answers: ' + await page.textContent('.mm-fit'));
    await page.goto(base + HUB);
    ok(await page.isChecked('#mm-k-auction') && await page.inputValue('#mm-x-lot') === '207' && await page.inputValue('#mm-machine') === 'Case 580' && await page.inputValue('#mm-length_ft') === '23', 'it is all there on return');
    await page.check('#mm-k-private', { force: true }); ok(await page.inputValue('#mm-x-paid') === '', 'paid at an auction is not paid to a neighbor');
    await page.check('#mm-k-auction', { force: true }); ok(await page.inputValue('#mm-x-lot') === '207', 'and the lot is still there on the way back');
    await page.click('.mm-over'); await page.goto(base + HUB); ok(await page.inputValue('#mm-machine') === '', 'start over clears it for good');
    await page.context().close();
  }

  // the seller makes a link, the buyer finishes it
  {
    const page = await open('seller-to-buyer.html', 390); posts = [];
    await page.click('#mm-link button[type=submit]'); ok(await active(page) === 'ml-machine' && await page.isHidden('.mm-out'), 'no link without a machine');
    await page.fill('#ml-machine', '2018 Bobcat S650 & "forks"'); await page.fill('#ml-from', 'Holland, MI'); await page.selectOption('#ml-pu', 'Forklift'); await page.selectOption('#ml-runs', 'Runs and drives');
    await page.click('#mm-link button[type=submit]');
    const text = await page.innerText('#mm-msg'), url = text.match(/http\S+/)[0];
    ok(await page.isVisible('.mm-out') && url.startsWith(base + HUB + '?move=seller#sale:v=1&machine='), 'the words to paste: ' + text);
    if (process.env.SHOTS) await page.locator('#link .mm-card').screenshot({ path: path.join(process.env.SHOTS, 'mm-link.png') });
    await page.fill('#ml-from', 'Zeeland, MI'); ok(await page.isHidden('.mm-out'), 'a changed box puts the old link away');
    ok(!posts.length, 'making a link sends nothing'); await page.context().close();

    const buyer = await open(url.slice(base.length), 390); posts = [];
    ok(await buyer.evaluate(() => location.hash) === '#message', 'the details leave the address before any script can read it');
    ok(!seen.some(u => /Bobcat|sale:/.test(u)) && !outside.some(u => /Bobcat|sale/.test(u)), 'and no web host saw them');
    ok(await buyer.isVisible('.mm-from') && await buyer.isChecked('#mm-k-seller') && await buyer.inputValue('#mm-machine') === '2018 Bobcat S650 & "forks"' && await buyer.inputValue('#mm-pu') === 'Forklift' && await buyer.inputValue('#mm-to') === '', 'the seller half is filled in, the buyer half is not');
    await buyer.fill('#mm-to', 'Toledo, OH'); await buyer.fill('#mm-by', BY); await buyer.fill('#mm-name', 'Lee Buyer'); await buyer.waitForTimeout(500);
    await buyer.goto('about:blank'); await buyer.goto(url); ok(await buyer.inputValue('#mm-to') === 'Toledo, OH', 'opened twice, the buyer keeps what he typed');
    await buyer.fill('#mm-phone', '5550100199'); await buyer.click('button[type=submit]'); await wait(buyer);
    ok(/Kind of move: Seller to buyer \(the buyer opened the seller's link\)/.test(parts(posts[0]).description) && /Does it run: Runs and drives/.test(parts(posts[0]).description), 'and it arrives as one request');
    await buyer.context().close();
    const evil = await open(HUB + '#sale:v=1&machine=' + encodeURIComponent('<img src=x onerror=alert(1)>') + '&pu=Nope', 390);
    ok(await evil.locator('main img').count() === 0 && await evil.inputValue('#mm-pu') === '', 'a planted link is only text in a box'); await evil.context().close();
  }

  // by keyboard: the chooser takes arrows, and Tab reaches every box in order
  {
    const page = await open(HUB, 1366);
    await page.focus('#mm-k-branch'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    ok(await page.isChecked('#mm-k-auction'), 'arrows change the kind');
    const got = []; for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); const a = await active(page); if (got[got.length - 1] !== a) got.push(a); }
    const want = ['mm-machine', 'mm-x-lot', 'mm-x-paid', 'mm-x-hours', 'mm-from', 'mm-to', 'mm-release', 'mm-pu', 'mm-de', 'mm-ready', 'mm-by', 'mm-flex', 'mm-name', 'mm-phone', 'mm-email'];
    ok(want.every((w, i) => got[i] === w), 'tab order: ' + got); await page.context().close();
  }

  // without script it still sends the basics
  {
    const page = await open(HUB, 390, { javaScriptEnabled: false }); posts = [];
    ok(await page.isHidden('.mm-kinds') && await page.isHidden('#mm-release') && await page.isHidden('.mm-saved'), 'no script: nothing shows that would be lost');
    await page.fill('#mm-machine', 'Lathe'); await page.fill('#mm-from', 'A'); await page.fill('#mm-to', 'B'); await page.fill('#mm-by', BY); await page.fill('#mm-name', 'Dana'); await page.fill('#mm-phone', '5550100199');
    await page.click('button[type=submit]'); await page.waitForTimeout(400);
    const q = new URLSearchParams(posts[0] || ''); ok(posts.length === 1 && q.get('subject') === 'Website RFQ' && q.get('commodity') === 'Lathe' && q.get('delivery_date') === BY, 'no script: ' + posts[0]);
    await page.context().close();
  }

  // every width, every page
  for (const p of PAGES) for (const width of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    const page = await open(p + (p === HUB ? '?move=auction' : ''), width);
    if (p === HUB || /seller/.test(p)) await page.click('.fx summary');
    const r = await page.evaluate(() => {
      const c = [...document.querySelectorAll('main input,main select,main textarea,main button,main .btn')].filter(e => e.type !== 'hidden' && !e.closest('.hp') && e.offsetParent), box = e => (e.closest('.ck,.mm-k') || e).getBoundingClientRect();
      const over = [...document.querySelectorAll('main h1,main h2,main h3,main p,main li,main label,main a,main td')].filter(e => e.offsetParent && !e.closest('.hp') && getComputedStyle(e).position !== 'absolute' && (e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline'));
      return { wide: document.documentElement.scrollWidth - innerWidth, small: c.filter(e => { const b = box(e); return b.height < 44 || b.width < 44; }).map(e => e.id || e.textContent), tiny: c.filter(e => /INPUT|SELECT|TEXTAREA/.test(e.tagName) && !/radio|checkbox/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id),
        bare: c.filter(e => /INPUT|SELECT|TEXTAREA/.test(e.tagName) && !(e.labels && e.labels[0] && e.labels[0].textContent.trim())).map(e => e.id), over: over.slice(0, 3).map(e => e.tagName + ' ' + e.textContent.trim().slice(0, 40)), ids: [...document.querySelectorAll('[id]')].map(e => e.id).filter((x, i, a) => a.indexOf(x) !== i) };
    });
    ok(r.wide <= 0, p + ' ' + width + ': sideways scroll ' + r.wide);
    for (const k of ['small', 'tiny', 'bare', 'over', 'ids']) ok(!r[k].length, p + ' ' + width + ': ' + k + ' ' + r[k]);
    if (process.env.SHOTS) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } scrollTo(0, 0); });
      await page.screenshot({ path: path.join(process.env.SHOTS, p.replace('.html', '') + '-' + width + '.png'), fullPage: true });
    }
    await page.context().close();
  }
  ok(!errors.length, 'script errors: ' + errors.join(' / '));
  await browser.close(); server.close();
  console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
