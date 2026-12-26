// Loads with more than two stops: the list, its words and its checks (tools/stops.cases.json), and the cards on the three quote requests.
// node tools/test-stops.js   (needs Playwright and Chromium). Every outside request is caught and answered here with made-up data; no real form, portal or person is touched. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n  got  ' + JSON.stringify(a) + '\n  want ' + JSON.stringify(b));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), shots = process.env.SHOTS, S = require('../assets/stops.js'), T = JSON.parse(read('tools/stops.cases.json'));

// ---- the list, without a page
for (const c of T.good) { const l = S.clean(c.in); same(l, c.in, c.name + ': kept as it is'); same(S.clean(JSON.stringify(l)), l, c.name + ': the same after a trip as text'); if (c.text) same(S.text(l), c.text, c.name + ': its words'); same(S.problems(l), [], c.name + ': nothing is wrong'); }
for (const c of T.mended) same(S.clean(c.as_text != null ? c.as_text : c.in), c.clean, c.name);
for (const c of T.refused) same(S.clean(c.as_text != null ? c.as_text : c.in), null, c.name + ': not used');
for (const c of T.wrong) { const p = S.problems(S.clean(c.in)); same(p.map(x => [x.stop, x.key]), c.problems, c.name); if (c.say) ok(p[0] && p[0].say === c.say && !!p[0].once === !!c.once, c.name + ': ' + (p[0] || {}).say); }
for (const [t, w] of [['Gary, IN 46402', { zip: '46402', city: 'Gary', state: 'IN' }], ['gary in', { city: 'gary', state: 'IN' }], ['St. Louis, MO', { city: 'St. Louis', state: 'MO' }], ['Montréal, Quebec', { city: 'Montréal', state: 'QC' }], ['Trois-Rivières, QC G9A 5H7', { zip: 'G9A 5H7', city: 'Trois-Rivières', state: 'QC' }],
  ['Kansas City', { city: 'Kansas City' }], ['Fort Washington', { city: 'Fort Washington' }], ['Seattle, Washington', { city: 'Seattle', state: 'WA' }], ['Charleston, West Virginia', { city: 'Charleston', state: 'WV' }], ['Indiana', { city: 'Indiana' }], ['Washington, D.C.', { city: 'Washington', state: 'DC' }], ['Tulsa, OK, USA', { city: 'Tulsa', state: 'OK' }], ['', { city: '' }]]) same(S.place(t), w, 'read as a place: ' + t);
