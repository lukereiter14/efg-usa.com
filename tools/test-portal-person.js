// EFG Portal: the person behind it. The pitch beside the log in, who to contact on each load and quote request, "Contact me about this", the words after a request, and a customer with no loads.
// node tools/test-portal-person.js   (needs Playwright and Chromium). Every outside request is caught and answered here with made-up data; no real portal, form or person is touched. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), shots = process.env.SHOTS;
const ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'], now = Date.now(), day = d => new Date(now + d * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const facts = ask => ({ as_of: new Date(now).toISOString(), milestone: 'truck', cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: ask, next: 'dispatched',
  steps: ORDER.map((key, i) => ({ key, done: i < 2, at: i < 2 ? new Date(now - 36e5).toISOString() : null, source: i < 2 ? 'efg' : null, noted: false })), pickup: { date: day(2), how: 'planned' }, delivery: { date: day(3), how: 'planned' } });
const load = (ref, f) => ({ ref, number: ref, stage: 'planned', origin: { city: 'Gary', state: 'IN' }, destination: { city: 'Tulsa', state: 'OK' }, equipment: 'Flatbed', pickup_date: day(2), delivery_date: day(3), ...(f ? { facts: f } : {}) });
const NAME = 'Example Steel (made up)';
let W, posts = [], asks = [], pics = [];
const reset = o => { W = { company: NAME, loads: [], quotes: { on: false }, form: true, ...o }; posts = []; asks = []; pics = []; };
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (u.hostname === 'api.web3forms.com') { posts.push(q.postData()); return json({ success: W.form }, W.form ? 200 : 500); }
  if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(now / 1000) + 3600, user: { id: 'a'.repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
  if (u.pathname === '/rest/v1/companies') return json([{ id: '1', name: W.company }]);
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = q.postData() ? JSON.parse(q.postData()) : {};
    if (b.do === 'quotes') return json(W.quotes);
    if (b.do === 'papers') return json({ papers: [] });
    const x = W.loads.find(l => l.ref === b.load);
    if (b.do === 'load') return x && x.facts ? json({ load: { ref: x.ref, number: x.number, ...x.facts, history: [], asks: x.asks || [] } }) : json({ error: 'unavailable' }, 403);
    if (b.do === 'ask') { asks.push(b); (x.asks = x.asks || []).push({ kind: b.kind, what: b.what, note: b.note, at: new Date().toISOString(), stands: 'open' }); return json({ ok: true }); }
    return json({ loads: W.loads });
  }
  return json([]);
}
(async () => {
  // ---- the files: the portrait is never in the log in page itself
  const html = read('portal.html'), si = html.slice(html.indexOf('<section class="si-s"'), html.indexOf('</main>'));
  ok(!/luke-reiter/.test(html) && si.split('Luke').length === 2 && /Luke Reiter quotes your load/.test(si), 'the log in page names him once and holds no portrait');
  ok((si.match(/class="btn/g) || []).length === 1 && (si.match(/<img/g) || []).length === 1 && !/<ul|<li/.test(si), 'beside the log in: one button, one picture, no list of features');
  ok(!/\bI\b|\bcall\b|receipt|broker|guarantee|price|years|automatic|\blive\b|[\u2014\u2013]/i.test(si.replace(/<[^>]*>/g, ' ')), 'the pitch keeps the word rules');
  ok(/<a class="si-shot" href="portal-sample\.html" tabindex="-1"><picture>/.test(si) && !/pickup day|delivery day/.test(si), 'the picture leads to the sample, and its words name no date');
  const words = ['assets/load-page.js', 'assets/portal-app.js', 'assets/portal.js'].map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*/g, '');
  ok(!/on record|Rate in writing from|\b(?:or|then) tap\b/i.test(words), 'no stiff wording is left: ' + (words.match(/.{30}(?:on record|Rate in writing from|\b(?:or|then) tap\b).{10}/i) || ''));
  const PROMISE = /A reply within the hour during business hours\. Overnight, a reply by <span class="nb">7:30 AM<\/span>\./;
  ok(PROMISE.test(read('send-a-load.html')) && [html, read('portal-sample.html')].every(s => !/business hours|7:30/.test(s) && /Contact Luke any time\./.test(s)), 'the public quote page keeps its reply promise; the portal has no office hours');
  for (const m of si.matchAll(/(?:srcset|src)="(assets\/img\/[^"]+)" width="(\d+)" height="(\d+)"/g)) { const b = fs.readFileSync(path.join(root, m[1])); ok(b.toString('latin1', 8, 12) === 'WEBP' && b.readUInt16LE(26) === +m[2] && b.readUInt16LE(28) === +m[3], m[1] + ' is as large as the page says'); }

  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [];
  const open = async (w = 1440, file = '/portal.html', more = {}) => { const c = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', ...more }); await c.addInitScript(() => { try { if (!/sample/.test(location.pathname)) sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} });  await c.route(u => !u.href.startsWith(base), office); const p = await c.newPage(); p.on('pageerror', e => noise.push(String(e))); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) noise.push(m.text()); }); p.on('request', q => { if (/luke-reiter/.test(q.url())) pics.push(q.url()); }); await p.goto(base + file); return p; };
  const inside = async (o, w) => { reset(o); const p = await open(w); await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#ap-loads > :not(.ap-wait)'); return p; };
  const go = async (p, h, s) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector(s); };
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), end = p => p.context().close();
  const snap = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png') }); };
  const once = p => p.evaluate(() => [...document.querySelectorAll('#pt-view .pw')].filter(e => e.offsetParent).length === 1 && document.querySelector('#pt-view').innerText.split('Luke Reiter').length === 2 && [...document.querySelectorAll('#pt-view a[href="tel:+16162725369"]')].filter(e => e.offsetParent).length === 1);

  // ---- signed out
  for (const w of [360, 393, 768, 1101, 1440, 1920]) for (const colorScheme of ['light', 'dark']) {
    reset(); const p = await open(w, '/portal.html', { colorScheme }); await p.waitForSelector('#pt-pw-form'); await p.locator('.si-pic').scrollIntoViewIfNeeded(); await p.waitForFunction(() => { const i = document.querySelector('.si-pic'); return i.complete && i.naturalWidth > 0; });
    const b = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), f = r('.si-f'), s = r('.si-s'), t = r('.si-try'); return { beside: s.left >= f.right, below: s.top >= f.bottom - 1, tall: t.height, src: document.querySelector('.si-pic').currentSrc }; });
    ok((w >= 800 ? b.beside : b.below) && b.tall >= 54 && await wide(p) <= 0, w + ' ' + colorScheme + ': the pitch stands ' + (w >= 800 ? 'beside' : 'below') + ' the form: ' + JSON.stringify(b));
    ok(/dark/.test(b.src) === (colorScheme === 'dark') && /phone/.test(b.src) === (w < 700), w + ' ' + colorScheme + ': the picture for this screen: ' + b.src); ok(!pics.length, w + ': the portrait is not asked for');
    if (w === 1440 && colorScheme === 'light') { await p.focus('#pt-pw-link'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.className) === 'btn si-try', 'Tab goes from the form to the sample'); await p.keyboard.press('Enter'); await p.waitForSelector('.sample #pt-view h2'); ok(/portal-sample/.test(p.url()), 'and Enter opens it'); }
    if (w === 393 && colorScheme === 'light' || w === 1440 && colorScheme === 'dark') { await p.click('.si-pic'); await p.waitForSelector('.sample #pt-view h2'); ok(/portal-sample/.test(p.url()), w + ': a press on the picture opens the sample'); }
    await end(p);
  }
  { reset(); const p = await open(1440); await p.fill('#pt-pw-email', 'nobody'); await p.click('#pt-pw-forgot'); ok(/then press Forgot your password/.test(await text(p, '#pt-pw-form')), 'a sign-in error says press, not tap'); await end(p); }

  // ---- each load: who, once, in one place, and "Contact me about this"
  let p = await inside({ loads: [load('T-1', facts(['problem', 'pickup_date'])), load('T-2'), load('T-3', facts([]))] });
  const spots = [];
  for (const id of ['T-1', 'T-2', 'T-3']) {
    await go(p, '#/loads', '#pt-list'); await go(p, '#/load/live:' + id, '.pw'); ok(await once(p), id + ': name and direct line, once'); await snap(p, id);
    spots.push(await p.evaluate(() => document.querySelector('.pw').parentElement.className)); ok(await text(p, '#pw-go') === 'Contact me about this', id + ': the button');
    ok(await p.evaluate(() => document.querySelector('#pw-go').localName) === (id === 'T-1' ? 'button' : 'a'), id + ': the way that is open for this load');
    ok(await p.evaluate(() => /^Your EFG contact\nLuke Reiter\nDirect line \(616\) 272-5369\nEmail luke\.reiter@efg-usa\.com\nContact Luke any time\.$/.test(document.querySelector('.pw-t').innerText.replace(/\n+/g, '\n'))), id + ': the card: heading, name, line, email and contact any time: ' + await text(p, '.pw-t'));
    if (id === 'T-2') { const v = await p.$eval('#pw-day option:nth-child(2)', o => o.value); await p.selectOption('#pw-day', v); await p.click('#pw-go'); await p.waitForSelector('#ms-f'); await p.waitForFunction(() => /^Load T-2/.test(document.querySelector('#ms-about').selectedOptions[0].textContent)); ok(/^Please contact me about this load\. Contact me at: \w{3}, \w{3} \d+, \d+:00 [AP]M CT\.$/.test(await p.inputValue('#ms-t')), id + ': a message about this load, with the time: ' + await p.inputValue('#ms-t')); }
    if (id === 'T-3') { await p.click('#pw-go'); await p.waitForSelector('#ms-f'); ok(await p.inputValue('#ms-t') === '' && !posts.length, id + ': a message about this load, and nothing is sent yet'); }
  }
  ok(spots.every(x => x === 'lt-side'), 'beside the timeline, on the short page too: ' + spots);
  await go(p, '#/load/live:T-1', 'button#pw-go'); await p.focus('#pw-go'); await p.keyboard.press('Enter');
  ok(await p.isVisible('#lp-problem') && await p.inputValue('#lp-p-what') === 'contact' && await p.evaluate(() => document.activeElement.id) === 'lp-p-note' && !asks.length, 'by keyboard: the form opens with "Please contact me" picked, and nothing is sent yet'); await snap(p, 'contact');
  const labels = async () => [await text(p, 'label[for=lp-p-what]'), await text(p, 'label[for=lp-p-note]')].join('|'); ok(await labels() === 'What do you need?|Anything Luke should know? (optional)', 'its two questions fit that choice: ' + await labels());
  await p.selectOption('#lp-p-what', 'late'); ok(await labels() === 'What is it about?|Tell us more', 'and change with it: ' + await labels()); await p.selectOption('#lp-p-what', 'contact');
  await p.click('[data-open=lp-problem]'); ok(await p.isVisible('#lp-problem') && await p.inputValue('#lp-p-what') === '' && await text(p, '#lp-p-h') === 'Report a problem', 'Report a problem starts empty');
  await p.click('#pw-go');
  ok(await p.innerText('#lp-p-when') === 'Contact me at: now' && await p.isHidden('#pw-hour'), 'the form says when: now, unless something else is picked');
  const days = await p.$$eval('#pw-day option', a => a.map(o => [o.value, o.textContent])); ok(days.length === 11 && days[0].join() === ',Now' && days.slice(1).every(([v], i, a) => v >= day(0) && (!i || Date.parse(v) - Date.parse(a[i - 1][0]) === 864e5)), 'now, or one of the next ten days, weekends too: ' + days.map(d => d[1]));
  await p.selectOption('#pw-day', days[3][0]); const hours = await p.$$eval('#pw-hour option', a => a.map(o => o.textContent)); ok(await p.isVisible('#pw-hour') && hours[0] === '12:00 AM CT' && hours[hours.length - 1] === '11:00 PM CT' && hours.length === 24 && await p.inputValue('#pw-hour') === '8:00 AM CT', 'and any hour of the day, no office hours: ' + hours);
  await p.selectOption('#pw-hour', '10:00 AM CT'); const said_ = days[3][1] + ', 10:00 AM CT'; ok(await p.innerText('#lp-p-when') === 'Contact me at: ' + said_, 'the form follows the choice'); await snap(p, 'contact-at');
  await p.fill('#lp-p-note', 'After 2 PM, <b>please</b>'); await p.click('#lp-problem [type=submit]'); await p.waitForSelector('.lp-asked');
  const { key, ...sent } = asks[0]; ok(asks.length === 1 && key && JSON.stringify(sent) === JSON.stringify({ do: 'ask', load: 'T-1', kind: 'problem', what: 'other', note: 'Please contact me about this load. Contact me at: ' + said_ + '. After 2 PM, <b>please</b>' }), 'it goes the way a problem goes, in fields the office knows: ' + JSON.stringify(asks));
  ok(/You asked us to contact you/.test(await text(p, '.lp-asked')) && await text(p, '.lp-asked q') === 'Contact me at: ' + said_ + '. After 2 PM, <b>please</b>' && /Luke has your note/.test(await text(p, '#lp-said')), 'and it is said back in plain words');
  // ---- the quote request and what comes after it
  await go(p, '#/quotes', '#pt-qf'); ok(await once(p) && !await p.$('#pw-go') && await p.evaluate(() => !!(document.querySelector('.pw').compareDocumentPosition(document.querySelector('#pt-qf')) & 2)), 'the quote request says who, once, under the form');
  const fill = async () => { await p.$eval('#q-name', e => { e.value = 'Ann Example'; }); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); if (!await p.isChecked('#q-tr-rgn')) await p.click('#q-tr-rgn'); await p.click('#pt-qf [type=submit]'); };
  // three things are needed: pickup, delivery and the trailer
  ok(await p.$$eval('#pt-qf .qf-must', a => a.map(x => x.closest('[data-f]').dataset.f).join()) === 'pickup_city,delivery_city,trailer,mode,name,reach', 'pickup, delivery, trailer and who is asking');
  await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.click('#pt-qf [type=submit]');
  ok(await text(p, '#q-trailer-err') === 'Pick a trailer. Not sure is fine.' && await p.evaluate(() => document.activeElement.id) === 'q-tr-flatbed' && !posts.length, 'no trailer: said beside the box, and nothing goes'); await p.click('#q-tr-rgn'); ok(await p.isHidden('#q-trailer-err'), 'the words go when it is chosen');
  W.form = false; await fill(); await p.waitForSelector('#pt-qf .fail:visible'); ok(await p.isHidden('.pt-done') && !/has your request/.test(await text(p, '#pt-view')), 'it did not go: nobody is said to have it');
  W.form = true; await p.click('#pt-qf [type=submit]'); await p.waitForSelector('.pt-done:visible'); let t = await text(p, '#pt-view'); await snap(p, 'sent');
  ok(/^Luke has your request\./.test(t) && /answers every request himself/.test(t) && /Contact Luke any time\./.test(t) && !/business hours|7:30/.test(t) && !/reading|reviewing|right now/i.test(t), 'after it went: Luke has it, he answers himself, the promise, and no claim that he is reading it now: ' + t.slice(0, 600));
  ok(await once(p) && await p.evaluate(() => { const i = document.querySelector('.sc-you .sc-face'); return i && i.getBoundingClientRect().width >= 40 && /Luke Reiter/.test(document.querySelector('.sc-you').textContent); }), 'with his photo and name, once'); ok(posts.length === 2, 'one post for each press, as before');
  ok(/Contact\s+Ann Example, /.test(t) && /Pickup\s+Gary, IN/.test(t) && !/Signed in as|Source:|portal quote request/.test(t) && /name="trailer"\s+RGN\r\n/.test(posts[1]) && /name="portal_email"\s+ann@example\.com/.test(posts[1]) && /name="source"\s+portal quote request/.test(posts[1]), 'the summary leaves out the two office lines, and they are still sent');
  await p.click('.again'); await p.waitForSelector('#pt-qf:visible'); ok(await once(p), 'another request starts clean');
  await go(p, '#/quote/rush', '#pt-qf:has([name=urgent]:checked)'); await p.$eval('#q-name', e => { e.value = 'Ann Example'; }); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); if (!await p.isChecked('#q-tr-rgn')) await p.click('#q-tr-rgn'); await p.click('#pt-qf [type=submit]'); await p.waitForSelector('.pt-done:visible'); t = await text(p, '#pt-view'); ok(/No truck is booked until/.test(t), 'an urgent request says that nothing is booked yet'); await end(p);

  // ---- a customer with no loads
  for (const [o, title, extra] of [[{}, 'Welcome, ' + NAME, 0], [{ company: 'acme-example.com' }, 'Loads', 0], [{ company: '<img src=x>Ltd & Co' }, 'Welcome, <img src=x>Ltd & Co', 0], [{ quotes: { on: true, quotes: [] } }, 'Welcome, ' + NAME, 0], [{ quotes: { on: true, quotes: [{ quote: '7', pickup: 'Gary, IN', delivery: 'Mobile, AL', stands: 'open', said: null, total_cents: 222200 }] } }, 'Welcome, ' + NAME, 1]]) {
    p = await inside(o, 393); await p.waitForTimeout(250); await snap(p, 'new'); ok(await text(p, '.ap-h h2') === title && !await p.$('.ap-h img'), 'no loads: ' + await text(p, '.ap-h h2'));
    ok(await p.locator('#pt-view .ap-p:visible').count() === (extra ? 3 : 1 + (o.quotes ? 0 : 0)) && await p.locator('#ap-none a.btn[href="#/quotes/new"]').count() === 1 && await p.locator('#pt-view .btn:visible').count() === 1 && await p.locator('#ap-none a, #ap-none button').count() === 1 && await wide(p) <= 0, 'no loads: one thing to do, and a waiting quote only when there is one'); await end(p);
  }

  // ---- the sample shows the same
  for (const w of [360, 393, 768, 1101, 1440, 1920]) {
    reset(); p = await open(w, '/portal-sample.html'); await go(p, '#/load/SAMPLE-3', '.pw'); ok(await once(p) && await wide(p) <= 0, 'sample, ' + w + ': who to contact, once');
    await p.click('#pw-go'); await p.click('#lp-problem [type=submit]'); await p.waitForSelector('#lp-said:not(:empty)'); ok(/Nothing was sent/.test(await text(p, '#lp-said')) && /You asked us to contact you/.test(await text(p, '.lp-asked')), 'sample, ' + w + ': the contact choice');
    const at = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), n = r('#lp-said'), s = r('.sp-strip'); return { top: n.top, bottom: n.bottom, strip: s.bottom, screen: innerHeight, focus: document.activeElement.id }; }); ok(at.top >= at.strip && at.bottom <= at.screen && at.focus === 'lp-said', 'sample, ' + w + ': the answer is in full view, under the strip: ' + JSON.stringify(at)); await snap(p, 'said');
    await go(p, '#/quotes/new', '#pt-qf'); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); if (!await p.isChecked('#q-tr-flatbed')) await p.click('#q-tr-flatbed'); await p.click('[data-change]'); await p.fill('[name=name]', ''); await p.click('[data-change]'); await p.click('#pt-qf .send'); ok(await p.isVisible('#pt-qf') && await p.evaluate(() => document.activeElement.name) === 'name', 'sample, ' + w + ': a name is asked for');
    await p.fill('[name=name]', 'Ann'); await p.click('#pt-qf .send'); t = await text(p, '#pt-view .pt-done'); ok(/^This is the sample\. Nothing was sent\./.test(t) && /Luke has your request/.test(t) && /Contact\s+Ann/.test(t) && await once(p) && await wide(p) <= 0, 'sample, ' + w + ': the words after a request, marked as a sample: ' + t.slice(0, 500));
    ok(!posts.length && !asks.length, 'sample, ' + w + ': nothing went out'); await end(p);
  }
  ok(!noise.length, 'no error, nothing blocked: ' + noise.join(' | ').slice(0, 400));
  await browser.close(); server.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
