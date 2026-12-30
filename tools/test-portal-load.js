// The load page and the sample portal.  node tools/test-portal-load.js   (needs Playwright and Chromium)
// Every request that leaves this folder is caught and answered here with made-up loads. No real portal, form or person is touched.
// SHOTS=folder saves pictures at each width. The office side is tested in the HQ repository (docs/api/portal-load-page.md there).
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// ---- the files
const sample = read('portal-sample.html'), sampleJs = read('assets/portal-sample.js'), loadJs = read('assets/load-page.js'), portal = read('portal.html'), portalJs = read('assets/portal.js');
ok(/connect-src 'none'/.test(sample) && /form-action 'none'/.test(sample), 'the sample page may connect to nothing and send no form');
ok(!/supabase|visit-log|web3forms|docs\.google|access_key/i.test(sample + sampleJs + loadJs), 'the sample carries no address, key or library of the real portal');
ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(sampleJs + loadJs), 'the sample has no code that could send');
ok(/name="robots" content="noindex"/.test(sample) && !/portal-sample/.test(read('sitemap.xml')), 'the sample is not for search engines');
// Luke, December 26, 2026: a prospect can see the sample before signing up. Always the same words, in the footer of every page, and where the portal is told.
const html = fs.readdirSync(root).filter(f => /\.html$/.test(f)), links = f => [...read(f).matchAll(/<a[^>]*href="\/?portal-sample\.html"[^>]*>([^<]*)<\/a>/g)].map(m => m[1]);
for (const f of html.filter(f => f !== 'portal.html' && f !== 'sample.html')) { const s = read(f), w = links(f); if (s.includes('<footer class="ft"')) ok(/<h3>Company<\/h3>(?:(?!<\/ul>)[\s\S])*portal-sample\.html">See a sample portal</.test(s), f + ': the footer leads to the sample'); ok(w.every(x => x === 'See a sample portal'), f + ': other words for the sample: ' + w); }
ok(links('portal.html').join() === 'Try the sample portal', 'portal.html: leads to the sample beside the sign-in (it has no website footer)');
for (const f of ['technology.html', 'approved-vendor.html', 'how-we-work.html']) ok(links(f).length === 2, f + ': leads to the sample beside the portal and in the footer');
ok(/class="btn si-try" href="portal-sample\.html"/.test(portal), 'a real button beside the log in');
// the quote request in the sample is the one in the portal, box for box, and has nowhere to go
const boxes = (s, skip) => { const t = s.slice(s.indexOf('<template id="tpl-quote">')), u = t.slice(0, t.indexOf('</template>')); return [...u.matchAll(/<(?:input|select|textarea)[^>]* name="(\w+)"/g)].map(m => m[1]).filter(n => !skip.includes(n)).concat([...u.matchAll(/<label for[^>]*>[\s\S]*?<\/label>|<option[^>]*>[^<]*/g)].map(m => m[0])); };
ok(boxes(portal, ['source', 'portal_email', 'access_key', 'from_name', 'botcheck']).join('\n') === boxes(sample, []).join('\n') && boxes(sample, []).length > 30, 'the sample quote request has the same boxes as the real one');
ok(!/data-endpoint|\saction=/.test(sample) && /Nothing is sent\./.test(sample), 'its Send only shows what comes next, and it has no address');
ok((sample.match(/class="sp-strip"/g) || []).length === 1 && !/sp-mark/.test(sampleJs + loadJs + sample), 'one notice, not three');
// phone, email and vendor setup live in the header and footer only
ok(!/approved-vendor|mailto:/i.test(sample.slice(sample.indexOf('<main'), sample.indexOf('</main>')) + sampleJs) && (sample.slice(sample.indexOf('<main'), sample.indexOf('</main>')).match(/tel:/g) || []).length === 1, 'no vendor setup or email link in the body of the sample, and our number once, beside "Send a real load"');
ok(sample.includes('<main') && sample.includes('</main>'), 'the body of the sample is found');
ok(!/\$\s?\d[\d,]/.test((loadJs + portalJs + read('assets/portal-app.js') + read('assets/portal-front.js')).replace(/'[^']{0,8}\$1'/g, '')) && [...sampleJs.matchAll(/\$\s?(\d[\d,]*)|total_cents: (\d+)/g)].every(m => /^(\d)\1*$/.test((m[1] || m[2].slice(0, -2)).replace(/,/g, ''))), 'no price in any portal file, and a made-up rate in the sample is one digit over and over');
ok(!/broker|partner|automatic|reefer|dry van|[\u2014\u2013]/i.test(loadJs.replace(/\/\*[\s\S]*?\*\//g, '') + sampleJs + sample.slice(sample.indexOf('<main'), sample.indexOf('</main>'))), 'the words keep the rules');
ok(!/DEMO_DATA|DEMO-/.test(portalJs), 'no made-up load in the real portal');

// ---- a made-up office
const H = 36e5, now = Date.now(), ago = h => new Date(now - h * H).toISOString(), day = d => new Date(now + d * 24 * H).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
const said = iso => { const d = new Date(iso), z = { timeZone: 'America/Chicago' }; return d.toLocaleDateString('en-US', { ...z, month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { ...z, hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') + ' CT'; };
const facts = (count, more = {}) => ({ as_of: new Date(now).toISOString(), milestone: ORDER[count - 1], cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: ['problem'],
  steps: ORDER.map((key, i) => ({ key, done: i < count, at: i < count ? ago(60 - i * 5) : null, source: i < count ? ['efg', 'efg', 'carrier', 'tracking', 'tracking', 'tracking', 'carrier', 'efg'][i] : null, noted: false })),
  pickup: { date: day(1), from: null, to: null, how: 'planned', said_at: ago(59), source: 'efg' }, delivery: { date: day(2), from: null, to: null, how: 'planned', said_at: ago(59), source: 'efg' }, next: ORDER[count] || 'none', ...more });
const fresh = () => ({
  'EFG-1': { facts: facts(1, { may_ask: ['problem', 'pickup_date', 'delivery_date', 'pickup_place', 'delivery_place', 'stops'] }), history: [], asks: [] },
  'EFG-2': { facts: facts(5, { place: { city: 'Rolla', state: 'MO', at: ago(1), source: 'tracking' }, word: { at: ago(1), source: 'tracking' }, eta: { at: ago(-9), said_at: ago(1), source: 'tracking' }, may_ask: ['problem', 'delivery_date'] }), history: [{ at: ago(50), key: 'appointment', source: 'efg', stop: 'pickup', from: ago(45), to: ago(43) }, { at: ago(47), key: 'appointment_off', source: 'efg', stop: 'pickup' }, { at: ago(9), key: 'place', source: 'tracking', city: 'Champaign', state: 'IL' }, { at: ago(1), key: 'place', source: 'tracking', city: 'Rolla', state: 'MO' }, { at: ago(40), key: 'picked_up', source: 'tracking', noted: false }], asks: [] },
  'EFG-3': { facts: facts(5, { late: 'eta_late', shown: { late: ago(1) }, eta: { at: ago(-60), said_at: ago(2), source: 'efg' } }), history: [], asks: [] },
  'EFG-4': { facts: facts(5, { quiet_since: ago(9), shown: { quiet: ago(1) }, next: 'check_truck', word: { at: ago(9), source: 'tracking' }, place: { city: 'Rolla', state: 'MO', at: ago(9), source: 'tracking' } }), history: [], asks: [] },
  'EFG-5': { facts: facts(7, { may_ask: ['problem', 'rating'] }), history: [], asks: [] },
  'EFG-6': { facts: { ...facts(5), steps: facts(5).steps.map(s => s.key === 'picked_up' ? { ...s, noted: true, source: 'efg' } : s.key === 'at_pickup' ? { ...s, at: null, source: null } : s) }, history: [], asks: [] },
  'EFG-7': { facts: { ...facts(2), milestone: 'cancelled', cancelled_at: ago(3), next: 'none', may_ask: ['problem'] }, history: [], asks: [] }
});
const own_ = [];
let world = fresh(), switches = true, down = false, hang = '', papers = [],  answer = null; const asks = [], outside = [], asked_ = [];
const shown = ref => ({ ref, number: null, stage: 'in_transit', origin: { city: 'Gary', state: 'IN' }, destination: { city: 'Tulsa', state: 'OK' }, equipment: 'Flatbed', pickup_date: day(1), delivery_date: day(2), last: null, expected_at: null });
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'a'.repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
  if (u.pathname === '/rest/v1/companies') return json([{ id: '11111111-1111-4111-8111-111111111111', name: 'Alpha Steel (made up)' }]);
  if (u.pathname === '/rest/v1/loads') return json(own_);
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = q.postData() ? JSON.parse(q.postData()) : {};
    if (b.do === 'papers') asked_.push(b);
    if (hang === 'all' || (hang && hang === b.do)) return;      // the office takes the question and never answers
    if (b.do === 'papers') return json({ papers });
    if (b.do === 'load') { const x = world[b.load]; return !switches || down || !x ? json({ error: 'unavailable' }, 403) : json({ load: { ref: b.load, number: null, ...x.facts, history: x.history, asks: x.asks } }); }
    if (b.do === 'ask') {
      asks.push(b); if (answer === 'dead') return route.abort(); if (answer) return json({ ok: false, why: answer });
      world[b.load].asks.push({ kind: b.kind, what: b.what, wanted_on: b.on || null, city: b.city || null, state: b.state || null, note: b.note || null, was: b.on ? day(1) : null, at: new Date().toISOString(), stands: b.kind === 'rating' && b.what === 'good' ? 'noted' : 'open', answered_at: null, answer: null });
      if (b.kind === 'change') world[b.load].facts.waiting++;
      return json({ ok: true });
    }
    return json({ loads: Object.keys(world).map(r => switches ? { ...shown(r), facts: world[r].facts } : shown(r)) });
  }
  outside.push(q.url()); return route.abort();
}

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], shots = process.env.SHOTS;
  const start = async (page, opt = {}) => { const c = await browser.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 }, ...opt }); await c.route(u => !u.href.startsWith(base), office); await c.addInitScript(() => { try { sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} }); const p = await c.newPage(); p.on('console', m => { if (m.type() === 'error' && !/status of 403|ERR_FAILED/.test(m.text())) noise.push(m.text()); }); p.on('pageerror', e => noise.push(String(e))); await p.goto(base + '/' + page); return p; };
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); };
  const go = async (p, ref) => { await p.evaluate(h => { location.hash = h; }, '#/loads'); await p.waitForSelector('#pt-list li'); await p.evaluate(h => { location.hash = h; }, '#/load/live:' + ref); await p.waitForSelector('.lp, .pt-steps'); await p.evaluate(() => { document.querySelectorAll('#pt-view details').forEach(d => { d.open = true; }); }); return p.innerText('#pt-view'); };

  // switched off, or an office without it: the page as it was
  switches = false; let p = await start('portal.html'); await signIn(p); let t = await p.innerText('#pt-list');
  ok(/Loaded/.test(t) && !/Next:/.test(t), 'off: the short list as before');
  t = await go(p, 'EFG-1'); ok(/Where your load is/.test(t) && !/Ask for a change/.test(t), 'off: the short load page as before: ' + t.slice(0, 400)); await p.context().close(); switches = true;

  p = await start('portal.html'); await signIn(p); t = await p.innerText('#pt-list');
  ok(/Running late/.test(t) && !/No word from/.test(t) && /Near Rolla, MO/.test(t), 'the list says late and where, never a silent truck');
  // every milestone has its time and source
  t = await go(p, 'EFG-2');
  for (const s of world['EFG-2'].facts.steps.filter(s => s.done)) { const x = await p.innerText('.pt-steps li[data-key=' + s.key + ']'); ok(x.includes(said(s.at)) && x.includes({ efg: 'From EFG', carrier: 'From the carrier', tracking: 'From truck tracking' }[s.source]), 'time and source: ' + s.key + ' ' + x); }
  ok(/(Appointment|Planned|Next stop|Delivery)[^]*Tulsa, OK/.test(t) && /Expected arrival/.test(t) && t.includes(said(ago(-9))) && /Near Rolla, MO/.test(t) && t.includes('Reported ' + said(ago(1))), 'where it is and since when, what comes next, the expected time');
  ok(/Planned/.test(t) && /no set time yet/.test(t), 'a planned day is not called confirmed');
  await p.waitForSelector('.lp-map', { timeout: 15000 }); { const m = await p.innerText('.lp-mapbox'); ok(await p.locator('.lt-pin').count() === 2 && await p.locator('.lt-truck').count() === 1 && /The line is the usual highway route\./.test(m) && !/\bmiles?\b/i.test(await p.innerText('.lp')) && !/Position last reported/.test(m) && (await p.innerText('.lt-sub')).startsWith('Reported ' + said(ago(1))) && /Near Rolla, MO/.test(m), 'the map: two ends, the truck at the last place, its time once beside the map, the usual route: ' + m); };
  ok(await p.evaluate(() => [...document.querySelectorAll('.lp-hist li')].map(x => x.textContent)).then(h => h.some((x, i) => x === 'Pickup appointment taken off' + said(ago(47)) + '. From EFG' && /^Pickup appointment set for/.test(h[i + 1]))), 'an appointment that was taken off says so, with its time');
  t = await go(p, 'EFG-1'); ok(/Waiting on a carrier/.test(t) && /No truck confirmed yet/.test(t), 'no truck yet is said');
  t = await go(p, 'EFG-3'); ok(/Running late/.test(t) && t.includes(said(ago(-60))), 'late is said first'); ok((await p.innerText('.lp-alert')).includes('Shared by EFG ' + said(ago(1))), 'with the time EFG shared it');
  t = await go(p, 'EFG-4'); ok(!/No word from|do not know where|Last seen/.test(t) && !/on time/i.test(t), 'a silent truck is never told, and nothing says on time');
  ok(await p.evaluate(() => { const f = { steps: [], next: 'check_truck', milestone: 'dispatched' }, a = EFGLoad.shown(f), b = EFGLoad.shown({ ...f, carrier: { name: 'X' }, driver: { truck: '1' } }); return !('carrier' in a) && !('driver' in a) && b.carrier === null && b.driver === null; }), 'an office that sent no carrier: no truck to check is made of nothing');
  t = await go(p, 'EFG-6'); ok(/We don.t have a time for this/.test(t) && !/on record/i.test(t) && /Marked /.test(t), 'a step with no time says so, a marked one says marked');
  t = await go(p, 'EFG-7'); ok(/was cancelled/.test(t) && !/Waiting on a carrier/.test(t), 'a cancelled load');
  down = true; t = await go(p, 'EFG-2'); ok(/could not get the history/i.test(await p.evaluate(() => document.querySelector('.lp-more:not(#pp-box)').textContent)) && /From truck tracking/.test(t), 'no answer for the one load: what the list knows, and it says so'); down = false;

  // delivered: thank you and the next request. A problem that is open comes first: then no thank you
  t = await go(p, 'EFG-5'); await p.waitForFunction(() => /We will add the POD/.test(document.querySelector('.lp-thx').textContent)); ok(await p.isVisible('#lp-repeat'), 'delivered, real: thank you, no POD yet, one button to repeat it');
  world['EFG-5'].asks = [{ kind: 'problem', what: 'damage', note: 'Bent', at: ago(1), stands: 'open' }]; await go(p, 'EFG-5'); ok(!await p.$('.lp-thx') && /Paperwork/.test(await p.innerText('#lp-h-docs')), 'with an open problem: no thank you'); world['EFG-5'].asks = [];

  // an office that never answers: the page is there in about 4 seconds, whichever question hangs, and paperwork never holds it up
  const open = async (p, id) => { await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); const at = Date.now(); await p.evaluate(h => { location.hash = h; }, '#/load/' + id); await p.waitForSelector('.lp, .pt-steps', { timeout: 20000 }); return Date.now() - at; };
  const BOL = [{ paper: 'p1', kind: 'bol', ref: 'EFG-2', number: null, date: ago(5) }], WEB = 'a'.repeat(8) + '-1111-4000-8000-000000000000';
  own_.push({ id: WEB, company_id: 'c', ref: 'WEB-1', status: 'booked', origin: 'Erie, PA', destination: 'Reno, NV', pickup_date: day(1) });
  { const q = await start('portal.html'); hang = 'all'; await signIn(q); asked_.length = 0; const ms = await open(q, WEB); ok(ms < 6000, 'nothing answers: the load opens in about 4 seconds, took ' + ms); console.log('  nothing answers: ' + ms + ' ms'); ok(/Erie, PA/.test(await q.innerText('#pt-view')) && /could not get the paperwork/.test(await q.innerText('#pt-view')), 'nothing answers: our own list, and the page says that papers did not come'); ok(!asked_.length, 'nothing answers: papers are not asked for'); hang = ''; await q.context().close(); }
  own_.length = 0; papers = BOL;
  for (const on of [false, true]) {
    switches = on; hang = ''; const q = await start('portal.html'), who = on ? 'switch on, ' : 'switch off, '; await signIn(q); hang = 'papers'; const ms = await open(q, 'live:EFG-2'); ok(ms < 3000, who + 'only the papers hang: the load does not wait for them, took ' + ms); console.log('  ' + who + 'papers hang: ' + ms + ' ms');
    ok(/Looking for paperwork/.test(await q.innerText('#pt-view')), who + 'the page says it is looking');
    if (on) { await q.waitForFunction(() => /could not get the paperwork just now/.test(document.querySelector('#pt-view').innerText), null, { timeout: 9000 }).then(() => ok(true), () => ok(false, 'still looking after the wait is over')); hang = 'load'; const m2 = await open(q, 'live:EFG-3'); ok(m2 < 6000, 'the one load hangs: about 4 seconds, took ' + m2); console.log('  switch on, the one load hangs: ' + m2 + ' ms'); }
    hang = ''; await open(q, 'live:EFG-2'); await q.waitForSelector('.pt-dl'); ok(await q.locator('.pt-dl').count() === 1 && /Bill of lading/.test(await q.innerText('.pt-docs')) && !/Looking for|No paperwork/.test(await q.innerText('#pt-view')), who + 'the paper takes its place once'); await q.context().close();
  }
  switches = true; papers = [];

  // a date change is a request
  await go(p, 'EFG-1'); await p.click('[data-open=lp-change]'); ok(await p.evaluate(() => document.activeElement.id === 'lp-c-what'), 'the form takes the cursor');
  ok(/This is a request/.test(await p.innerText('#lp-change')) && /can change the price/.test(await p.innerText('#lp-change')), 'the form says it is a request and the price needs a yes');
  await p.click('#lp-change [type=submit]'); ok(/Choose what should change/.test(await p.innerText('#lp-change .err')) && !asks.length, 'nothing chosen, nothing sent');
  await p.selectOption('#lp-c-what', 'pickup_date'); await p.fill('#lp-c-on', '2020-01-01'); await p.click('#lp-change [type=submit]'); ok(/today or a later date/.test(await p.innerText('#lp-change .err')) && !asks.length, 'a past day is not sent');
  await p.fill('#lp-c-on', day(6)); await p.fill('#lp-c-note', 'Dock is <b>full</b>');
  answer = 'dead'; await p.click('#lp-change [type=submit]'); await p.waitForSelector('#lp-change .err:visible'); ok(/still here/.test(await p.innerText('#lp-change .err')) && await p.inputValue('#lp-c-note') === 'Dock is <b>full</b>', 'a fault keeps what was typed');
  answer = 'date'; await p.click('#lp-change [type=submit]'); await p.waitForFunction(() => /up to a year/.test(document.querySelector('#lp-change .err').innerText)); answer = null;
  await p.click('#lp-change [type=submit]'); await p.waitForSelector('.lp-asked');
  ok(asks.length === 3 && new Set(asks.map(a => a.key)).size === 1 && /^[0-9a-f-]{36}$/.test(asks[0].key), 'the same request sent again keeps its key');
  ok(asks[2].kind === 'change' && asks[2].what === 'pickup_date' && asks[2].on === day(6) && asks[2].load === 'EFG-1', 'what went out: ' + JSON.stringify(asks[2]));
  await p.evaluate(() => { document.querySelectorAll('#pt-view details').forEach(d => { d.open = true; }); }); t = await p.innerText('#pt-view'); ok(/Sent to us/.test(t) && /You asked for /.test(t) && !/not confirmed/i.test(t) && /Dock is <b>full<\/b>/.test(t), 'what they asked is on the load with no warning, and the note is only text');
  const shownDay = d => { const m = d.split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m[1] - 1] + ' ' + +m[2]; };
  ok((await p.innerText('.pt-steps li[data-key=at_pickup]')).includes(shownDay(day(1)) + ', no set time yet'), 'the load still says the old day');
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); ok(!/not confirmed/i.test(await p.innerText('#pt-list')), 'the list has no warning about it');
  world['EFG-1'].asks[0] = { ...world['EFG-1'].asks[0], stands: 'confirmed', answered_at: ago(0), answer: 'See you then.' }; world['EFG-1'].facts.waiting = 0;
  await go(p, 'EFG-1'); await p.click('#lp-again'); await p.waitForFunction(() => { const b = document.querySelector('#lp-again'); return b && !b.disabled && /See you then/.test(document.querySelector('#pt-view').innerText); }); ok(/Confirmed /.test(await p.innerText('.lp-asked')) && !/Not confirmed\./.test(await p.innerText('.pt-steps')), 'his yes shows after Check again');
  // place, problem, rating
  asks.length = 0; await p.click('[data-open=lp-change]'); await p.selectOption('#lp-c-what', 'delivery_place'); await p.fill('#lp-c-city', 'Joplin'); await p.click('#lp-change [type=submit]'); ok(/Pick the state/.test(await p.innerText('#lp-change .err')) && !asks.length, 'a town needs its state');
  await p.click('[data-open=lp-problem]'); ok(await p.isHidden('#lp-change') && await p.isVisible('#lp-problem'), 'one form at a time');
  await p.selectOption('#lp-p-what', 'damage'); await p.fill('#lp-p-note', 'Two bent'); await p.click('#lp-problem [type=submit]'); await p.waitForFunction(() => /Luke has it/.test(document.querySelector('#lp-said').innerText)); ok(asks.length === 1 && asks[0].kind === 'problem' && asks[0].what === 'damage', 'a problem goes to the load');
  asks.length = 0; await go(p, 'EFG-5'); await p.click('[data-rate=bad]'); await p.waitForSelector('#lp-word:visible'); ok(asks.length === 1 && asks[0].kind === 'rating' && asks[0].what === 'bad' && !asks[0].note, 'one tap is the answer, sent at once');
  await p.fill('#lp-word-n', 'Came two hours late'); await p.click('#lp-word [type=submit]'); await p.waitForFunction(() => /comment is saved/.test(document.querySelector('#lp-said').innerText)); ok(asks.length === 2 && asks[1].note === 'Came two hours late' && asks[1].key !== asks[0].key, 'the comment follows');
  ok(!/\$|rate con|margin/i.test(await p.innerText('#pt-view')), 'no price on the page'); await p.context().close();

  // the sample: marked on every screen, sends nothing, holds nothing real
  const before = outside.length + asks.length; p = await start('portal-sample.html#/loads'); await p.waitForSelector('#pt-list li');
  const local = []; p.on('request', q => local.push(q.url()));
  ok(/^Sample\. Made-up loads\./.test(await p.innerText('.sp-strip')) && /SAMPLE/.test(await p.innerText('#pt-view')) && /^Sample/.test(await p.title()), 'the sample list is marked');
  t = await p.innerText('#pt-list'); ok(!/No word from|not confirmed/i.test(t) && /Running late/.test(t) && !/and handled/.test(t) && /Dispatched/.test(t), 'the sample has one late truck, and one that is on its way to the pickup');
  for (let i = 1; i <= 6; i++) { await p.evaluate(h => { location.hash = h; }, '#/load/SAMPLE-' + i); await p.waitForFunction(x => document.title.includes('SAMPLE-' + x), i); await p.waitForSelector('.lp-map'); ok(/SAMPLE-\d/.test(await p.innerText('.lp')) && await p.isVisible('.sp-strip'), 'marked: SAMPLE-' + i); ok(!/undefined|NaN|null|Invalid/.test(await p.evaluate(() => document.querySelector('#pt-view').textContent)), 'no hole in SAMPLE-' + i); ok(await p.locator('.lt-pin').count() === (i === 5 ? 4 : 2), 'every stop on the map: SAMPLE-' + i); }
  await p.click('[data-rate=bad]'); await p.waitForSelector('#lp-word:visible'); await p.fill('#lp-word-n', 'x'); await p.click('#lp-word [type=submit]'); await p.waitForFunction(() => /Nothing was sent/.test(document.querySelector('#lp-said').innerText)); ok(true);
  await p.click('[data-rate=bad]'); await p.waitForSelector('#lp-word:visible'); await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); await p.evaluate(() => { location.hash = '#/load/SAMPLE-6'; }); await p.waitForSelector('.lp-asked'); ok(await p.locator('.lp-asked li').count() === 2 && /Sent to us[\s\S]*x/.test(await p.innerText('.lp-asked li:first-child')), 'a bare second tap leaves the comment standing');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('.pt-dl')]); ok(/sample\.pdf$/.test(d.suggestedFilename()) && /SAMPLE/.test(fs.readFileSync(await d.path(), 'latin1')), 'a sample paper says SAMPLE');
  const filled = async () => { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Macon, GA'); if (!await p.isChecked('#q-tr-flatbed')) await p.click('#q-tr-flatbed'); };
  await p.click('#pt-nav [data-v=quotes]'); await p.waitForSelector('.qp'); await p.click('.ap-h a.btn'); await p.waitForSelector('#pt-qf'); ok(await p.inputValue('[name=pickup_city]') === '' && /nothing is sent/i.test(await p.innerText('body')), 'the request is empty, as on a real portal, and says that nothing is sent'); await filled(); await p.focus('[name=pickup_city]'); await p.keyboard.press('Enter'); await p.waitForSelector('.pt-done:visible'); ok(await p.isHidden('#pt-qf') && /nothing was sent/i.test(await p.innerText('.pt-done')), 'Send shows what comes next, and says nothing was sent');
  // urgent is a button on the same request
  await p.evaluate(() => { location.hash = '#/quotes/rush'; }); await p.waitForSelector('#pt-qf .qf-now'); ok(await p.isChecked('#q-urgent') && await p.innerText('#pt-view h2') === 'Get a quote', 'an old rush link: the normal request with Urgent on');
  await filled(); await p.fill('[name=pickup_city]', 'Erie, PA'); await p.click('#pt-qf [type=submit]'); await p.waitForSelector('.pt-done:visible'); { const t = await p.innerText('.pt-done'); ok(/Need this picked up today\s+Yes/.test(t) && /No truck is booked until/.test(t) && /nothing was sent/i.test(t), 'the sample shows an urgent request: ' + t); }
  for (const h of ['#/loads', '#/load/SAMPLE-3', '#/quotes', '#/quotes/rush', '#/tools']) { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(60); ok(await p.locator('main :is(a[href*="approved-vendor"], a[href^="mailto:"]:not(.pw a)):visible').count() === 0 && await p.locator('#pt-view a[href^="tel:"]:not(.ls-tel):visible').count() <= 1, 'no vendor setup or email link, and one phone line at most (Luke\u2019s card) on ' + h); }
  // a delivered load: thank you, the POD first, one button, and it fills the request without the dates
  await p.evaluate(() => { location.hash = '#/load/SAMPLE-6'; }); await p.waitForSelector('.lp-thx');
  { const b = await p.evaluate(() => { const x = document.querySelector('.lp-thx'); return { text: x.innerText.replace(/\n+/g, '|'), btn: x.querySelectorAll('.btn:not(.line)').length, papers: document.querySelectorAll('.pt-docs').length, top: !document.querySelector('#ls-pod').hidden, after: !!(document.querySelector('.lp-now').compareDocumentPosition(x) & 4) }; }); ok(/^Thank you for this load\|Proof of delivery \(POD\)\|Download\|[^|]*\|Bill of lading \(BOL\)\|Download\|[^|]*(\|Photo, at the (pickup|delivery)\|Download\|[^|]*){2}\|Invoice\|Download\|[^|]*\|Signed quote\|Download\|[^|]*\|Repeat this shipment$/.test(b.text) && b.papers === 1 && b.after && b.top, 'delivered: the POD on top, then thank you with the papers: ' + JSON.stringify(b)); }
  await p.click('#lp-repeat'); await p.click('#lp-next'); await p.waitForSelector('#pt-qf'); ok(await p.inputValue('[name=pickup_city]') === 'Detroit, MI' && await p.inputValue('[name=delivery_city]') === 'Louisville, KY' && await p.isChecked('#q-tr-flatbed') && await p.inputValue('[name=pickup_date]') === '' && /Same as load SAMPLE-6/.test(await p.innerText('.pt-carried')), 'Repeat this shipment: the request, filled from this load, with no date'); await p.click('.pt-carried a'); await p.waitForSelector('.lp-thx');
  for (const i of [1, 2, 3, 4, 5]) { await p.evaluate(h => { location.hash = h; }, '#/load/SAMPLE-' + i); await p.waitForFunction(x => document.title.includes('SAMPLE-' + x), i); ok(!await p.$('.lp-thx'), 'not delivered, no thank you: SAMPLE-' + i); }
  await p.evaluate(() => { location.hash = '#/load/SAMPLE-1'; }); await p.waitForFunction(() => document.title.includes('SAMPLE-1')); await p.click('[data-open=lp-change]'); await p.selectOption('#lp-c-what', 'pickup_date'); await p.fill('#lp-c-on', day(9)); await p.click('#lp-change [type=submit]'); await p.waitForSelector('.lp-asked'); ok(/Nothing was sent/.test(await p.innerText('#lp-said')) && /Sent to us/.test(await p.innerText('.lp-asked')), 'a sample request says nothing was sent');
  // the same rules as the office: a newer day takes the place of the older one, two stop requests are two, and a second comment stands beside the first
  const change = async (what, fill) => { const c = await p.locator('.lp-asked li').count(); await p.click('[data-open=lp-change]'); await p.selectOption('#lp-c-what', what); await fill(); await p.click('#lp-change [type=submit]'); await p.waitForFunction(k => document.querySelectorAll('.lp-asked li').length === k + 1, c); };
  const asked = () => p.evaluate(() => [...document.querySelectorAll('.lp-asked li')].map(x => x.textContent));
  await change('pickup_date', () => p.fill('#lp-c-on', day(10))); let own = await asked(); ok(own.filter(x => /Replaced by a newer one/.test(x)).length === 1, 'sample: a newer day replaces the older one: ' + own.join(' | '));
  await change('stops', () => p.fill('#lp-c-note', 'Add a stop in Joliet')); await change('stops', () => p.fill('#lp-c-note', 'Also add a stop in Peoria')); own = await asked();
  ok(['Joliet', 'Peoria'].every(w => own.some(x => x.includes(w) && /Sent to us/.test(x) && !/Replaced/.test(x))), 'sample: two stop requests both wait: ' + own.join(' | '));
  await p.evaluate(() => { location.hash = '#/load/SAMPLE-6'; }); await p.waitForFunction(() => document.title.includes('SAMPLE-6')); await p.click('[data-rate=bad]'); await p.waitForSelector('#lp-word:visible'); await p.fill('#lp-word-n', 'second word'); await p.click('#lp-word [type=submit]'); await p.waitForFunction(() => /second word/.test(document.querySelector('.lp-asked').textContent)); own = await asked();
  ok(own.filter(x => /Sent to us/.test(x) && !/Replaced/.test(x)).length === 2, 'sample: both comments wait: ' + own.join(' | '));
  await p.click('[data-rate=good]'); await p.waitForFunction(() => /Glad it went well/.test(document.querySelector('#lp-rate-s').textContent)); await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); await p.evaluate(() => { location.hash = '#/load/SAMPLE-6'; }); await p.waitForSelector('.lp-asked'); own = await asked(); ok(!own.some(x => /not good/.test(x) && !/Replaced/.test(x)), 'sample: good takes them back: ' + own.join(' | '));
  await p.evaluate(() => { location.hash = '#/load/SAMPLE-1'; }); await p.waitForFunction(() => document.title.includes('SAMPLE-1'));
  ok(outside.length + asks.length === before && local.every(u => u.startsWith(base) || u.startsWith('blob:')), 'the sample asked for nothing outside: ' + local.filter(u => !u.startsWith(base)).join(' '));
  const quiet = noise.length; ok(await p.evaluate(() => fetch('https://axyntpuyafmslzarlgds.supabase.co/functions/v1/portal-loads', { method: 'POST' }).then(() => false, () => true)), 'even by hand the sample page cannot reach the office'); await p.waitForTimeout(100); noise.length = quiet;
  await p.reload(); await p.waitForSelector('#pt-view .lp'); ok(!/Sent to us/.test(await p.innerText('#pt-view')), 'a reload forgets'); await p.context().close();

  // looks: every width, labels, still when asked to be still
  world = fresh();
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) for (const [name, page] of [['real', 'portal.html'], ['sample', 'portal-sample.html#/loads']]) {
    p = await start(page, { viewport: { width: w, height: 900 }, reducedMotion: w === 390 ? 'reduce' : 'no-preference', colorScheme: w === 768 ? 'dark' : 'light' }); if (name === 'real') await signIn(p); else await p.waitForSelector('#pt-list li');
    const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    ok(await fits(), name + ' ' + w + ': no sideways scroll on the list'); if (shots) await p.screenshot({ path: path.join(shots, name + '-list-' + w + '.png'), fullPage: true });
    if (name === 'sample') { const rows = await p.evaluate(() => Object.values([...document.querySelectorAll('#pt-list > li')].reduce((o, x) => { const y = Math.round(x.getBoundingClientRect().top); o[y] = (o[y] || 0) + 1; return o; }, {})).join()); ok(rows === '1,1,1,1,1,1,1,1,1,1', 'sample ' + w + ': even rows of loads: ' + rows); }
    await p.evaluate(h => { location.hash = h; }, name === 'real' ? '#/load/live:EFG-2' : '#/load/SAMPLE-' + (w < 1400 ? 3 : 4)); await p.waitForSelector('.lp-map'); if (await p.isVisible('[data-open=lp-change]')) { await p.click('[data-open=lp-change]'); await p.selectOption('#lp-c-what', 'delivery_date'); }
    await p.click('.lp-more summary'); ok(await fits(), name + ' ' + w + ': no sideways scroll on the load');
    ok(await p.evaluate(() => [...document.querySelectorAll('#pt-view input, #pt-view select, #pt-view textarea')].every(x => x.labels && x.labels.length)), name + ' ' + w + ': every field has a label');
    ok(await p.evaluate(() => { const b = document.querySelector('.lp-map').getBoundingClientRect(); return [...document.querySelectorAll('.lt-nm')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.left >= b.left - 1 && r.right <= b.right + 1); }); }), name + ' ' + w + ': the town names fit the map');
    ok(await p.evaluate(() => { const box = document.querySelector('.lt-map').getBoundingClientRect(), g = document.querySelector('.lt-togo') || document.querySelector('.lt-gone'), n = g.getTotalLength(), z = g.getPointAtLength(n), m = g.getScreenCTM(), q = z.matrixTransform(m), r = [...document.querySelectorAll('.lt-pin')].pop().getBoundingClientRect(); return Math.hypot(q.x - r.left - r.width / 2, q.y - r.top - r.height / 2) < 3 && r.bottom <= box.bottom; }), name + ' ' + w + ': the pin stands where the line ends, inside the map');
    if (shots) await p.screenshot({ path: path.join(shots, name + '-load-' + w + '.png'), fullPage: true });
    await p.context().close();
  }
  // by keyboard alone
  p = await start('portal-sample.html#/load/SAMPLE-1'); await p.waitForSelector('.lp'); await p.focus('[data-open=lp-problem]'); await p.keyboard.press('Enter'); await p.keyboard.type('It'); await p.keyboard.press('Tab'); await p.keyboard.type('typed'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForSelector('.lp-asked').then(() => ok(true), () => ok(false, 'a problem can be sent by keyboard')); await p.context().close();

  ok(outside.length === 0, 'nothing else was asked for: ' + outside.join(' ').slice(0, 300)); ok(noise.length === 0, 'no error: ' + noise.join(' | ').slice(0, 600));
  await browser.close(); server.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