same([S.clockAt('2027-01-06T14:00:00Z', 'IN'), S.clockAt('2027-01-06T14:00:00Z', 'OK'), S.clockAt('2027-01-06T08:00:00-06:00', 'NY'), S.clockAt('2027-01-06T14:00:00Z', 'ON'), S.clockAt('', 'IN')], ['09:00', '08:00', '08:00', '', ''], 'the hour at the stop itself');
ok(S.sendsList === false && read('assets/stops.js').split('var SEND_LIST = false;').length === 2, 'the list itself is not sent yet, and one constant says so');
for (const f of ['portal.html', 'portal-sample.html', 'send-a-load.html']) { const s = read(f); ok(/assets\/stops\.css\?v=\d/.test(s) && /assets\/stops\.js\?v=\d+" defer/.test(s), f + ': loads the cards'); ok(s.indexOf('assets/stops.js') < s.search(/assets\/(quote-tools|portal|portal-sample)\.js\?v=\w+" defer/), f + ': before the form'); }
ok(!/[\u2013\u2014]|\b(broker|partner|desk|dry van|reefer|automatic|optimi[sz]e)\b/i.test(read('assets/stops.js') + read('assets/stops.css')), 'the words keep the word rules');

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], now = Date.now();
  let W;
  async function office(route) {
    const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
    if (u.hostname === 'api.web3forms.com') { W.posts.push(fields(q.postData())); return json({ success: W.mail }, W.mail ? 200 : 500); }
    if (/\/rpc\/site_request$/.test(u.pathname)) { const p = JSON.parse(q.postData()).p; if (!p.ask) W.saved.push(p); return json(W.hq ? { ok: true } : { ok: false, why: 'off' }); }
    if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(now / 1000) + 3600, user: { id: 'aaaaaaaa-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { pw_set: true }, app_metadata: {} } });
    if (u.pathname === '/rest/v1/companies') return json([{ id: '1', name: 'Example Steel (made up)' }]);
    if (u.pathname === '/functions/v1/portal-loads') { const b = q.postData() ? JSON.parse(q.postData()) : {}; W.asks.push(b.do || 'list'); if (b.do === 'requests') return json(W.places ? { on: true, profile: W.places } : { on: false }); if (b.do === 'quotes') return json({ on: false }); return json({ loads: [] }); }
    return json([]);
  }
  function fields(body) { const o = []; for (const m of body.matchAll(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)) o.push([m[1], m[2].replace(/\r\n/g, '\n')]); return o; }
  const got = (i, k) => (W.posts[i].find(x => x[0] === k) || [])[1];
  const PAGES = { portal: '#pt-qf', sample: '#pt-qf', send: '.msg[data-fp="send"] form' };
  /* o.off: the page without the file of the cards. o.list: the constant switched on. */
  const open = async (page, w = 1280, o = {}) => {
    W = { posts: [], saved: [], asks: [], mail: true, hq: false, places: null, ...o.world };
    const c = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: o.motion || 'reduce', colorScheme: o.dark ? 'dark' : 'light' }); await c.route(u => !u.href.startsWith(base), office);
    if (o.off) await c.route(/assets\/stops\.js/, r => r.fulfill({ contentType: 'text/javascript', body: '' })); if (o.list) await c.route(/assets\/stops\.js/, r => r.fulfill({ contentType: 'text/javascript', body: read('assets/stops.js').replace('var SEND_LIST = false;', 'var SEND_LIST = true;') }));
    const p = await c.newPage(); p.on('pageerror', e => noise.push(page + ': ' + e));
    if (page === 'portal') { await p.goto(base + '/portal.html'); await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#ap-home > :not(.ap-wait)'); await p.evaluate(() => { location.hash = '#/quotes'; }); }
    else await p.goto(base + (page === 'sample' ? '/portal-sample.html#/quotes' : '/send-a-load.html'));
    p.form = PAGES[page]; p.page_ = page; await p.waitForSelector(p.form + ' [name=pickup_city]'); if (!o.off) await p.waitForSelector('.st>.st-add'); return p;
  };
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), end = p => p.context().close();
  const snap = async (p, name) => { if (shots) await (await p.$(p.form)).screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png') }); };
  const base_ = async p => { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.selectOption('[name=trailer]', 'Flatbed'); await p.fill('[name=name]', 'Ann Example'); await p.fill('[name=phone]', '219-555-0100'); };
  const add = p => p.locator('.st-add:visible').click(), card = (p, i) => p.locator('.st-c').nth(i - 1), box = (p, i, k) => card(p, i).locator('[id$="-' + k + '"]').first();
  const put = async (p, i, o) => { if (await card(p, i).getAttribute('data-open') === '0') await card(p, i).locator('.st-h').click(); for (const k in o) { if (!await box(p, i, k).isVisible()) await card(p, i).locator('summary').click(); await box(p, i, k).fill(o[k]); } };
  const heads = p => p.$$eval('.st-c', c => c.map(x => x.querySelector('.st-h').textContent + (x.getAttribute('data-open') === '1' ? '|' + x.querySelector('[id$="-city"]').value : ''))), towns = p => p.$$eval('.st-c [id$="-city"]', c => c.map(x => x.value));
  const send = p => p.click(p.form + ' button[type=submit]'), said = p => p.$$eval('.st-c .err', e => e.filter(x => x.offsetParent).map(x => x.textContent)), focus = p => p.evaluate(() => { const a = document.activeElement, c = a.closest && a.closest('.st-c'); return (c ? [...c.parentNode.children].indexOf(c) + 1 + ' ' : '') + (a.name || (a.id || '').replace(/^.*-/, '') || a.textContent); });
  const note = (p) => p.inputValue('textarea[name=description]'), done = p => p.waitForFunction(() => [...document.querySelectorAll('.pt-done,.msg .done')].some(d => d.offsetParent)), stopsKey = p => p.evaluate(s => document.querySelector(s).efgStops || null, p.form);
  const DAY = d => new Date(now + d * 864e5).toLocaleDateString('en-CA');

  // ---- a plain load: the same mail with and without the file, and nothing of a list anywhere
  for (const page of ['portal', 'send']) {
    const out = [];
    for (const off of [true, false]) { const p = await open(page, 1280, { off, world: { hq: true } }); await base_(p); if (page === 'send') await p.click('.fx>summary'); await p.fill('textarea[name=description]', 'My own words.\nTwo lines.'); await p.fill('[name=pickup_date]', DAY(3)); await send(p); await done(p); await p.waitForTimeout(150); out.push([W.posts, W.saved.map(x => x.fields)].map(x => JSON.stringify(x).replace(/W-[A-Z0-9]{6}/g, 'W-REF'))); if (!off) ok(await stopsKey(p) === null, page + ': a plain load leaves no list on the form'); await end(p); }
    ok(out[0][0] === out[1][0] && out[0][0].length > 100, page + ': the mail of a plain load is the same, byte for byte'); ok(out[0][1] === out[1][1] && !/stops/i.test(out[1][1]), page + ': and so is the copy for our office');
  }

  // ---- add, fill, send: the words are on top, the list goes nowhere while the constant is off
  for (const page of ['portal', 'send']) for (const list of [false, true]) {
    const p = await open(page, 1280, { list, world: { hq: true } }), t = page + (list ? ', list on' : ''); await base_(p); await add(p);
    ok(await focus(p) === '2 city', t + ': the cursor is in the city of the new stop: ' + await focus(p)); same(await heads(p), ['1. Pickup, Gary, IN.', 'Stop 2|', '3. Delivery, Tulsa, OK.'], t + ': the two ends became cards 1 and 3');
    ok(!await p.isVisible('[name=pickup_city]') && !await p.isVisible('[name=delivery_city]') && await p.isVisible('[name=trailer]'), t + ': the plain boxes step aside, the rest of the form stays');
    ok(await p.$$eval('.st [name]', x => x.length) === 0, t + ': no box on a card has a name of its own');
    await put(p, 2, { city: 'St. Louis, MO', pieces: '4', site: 'North yard', contact: 'Pat', phone: '314-555-0100', day: DAY(9), from: '08:00', to: '12:00', what: 'coils', note: 'Call first' }); await put(p, 1, { pieces: '10', zip: '46402', day: DAY(8) }); await put(p, 3, { pieces: '6' });
    if (page === 'send') await p.click('.fx>summary'); await p.fill('textarea[name=description]', 'My own words.'); await send(p); await done(p); await p.waitForTimeout(200);
    const text = got(0, 'description'), L = text.split('\n'); ok(W.posts.length === 1 && L[0] === 'Stops, in this order (3):' && /^1\. Pickup: Gary, IN 46402\. .*On: 10 pieces\.$/.test(L[1]) && /^2\. Delivery: St\. Louis, MO\. Site: North yard\. Contact: Pat, 314-555-0100\. \w{3} \d+, \d{4}, 8:00 AM to 12:00 PM\. Off: 4 pieces, coils\. Note: Call first\.$/.test(L[2]) && L[3] === '3. Delivery: Tulsa, OK. Off: 6 pieces.' && L[4] === '' && L[5] === 'My own words.', t + ': the words come first, then a blank line, then his own: ' + text);
    ok(got(0, 'pickup_city') === 'Gary, IN' && got(0, 'pickup_zip') === '46402' && got(0, 'pickup_date') === DAY(8) && got(0, 'delivery_city') === 'Tulsa, OK', t + ': the first and the last stop fill the plain fields'); ok(!W.posts[0].some(x => x[0] === 'stops') && !JSON.stringify(W.posts).includes('"seq'), t + ': the mail holds no list');
    const f = W.saved[0].fields; ok(f.description === text && (list ? S.clean(f.stops).length === 3 && JSON.parse(f.stops)[1].pieces === 4 && !/St\. Louis, MO/.test(f.stops) : !('stops' in f)), t + ': the copy for our office: ' + f.stops);
    if (page === 'portal') { const sum = await p.innerText('#pt-sum'); ok(/^Stops, in this order \(3\):/.test(sum) && !/Pickup: Gary, IN\n|Delivery zip/.test(sum), 'the received page shows the list once'); }
    await end(p);
  }
  // no form service: the email app gets the words too
  { const p = await open('send'); await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () { window.went = this.href; }; }); await p.route('**/send-a-load.html*', r => r.fulfill({ contentType: 'text/html', body: read('send-a-load.html').replace('data-mode="post"', 'data-mode="mailto"') })); await p.reload(); await p.waitForSelector('.st>.st-add'); await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () { window.went = this.href; }; });
    await base_(p); await add(p); await put(p, 2, { city: 'Joplin, MO' }); await send(p); const u = decodeURIComponent(await p.evaluate(() => window.went || '')).replace(/\r\n/g, '\n'); ok(/body=Stops, in this order \(3\):\n1\. Pickup: Gary, IN\.\n2\. Delivery: Joplin, MO\.\n3\. Delivery: Tulsa, OK\.\n\nName: Ann Example/.test(u), 'the email way has the words on top: ' + u.slice(0, 200)); await end(p); }

  // ---- down to two again, and back
  for (const page of ['portal', 'send', 'sample']) {
    const p = await open(page); if (page !== 'sample') await base_(p); else { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.fill('textarea[name=description]', ''); await p.fill('[name=pickup_date]', ''); await p.fill('[name=pickup_zip]', ''); await p.fill('[name=delivery_zip]', ''); }
    await add(p); await put(p, 2, { city: 'Joplin, MO' }); await put(p, 1, { contact: 'Pat', phone: '219-555-0100', pieces: '10', day: DAY(5) }); await put(p, 3, { site: 'North yard' }); await card(p, 2).locator('.st-rm').click();
    ok(await p.isVisible('[name=pickup_city]') && await p.inputValue('[name=pickup_city]') === 'Gary, IN' && await p.inputValue('[name=delivery_city]') === 'Tulsa, OK' && await p.inputValue('[name=pickup_date]') === DAY(5) && !await p.$('.st-c'), page + ': two left, so the plain form is back with its boxes filled');
    same(await note(p), 'Pickup, Gary, IN: Contact: Pat, 219-555-0100. On: 10 pieces.\nDelivery, Tulsa, OK: Site: North yard.', page + ': the rest is in the notes'); ok(await p.innerText('.st-word') === 'We put the stop details in your notes.' && await p.isVisible('textarea[name=description]'), page + ': and it says so');
    await add(p); await put(p, 1, {}); ok(await box(p, 1, 'contact').inputValue() === 'Pat' && await box(p, 1, 'pieces').inputValue() === '10' && await note(p) === '', page + ': add again: the cards come back filled and the lines go'); same(await towns(p), ['Gary, IN', '', 'Tulsa, OK'], page + ': with a new stop between them');
    await card(p, 2).locator('.st-rm').click(); await p.fill('textarea[name=description]', 'Changed ' + await note(p)); await add(p); await put(p, 1, {}); ok(await box(p, 1, 'contact').inputValue() === '' || /Pat/.test(await note(p)) === false, page + ': notes he changed are his'); await card(p, 2).locator('.st-rm').click();
    if (page !== 'sample') { await send(p); await done(p); ok(!/Stops, in this order/.test(got(0, 'description')) && /Pat/.test(got(0, 'description')) && await stopsKey(p) === null && !W.posts[0].some(x => x[0] === 'stops'), page + ': it goes as a plain load, details in the notes, no list'); }
    await end(p);
  }

  // ---- what is wrong is said on its card, one thing gets the cursor
  { const p = await open('portal'); await base_(p); await add(p); await put(p, 2, { pieces: '4' });
    await send(p); same([await said(p), await focus(p)], [['What city is stop 2 in?'], '2 city'], 'a half filled stop is asked for its city'); ok(!W.posts.length, 'and nothing went');
    await box(p, 2, 'city').fill('Joplin, MO'); ok(!(await said(p)).length, 'the words go when it is changed'); await put(p, 1, { pieces: '4' }); await put(p, 3, { pieces: '6' }); await send(p); same([await said(p), await focus(p)], [['Stop 3 drops 6 pieces, but none are on the truck by then.'], '3 pieces'], 'more off than on');
    await put(p, 3, { pieces: '' }); await put(p, 1, { from: '14:00', to: '09:00' }); await send(p); same([await said(p), await focus(p)], [['The end time is before the start.'], '1 to'], 'the end before the start'); await put(p, 1, { to: '15:00' });
    await put(p, 2, { day: DAY(9) }); await put(p, 3, { day: DAY(8) }); await send(p); same([await said(p), await focus(p)], [['Stop 3 is a day before stop 2. Check the dates or the order.'], '3 day'], 'days backwards'); await put(p, 3, { day: DAY(9) });
    await card(p, 1).locator('.st-k').nth(1).click(); await send(p); ok((await said(p))[0] === 'The first stop has to be a pickup. Move a pickup to the top.', 'the first is a delivery: ' + await said(p)); await card(p, 1).locator('.st-k').nth(0).click(); await card(p, 3).locator('.st-k').nth(0).click(); await send(p); ok((await said(p))[0] === 'The last stop has to be a delivery.', 'the last is a pickup'); await card(p, 3).locator('.st-k').nth(1).click();
    await put(p, 1, { day: DAY(-2) }); await send(p); ok((await said(p))[0] === 'Pick today or a later date.', 'a day that is gone'); await put(p, 1, { day: '' });
    await put(p, 1, { city: 'Gary' }); await send(p); same([await said(p), await focus(p)], [['Add the state too, like Grand Rapids, MI.'], '1 city'], 'the first stop needs its state, like the plain form'); await put(p, 1, { city: 'Gary, IN' });
    await put(p, 1, { pieces: '6' }); await put(p, 3, { pieces: '1' }); await put(p, 2, { pieces: '4' }); await send(p); ok((await said(p))[0] === '1 piece is never dropped. Is that right?' && !W.posts.length, 'pieces left on the truck are asked about: ' + await said(p)); await send(p); await done(p); ok(W.posts.length === 1, 'once: the next Send sends'); await end(p); }
  { const p = await open('send'); await base_(p); await add(p); await put(p, 2, { city: 'Tulsa, OK' }); await send(p); ok((await said(p))[0] === 'Stops 2 and 3 are the same. Send both?' && !W.posts.length, 'the same stop twice is asked about'); await send(p); await done(p); ok(/\(3\)/.test(got(0, 'description')), 'and goes when he says so by sending again'); await end(p); }
  { const p = await open('send'); await base_(p); await add(p); await put(p, 2, { city: 'Joplin, MO' }); await add(p); await send(p); await done(p); ok(/^Stops, in this order \(3\):/.test(got(0, 'description')), 'an empty card is left out without a word'); await end(p); }
  { const p = await open('send'); await base_(p); await add(p); await send(p); await done(p); ok(!W.posts[0].some(x => x[0] === 'description') && got(0, 'delivery_city') === 'Tulsa, OK', 'one empty card between two ends: it goes as a plain load'); await end(p); }

  // ---- six, long, and too much
  { const p = await open('portal', 393, { list: true, world: { hq: true } }), long = 'x'.repeat(300); await base_(p); for (let i = 0; i < 4; i++) { await add(p); await put(p, i + 2, { city: 'Springfield, ' + ['IL', 'MO', 'OH', 'MA'][i], note: long, site: 'S'.repeat(80), what: 'w'.repeat(120) }); }
    ok(await p.locator('.st-c').count() === 6 && !await p.isVisible('.st-box .st-add') && await p.innerText('.st-full') === 'More than 6 stops? Tell us in the notes.', 'six is the most, and it says what to do'); ok(await wide(p) <= 0, 'six full cards: no sideways scroll'); await snap(p, 'six'); await p.fill('textarea[name=description]', 'y'.repeat(4000)); await send(p); await done(p); await p.waitForTimeout(150);
    const d = got(0, 'description'); ok(d.length > 6000 && d.endsWith('y'.repeat(4000)) && d.split(long).length === 5 && JSON.parse(W.saved[0].fields.stops).length === 6, 'nothing is cut: ' + d.length); await end(p); }

  // ---- move by button, by hand and by keyboard
  for (const w of [360, 393, 768, 1280]) for (const page of ['portal', 'sample', 'send']) {
    const p = await open(page, w), t = page + ' ' + w; if (page !== 'sample') await base_(p); else { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); }
    await snap(p, page + '-plain'); await add(p); await put(p, 2, { city: 'Joplin, MO' }); await add(p); await put(p, 3, { city: 'Enid, OK' }); same(await towns(p), ['Gary, IN', 'Joplin, MO', 'Enid, OK', 'Tulsa, OK'], t + ': a new stop goes just before the last delivery');
    await card(p, 3).locator('.st-b').nth(0).click(); await p.waitForTimeout(60); same([await towns(p), await focus(p), await p.innerText('.st-live')], [['Gary, IN', 'Enid, OK', 'Joplin, MO', 'Tulsa, OK'], '2 Up', 'Enid is now stop 2 of 4.'], t + ': Up moves it, the focus stays with it, and it is said');
    await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(60); same([await towns(p), await focus(p)], [['Gary, IN', 'Joplin, MO', 'Enid, OK', 'Tulsa, OK'], '3 Down'], t + ': the keyboard moves it back');
    const pull = async (from, to, up = true) => { await card(p, from).locator('.st-grip').scrollIntoViewIfNeeded(); await p.evaluate(i => document.querySelectorAll('.st-c')[i].scrollIntoView({ block: 'center' }), Math.min(from, to) - 1); const a = await card(p, from).locator('.st-grip').boundingBox(), b = await card(p, to).boundingBox(); await p.mouse.move(a.x + 10, a.y + 20); await p.mouse.down(); await p.mouse.move(a.x + 12, a.y + 5, { steps: 2 }); await p.mouse.move(a.x + 12, to < from ? b.y + 6 : b.y + b.height - 6, { steps: 5 }); if (up) await p.mouse.up(); };
    await pull(3, 2); same(await towns(p), ['Gary, IN', 'Enid, OK', 'Joplin, MO', 'Tulsa, OK'], t + ': dragged up'); await pull(2, 3, false); await p.keyboard.press('Escape'); await p.mouse.up(); same(await towns(p), ['Gary, IN', 'Enid, OK', 'Joplin, MO', 'Tulsa, OK'], t + ': Escape puts it back');
    ok(await wide(p) <= 0, t + ': no sideways scroll'); const small = await p.$$eval('.st button, .st summary', b => b.filter(x => x.offsetParent).map(x => [x.textContent, x.getBoundingClientRect()]).filter(([, r]) => r.width < 44 || r.height < 44).map(x => x[0])); same(small, [], t + ': every button is large enough for a thumb');
    ok(await p.$$eval('.st-c input, .st-c textarea', x => x.every(i => parseFloat(getComputedStyle(i).fontSize) >= 16 && i.labels.length === 1 && i.labels[0].textContent)), t + ': every box has a label and 16px letters'); await put(p, 3, { note: 'x' });
    const row = await p.evaluate(() => { const c = document.querySelectorAll('.st-c')[2], y = k => Math.round(c.querySelector('[id$="-' + k + '"]').getBoundingClientRect().top); return y('city') === y('day') && y('day') === y('pieces'); }); ok(row === (w >= 900), t + ': city, day and pieces ' + (w >= 900 ? 'on one row' : 'under each other')); await snap(p, page + '-cards'); await card(p, 2).locator('.st-rm').click(); ok(await focus(p) === '2 h' || /^2 /.test(await focus(p)), t + ': after Remove the focus is on the next stop: ' + await focus(p)); await end(p);
  }
  // the same boxes in the sample and the real form
  { const q = async page => { const p = await open(page); await add(p); const r = await p.$$eval('.st-c:nth-child(2) label, .st-c:nth-child(2) button, .st-c:nth-child(2) summary', x => x.map(e => e.textContent)); await end(p); return r.join('|'); }; const a = await q('portal'); ok(a === await q('sample') && a === await q('send') && /City and state/.test(a), 'the three forms show the same card: ' + a); }

  // ---- saved addresses
  { const PL = [{ item: 'p-1', kind: 'plant', fields: { name: 'North plant', city: 'Joplin', state: 'MO', zip: '64801', hours: 'Mon to Fri, 7 AM to 2 PM', note: 'Gate 3', contact: 'Pat', phone: '417-555-0100' } }, { item: 'p-2', kind: 'plant', fields: { name: 'South plant', city: 'Enid', state: 'OK' } }, { item: 'x', kind: 'phone', fields: {} }];
    const p = await open('portal', 1280, { world: { places: PL } }); await base_(p); ok(!W.asks.includes('requests'), 'a plain load does not ask for the addresses'); await add(p); const sel = card(p, 2).locator('.st-saved select'); await sel.waitFor(); same(await sel.locator('option').allTextContents(), ['Choose one', 'North plant, Joplin, MO', 'South plant, Enid, OK'], 'his places, and only places'); await sel.selectOption('p-1'); await put(p, 2, {}); await card(p, 2).locator('summary').click();
    same([await box(p, 2, 'city').inputValue(), await box(p, 2, 'zip').inputValue(), await box(p, 2, 'site').inputValue(), await box(p, 2, 'contact').inputValue(), await box(p, 2, 'phone').inputValue(), await box(p, 2, 'note').inputValue(), await box(p, 2, 'from').inputValue()], ['Joplin, MO', '64801', 'North plant', 'Pat', '417-555-0100', 'Gate 3', ''], 'a saved address fills the card, never the hours'); ok((await card(p, 2).innerText()).includes('Dock hours: Mon to Fri, 7 AM to 2 PM'), 'the dock hours are shown'); await snap(p, 'saved');
    await sel.selectOption('p-2'); same([await box(p, 2, 'city').inputValue(), await box(p, 2, 'site').inputValue(), await box(p, 2, 'contact').inputValue()], ['Enid, OK', 'South plant', 'Pat'], 'an address with no contact leaves the contact alone'); ok(W.asks.filter(x => x === 'requests').length === 1, 'asked once'); await end(p); }
  { const p = await open('portal'); await base_(p); await add(p); await p.waitForTimeout(200); ok(!await p.$('.st-saved'), 'no answer or switched off: no word of it'); await end(p); }

  // ---- the page closed in the middle, a send that failed, start over, another load
  { const p = await open('send'); await base_(p); await add(p); await put(p, 2, { city: 'Joplin, MO', pieces: '4' }); await add(p); await box(p, 3, 'note').isVisible() || await card(p, 3).locator('summary').click(); await box(p, 3, 'note').fill('half'); await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.st-c'); same(await towns(p), ['Gary, IN', 'Joplin, MO', '', 'Tulsa, OK'], 'after a reload the stops are back, a half filled one too'); await p.click('button:text-is("Start over")'); ok(!await p.$('.st-c') && await p.isVisible('[name=pickup_city]') && await p.inputValue('[name=pickup_city]') === '', 'Start over: the plain form, empty'); await end(p); }
  for (const page of ['portal', 'send']) { const p = await open(page, 1280, { list: true, world: { mail: false, hq: true } }); await base_(p); await add(p); await put(p, 2, { city: 'Joplin, MO' }); await send(p); await p.waitForSelector(p.form + ' .fail:not([hidden])'); ok(await p.locator('.st-c').count() === 3, page + ': the cards stay when it did not go'); W.mail = true; await send(p); await done(p); await p.waitForTimeout(200); ok(W.posts.length === 2 && new Set(W.saved.map(x => x.key)).size === 1, page + ': sent again it is one request for our office'); await p.click('.again:visible'); await p.waitForSelector(p.form + ' [name=pickup_city]:visible'); ok(!await p.$('.st-c') && await stopsKey(p) === null, page + ': another load starts plain'); await end(p); }

  same(noise, [], 'no script error'); await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' FAILED' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
