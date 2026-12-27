// EFG Portal, the front: the menu, the request (one line, trucks, tools in place, files), what was sent and stays, one load at a glance, the code sign-in, and the sample.
//   node tools/test-portal-front.js        needs Playwright and Chromium
// Everything outside this folder is caught and answered here with made-up people and loads. No real portal, form or person is touched. SHOTS=folder saves pictures and stops there.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// ---------------------------------------------------------------- a made-up office
const H = 36e5, now = Date.now(), ago = h => new Date(now - h * H).toISOString(), day = d => new Date(now + d * 24 * H).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
const at = (d, a, b) => ({ date: d, from: d + 'T' + a + ':00:00-06:00', to: d + 'T' + b + ':00:00-06:00', how: 'appointment', said_at: ago(20), source: 'efg' });
const facts = (k, more = {}) => ({ as_of: new Date(now).toISOString(), milestone: ORDER[k - 1], cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: ['problem'],
  steps: ORDER.map((key, i) => ({ key, done: i < k, at: i < k ? ago(60 - i * 5) : null, source: i < k ? 'efg' : null, noted: false })), pickup: at(day(-1), '08', '10'), delivery: at(day(1), '08', '11'), next: ORDER[k] || 'none', history: [], asks: [], ...more });
const L = (ref, from, to, eq, p, d, f) => ({ ref, number: ref, stage: 'planned', origin: { city: from[0], state: from[1] }, destination: { city: to[0], state: to[1] }, equipment: eq, pickup_date: p, delivery_date: d, last: null, expected_at: null, facts: f, refs: [{ kind: 'po', value: '45-' + ref }] });
const CARRIER = { name: 'Example Carrier (made up)', usdot: '0000000', mc: '000000', vetted: true };
const loads = () => [
  L('T-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(1), facts(5, { place: { city: 'Rolla', state: 'MO', at: ago(1), source: 'tracking' }, eta: { at: ago(-22), said_at: ago(1), source: 'tracking' }, carrier: CARRIER, driver: { truck: 'T-88' } })),
  L('T-2', ['Lima', 'OH'], ['Reno', 'NV'], 'Step deck', day(1), day(4), facts(3, { pickup: at(day(1), '08', '10'), delivery: at(day(4), '08', '10'), carrier: CARRIER, driver: { truck: 'T-90' } })),
  L('T-3', ['Butler', 'PA'], ['Dallas', 'TX'], 'Flatbed', day(1), day(3), facts(3, { pickup: at(day(1), '08', '10'), delivery: at(day(3), '08', '10'), carrier: CARRIER, driver: { truck: 'T-91' }, next: 'check_truck' })),
  L('T-4', ['Akron', 'OH'], ['Macon', 'GA'], 'Flatbed', day(-6), day(-4), facts(8, { carrier: CARRIER }))
];
const QUOTE = { quote: '88213', version: 1, pickup: 'Gary, IN', delivery: 'Mobile, AL', trailer: 'Flatbed', freight: 'Steel plate', pieces: 4, weight_lb: 40000, total_cents: 222200, valid_until: day(2), made_on: day(-1), stands: 'open', said: null };
const A = ['11111111-1111-4111-8111-111111111111', 'Example Steel Fabrication (made up)'];
let W, calls, posts, saved, auth, outside;
const set = o => { W = { loads: [], companies: [A], quotes: { on: false }, meta: { full_name: 'Ann Example', company: 'Example Steel', pw_set: true }, email: 'ann@example.com', uid: 'aaaaaaaa-0000-4000-8000-000000000001', verify: 'ok', otp: 'ok', form: 'ok', ...o }; calls = []; posts = []; saved = []; auth = []; outside = []; };
const user = () => ({ id: W.uid, aud: 'authenticated', email: W.email, user_metadata: W.meta, app_metadata: {} });
const token = () => ({ access_token: 'token.abcdefghijklmnop.' + W.uid.slice(-1), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: user() });
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {}), body = () => { try { return JSON.parse(q.postData() || '{}'); } catch (e) { return {}; } };
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (/^\/auth\/v1\//.test(u.pathname)) {
    const what = u.pathname.slice(9); auth.push([what, body()]);
    if (what === 'otp') return W.otp === 'ok' ? json({}) : W.otp === 'soon' ? json({ code: 'over_email_send_rate_limit', error_code: 'over_email_send_rate_limit', msg: 'For security purposes, you can only request this after 48 seconds.' }, 429) : json({ code: 'over_email_send_rate_limit', error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }, 429);
    if (what === 'recover') return json({});
    if (what === 'verify') return W.verify === 'ok' ? json(token()) : json({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403);
    if (what === 'token') return json(token());
    if (what === 'user') { if (q.method() === 'PUT') Object.assign(W.meta, body().data || {}); return json(user()); }
    if (what === 'logout') return route.fulfill({ status: 204, headers: h });
    return json({}, 404);
  }
  if (u.pathname === '/rest/v1/companies') return json(W.companies.map(c => ({ id: c[0], name: c[1] })));
  if (u.pathname === '/rest/v1/loads') return json([]);
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = body(); calls.push(b);
    if (b.do === 'quotes') return json(W.quotes); if (b.do === 'papers') return json({ papers: W.papers || [] }); if (b.do === 'requests') return json({ on: false });
    if (b.do === 'quote_say') { const x = (W.quotes.quotes || []).find(x => +x.quote === +b.quote); if (x) x.said = { said: b.said, version: b.version, at: new Date().toISOString(), state: 'open' }; return json({ ok: true }); }
    if (b.do === 'load') { const x = W.loads.find(l => l.ref === b.load); return x ? json({ load: { ref: x.ref, number: x.number, ...x.facts } }) : json({ error: 'unavailable' }, 403); }
    return json({ loads: W.loads });
  }
  if (u.host === 'api.web3forms.com') { posts.push(q.postData() || ''); if (W.wait) await new Promise(r => setTimeout(r, W.wait)); return W.form === 'ok' ? json({ success: true }) : json({ success: false }, 500); }
  if (/site[_-]request/.test(u.pathname)) { saved.push(q.postData() || ''); return json({ ok: true, ref: 'EFG-TEST-1', number: 'EFG-TEST-1' }); }
  if (/cloudflareinsights|lfeeder/.test(u.host)) return route.abort();      // the visit counters of the marketing pages
  outside.push(q.method() + ' ' + q.url()); return route.abort();
}

