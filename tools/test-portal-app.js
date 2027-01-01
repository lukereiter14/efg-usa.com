// EFG Portal: the frame, Home, the list, the customer's own numbers and the phone icon.  node tools/test-portal-app.js   (needs Playwright and Chromium)
// Everything outside this folder is caught and answered here with made-up companies and loads. No real portal, form or person is touched.
// SHOTS=folder saves pictures at each width and stops there. Who may see what is tested in tools/test-portal-walls.js, one load in tools/test-portal-load.js.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// ================================================================ the files
const real = read('portal.html'), sample = read('portal-sample.html'), app = read('assets/portal-app.js'), css = read('assets/portal-app.css'), portalJs = read('assets/portal.js'), sampleJs = read('assets/portal-sample.js');
for (const [f, s] of [['portal.html', real], ['portal-sample.html', sample]]) {
  const sheets = [...s.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m => m[1]);
  ok(sheets.filter(x => x !== 'assets/portal-calm.css').join() === 'assets/portal-app.css,assets/load-page.css,assets/load-track.css,assets/load-show.css,assets/heavy-load.css,assets/portal-tools.css,assets/stops.css,assets/urgent.css,assets/city-fill.css,assets/quote-form.css,assets/quote-paper.css,assets/papers-prints.css,assets/load-sheet.css,assets/quote-page.css,assets/papers-room.css,assets/market-report.css,assets/portal-market.css,assets/link-page.css,assets/portal-views.css', f + ': the portal wears its own style sheets and none of the marketing pages: ' + sheets);
  ok(!/class="(hd|ft|mbar)[ "]|assets\/site\.(css|js)|assets\/(motion|look|plain)/.test(s), f + ': no marketing header, footer or script');
  ok((s.match(/<header/g) || []).length === 1 && (s.match(/<nav/g) || []).length === 1 && (s.match(/<h1/g) || []).length === 1 && />EFG Portal<\/h1>/.test(s), f + ': one bar, one menu, and the name of the product');
  ok(!/portal-app\.js/.test(s) || /assets\/portal-app\.js\?v=\d+/.test(s), f + ': the frame is loaded with a version');
  ok(/theme-color" content="#14263D"/i.test(s), f + ': the phone bar is navy');
}
ok(!/<nav[^>]*>\s*<a/.test(real + sample) && !/pt-filter|class="pt-load"/.test(portalJs + sampleJs), 'the menu, Home and the list are written once, in portal-app.js');
ok((css.match(/--efg-navy:/g) || []).length === 1 && /--efg-navy:#14263D/.test(css), 'the navy is set once');
ok(!/mono[^;]*(IBM|Courier|monospace)/i.test(css) && !/position:fixed/.test(css + read('assets/load-page.css') + read('assets/portal-tools.css') + read('assets/stops.css')), 'no typewriter lettering, and nothing pinned over the page');
const bare_ = s => s.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ''), code = bare_([app, portalJs, sampleJs, read('assets/load-page.js'), read('assets/portal-tools.js'), real, sample].join('\n'));
ok(!/serviceWorker|indexedDB|\bcaches\b|document\.cookie\s*=/.test(code), 'no service worker, no offline copy');
// two things only are kept on the device: that the "set a password" note was put off, and what a person types in a tool (portal-tools.js, wiped at sign out)
ok(!/Storage\.setItem/.test(bare_(app + sampleJs + read('assets/load-page.js'))) && [...bare_(portalJs).matchAll(/Storage\.setItem\('([^']*)'/g)].map(m => m[1]).join() === 'pt-pw-later' && (bare_(portalJs).match(/Storage\.setItem/g) || []).length === 1, 'no code that keeps a load on the device');
ok(!fs.readdirSync(root).some(f => /^(sw|service-?worker).*\.js$/i.test(f)), 'there is no service worker file');
// the icon
const man = JSON.parse(read('portal.webmanifest'));
ok(man.name === 'EFG Portal' && man.short_name === 'EFG Portal' && man.id === '/portal' && man.start_url === '/portal#/loads' && '/portal.html'.startsWith(man.scope) && '/portal'.startsWith(man.scope) && man.display === 'standalone' && man.theme_color === '#14263D' && /^#fff(fff)?$/i.test(man.background_color), 'the manifest: name, start on the loads, scope, own window, navy');
const size = f => { const b = fs.readFileSync(path.join(root, f.replace(/^\//, ''))); return b.toString('latin1', 1, 4) === 'PNG' ? b.readUInt32BE(16) + 'x' + b.readUInt32BE(20) : ''; };
ok(man.icons.length === 3 && man.icons.every(i => size(i.src) === i.sizes) && man.icons.filter(i => i.purpose === 'maskable' && i.sizes === '512x512').length === 1 && ['192x192', '512x512'].every(s => man.icons.some(i => i.sizes === s && i.purpose !== 'maskable')), 'the three icons are there and as large as they say');
ok(/rel="manifest" href="portal\.webmanifest"/.test(real) && /rel="apple-touch-icon" href="(assets\/portal-icon-180\.png)/.test(real) && size('assets/portal-icon-180.png') === '180x180', 'portal.html leads to the manifest and the iPhone icon');
for (const f of fs.readdirSync(root).filter(f => /\.html$/.test(f) && f !== 'portal.html')) if (/rel="manifest"/.test(read(f))) ok(false, f + ': only the real portal can be put on a phone');
// the sample stays shut in
ok(/connect-src 'none'/.test(sample) && /form-action 'none'/.test(sample) && !/supabase|portal\.js/.test(sample) && !/portal-sample/.test(read('sitemap.xml')) && /noindex/.test(sample), 'the sample can reach nothing and is in no list for search engines');

// ================================================================ a made-up office
const H = 36e5, now = Date.now(), ago = h => new Date(now - h * H).toISOString(), day = d => new Date(now + d * 24 * H).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
const facts = (count, more = {}) => ({ as_of: new Date(now).toISOString(), milestone: ORDER[count - 1], cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: ['problem'],
  steps: ORDER.map((key, i) => ({ key, done: i < count, at: i < count ? ago(60 - i * 5) : null, source: i < count ? 'efg' : null, noted: false })), pickup: null, delivery: null, next: ORDER[count] || 'none', history: [], asks: [], ...more });
const at = (d, h1, h2) => ({ date: d, from: d + 'T' + h1 + ':00:00-06:00', to: d + 'T' + h2 + ':00:00-06:00', how: 'appointment', said_at: ago(20), source: 'efg' }), plan = d => ({ date: d, from: null, to: null, how: 'planned', said_at: ago(20), source: 'efg' });
const L = (ref, from, to, eq, p, d, f, refs) => ({ ref, number: ref, stage: 'planned', origin: { city: from[0], state: from[1] }, destination: { city: to[0], state: to[1] }, equipment: eq, pickup_date: p, delivery_date: d, last: null, expected_at: null, ...(f ? { facts: { ...f, pickup: f.pickup || plan(p), delivery: f.delivery || plan(d) } } : {}), ...(refs ? { refs } : {}) });
const po = (v, b) => [{ kind: 'po', value: v }].concat(b ? [{ kind: 'bol', value: b }] : []);
const full = () => [
  L('T-2041', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(1), facts(5, { place: { city: 'Rolla', state: 'MO', at: ago(1), source: 'tracking' }, word: { at: ago(1), source: 'tracking' }, eta: { at: ago(-22), said_at: ago(1), source: 'tracking' } }), po('45-118/203', 'B-90117')),
  L('T-2042', ['Butler', 'PA'], ['Houston', 'TX'], 'Step deck', day(-2), day(0), facts(5, { late: 'eta_late', shown: { late: ago(1) }, eta: { at: ago(-26), said_at: ago(2), source: 'efg' }, place: { city: 'Texarkana', state: 'AR', at: ago(2), source: 'tracking' } }), po('45-118/207')),
  L('T-2043', ['Toledo', 'OH'], ['Nashville', 'TN'], 'Flatbed', day(-1), day(0), facts(5, { quiet_since: ago(9), shown: { quiet: ago(1) }, next: 'check_truck', word: { at: ago(9), source: 'tracking' }, place: { city: 'Louisville', state: 'KY', at: ago(9), source: 'tracking' } })),
  L('T-2044', ['Grand Rapids', 'MI'], ['Des Moines', 'IA'], 'Flatbed', day(0), day(1), facts(4), po('45-118/221', 'B-90122')),
  L('T-2045', ['Fort Wayne', 'IN'], ['Memphis', 'TN'], 'Conestoga', day(0), day(1), facts(3, { pickup: at(day(0), '21', '23') }), po('45-118/222')),
  L('T-2046', ['Birmingham', 'AL'], ['Charlotte', 'NC'], 'Flatbed', day(1), day(2), facts(2), po('45-118/230')),
  L('T-2047', ['Chicago Heights', 'IL'], ['Omaha', 'NE'], 'Step deck', day(3), day(4), facts(1), po('45-118/231')),
  L('T-2048', ['Pittsburgh', 'PA'], ['Atlanta', 'GA'], 'Flatbed', day(4), day(6), facts(1)),
  L('T-2031', ['Granite City', 'IL'], ['Dallas', 'TX'], 'Flatbed', day(-6), day(-4), facts(8), po('45-117/980', 'B-89960')),
  L('T-2032', ['Lima', 'OH'], ['Richmond', 'VA'], 'Flatbed', day(-7), day(-6), facts(8), po('45-117/981', 'B-89961')),
  L('T-2033', ['Gary', 'IN'], ['Denver', 'CO'], 'RGN', day(-9), day(-6), { ...facts(2), milestone: 'cancelled', cancelled_at: ago(200) })
];
const calm = () => [L('T-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(2), day(3), facts(2)), L('T-2', ['Lima', 'OH'], ['Reno', 'NV'], 'Flatbed', day(-9), day(-6), facts(8))];
const longs = () => [L('T-2041-REV-0000000000000000000117', ['Saint Johns River Industrial Terminal North', 'FL'], ['Rancho Santa Margarita Fabrication District', 'CA'], 'Extendable double drop with outriggers', day(-3), day(0), facts(5, { late: 'eta_late', shown: { late: ago(1) }, eta: { at: ago(-26), said_at: ago(2), source: 'efg' } }), po('PO-2026-DECEMBER-STRUCTURAL-STEEL-PHASE-0002-RELEASE-11', 'BOL9000000000000000000000000000000000117'))];
const many = () => Array.from({ length: 90 }, (_, i) => L('T-' + (3000 + i), ['Gary', 'IN'], [['Tulsa', 'OK'], ['Reno', 'NV'], ['Akron', 'OH']][i % 3], 'Flatbed', day(-i % 12), day(3 - i % 12), facts(i % 12 > 3 ? 8 : 5 - i % 4), po('9-' + i)));
const QUOTES = [{ quote: '88213', pickup: 'Gary, IN', delivery: 'Mobile, AL', valid_until: day(2), stands: 'open', said: null, total_cents: 222200, price: 'NOT-ON-HOME' }, { quote: '88190', pickup: 'Lima, OH', delivery: 'Waco, TX', valid_until: day(3), stands: 'open', said: 'yes' }, { quote: '88101', pickup: 'Erie, PA', delivery: 'Reno, NV', valid_until: day(-4), stands: 'expired', said: null }];
const A = ['11111111-1111-4111-8111-111111111111', 'Example Steel Fabrication (made up)'], B = ['22222222-2222-4222-8222-222222222222', 'Example Rail Works (made up)'];
let W, calls = [], outside = [];
const set = o => { W = { loads: {}, own: [], companies: [A], quotes: { on: false }, office: 'up', table: 'up', slow: 0, ...o }; calls = []; outside = []; };
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'a'.repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/rest/v1/companies') return json(W.companies.map(c => ({ id: c[0], name: c[1] })));
  if (W.slow) await new Promise(r => setTimeout(r, W.slow));
  if (u.pathname === '/rest/v1/loads') return W.table === 'up' ? json(W.own) : route.abort();
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = q.postData() ? JSON.parse(q.postData()) : {}; calls.push(b);
    if (W.office === 'down') return route.abort(); if (W.office === 'refused') return json({ error: 'unavailable' }, 403);
    if (b.do === 'quotes') return W.quotes === 'down' ? json({ error: 'unavailable' }, 403) : json(W.quotes);
    if (b.do === 'papers') return json({ papers: [] });
    const all = W.loads[b.company || (W.companies[0] || [])[0]] || [];
    if (b.do === 'load') { const x = all.find(l => l.ref === b.load); return x && x.facts ? json({ load: { ref: x.ref, number: x.number, ...x.facts } }) : json({ error: 'unavailable' }, 403); }
    return json({ loads: all });
  }
  if (/\/rpc\/site_request$/.test(q.url()) && q.postData() === '{"p":{"ask":"open"}}') return route.abort();      // the quote form asks if a file can be sent. It says nothing about anyone
  outside.push(q.url() + ' ' + q.postData()); return route.abort();
}

(async () => {
  const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/portal') f = '/portal.html'; fs.readFile(path.join(root, f), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [];
  const page = async (opt = {}, file = '/portal.html', hash = '') => { const c = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', ...opt }); await c.addInitScript(() => { try { if (!/sample/.test(location.pathname)) sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} });  await c.route(u => !u.href.startsWith(base), office); const p = await c.newPage(); p.on('pageerror', e => noise.push(String(e))); p.on('console', m => { if (/Content Security Policy|Refused/i.test(m.text())) noise.push(m.text()); }); await p.goto(base + file + hash); return p; };
  const ready = p => p.waitForFunction(() => { const v = document.querySelector('#pt-view'); return v.children.length && !v.hasAttribute('aria-busy') && !document.querySelector('.ap-wait') && !/Looking for quotes/.test(v.innerText); });
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); await ready(p); };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(60); await ready(p); };
  const inside = async (o, opt, h) => { set(o); const p = await page(opt); await signIn(p); if (h) await go(p, h); return p; };
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const menu = p => p.$$eval('#pt-nav a', a => a.map(x => x.textContent)), cur = p => p.$$eval('#pt-nav a[aria-current=page]', a => a.map(x => x.textContent).join());

  if (process.env.SHOTS) {
    const dir = process.env.SHOTS; fs.mkdirSync(dir, { recursive: true });
    for (const w of (process.env.WIDTHS || '360,393,768,1366,1920,2560,3440').split(',').map(Number)) {
      const opt = { viewport: { width: w, height: w < 700 ? 852 : w < 1000 ? 1024 : w > 1919 ? 1300 : 900 }, colorScheme: process.env.DARK ? 'dark' : 'light', deviceScaleFactor: w < 700 ? 2 : 1 }, snap = async (p, name, all = true) => { await p.waitForTimeout(150); const over = await wide(p); if (over > 0) console.log('SIDEWAYS ' + name + ' ' + w + ' ' + over); await p.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(dir, name + '-' + w + '.png'), fullPage: all }); };
      set({}); let p = await page(opt); await snap(p, 'signin'); await p.context().close();
      p = await inside({ loads: { [A[0]]: full() }, quotes: { on: true, quotes: QUOTES } }, opt); await snap(p, 'home');
      await go(p, '#/loads'); await snap(p, 'loads'); await go(p, '#/load/live:T-2041'); await snap(p, 'load'); await go(p, '#/account'); await snap(p, 'account'); await go(p, '#/quotes'); await snap(p, 'quote'); await go(p, '#/tools'); await snap(p, 'tools'); await p.context().close();
      p = await inside({ loads: {} }, opt); await snap(p, 'home-empty'); await p.context().close();
      p = await inside({ loads: { [A[0]]: longs() }, companies: [[A[0], 'Example Structural Steel Fabrication and Erection Company of the Upper Midwest (made up)'], B] }, opt); await snap(p, 'home-long'); await go(p, '#/load/live:T-2041-REV-0000000000000000000117'); await snap(p, 'load-long'); await p.context().close();
      p = await inside({ own: [{ id: 'aaaaaaaa-1111-4000-8000-000000000000', company_id: A[0], ref: 'WEB-1', status: 'booked', origin: 'Erie, PA', destination: 'Reno, NV', pickup_date: day(1) }], office: 'down' }, opt); await snap(p, 'home-behind'); await p.context().close();
      p = await inside({ table: 'down', office: 'down' }, opt); await snap(p, 'home-down'); await p.context().close();
      p = await inside({ loads: { [A[0]]: full() } }, opt); await go(p, '#/tools/load-plan'); await p.waitForSelector('.pt-toolframe:not([data-wait])'); await snap(p, 'tool'); W.slow = 3000; await p.evaluate(() => { location.hash = '#/home'; }); await p.click('#pt-nav [data-v=loads]'); await p.waitForTimeout(500); await snap(p, 'slow'); await p.context().close();
      p = await page(opt, '/portal-sample.html'); await ready(p); await snap(p, 'sample'); await p.context().close();
    }
    await browser.close(); server.close(); return;
  }

  // ================================================================ signed out
  set({}); let p = await page();
  ok(await p.isHidden('#pt-nav') && await p.isHidden('#pt-out') && await p.isVisible('#pt-pw-email') && await p.isVisible('.ab-logo') && await p.isVisible('.ab-tel'), 'signed out: the slim bar, and no menu');
  ok(await p.evaluate(() => { const f = document.querySelector('#pt-signin-form'), a = document.querySelector('.si-s a[href="portal-sample.html"]'), r = f.getBoundingClientRect(); return !!a && !!(f.compareDocumentPosition(a) & 4) && r.top < 400; }), 'the sign-in form comes first, the sample after it');
  ok(await p.evaluate(() => { const m = [...document.querySelectorAll('main,header,nav,footer')].filter(e => e.offsetParent !== null).map(e => e.localName); return m.join() === 'header,main,footer'; }), 'one main part in view');
  await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.id === 'pt-signin' && location.hash === ''), 'the skip link goes to the form, and changes no address');
  await p.context().close();

  // ---- What's new promises only what this office sends
  for (const [t, more, on] of [['without a carrier', {}, false], ['with a carrier', { carrier: null, driver: null }, true]]) { p = await inside({ loads: { [A[0]]: [L('T-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(2), day(3), facts(2, more))] } }); await go(p, '#/news'); await p.waitForTimeout(300); ok(/USDOT/.test(await text(p, '#pt-view')) === on, 'an office ' + t + ': What\u2019s new ' + (on ? 'names' : 'says nothing of') + ' the truck to check'); await p.context().close(); }

  // ---- the page of a load without dated facts: the map fills its box, and the trailer stands under the title and in the details, not a third time
  p = await inside({ loads: { [A[0]]: [{ ...L('T-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(1)), stage: 'loaded', last: { city: 'Rolla', state: 'MO', at: ago(1) } }] } }, { viewport: { width: 1366, height: 900 } }); await go(p, '#/load/live:T-1'); await p.waitForSelector('.lt-only .lt-map svg');
  ok(await p.evaluate(() => { const a = document.querySelector('.lt-only'), m = a.querySelector('.lt-map'); return a.clientWidth - m.clientWidth < 3; }), 'no empty panel beside the map'); ok((await text(p, '#pt-view')).match(/\bTrailer\b/g).length === 2, 'the trailer, twice at the most: ' + await text(p, '#pt-view')); await p.context().close();

  // ================================================================ the menu, the bar, the addresses
  p = await inside({ loads: { [A[0]]: full() } });
  ok((await menu(p)).join() === 'Loads,Get a quote,Messages,Market', 'the menu: three words, and Market keeps its place');
  ok(await cur(p) === 'Loads' && await p.title() === 'Loads | EFG Portal' && (await text(p, '#pt-acct')) === A[1] && await p.isHidden('#pt-co-box'), 'Loads first, and the name of the company in the bar');
  for (const [h, name, view, title] of [['#/loads', 'Loads', 'loads', 'Loads'], ['#/quotes', 'Get a quote', '', ''], ['#/tools', 'Get a quote', '', 'Tools'], ['#/account', '', '', 'Account'], ['#/home', 'Loads', 'loads', 'Loads'],
    ['#/quote', 'Get a quote'], ['#/quote/rush', 'Get a quote'], ['#/contact', 'Messages'], ['#/password', '', 'settings', 'Settings'], ['#/load/live:T-2041', 'Loads', 'load', 'Load T-2041'], ['#/load', 'Loads', 'loads'], ['#/tools/crane-day', 'Get a quote'], ['#/quotes/88213', 'Get a quote'], ['#/paperwork', '', 'paperwork'], ['#/nonsense', 'Loads', 'loads'], ['#/load/%E0%A4%A', 'Loads', 'load']]) {
    await go(p, h); const v = await p.getAttribute('#pt-view', 'data-view');
    ok(await cur(p) === name && (!view || v === view) && (!title || await p.title() === title + ' | EFG Portal'), h + ' opens ' + name + ': ' + await cur(p) + ', ' + v + ', ' + await p.title());
    ok(await p.evaluate(() => { const a = document.activeElement; return /^H[23]$/.test(a.tagName) || a.closest('#pt-view,.pt-toolhost'); }), h + ': the focus is on the new screen');
  }
  await go(p, '#/password'); ok(await p.isVisible('#ac-password') && await p.evaluate(() => document.activeElement.id === 'ac-password-h'), 'the old password address opens the password part of Settings');
  ok(/phone/i.test(await text(p, '#ac-phone')), 'Settings says how to put the portal on a phone');
  // one search
  await go(p, '#/loads'); const found = async q => { await p.fill('#pt-q', q); return p.$$eval('#pt-list .pt-lid', a => a.map(x => x.textContent)); };
  for (const q of ['45-118/203', '45118203', '45 118 203', 'PO 45-118/203', 'b90117', 'B-90117', 'BOL b90117', 't2041', 'gary to tulsa', 'Tulsa']) ok((await found(q)).join() === 'T-2041', 'search "' + q + '": ' + await found(q));
  ok((await found('')).length === 11 && (await found('45-117')).join() === 'T-2031,T-2032' && (await found('dallas')).join() === 'T-2031', 'the search runs over every load, delivered ones too');
  await found('<img src=x>'); ok(/No load matches \u201c<img src=x>\u201d/.test(await text(p, '#ap-list')) && !await p.$('#ap-list img'), 'no match: the words are repeated as words'); await p.click('#ap-clear'); ok((await p.$$('#pt-list .pt-load')).length === 11 && await p.inputValue('#pt-q') === '', 'one press shows all loads again');
  await p.selectOption('#pt-f', 'delivered'); ok((await p.$$('#pt-list .pt-load')).length === 2, 'the stages still filter'); await p.selectOption('#pt-f', 'all');
  ok(/PO 45-118\/203/.test(await text(p, '#pt-list li:has-text("T-2041")')) && /BOL B-90117/.test(await text(p, '#pt-list li:has-text("T-2041")')) && !/PO|BOL/.test(await text(p, '#pt-list li:has-text("T-2043")')), 'the row shows the customer\'s own numbers, and nothing where there are none');
  await go(p, '#/load/live:T-2041'); ok(/PO 45-118\/203/.test(await text(p, '.pt-refs')) && /BOL B-90117/.test(await text(p, '.pt-refs')), 'and so does the load');
  await go(p, '#/load/live:T-2043'); ok(!await p.$('.pt-refs'), 'a load without numbers has no empty line');
  // nothing of the person is left, on the page or on the device
  await go(p, '#/loads'); await p.fill('#pt-q', '45-118'); await p.click('#pt-me'); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-email', { state: 'visible' });
  ok(!/T-20|45-118|Example Steel/.test(await p.evaluate(() => document.body.innerHTML)) && !/T-20|45-118|Example Steel/.test(await p.title()) && await p.isHidden('#pt-nav'), 'signed out: nothing of the company in the page');
  ok(await p.evaluate(async () => { const kept = JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]), dbs = indexedDB.databases ? await indexedDB.databases() : [], c = await caches.keys(), sw = await navigator.serviceWorker.getRegistrations(); return !/T-20|45-118|Example/.test(kept) && !dbs.length && !c.length && !sw.length; }), 'and nothing on the device');
  ok(!outside.length, 'no request to anywhere else: ' + outside); await p.context().close();
  p = await inside({ loads: { [A[0]]: full() } }, {}, '#/loads'); ok(await p.evaluate(async () => !/T-20|45-118|Rolla/.test(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])) && !(await indexedDB.databases()).length && !(await caches.keys()).length && !(await navigator.serviceWorker.getRegistrations()).length), 'signed in: no load is kept on the device either'); await p.context().close();
  // the icon, opened signed out: sign in, then the loads
  set({ loads: { [A[0]]: full() } }); p = await page({}, man.start_url.split('#')[0], '#' + man.start_url.split('#')[1]); await p.waitForSelector('#pt-pw-email', { state: 'visible' }); await signIn(p); ok(await cur(p) === 'Loads' && await p.isVisible('#pt-list'), 'the phone icon: sign in, then the loads'); await p.context().close();

  // ================================================================ Loads: what needs the customer first, then each load once
  p = await inside({ loads: { [A[0]]: full() }, quotes: { on: true, quotes: QUOTES } });
  const ids = () => p.$$eval('#pt-list .pt-lid', a => a.map(x => x.textContent)), line = ref => text(p, '#pt-list li:has-text("' + ref + '")');
  let order_ = await ids(); ok(order_.length === 11 && new Set(order_).size === 11 && order_[0] === 'T-2042', 'each load once, and the late one that EFG shared stands first: ' + order_);
  ok(order_.slice(-3).sort().join() === 'T-2031,T-2032,T-2033' && order_.indexOf('T-2041') < order_.indexOf('T-2046') && order_.indexOf('T-2046') < order_.indexOf('T-2048'), 'then the road, then by the day, and what is over at the end');
  ok(((await text(p, '#pt-list')).match(/Shared by EFG \w+ \d+, [\d:]+ [AP]M CT/g) || []).length === 1 && !/No word from/.test(await text(p, '#pt-view')), 'it says when EFG shared it, and a silent truck is never told');
  ok(/Gary, IN to Tulsa, OK/.test(await line('T-2041')) && /PO 45-118\/203/.test(await line('T-2041')) && /near Rolla, MO/i.test(await line('T-2041')), 'a row says what we call it, what they call it, the route and the last place');
  ok(/^8 open loads/.test(await text(p, '#ap-as')) && / CT/.test(await text(p, '#ap-as')), 'the top says how many are open and when we read them: ' + await text(p, '#ap-as'));
  ok(/88213/.test(await text(p, '#ap-you')) && !/88190|88101|NOT-ON-HOME|\$/.test(await p.innerHTML('#ap-you')) && (await text(p, '#ap-you .ap-n')) === '1', 'quotes on: only the one that waits, and no price');
  ok(calls.filter(c => c.do === 'quotes').length === 1 && !calls.some(c => !['quotes', undefined].includes(c.do)), 'Loads asks for loads and quotes, once each');
  const c0 = calls.length; await p.click('#ap-as .ap-again'); await ready(p); ok(calls.length > c0, 'Check again asks again'); await p.context().close();
  // quotes off, failed, none, broken
  for (const q of [{ on: false }, 'down', { error: 'x' }, { on: true, quotes: [] }]) { p = await inside({ loads: { [A[0]]: calm() }, quotes: q }); await p.waitForTimeout(80); ok(await p.isHidden('#ap-you') && await p.isHidden('#ap-asked'), 'quotes ' + JSON.stringify(q) + ': no empty box'); await p.context().close(); }
  p = await inside({ loads: { [A[0]]: calm() }, quotes: { on: true, quotes: [null, { quote: '<b id=bad>1', pickup: '<img src=x>', delivery: null, valid_until: 'x', stands: 'open', total_cents: 222200 }] } }); await p.waitForSelector('#ap-you:not([hidden])'); ok(/<b id=bad>1/.test(await text(p, '#ap-you')) && !await p.$('#ap-you img,#bad'), 'a broken quote is shown as text'); await p.context().close();
  // late, quiet and a problem without his mark, or with a broken one: neither the list nor the load tells
  const TELLS = /late\b|has passed|No word|not known|do not know|problem was|Shared by|Nothing needs|Nothing flagged|still waiting/i;
  for (const [name, mark] of [['no mark', undefined], ['null', null], ['true', true], ['empty', {}], ['broken', { late: true, quiet: 'soon', problem: 1 }], ['of another kind', { other: ago(1) }]]) {
    const held = full().map(l => { if (l.facts) { const f = { ...l.facts }; delete f.shown; if (mark !== undefined) f.shown = mark; l.facts = f; } return l; }); held.find(l => l.ref === 'T-2031').facts.problem = true;
    p = await inside({ loads: { [A[0]]: held } }); let seen = await text(p, '#pt-view'); const later = await p.evaluate(x => EFGLoad.at(x), ago(-26));
    ok(!await p.$('.ap-n,.lp-flag') && !TELLS.test(seen) && !seen.includes(later), 'held, ' + name + ': the list tells nothing: ' + (TELLS.exec(seen) || [''])[0]);
    ok(/near Texarkana, AR, \w+ \d+, [\d:]+ [AP]M CT/i.test(await line('T-2042')) && /near Louisville, KY, \w+ \d+/i.test(await line('T-2043')), 'held, ' + name + ': the last confirmed place stays, with its time');
    for (const id of ['T-2042', 'T-2043', 'T-2031']) { await go(p, '#/load/live:' + id); seen = await p.evaluate(() => document.querySelector('#pt-view').textContent).then(s => s.replace(/It is late/g, '')); ok(!TELLS.test(seen) && !await p.$('.lp-alert') && !/Estimated/.test(seen) && !seen.includes(later), 'held, ' + name + ': nor the page of ' + id + ': ' + (TELLS.exec(seen) || [''])[0]); }
    await p.context().close();
  }
  // one mark opens one thing only
  { const f = facts(5, { late: 'eta_late', quiet_since: ago(9), next: 'check_truck', eta: { at: ago(-50), said_at: ago(2), source: 'efg' }, shown: { quiet: ago(1) } }); p = await inside({ loads: { [A[0]]: [L('T-9', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(0), f)] } }); const s = await text(p, '#pt-view'); ok(!/No word from|not heard|check (on|the truck)/i.test(s) && !/Running late|Expected/.test(s), 'a silent truck is never told, also when an old mark says shown; the late one is held: ' + s); await p.context().close(); }
  // a later arrival time gives it away even when the office leaves out the word late
  p = await inside({ loads: { [A[0]]: [L('T-9', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(0), facts(5, { eta: { at: ago(-50), said_at: ago(2), source: 'efg' } }))] } }); ok(!/Expected/.test(await text(p, '#pt-view')), 'an arrival time after the delivery day is held by itself'); await p.context().close();
  const own = { id: 'aaaaaaaa-1111-4000-8000-000000000000', company_id: A[0], ref: 'WEB-1', status: 'booked', origin: 'Erie, PA', destination: 'Reno, NV', pickup_date: day(1) };
  p = await inside({ own: [own], office: 'down' }); ok(/could not get the latest/.test(await text(p, '.ap-behind')) && !/As of /.test(await text(p, '#ap-as')) && /WEB-1/.test(await text(p, '#pt-list')), 'the office is silent: said, nothing claimed, and our own list is still there'); await p.context().close();
  // today's office: no facts, no numbers of theirs
  const old = [{ ...L('OLD-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-4), day(-1)), stage: 'in_transit', last: { city: 'Joplin', state: 'MO', at: ago(3) } }, { ...L('OLD-2', ['Lima', 'OH'], ['Reno', 'NV'], 'Flatbed', day(-1), day(1)), stage: 'in_transit', expected_at: ago(-50) }];
  p = await inside({ loads: { [A[0]]: old } }); ok(!TELLS.test(await text(p, '#pt-view')) && !/Expected/.test(await text(p, '#pt-view')) && /near Joplin, MO, \w+ \d+, [\d:]+ [AP]M CT/i.test(await line('OLD-1')) && /Delivery day/.test(await line('OLD-2')), 'without facts: a passed delivery day and a late expected time are not told, and the last place keeps its time: ' + await text(p, '#pt-list'));
  await go(p, '#/load/live:OLD-2'); ok(!TELLS.test(await text(p, '#pt-view')) && !/Expected/.test(await text(p, '#pt-view')), 'nor on the short load page'); await p.context().close();
  // a load not known as loaded, whose pickup day has passed: no row says that it moves or arrives. That it may be late is told by EFG
  const miss = (ref, stage, f, more) => ({ ...L(ref, ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', day(-1), day(0), f), stage, ...more }), when_ = f => ({ ...f, pickup: { date: day(-1), how: 'planned' }, delivery: { date: day(0), how: 'planned' } });
  p = await inside({ loads: { [A[0]]: [miss('P-1', 'planned'), miss('P-2', 'covered'), miss('P-3', 'planned', when_(facts(2, { late: 'pickup_passed' })))] } }); let h_ = await text(p, '#pt-view');
  ok((await ids()).length === 3 && !/Delivery is today|On its way|Expected/.test(h_) && !TELLS.test(h_), 'a passed pickup day is not told: ' + h_.replace(/\n+/g, ' | ')); await p.context().close();
  p = await inside({ loads: { [A[0]]: [miss('P-3', 'planned', when_(facts(2, { late: 'pickup_passed', shown: { late: ago(1) } }))), miss('P-4', 'in_transit'), { ...miss('P-5', 'planned'), pickup_date: day(0) }] } });
  ok((await ids())[0] === 'P-3' && /Shared by EFG/.test(await line('P-3')) && /Delivery is today/.test(await line('P-4')) && /Pickup is today/.test(await line('P-5')), 'once shared, or once loaded, or on the day itself, it is there'); await p.context().close();

  // ================================================================ three empty states, never mixed up
  const EMPTY = { 'ap-unlinked': { companies: [] }, 'ap-none': {}, 'ap-down': { office: 'down' } };
  for (const [id, o] of Object.entries(EMPTY)) { p = await inside(o); for (const h of ['#/home', '#/loads']) { await go(p, h); ok(await p.isVisible('#' + id) && (await p.$$('.ap-note')).length === 1 && !/Nothing needs you/.test(await text(p, '#pt-view')), id + ' on ' + h + ': ' + (await text(p, '.ap-note')).replace(/\n/g, ' ')); } if (id === 'ap-down') { W.office = 'up'; W.loads = { [A[0]]: calm() }; await p.click('.ap-again'); await p.waitForSelector('#pt-list'); ok(/T-1/.test(await text(p, '#pt-list')), 'Try again brings the loads'); } await p.context().close(); }
  p = await inside({ table: 'down', office: 'down' }); ok(await p.isVisible('#ap-down'), 'no connection at all: we could not reach the office'); await p.context().close();
  p = await inside({ office: 'refused' }); ok(await p.isVisible('#ap-down') && !await p.$('#ap-none'), 'refused is not "no loads"'); await p.context().close();
  // slow: the wait is said, and an answer that comes after leaving draws nothing
  set({ loads: { [A[0]]: full() } }); p = await page(); await signIn(p); W.slow = 900; await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForTimeout(30); await p.click('#pt-nav [data-v=messages]'); await p.waitForTimeout(1300); ok(await p.isVisible('#ms-f') && !await p.$('#pt-list'), 'a late answer does not take over another screen');
  await p.context().close();

  // ================================================================ their numbers: missing, broken, hostile
  const R = (ref, refs) => ({ ...calm()[0], ref, number: ref, refs });
  p = await inside({ loads: { [A[0]]: [R('R-1', null), R('R-2', 'PO 1'), R('R-3', [null, 7, {}, { kind: 'po' }, { kind: 'po', value: 5 }, { kind: 'constructor', value: 'zz' }, { kind: 'carrier_pay', value: '1200' }, { kind: 'bol', value: '  ' }]), R('R-4', [{ kind: 'po', value: '"><img src=x onerror=document.title=1><script>1</script>' }, { kind: 'bol', value: ' OK-9 ' }]), R('R-5', undefined), R('R-6', po('PO-77'))] } }, {}, '#/loads');
  for (const r of ['R-1', 'R-2', 'R-3', 'R-5']) ok(!/PO|BOL|1200|zz/.test(await text(p, '#pt-list li:has-text("' + r + '")')), r + ': a broken number shows nothing');
  ok(/PO-77/.test(await text(p, '#pt-list')) && !/PO PO-77/.test(await text(p, '#pt-list')), 'a number that starts with PO is not told so twice'); ok(/PO "><img src=x/.test(await text(p, '#pt-list')) && /BOL OK-9/.test(await text(p, '#pt-list')) && !await p.$('#pt-view img,#pt-view script'), 'hostile text is shown as text'); await go(p, '#/load/live:R-4'); ok(!await p.$('.pt-refs img,.pt-refs script') && /BOL OK-9/.test(await text(p, '.pt-refs')), 'on the load too'); await go(p, '#/home'); ok(!await p.$('#pt-view img,#pt-view script'), 'and on Home'); await p.context().close();

  // ================================================================ two companies: one at a time
  p = await inside({ companies: [A, B, ['33333333-3333-4333-8333-333333333333', '<img src=x> & Sons (made up)']], loads: { [A[0]]: full(), [B[0]]: [L('RAIL-1', ['Erie', 'PA'], ['Reno', 'NV'], 'RGN', day(1), day(3), facts(1), po('RW-1'))] } });
  ok(await p.isVisible('#pt-co') && await p.isHidden('#pt-acct') && (await p.$$eval('#pt-co option', a => a.map(x => x.textContent)))[2] === '<img src=x> & Sons (made up)' && !await p.$('.ab img'), 'two companies: a picker, with the names as text');
  await go(p, '#/loads'); await p.fill('#pt-q', '45-118'); await p.selectOption('#pt-co', B[0]); await p.waitForFunction(() => /RAIL-1/.test(document.querySelector('#pt-view').innerText)); ok(!/T-20|45-118/.test(await p.innerHTML('#pt-view')) && !await p.$('#pt-q'), 'the other company: no row and no search is carried over'); ok(calls.filter(c => !c.do).slice(-1)[0].company === B[0], 'and the question names the company');
  await p.context().close();

  // ================================================================ every width, long names, many loads
  for (const w of [320, 360, 393, 768, 1023, 1024, 1366, 1920, 2560, 3440]) {
    p = await inside({ loads: { [A[0]]: full().concat(longs()) }, companies: [[A[0], 'Example Structural Steel Fabrication and Erection Company of the Upper Midwest (made up)']], quotes: { on: true, quotes: QUOTES } }, { viewport: { width: w, height: 850 } });
    for (const h of ['#/home', '#/loads', '#/load/live:T-2041', '#/load/live:T-2041-REV-0000000000000000000117', '#/quotes', '#/tools', '#/account']) { await go(p, h); ok(await wide(p) <= 0, w + ' wide, ' + h + ': no sideways scroll: ' + await wide(p)); if (w <= 393) ok(await p.evaluate(() => [...document.querySelectorAll('#pt-dash a,#pt-dash button,#pt-dash select,.ab a,.ab button')].filter(e => e.offsetParent && !e.closest('.lp-mapbox')).every(e => { const r = e.getBoundingClientRect(); return r.height >= 43.5; })), w + ' wide, ' + h + ': every button is tall enough for a thumb: ' + await p.evaluate(() => [...document.querySelectorAll('#pt-dash a,#pt-dash button,#pt-dash select,.ab a,.ab button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.slice(0, 20) + e.getBoundingClientRect().height).join('|'))); }
    await go(p, '#/home'); const b = await p.evaluate(() => { const v = document.querySelector('.ap').getBoundingClientRect(), i = document.querySelector('.ab-in').getBoundingClientRect(), nav = document.querySelector('#pt-nav').getBoundingClientRect(), m = document.querySelector('#main').getBoundingClientRect(); return { w: v.width, same: Math.abs(document.querySelector('#pt-view h2').getBoundingClientRect().left - document.querySelector('.ab-logo').getBoundingClientRect().left) < 3, side: nav.right <= m.left + 1, over: nav.bottom <= m.top + 1 }; });
    ok(b.same && (w <= 700 || b.over), w + ' wide: the bar and the page share one edge, and the menu is ' + 'on top' + ': ' + JSON.stringify(b)); await p.context().close();
  }
  p = await inside({ loads: { [A[0]]: many() } }, {}, '#/loads'); ok((await p.$$('#pt-list .pt-load')).length === 20 && /^90 loads/.test(await text(p, '#pt-count')), 'ninety loads: the first twenty'); await p.click('#ap-more'); ok((await p.$$('#pt-list .pt-load')).length === 90 && await p.evaluate(() => document.activeElement === document.querySelectorAll('#pt-list .pt-load')[20]), 'and the rest with one press'); await p.fill('#pt-q', 'T-3089'); ok((await p.$$('#pt-list .pt-load')).length === 1, 'the search runs over all of them'); await p.context().close();

  // ================================================================ keyboard only
  p = await inside({ loads: { [A[0]]: full() } }); await p.focus('.skip');
  const at_ = () => p.evaluate(() => { const a = document.activeElement; return a.id || a.className || a.textContent; }), seen = []; for (let i = 0; i < 9; i++) { if (i) await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return (a.textContent.trim() || a.getAttribute('aria-label') || a.className).slice(0, 18) + (s.outlineStyle === 'solid' ? '' : ' NO-RING'); })); }
  ok(/Skip/.test(seen[0]) && seen.includes('Loads') && seen.includes('Messages') && !seen.slice(1).some(s => /NO-RING/.test(s)), 'Tab goes skip link, bar, menu, and each stop can be seen: ' + seen.join(' > '));
  await p.focus('#pt-nav [data-v=loads]'); await p.keyboard.press('Enter'); await p.waitForSelector('#pt-list'); ok(await p.evaluate(() => document.activeElement.textContent) === 'Loads', 'Enter opens Loads and the focus is on its heading'); const onMore = () => p.evaluate(() => document.activeElement.classList.contains('sc-more')), open = () => p.$eval('.sc-more', e => e.getAttribute('aria-expanded')); for (let i = 0; i < 40 && !await onMore(); i++) await p.keyboard.press('Tab'); ok(await onMore(), 'Tab reaches the button that shows the search'); await p.keyboard.press('Enter'); ok(await open() === 'false' && !await p.isVisible('#pt-q'), 'Enter closes the full list, and the search with it'); await p.keyboard.press('Enter'); ok(await open() === 'true' && await p.isVisible('#pt-q'), 'Enter opens it again'); for (let i = 0; i < 20 && await at_() !== 'pt-q'; i++) await p.keyboard.press('Shift+Tab'); ok(await at_() === 'pt-q', 'the search opens by keyboard and can be reached'); await p.keyboard.type('45118203'); for (let i = 0; i < 12 && !/pt-load/.test(await at_()); i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('#pt-view').getAttribute('data-view') === 'load'); await ready(p); ok(/T-2041/.test(await text(p, '#pt-view')), 'and Enter opens the load'); await p.context().close();

  // ================================================================ the sample: the same frame
  set({}); p = await page({}, '/portal-sample.html'); await ready(p);
  ok((await menu(p)).join() === 'Loads,Get a quote,Messages,Market' && (await text(p, '#pt-acct')) === 'Sample Manufacturing' && /^Sample: /.test(await p.title()), 'the sample has the same menu, and a made-up company');
  ok(/^Sample\. Made-up loads\. Nothing is sent\./.test(await text(p, '.sp-strip')), 'the notice, in few words');
  await go(p, '#/loads'); ok((await p.$$eval('#pt-list .pt-lid', a => a.map(x => x.textContent).sort().join())) === 'SAMPLE-1,SAMPLE-10,SAMPLE-2,SAMPLE-3,SAMPLE-4,SAMPLE-5,SAMPLE-6,SAMPLE-7,SAMPLE-8,SAMPLE-9', 'ten loads, each named SAMPLE');
  ok(await p.$$eval('#pt-list .pt-load', a => a.map(x => /Running late/.test(x.textContent) ? x.innerText.match(/Dec \d+, 9:00 AM|[A-Z][a-z]{2} \d+, 9:00 AM/g).length : 0).join('')).then(x => /^0+10*$/.test(x)) && !/and handled/.test(await text(p, '#pt-list')) && !/No word from|not confirmed/i.test(await text(p, '#pt-view')), 'one late load, not at the top, and its time stands there once: ' + await text(p, '#pt-list')); await go(p, '#/quotes/new'); ok(await p.isVisible('.btn.send') && /Nothing is sent/i.test(await text(p, '.sp-strip')), 'Send says that nothing is sent');
  for (const h of ['#/quote', '#/quote/rush', '#/contact', '#/password', '#/load/SAMPLE-1', '#/tools']) { await go(p, h); ok(await p.isVisible('#pt-view h2, .pt-toolhost'), 'sample, old address ' + h); }
  ok(!outside.length && !calls.length, 'the sample asked nobody for anything'); await p.context().close();
  for (const w of [360, 393, 768, 1366, 3440]) { p = await page({ viewport: { width: w, height: 850 } }, '/portal-sample.html'); for (const h of ['#/home', '#/loads', '#/load/SAMPLE-2', '#/quotes', '#/account']) { await go(p, h); ok(await wide(p) <= 0, 'sample, ' + w + ' wide, ' + h + ': no sideways scroll'); } await p.context().close(); }

  ok(!noise.length, 'no error and nothing refused by the page\'s own policy: ' + [...new Set(noise)].join(' | '));
  await browser.close(); server.close(); console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.stack); process.exit(1); });