(async () => {
  const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/portal' || f === '/sample') f += '.html'; fs.readFile(path.join(root, f), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [];
  const context = async (opt = {}) => { const c = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', timezoneId: 'America/Detroit', ...opt }); await c.route(u => !u.href.startsWith(base), office); return c; };
  const open = async (c, url) => { const p = await c.newPage(); p.on('pageerror', e => noise.push(url + ' ' + e.message)); await p.goto(base + url, { waitUntil: 'load' }); return p; };
  const ready = p => p.waitForFunction(() => { const v = document.querySelector('#pt-view'); return v && v.children.length && !v.hasAttribute('aria-busy') && !document.querySelector('.ap-wait'); });
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(80); await ready(p); };
  const code = async p => { await p.fill('#pt-email', W.email); await p.click('#pt-mail-go'); await p.waitForSelector('#pt-sent:not([hidden])'); await p.fill('#pt-code', '123456'); await p.click('#pt-code-go'); await p.waitForSelector('#pt-dash:not([hidden])'); await ready(p); };
  const inside = async (o, opt, h) => { set(o); const p = await open(await context(opt), '/portal.html' + (h || '')); await p.waitForSelector('#pt-signin-form:not([hidden])'); await code(p); return p; };
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), val = (p, k) => p.inputValue('#pt-qf [name=' + k + ']');
  const typeLine = async (p, t) => { await p.fill('#qm-line', t); await p.waitForTimeout(700); };
  const shut = p => p.context().close();
  const pic = async (p, name) => { if (process.env.PIC) for (const w of [393, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(250); await p.screenshot({ path: path.join(process.env.PIC, name + '-' + w + '.png'), fullPage: true }); } };      // PIC=folder: pictures along the way

  if (process.env.SHOTS) {
    const dir = process.env.SHOTS; fs.mkdirSync(dir, { recursive: true });
    for (const w of (process.env.WIDTHS || '393,1440').split(',').map(Number)) {
      const opt = { viewport: { width: w, height: w < 700 ? 852 : 900 }, colorScheme: process.env.DARK ? 'dark' : 'light', deviceScaleFactor: w < 700 ? 1 : 0.7 }, snap = async (p, name) => { await p.waitForTimeout(350); if (await wide(p) > 0) console.log(name, w, 'WIDE', await wide(p)); await p.screenshot({ path: path.join(dir, 'r-' + name + '-' + w + '.png'), fullPage: true }); };
      set({}); let p = await open(await context(opt), '/portal.html'); await p.waitForSelector('#pt-signin-form:not([hidden])'); await snap(p, 'signin'); await p.fill('#pt-email', 'ann@example.com'); await p.click('#pt-mail-go'); await p.waitForSelector('#pt-sent:not([hidden])'); await snap(p, 'code'); await p.click('#pt-sent-back'); await p.click('#pt-use-pw'); await snap(p, 'password'); await shut(p);
      p = await open(await context(opt), '/portal.html#error=access_denied&error_code=otp_expired'); await p.waitForSelector('#pt-stale:not([hidden])'); await snap(p, 'stale'); await shut(p);
      p = await inside({ meta: {}, companies: [] }, opt); await snap(p, 'hello'); await p.click('#hi-no'); await ready(p); await snap(p, 'first'); await shut(p);
      p = await inside({ loads: loads(), quotes: { on: true, quotes: [QUOTE] } }, opt); await snap(p, 'loads'); await p.click('#pt-me'); await snap(p, 'menu'); await p.keyboard.press('Escape'); await go(p, '#/load/live:T-1'); await snap(p, 'load'); await go(p, '#/load/live:T-2'); await snap(p, 'truck'); await p.click('#lp-repeat'); await snap(p, 'repeat');
      await go(p, '#/quotes'); await typeLine(p, '12 flatbeds of precast panels, Romulus MI to Chicago IL, ready Jan 14, 44,000 lb each, 10 ft wide, first truck 7am then every 30 minutes'); await snap(p, 'typed'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); await snap(p, 'done'); await go(p, '#/loads'); await snap(p, 'waits');
      for (const h of ['account', 'settings', 'messages', 'quotes/all']) { await go(p, '#/' + h); await snap(p, h.replace('/', '-')); } await shut(p);
      p = await open(await context(opt), '/send-a-load.html'); await p.click('details.fx > summary'); await snap(p, 'send'); await shut(p);
    }
    await browser.close(); server.close(); return;
  }

  // ================================================================ the files
  const real = read('portal.html'), sample = read('portal-sample.html'), front = read('assets/portal-front.js'), app = read('assets/portal-app.js'), sampleJs = read('assets/portal-sample.js'), portalJs = read('assets/portal.js');
  const tpl = s => (/<template id="tpl-quote">([\s\S]*?)<\/template>/.exec(s) || ['', ''])[1].replace(/ data-(endpoint|service)="[^"]*"/g, '').replace(/<input type="hidden" name="(access_key|from_name|portal_email|email)"[^>]*>/g, '').replace(/\s+/g, ' ').replace(/> </g, '><');
  ok(tpl(real).length > 3000, 'the request is in the page');
  ok(!/noWord|no word from|has not been confirmed yet/i.test(app + front + sampleJs), 'no warning about a quiet truck or an open change');
  for (const f of fs.readdirSync(root).filter(f => /\.html$/.test(f))) { const t = read(f); ok(!/within the hour|within an hour/i.test(t), f + ': no "within the hour"'); if (/7:30\s*AM/.test(t.replace(/<[^>]*>/g, ''))) ok(/7:30 AM Central the next business day/.test(t.replace(/<[^>]*>/g, '')) || f === 'oversize-permits-guide.html', f + ': the one promise'); }
  for (const f of fs.readdirSync(path.join(root, 'overview'))) { const x = path.join('overview', f, 'index.html'); if (fs.existsSync(path.join(root, x))) ok(!/within the hour|any hour|Overnight, /.test(read(x)), x + ': the one promise'); }
  ok(/noindex/.test(read('sample.html')) && !/sample\.html/.test(read('sitemap.xml')), 'the short address of the sample is in no list for search engines');

  // ================================================================ sign in with a code
  set({}); let c = await context(), p = await open(c, '/portal.html'); await p.waitForSelector('#pt-signin-form:not([hidden])');
  ok(await p.isVisible('#pt-email') && await p.isHidden('#pt-pw') && await p.isVisible('#pt-use-pw') && await text(p, '#pt-mail-go') === 'Email me a code', 'the email first, the password behind a small link');
  await p.click('#pt-mail-go'); ok(await p.isVisible('#pt-email-e') && !auth.length, 'an empty email sends nothing');
  await p.fill('#pt-email', 'ann@example.com'); await p.click('#pt-mail-go'); await p.waitForSelector('#pt-sent:not([hidden])');
  ok(auth[0][0] === 'otp' && auth[0][1].email === 'ann@example.com' && auth[0][1].create_user === true, 'one press, one code, for a new account too: ' + JSON.stringify(auth[0]));
  ok(await p.evaluate(() => document.activeElement.id === 'pt-code' && document.activeElement.autocomplete === 'one-time-code' && document.activeElement.inputMode === 'numeric'), 'the code box is ready for the phone');
  W.verify = 'dead'; await p.fill('#pt-code', '111 111'); await p.click('#pt-code-go'); await p.waitForSelector('#pt-code-e:not([hidden])');
  ok(/Send me a new code/.test(await text(p, '#pt-code-e')) && auth.slice(-1)[0][1].token === '111111', 'a dead code says one line and what to press');
  await p.click('#pt-code-new'); await p.waitForFunction(() => /new code is on its way/.test(document.querySelector('#pt-code-say').textContent)); ok(auth.filter(a => a[0] === 'otp').length === 2 && await p.isHidden('#pt-code-e'), 'the button sends a new one');
  W.otp = 'soon'; await p.click('#pt-code-new'); await p.waitForSelector('#pt-code-e:not([hidden])'); ok(/We just sent one\. Wait a minute/.test(await text(p, '#pt-code-e')), 'asked too fast: it says so');
  W.verify = 'ok'; await p.fill('#pt-code', '123456'); await p.click('#pt-code-go'); await p.waitForSelector('#pt-dash:not([hidden])'); await ready(p); ok(await p.evaluate(() => location.hash) === '#/loads', 'the code opens Loads'); await shut(p);
  set({ otp: 'busy' }); p = await open(await context(), '/portal.html'); await p.waitForSelector('#pt-signin-form:not([hidden])'); await p.fill('#pt-email', 'new@example.com'); await p.click('#pt-mail-go'); await p.waitForSelector('#pt-email-e:not([hidden])');
  { const t = await text(p, '#pt-email-e'); ok(/We can\u2019t send a code right now\. Try again later, or contact us at .*\d{3}.*\d{4}/.test(t) && !/just sent/.test(t), 'the hourly limit: no mail went out, so it never says that one did: ' + t); await shut(p); }
  for (const h of ['#error=access_denied&error_code=otp_expired&error_description=x', '?error=access_denied&error_code=otp_expired', '?code=abcdef0123456789']) {
    set({}); p = await open(await context(), '/portal.html' + h); await p.waitForSelector('#pt-stale:not([hidden])');
    ok(await text(p, '#pt-mail-go') === 'Send me a new code' && await p.isHidden('#pt-lede') && !/error|code=/.test(await p.evaluate(() => location.href.split('/').pop())), h + ': one line and one button'); await shut(p);
  }
  set({ verify: 'dead' }); p = await open(await context(), '/portal.html#/enter/email/abcdefghijklmnopqrstu'); await p.waitForSelector('#pt-enter:not([hidden])'); ok(!auth.length, 'opening a link spends nothing'); await p.click('#pt-enter-go'); await p.waitForSelector('#pt-stale:not([hidden])'); ok(await text(p, '#pt-mail-go') === 'Send me a new code', 'a link used before: the same line'); await shut(p);

  // ================================================================ the first visit: name and company once, and not connected yet
  p = await inside({ meta: {}, companies: [] }); ok(await p.isVisible('#hi-f'), 'the first time: name and company'); await p.fill('#hi-n', 'Ann Example'); await p.fill('#hi-c', 'Example Steel'); await p.click('#hi-f button[type=submit]'); await ready(p);
  ok(W.meta.full_name === 'Ann Example' && W.meta.company === 'Example Steel' && W.meta.asked === true, 'kept with the sign-in');
  ok(/We are connecting your loads\.\s+Until then we send updates by email\./.test(await text(p, '#pt-view')) && !/No loads yet/i.test(await text(p, '#pt-view')), 'not connected: it says what is true');
  await p.reload(); await p.waitForSelector('#pt-dash:not([hidden])'); await ready(p); ok(!await p.$('#hi-f'), 'asked once');
  await go(p, '#/quotes'); ok(await val(p, 'name') === 'Ann Example' && await val(p, 'company') === 'Example Steel' && await p.isHidden('#q-name') && /From Ann Example, Example Steel/.test(await text(p, '.qk-who')) && await val(p, 'email') === 'ann@example.com' && !await p.$('#pt-qf input[type=email]'), 'the request knows who asks, and never asks the email'); await shut(p);

  // ================================================================ the menu
  p = await inside({ loads: loads(), quotes: { on: true, quotes: [QUOTE] } });
  const bar = () => p.$$eval('#pt-nav a', a => a.map(x => x.textContent).join()), cur = () => p.$$eval('#pt-nav a[aria-current=page]', a => a.map(x => x.textContent).join());
  ok(await bar() === 'Loads,Get a quote,Messages', 'three words in the bar: ' + await bar());
  for (const [h, name] of [['', 'Loads'], ['#/home', 'Loads'], ['#/loads', 'Loads'], ['#/quote', 'Get a quote'], ['#/quotes', 'Get a quote'], ['#/quotes/88213', 'Get a quote'], ['#/contact', 'Messages'], ['#/account/contact', 'Messages'], ['#/load/live:T-1', 'Loads']]) { await go(p, h); ok(await cur() === name, (h || 'no address') + ' stands under ' + name + ': ' + await cur()); }
  for (const [h, t] of [['#/papers', 'Papers'], ['#/paperwork', 'Papers'], ['#/password', 'Settings'], ['#/account/prints', 'Settings'], ['#/news', 'What\u2019s new'], ['#/account', 'Account'], ['#/tools', 'What do you need to do?'], ['#/tools/crane-day', '']]) { await go(p, h); const s = await p.evaluate(() => (document.querySelector('#pt-view h2,.pt-toolhost h2,.pt-toolhost h3') || {}).textContent || ''); ok(!t || s === t, h + ' still opens: ' + s); }
  await go(p, '#/loads'); await p.click('#pt-me'); ok(await p.isVisible('#pt-menu') && /Papers[\s\S]*Account[\s\S]*Settings[\s\S]*What\u2019s new[\s\S]*Sign out/.test(await text(p, '#pt-menu')) && await p.getAttribute('#pt-me', 'aria-expanded') === 'true', 'the rest is under the name'); await p.keyboard.press('Escape'); ok(await p.isHidden('#pt-menu') && await p.evaluate(() => document.activeElement.id === 'pt-me'), 'Escape closes it and goes back to the name');
  // Loads: what needs the customer first, each load once
  const ids = await p.$$eval('#pt-view a[href^="#/load/"]', a => a.map(x => x.getAttribute('href'))); ok(new Set(ids).size === ids.length && ids.length === 4, 'each load once: ' + ids);
  ok(await p.evaluate(() => { const y = document.querySelector('#ap-you'), l = document.querySelector('#ap-loads'); return y && !y.hidden && /88213/.test(y.textContent) && !!(y.compareDocumentPosition(l) & 4); }) && !/\$/.test(await text(p, '#ap-you')), 'the quote that waits for a yes stands first, with no price in the list');
  await p.fill('#pt-q', 'reno'); await p.waitForTimeout(80); ok((await p.$$eval('#ap-loads a[href^="#/load/"]', a => a.length)) === 1, 'search');
  // a yes: two presses, once
  await go(p, '#/quotes/88213'); ok(/\$2,222/.test(await text(p, '#pt-view')), 'the rate on its own page'); await p.click('#qv-yes'); ok(!calls.some(x => x.do === 'quote_say'), 'the first press sends nothing'); await p.click('#qv-send'); await p.waitForFunction(() => /Accepted/.test(document.querySelector('#pt-view').textContent)); const yes = calls.filter(x => x.do === 'quote_say'); ok(yes.length === 1 && yes[0].said === 'yes' && yes[0].version === 1 && yes[0].key, 'one yes, for one version'); await shut(p);

  // ================================================================ the request
  p = await inside({ loads: loads() }); await go(p, '#/quotes');
  ok(await p.evaluate(() => { const f = document.querySelector('#pt-qf'), q = s => f.querySelector(s), up = (a, b) => !!(q(a).compareDocumentPosition(q(b)) & 4); return up('#qm-line', '#q-urgent') && up('#q-urgent', '#q-pickup_city') && up('#q-trailer', '#q-trucks') && !q('#qk-more').open; }), 'one line, Urgent, the towns, the trailer and how many, the rest closed');
  ok(/Which trailer fits\?/.test(await text(p, '#pt-qf')), 'the trailer guide is there');
  const SAY = 'Need a rate Grand Rapids MI to Tulsa OK, 42,000 lbs steel coils, flatbed, ready Thursday, tarps'; await typeLine(p, SAY);
  ok(await val(p, 'pickup_city') === 'Grand Rapids, MI' && await val(p, 'delivery_city') === 'Tulsa, OK' && await val(p, 'trailer') === 'Flatbed' && await val(p, 'weight_lb') === '42,000' && /steel coils/i.test(await val(p, 'commodity')) && await val(p, 'tarps') === 'Yes', 'the sentence fills the boxes');
  ok(await p.evaluate(() => { const v = document.querySelector('#q-pickup_date').value; return !!v && new Date(v + 'T12:00').getDay() === 4; }), 'Thursday is a Thursday');
  ok(await p.isHidden('.qk-many'), 'one truck: no truck times'); await p.fill('#q-trucks', '3'); ok(await p.isVisible('#q-first_truck') && await p.isVisible('#q-minutes_apart'), 'from two trucks: the first time and the minutes'); await p.fill('#q-first_truck', '07:00'); await p.fill('#q-minutes_apart', '30');
  // a tool opens in its place, and nothing typed is lost
  await p.click('#qk-more summary'); await p.fill('#q-width_ft', "10' 6\""); await p.fill('#q-description', await val(p, 'description') + '\nAsk for the back gate'); ok(await p.isVisible('.qk-note') && /wider than 8 ft 6 in/.test(await text(p, '.qk-note')), 'over the limits: it says what is over'); await p.click('.qk-note button'); await p.waitForSelector('.qk-tool:not([hidden]) *');
  ok(await p.evaluate(() => location.hash) === '#/quotes' && await val(p, 'pickup_city') === 'Grand Rapids, MI' && await val(p, 'description').then(v => /back gate/.test(v)), 'the tool opens in the request, and the request stays'); await p.click('.qk-note button'); await p.fill('#q-width_ft', '8'); ok(await p.isHidden('.qk-note'), 'a legal size: no note');
  // files
  await p.setInputFiles('#pt-qf input[type=file]', [{ name: 'drawing.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') }]); ok(/drawing\.pdf/.test(await text(p, '#pt-qf .at-l')), 'a drawing is listed');
  await p.check('#q-urgent'); await go(p, '#/loads'); await go(p, '#/quotes'); if (await p.$('#pt-qf .qm-wait button')) await p.click('#pt-qf .qm-wait button');
  await p.waitForTimeout(200); ok(await val(p, 'pickup_city') === 'Grand Rapids, MI' || /Finish|started/i.test(await text(p, '#pt-qf')), 'a request that was left is still there');
  if (await val(p, 'pickup_city') !== 'Grand Rapids, MI') { const b = await p.$('#pt-qf button:has-text("Finish"), #pt-qf button:has-text("Open")'); if (b) await b.click(); await p.waitForTimeout(200); }
  ok(await val(p, 'pickup_city') === 'Grand Rapids, MI' && await val(p, 'trucks') === '3', 'and it comes back whole');
  await p.setInputFiles('#pt-qf input[type=file]', [{ name: 'drawing.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') }]);
  if (!await p.isChecked('#q-urgent')) await p.check('#q-urgent');
  W.wait = 400; await p.click('#pt-qf button[type=submit]'); await p.click('#pt-qf button[type=submit]', { force: true, timeout: 500 }).catch(() => {}); await p.waitForSelector('.pt-done:not([hidden])'); W.wait = 0;
  ok(posts.length === 1, 'two presses, one request: ' + posts.length); const sent = posts[0] || '';
  ok(/name="description"[\s\S]*3 trucks\. First truck at 7:00 AM, then one every 30 minutes\./.test(sent) && sent.includes(SAY) && /back gate/.test(sent) && /name="trucks"\r\n\r\n3/.test(sent) && /name="urgent"/.test(sent) && /URGENT/i.test(sent) && /name="attached"/.test(sent), 'the notes hold the whole sentence, the trucks and what was typed');
  ok(!/%PDF/.test(sent) && saved.some(x => /drawing\.pdf/.test(x)), 'the file goes to our own system and not in the email');
  await p.click('.pt-done a[href="#/loads"], #pt-nav a'); await ready(p); await go(p, '#/loads');
  ok(/Your request, urgent[\s\S]*Grand Rapids, MI to Tulsa, OK[\s\S]*Sent today \d+:\d\d [AP]M\. Waiting for your rate/.test(await text(p, '#ap-asked')), 'it stays on Loads: ' + await text(p, '#ap-asked').catch(() => 'nothing'));
  await p.click('#ap-asked a[href^="#/quotes/sent/"]'); await ready(p); await p.waitForSelector('.qk-pre'); ok(/What you sent/.test(await text(p, '#pt-view')) && (await text(p, '#pt-view')).includes(SAY) && /This is what you sent from this device/.test(await text(p, '#pt-view')), 'and it opens with what was sent');
  // the same again
  await go(p, '#/quotes'); await typeLine(p, 'Gary IN to Macon GA, flatbed'); await p.evaluate(() => { document.querySelector('#qk-more').open = true; }); await p.fill('#q-description', 'Dock 4'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); ok(posts.length === 2 && /Gary IN to Macon GA, flatbed\r?\nDock 4/.test(posts[1]), 'another one goes, and the line goes along also when the notes were typed over'); await p.click('.pt-done .again'); await ready(p); await typeLine(p, 'Gary IN to Macon GA, flatbed'); await p.evaluate(() => { document.querySelector('#qk-more').open = true; }); await p.fill('#q-description', 'Dock 4'); await p.click('#pt-qf button[type=submit]'); await p.waitForTimeout(300); ok(posts.length === 2 && /You already sent this one today/.test(await text(p, '#pt-qf')), 'the same words twice: it asks first'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); ok(posts.length === 3, 'and a second press sends it');
  // refused: nothing is lost
  await go(p, '#/quotes/new'); W.form = 'down'; await typeLine(p, 'Lima OH to Waco TX, step deck'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('#pt-qf .fail:not([hidden])'); ok(await val(p, 'pickup_city') === 'Lima, OH' && !await p.evaluate(() => Object.keys(localStorage).some(k => /efg-sent/.test(k) && /Lima/.test(localStorage[k]))), 'a send that failed is not listed as sent, and what was typed is still there'); W.form = 'ok';
  // a message
  await go(p, '#/messages'); await p.fill('#ms-t', 'Can the driver come after lunch?'); const before = posts.length; await p.click('#ms-f button[type=submit]'); await p.waitForSelector('.ms-ok'); ok(posts.length === before + 1 && /portal message/.test(posts[before]) && /after lunch/.test(posts[before]), 'a message goes the same way');
  // signed out: the words go, the short line stays for this person and for nobody else
  await p.click('#pt-me'); await p.click('#pt-out'); await p.waitForSelector('#pt-signin-form:not([hidden])'); let kept = await p.evaluate(() => Object.entries(localStorage).filter(e => /efg-sent/.test(e[0])).map(e => e[1]).join()); ok(/Grand Rapids/.test(kept) && !/back gate|after lunch|Ann Example/.test(kept), 'signed out: no words are left on the device');
  W.uid = 'aaaaaaaa-0000-4000-8000-000000000002'; W.email = 'bob@example.com'; await code(p); kept = await p.evaluate(() => JSON.stringify(localStorage)); ok(!/Grand Rapids, MI/.test(kept) && !/Grand Rapids/.test(await text(p, '#pt-view')), 'somebody else sees nothing of it'); await shut(p);

  // ================================================================ a line typed after coming back does what one typed right away does
  p = await inside({ loads: loads() }); await go(p, '#/quotes'); const boxes = async () => (await Promise.all(['pickup_city', 'delivery_city', 'trailer', 'weight_lb', 'commodity'].map(k => val(p, k)))).join(' | '), L1 = 'Grand Rapids MI to Tulsa OK, 42,000 lbs steel coils, flatbed', L2 = 'Gary IN to Dallas TX, step deck, ready Monday';
  await typeLine(p, L1); const one1 = await boxes(); await go(p, '#/loads'); await go(p, '#/quotes'); ok(one1 === 'Grand Rapids, MI | Tulsa, OK | Flatbed | 42,000 | Steel coils' && await boxes() === one1 && await p.inputValue('#qm-line') === L1, 'it comes back with its line: ' + await boxes());
  await typeLine(p, L2); ok(await boxes() === 'Gary, IN | Dallas, TX | Step deck |  | ' && await val(p, 'description') === L2 && !/Grand Rapids|Tulsa/.test(await text(p, '.qm-got')), 'another line takes its place: ' + await boxes() + ' / ' + await val(p, 'description'));
  await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); ok(posts.length === 1 && /name="pickup_city"\r\n\r\nGary, IN/.test(posts[0]) && /name="delivery_city"\r\n\r\nDallas, TX/.test(posts[0]) && /name="trailer"\r\n\r\nStep deck/.test(posts[0]) && !/Grand Rapids|Tulsa|coils/.test(posts[0]), 'and only the new load is sent');
  // towns typed by hand: the newer words win, the page says what stood there, and an emptied line gives the old towns back
  await go(p, '#/quotes/new'); await p.fill('#q-pickup_city', 'Lima, OH'); await p.fill('#q-pickup_zip', '45801').catch(() => {}); await p.fill('#q-delivery_city', 'Waco, TX'); await p.selectOption('#q-trailer', 'RGN'); await typeLine(p, L2);
  ok(/^Gary, IN \| Dallas, TX \| Step deck/.test(await boxes()) && !await val(p, 'pickup_zip') && /Before, the form had Lima, OH\./.test(await text(p, '.qm-got')) && /Before, the form had Waco, TX\./.test(await text(p, '.qm-got')), 'other towns by hand: the line is taken, and it says so: ' + await boxes());
  await pic(p, 'moved');
  await go(p, '#/loads'); await go(p, '#/quotes'); await typeLine(p, ''); ok(/^Lima, OH \| Waco, TX \| RGN/.test(await boxes()), 'the line taken out: what was typed by hand is back: ' + await boxes());
  // a town corrected by hand stays when the same line only gets longer, also after coming back
  await typeLine(p, 'Gary IN to Tulsa OK'); await p.fill('#q-delivery_city', 'Broken Arrow, OK'); await go(p, '#/loads'); await go(p, '#/quotes'); await typeLine(p, 'Gary IN to Tulsa OK, flatbed'); await typeLine(p, 'Gary IN to Tulsa OK, flatbed, 40,000 lbs'); ok(/^Gary, IN \| Broken Arrow, OK \| Flatbed \| 40,000/.test(await boxes()), 'a town corrected by hand stays: ' + await boxes()); await shut(p);
  // a box corrected by hand belongs to its load: a line about another load goes before it, also while that line gets longer and after coming back
  p = await inside({ loads: loads() }); await go(p, '#/quotes'); const R1 = 'flatbed Gary IN to Tulsa OK 42,000 lbs', got = () => text(p, '.qm-got');
  await typeLine(p, R1); await p.selectOption('#q-trailer', 'Conestoga'); await typeLine(p, R1 + ', ready Monday'); ok(await val(p, 'trailer') === 'Conestoga', 'the same load, a longer line: the trailer picked by hand stays');
  await typeLine(p, 'RGN Lima OH to Waco TX 60,000 lbs'); ok(/^Lima, OH \| Waco, TX \| RGN \| 60,000/.test(await boxes()) && /Before, the form had Conestoga\./.test(await got()) && !/Before, the form had (?:Gary|Tulsa)/.test(await got()), 'another load: its own trailer, and the page says what stood there: ' + await boxes() + ' / ' + await got()); await pic(p, 'lane');
  await typeLine(p, 'RGN Lima OH to Waco TX 60,000 lbs, steel plate'); ok(/^Lima, OH \| Waco, TX \| RGN \| 60,000/.test(await boxes()), 'and it stays while that line gets longer: ' + await boxes());
  await go(p, '#/loads'); await go(p, '#/quotes'); await typeLine(p, 'RGN Lima OH to Waco TX 61,000 lbs'); ok(/^Lima, OH \| Waco, TX \| RGN \| 61,000/.test(await boxes()) && /Conestoga/.test(await got()), 'also after coming back: ' + await boxes());
  await p.selectOption('#q-trailer', 'Step deck'); await typeLine(p, 'RGN Lima OH to Waco TX 62,000 lbs'); ok(/\| Step deck \| 62,000/.test(await boxes()), 'a trailer picked for this load stays: ' + await boxes()); await p.selectOption('#q-trailer', 'RGN');
  { const n = posts.length; await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); ok(posts.length === n + 1 && /name="trailer"\r\n\r\nRGN/.test(posts[n]) && !/Conestoga/.test(posts[n]), 'and that is what goes out'); }
  await go(p, '#/quotes/new'); await typeLine(p, R1); await p.evaluate(() => { document.querySelector('#qk-more').open = true; }); await p.fill('#q-weight_lb', '38,000'); await typeLine(p, 'flatbed Lima OH to Reno NV 20,000 lbs'); ok(/^Lima, OH \| Reno, NV \| Flatbed \| 20,000/.test(await boxes()) && /Before, the form had 38,000 lb\./.test(await got()), 'the weight too: ' + await boxes());
  await typeLine(p, ''); ok(await val(p, 'weight_lb') === '38,000' && !await val(p, 'pickup_city'), 'the line taken out: the weight typed by hand is back');
  await go(p, '#/quotes/new'); await p.selectOption('#q-trailer', 'RGN'); await typeLine(p, 'flatbed Gary IN to Columbus'); await typeLine(p, 'flatbed Gary IN to Columbus GA'); ok(/Columbus, GA \| RGN/.test(await boxes()), 'a state added behind a town is no other load: ' + await boxes());
  await go(p, '#/quotes/new'); await typeLine(p, ''); await typeLine(p, 'flatbed Gary IN to Tulsa OK'); await p.selectOption('#q-trailer', 'Conestoga'); await typeLine(p, 'Lima OH to Waco TX'); ok(/Also in the form[\s\S]*Conestoga/.test(await got()), 'the new line names no trailer yet: the old one is shown'); await typeLine(p, 'Lima OH to Waco TX, RGN'); ok(/Waco, TX \| RGN/.test(await boxes()), 'and gives way when the line names one: ' + await boxes());
  // the width stands there once
  await go(p, '#/quotes/new'); await typeLine(p, '12 flatbeds precast panels Romulus MI to Chicago IL, Jan 14, 44,000 lb each, 10 ft wide, 9 ft tall, 30 ft long, tarped'); ok(/10 ft wide/.test(await got()) && !/Width|Height|Length/.test(await got()), 'each size stands there once: ' + await got()); await pic(p, 'width'); await shut(p);

  // ================================================================ tarps and the commodity, as people write them
  { const w = {}; new Function('window', read('assets/load-map-data.js'))(w); const M = require('../assets/quote-more.js'), say = t => M.talk(t, { today: '2026-12-27', map: w.EFGMapData });
    for (const t of ['hotshot or flatbed, do not need tarps', '44,000 lbs, tarps no', 'no need to tarp', 'does not need tarps', 'dont need tarps', 'don\u2019t need a tarp', 'tarps: no', 'never tarped', 'tarps not necessary', 'tarps aren\'t needed', 'no tarps', 'without tarps', 'untarped', 'tarps, no', 'tarps? no', 'tarps are not required', 'w/o tarps', 'w/o tarp', 'w/o. tarps', 'w / o tarps', 'tarps unnecessary', 'tarps unneeded', 'tarps aint needed', 'tarps: n', 'tarps N', 'tarp free', 'tarps refused', 'tarps needed? no', 'no 8 ft tarps']) ok(say('Gary IN to Tulsa OK, ' + t).tarps === 'No', t + ': no tarps, not ' + say('Gary IN to Tulsa OK, ' + t).tarps);
    for (const t of ['tarps', 'needs tarps, no rush', 'must be tarped', '42,000 lbs with tarps', 'no rush but tarp it', 'tarps: yes', 'w/ tarps', 'tarp required', '8 ft tarps', 'steel tarps', 'tarps yes', '42,000 lbs steel coils tarped', 'flatbed with tarps ready May 4', 'can you quote a flatbed with tarps'])
      ok(say('Gary IN to Tulsa OK, ' + t).tarps === 'Yes', t + ': tarps');
    ok(say('Flatbed Gary IN to Tulsa OK 42,000 lbs w/o tarps, ready Monday').tarps === 'No', 'w/o in the middle of a line');
    for (const [t, a, b] of [['lumber Eugene, Oregon to Phoenix, Arizona', 'Eugene, OR', 'Phoenix, AZ'], ['42000 lbs of lumber Eugene Oregon to Phoenix Arizona', 'Eugene, OR', 'Phoenix, AZ'], ['Eugene Oregon to Phoenix Arizona flatbed', 'Eugene, OR', 'Phoenix, AZ'], ['Grand Rapids, Michigan to Houston, Texas', 'Grand Rapids, MI', 'Houston, TX'], ['steel Charleston, West Virginia to Kansas City, Missouri', 'Charleston, WV', 'Kansas City, MO'], ['Oregon, OH to Gary IN', 'Oregon, OH', 'Gary, IN'], ['flatbed Oregon Ohio to Nevada, Missouri', 'Oregon, OH', 'Nevada, MO']]) { const r = say(t), n = x => x && x.city + ', ' + x.state; ok(n(r.pickup) === a && n(r.delivery) === b && !(r.what && /eugene/i.test(r.what)), t + ': ' + n(r.pickup) + ' to ' + n(r.delivery) + ', ' + r.what); }
    for (const t of ['tarps']) ok(say('Gary IN to Tulsa OK, ' + t).tarps === 'Yes', t + ': tarps');
    for (const t of ['tarps?', 'maybe tarps', 'don\'t forget the tarps', 'do not load without tarps', 'tarps or no tarps', 'no tarps on truck 1, tarps on truck 2', 'no tarps if it is dry', 'tarps no problem', 'do we need tarps', 'does it need tarps', 'does the load need to be tarped', 'should we tarp it', 'with tarps?', 'tarps needed?', 'with or without tarps', 'w/ or w/o tarps', 'do not load w/o tarps', '40 rolls of tarps', 'tarps are extra', 'was tarped last time', 'let me know about tarps', 'tarps n chains']) ok(!say('Gary IN to Tulsa OK, ' + t).tarps, t + ': left open');
    for (const [t, x] of [['12 flatbeds precast panels Romulus MI to Chicago IL, Jan 14, first truck 7am then every 30 minutes', 'Precast panels'], ['42k lbs steel beams Grand Rapids to Tulsa', 'Steel beams'], ['42,000 lbs of steel plate St. Louis MO to Tulsa OK', 'Steel plate'], ['2 flatbeds of precast panels Romulus MI via Joliet IL to Chicago IL', 'Precast panels'], ['3 flatbeds structural steel beams Gary IN to Macon GA', 'Structural steel beams']]) ok(say(t).what === x, 'no town in the commodity: ' + say(t).what); }

  // ================================================================ what waits, with quotes on and with quotes off
  const ask1 = async (deck) => { await go(p, '#/quotes/new'); await typeLine(p, 'Gary IN to Mobile AL, ' + deck); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); await p.waitForTimeout(150); await go(p, '#/loads'); await p.waitForTimeout(150); return text(p, '#pt-view'); };
  const Q0 = { ...QUOTE, made_on: day(0) }, waits = /Waiting for your rate/;
  for (const deck of ['step deck', 'flatbed']) {
    p = await inside({ loads: loads(), quotes: { on: true, quotes: [Q0] } }); ok(/Your request[\s\S]*Gary, IN to Mobile, AL[\s\S]*Waiting for your rate/.test(await ask1(deck)), deck + ': a quote that was there before is not the answer'); await go(p, '#/quotes/all'); ok(/Requested/.test(await text(p, '#pt-view')), deck + ': also in the history');
    W.quotes = { on: true, quotes: [Q0, { ...Q0, quote: '88214', trailer: deck === 'flatbed' ? 'Step deck' : 'Flatbed' }] }; await go(p, '#/loads'); await p.waitForTimeout(150); ok(waits.test(await text(p, '#pt-view')), deck + ': a new quote for another trailer is not the answer either');
    W.quotes = { on: true, quotes: [Q0, { ...Q0, quote: '88215', trailer: deck === 'flatbed' ? 'Flatbed' : 'Step deck' }] }; await go(p, '#/messages'); await go(p, '#/loads'); await p.waitForTimeout(150); ok(!waits.test(await text(p, '#pt-view')), deck + ': the new quote is'); await shut(p);
  }
  p = await inside({ loads: loads() }); ok(waits.test(await ask1('flatbed')), 'quotes off, the same day: it waits');
  const older = n => p.evaluate(n => { const k = Object.keys(localStorage).find(k => /efg-sent/.test(k)), a = JSON.parse(localStorage[k]); a[0].at = Date.now() - n * 864e5; localStorage[k] = JSON.stringify(a); }, n);
  await older(5); await go(p, '#/messages'); await go(p, '#/loads'); let old = await text(p, '#pt-view'); ok(/Sent [A-Z][a-z]{2} \d+, \d+:\d\d [AP]M\. Your rate comes by email\./.test(old) && !waits.test(old) && /Your requests/.test(old), 'quotes off, days later: it no longer says that they wait: ' + (/Sent [^\n]*/.exec(old) || [''])[0]);
  await pic(p, 'aged');
  await p.click('#ap-asked a[href^="#/quotes/sent/"]'); await p.waitForSelector('.qk-pre'); old = await text(p, '#pt-view'); ok(/Your rate comes by email/.test(old) && !waits.test(old) && !/Quotes by/.test(old), 'and the same on its own page');
  W.quotes = { on: true, quotes: [] }; await go(p, '#/loads'); await p.waitForTimeout(150); ok(waits.test(await text(p, '#pt-view')), 'quotes on: it waits until the quote is there'); await shut(p);

  // ================================================================ one load
  p = await inside({ loads: loads() }); await go(p, '#/load/live:T-1');
  ok(await p.evaluate(() => { const f = document.querySelector('.lp-first'), d = document.querySelector('#lp-det'); return f && /Trailer[\s\S]*Next stop[\s\S]*Tulsa/.test(f.innerText) && !d.open && f.getBoundingClientRect().bottom < innerHeight; }), 'the first screen: trailer and next stop, the rest under Details');
  await p.waitForSelector('.lp-mapbox', { timeout: 5000 }).catch(() => {}); ok(await p.isVisible('.lp-mapbox') && /contact the direct line any time/i.test(await text(p, '.pw')) && !/Quotes by/.test(await text(p, '.pw')), 'a truck to put on the map, and the direct line any time while it moves');
  await go(p, '#/load/live:T-2'); let g = await text(p, '#pt-view'); ok(/Check the truck before you load it/.test(g) && /Example Carrier/.test(g) && /USDOT 0000000|0000000/.test(g) && /T-90/.test(g) && /Doesn\u2019t match\? Don\u2019t load it\. Contact us\./.test(g) && await p.isHidden('.lp-mapbox'), 'the truck to check, and no map without a truck on it');
  await go(p, '#/load/live:T-3'); g = await text(p, '#pt-view'); ok(!/Example Carrier|T-91/.test(g) && /Check the truck/.test(g), 'the truck changed: the names are blank');
  await go(p, '#/load/live:T-4'); ok(!/Check the truck/.test(await text(p, '#pt-view')), 'delivered: nothing to check');
  ok((await p.$$eval('#pt-view button', b => b.filter(x => x.offsetParent && /repeat|back the other|same way|book/i.test(x.textContent)).map(x => x.textContent).join())) === 'Repeat this shipment', 'one button to repeat'); await p.click('#lp-repeat'); ok(await p.isVisible('#lp-next') && await p.isVisible('#lp-back'), 'the same way or back'); await p.click('#lp-back'); await p.waitForSelector('#pt-qf'); ok(/^Macon/.test(await val(p, 'pickup_city')) && /^Akron/.test(await val(p, 'delivery_city')) && !await val(p, 'pickup_date') && !await val(p, 'target').catch(() => ''), 'back the other way: the day is blank and there is no price'); await shut(p);

  // ================================================================ a phone
  for (const w of [320, 360, 393, 768]) {
    p = await inside({ loads: loads(), quotes: { on: true, quotes: [QUOTE] } }, { viewport: { width: w, height: 800 } });
    for (const h of ['#/loads', '#/quotes', '#/messages', '#/load/live:T-1', '#/load/live:T-2', '#/quotes/88213', '#/account', '#/settings', '#/paperwork', '#/quotes/all']) { await go(p, h); ok(await wide(p) <= 0, w + ' ' + h + ': wider than the phone by ' + await wide(p)); }
    ok(await p.evaluate(() => { const a = [...document.querySelectorAll('#pt-nav a')], y = a.map(x => Math.round(x.getBoundingClientRect().top)), nav = document.querySelector('#pt-nav'), t = document.querySelector('.ab-tel'), r = t.getBoundingClientRect(); return new Set(y).size === 1 && nav.scrollWidth <= nav.clientWidth && a.every(x => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().height >= 44) && /^tel:/.test(t.href || t.querySelector('a').href) && r.width > 20 && r.left >= 0 && r.right <= innerWidth; }), w + ': the bar stays on one line and our number is in the header');
    ok(await p.evaluate(() => { const b = document.querySelector('.ab').getBoundingClientRect(); return b.height <= 72; }), w + ': the header is one line'); await shut(p);
  }

  // ================================================================ the sample
  const BAD = d => { const w = new Date(d + 'T12:00Z').getUTCDay(); return w === 0 || w === 6; };
  for (const [when, hol] of [['2026-12-27T15:00:00Z', ['2026-12-25']], ['2026-12-25T15:00:00Z', ['2026-12-25']], ['2027-07-04T15:00:00Z', ['2027-07-05']], ['2027-01-18T15:00:00Z', ['2027-01-18', '2027-01-01']], ['2027-11-25T17:00:00Z', ['2027-11-25']], ['2027-03-10T03:00:00Z', []], ['2027-03-10T16:00:00Z', []]]) {
    c = await context(); await c.addInitScript(t => { const D = Date, off = D.parse(t) - D.now(); class X extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } } window.Date = X; }, when);
    p = await open(c, '/portal-sample.html'); await ready(p); let all = '';      // the days EFG contacts people are EFG's own and not the sample's
    for (const h of ['emails', 'loads', 'load/SAMPLE-3', 'load/SAMPLE-2', 'load/SAMPLE-1', 'load/SAMPLE-6', 'load/SAMPLE-4', 'quotes/SAMPLE-Q1']) { await go(p, '#/' + h); all += '\n' + await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); document.querySelectorAll('select').forEach(x => x.remove()); return document.querySelector('#pt-view').innerText; }); }
    const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), y0 = +when.slice(0, 4), m0 = +when.slice(5, 7) - 1, days = [...new Set([...all.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})\b/g)].map(m => { const k = M.indexOf(m[1]), y = k - m0 > 6 ? y0 - 1 : k - m0 < -6 ? y0 + 1 : y0; return y + '-' + ('0' + (k + 1)).slice(-2) + '-' + ('0' + m[2]).slice(-2); }))], bad = days.filter(d => BAD(d) || hol.includes(d));
    ok(days.length > 5 && !bad.length, when + ': only working days in the sample, not ' + bad); await shut(p);
  }
  set({}); c = await context(); p = await open(c, '/sample'); await p.waitForURL(/portal-sample\.html/); await ready(p);
  ok(await p.evaluate(() => location.hash) === '#/emails' && (await p.$$('.em')).length === 3, 'efg-usa.com/sample opens the sample, and it starts with three emails: ' + await p.evaluate(() => location.hash));
  const links = await p.$$eval('.em a', a => a.map(x => x.getAttribute('href'))); ok(links.some(h => /SAMPLE-Q1/.test(h)) && links.some(h => /SAMPLE-2/.test(h)) && links.some(h => /SAMPLE-6/.test(h)), 'each opens its page: ' + links);
  await go(p, '#/load/SAMPLE-4'); ok(/Was due[\s\S]*Now expected[\s\S]*What we are doing[\s\S]*Next update by/.test(await text(p, '.lp-plan')), 'one handled problem in four lines'); await p.evaluate(() => { document.querySelector('#lp-det').open = true; });
  { const t = await text(p, '#pt-view'), sure = /What is confirmed([\s\S]*)/.exec(t)[1], due = /Was due\s+([A-Z][a-z]{2} \d+)/.exec(t)[1], next = /Now expected\s+([A-Z][a-z]{2} \d+)/.exec(t)[1]; ok(new RegExp('Delivery\\s+Confirmed\\s+' + next + '\\b').test(sure) && !new RegExp('Delivery\\s+Confirmed\\s+' + due + '\\b').test(sure), 'and what is confirmed is the new time: ' + next); }
  await pic(p, 'late'); await go(p, '#/loads');
  ok(await p.evaluate(() => { const a = [...document.querySelectorAll('#ap-loads a[href^="#/load/"]')].map(x => x.getAttribute('href')); return a.indexOf('#/load/SAMPLE-4') > a.indexOf('#/load/SAMPLE-3'); }), 'the clean load stands above it');
  await go(p, '#/load/SAMPLE-6'); ok(/Proof of delivery \(POD\)/.test(await text(p, '#pt-view')) && /Luke Reiter/.test(await text(p, '.pw')), 'delivered with its POD, and the contact card');
  await go(p, '#/quotes/new'); await typeLine(p, 'Gary IN to Macon GA, flatbed'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])'); await p.waitForFunction(() => document.querySelector('.pt-done a[href^="#/quotes/SAMPLE-Q"]'), null, { timeout: 8000 }); await p.click('.pt-done a[href^="#/quotes/SAMPLE-Q"]'); await ready(p); await p.waitForFunction(() => /Quote SAMPLE-Q/.test(document.querySelector('#pt-view').textContent)); ok(/\$3,333/.test(await text(p, '#pt-view')) && /made-up rate/i.test(await text(p, '#pt-view')), 'a request in the sample gets a made-up rate');
  await go(p, '#/quotes/new'); await typeLine(p, '3 flatbeds Gary IN to Macon GA, ready Monday'); await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done a[href^="#/quotes/SAMPLE-Q"]'); await p.click('.pt-done a[href^="#/quotes/SAMPLE-Q"]'); await p.waitForSelector('#qv-yes'); ok(/for each of the 3 trucks/.test(await text(p, '.qv-rate')) && /Trucks\s+3/.test(await text(p, '.qv-spec')), 'three trucks: the sample rate says it is for each'); await p.click('#qv-yes'); ok(/\$3,333 for each of the 3 trucks\?/.test(await text(p, '#qv-sure')), 'and so does the yes');
  await pic(p, 'three');
  ok(await p.$$eval('.sp-own a', a => a.map(x => x.getAttribute('href')).join()).then(h => /send-a-load\.html/.test(h) && /portal\.html/.test(h) && /tel:/.test(h)), 'a real load, our number, and an own portal'); ok(!outside.length && !posts.length && !saved.length && !auth.length, 'the sample reached nobody: ' + outside); await shut(p);

  // ================================================================ send-a-load.html takes files
  set({}); p = await open(await context(), '/send-a-load.html'); await p.click('details.fx > summary'); ok(await p.isVisible('[data-attach]') && !/cannot take files/.test(await text(p, 'main')), 'the form takes files');
  await p.setInputFiles('#f-send-file', [{ name: 'sheet.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') }]); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.selectOption('[name=trailer]', 'Flatbed'); await p.fill('[name=name]', 'Ann Example'); await p.fill('[name=phone]', '555 010 0199'); await p.click('.msgf button[type=submit]'); await p.waitForSelector('.done:not([hidden])'); await p.waitForTimeout(500);
  ok(posts.length === 1 && /sheet\.pdf/.test(posts[0]) && !/%PDF/.test(posts[0]) && saved.some(x => /sheet\.pdf/.test(x) && !/%PDF/.test(posts[0])), 'the file goes to our own system, its name in the email'); ok(/Quotes by 7:30 AM Central the next business day/.test(await text(p, '.done')), 'and the one promise'); await shut(p);

  ok(!noise.length, 'no script errors: ' + noise.join(' | ')); ok(!outside.length, 'nothing else was reached for: ' + outside.join());
  await browser.close(); server.close(); console.log((fail ? fail + ' FAILED of ' : 'all ') + n + ' checks' + (fail ? '' : ' passed')); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
