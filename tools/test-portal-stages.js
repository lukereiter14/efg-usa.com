// The six stage names: Open, Covered, Dispatched, Pickup, Loaded, Delivered.  node tools/test-portal-stages.js   (needs Playwright and Chromium)
// Older words still stored in the portal list or sent by the office read as one of the six. A word nobody knows is shown as it is, with no stage lit.
// Every request that leaves this folder is caught and answered here with made-up loads. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }, read = f => fs.readFileSync(path.join(root, f), 'utf8');
const same = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ': ' + JSON.stringify(a) + ' should be ' + JSON.stringify(b));
const SIX = ['Open', 'Covered', 'Dispatched', 'Pickup', 'Loaded', 'Delivered'];

// ---- the map itself
const box = { window: {} }; vm.runInNewContext(read('assets/load-page.js'), box); const L = box.window.EFGLoad, name = v => L.stageName(L.stage(v));
same(L.stages.map(s => s.label), SIX, 'the six, in order');
const MAP = {
  Open: ['open', 'Open', 'booked', 'Booked'], 'Not picked up yet': ['planned', 'Planned', 'PLANNED '], Covered: ['covered', 'truck', 'assigned', 'Truck assigned', 'truck_assigned', 'Truck confirmed'], Dispatched: ['dispatched', 'DISPATCHED '],
  Pickup: ['pickup', 'at_pickup', 'At pickup'], Loaded: ['loaded', 'picked', 'picked_up', 'Picked up', 'transit', 'in_transit', 'In transit', 'in-transit', 'On the road', 'at_delivery', 'At delivery'], Delivered: ['delivered', 'pod', 'pod_in', 'ready_to_bill']
};
for (const k in MAP) for (const v of MAP[k]) ok(name(v) === k, v + ' reads ' + k + ', got ' + name(v));
ok(name('cancelled') === 'Cancelled' && name('Canceled') === 'Cancelled' && name('quote') === 'Quote sent', 'cancelled and a quote are not one of the six');
for (const v of ['held_at_border', 'Waiting <b>', 'constructor', '__proto__', 'all', 'open soon', 'not delivered']) { ok(name(v) === v, 'unknown, shown as it is: ' + v + ', got ' + name(v)); ok(!L.stages.some(s => s.key === L.stage(v)), 'unknown lights no stage: ' + v); }
for (const v of [null, undefined, '', ' ', 7, {}]) ok(name(v) === (v === 7 ? '7' : 'Stage not known'), 'nothing said: ' + JSON.stringify(v) + ', got ' + name(v));

// ---- the days offered beside Contact me at: Luke is always available, so the next ten days, weekends and holidays too
const daysFrom = iso => { class Then extends Date { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return Date.parse(iso); } } const b = { window: {}, Date: Then }; vm.runInNewContext(read('assets/load-page.js'), b); return [...b.window.EFGLoad.when().matchAll(/<option value="(\d{4}-\d\d-\d\d)"/g)].map(m => m[1]); };
for (const [from, inn] of [['2027-05-28', '2027-05-31'], ['2027-11-24', '2027-11-25'], ['2026-12-24', '2026-12-25'], ['2026-12-26', '2026-12-27']]) { const d = daysFrom(from + 'T15:00:00Z'), want = [...Array(10)].map((_, i) => new Date(Date.parse(from + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10)); ok(d.join() === want.join() && d.includes(inn), 'ten days in a row from ' + from + ', ' + inn + ' too: ' + d); }
{ const d = daysFrom('2026-12-27T05:30:00Z'); ok(d.length === 10 && d[0] === '2026-12-27', 'at 11:30 PM Central no hour of today is left: it starts with tomorrow: ' + d); }

// ---- no older name left where a page names a stage
const OLD = /\bIn transit\b|\bTruck (assigned|confirmed)\b|\bOn the road\b|\bPicked up\b|>\s*Booked\s*<|\bAt pickup\b|\bAt delivery\b/;
let cards = 0;
for (const f of fs.readdirSync(root).filter(x => x.endsWith('.html'))) {
  const h = read(f), parts = [...h.matchAll(/<p class="tks">[\s\S]*?<\/p>|<ul class="prow">[\s\S]*?<\/ul>|<ol class="lrs">[\s\S]*?<\/ol>|<div class="lr"[^>]*>|<figure class="trk"[\s\S]*?>(?=\s*<)/g)].map(m => m[0]).join('\n');
  ok(!OLD.test(parts) && !/in transit|booked/i.test(parts), f + ' names a stage by an older word: ' + (parts.match(/.{0,20}(in transit|booked|on the road).{0,20}/i) || [''])[0]);
  // if a sample load card ever comes back: it is one picture to a screen reader: its label has to say the stage the card shows, and a bare " (as in 9'10") would cut the label short
  for (const [, tag, card] of h.matchAll(/(<figure class="trk"[\s\S]*?>)(?=\s*<)([\s\S]*?)<\/figure>/g)) {
    cards++; const label = (/ aria-label="([^"]*)">$/.exec(tag) || [])[1] || '', shown = (/<p class="tks"><b>([^<]*)<\/b>/.exec(card) || [])[1] || '';
    ok(SIX.includes(shown), f + ': the card names one of the six, got ' + shown);
    ok(shown && label.endsWith(', ' + shown.toLowerCase()), f + ': the spoken label ends with the words on the card (' + shown + '), got ' + tag.slice(-60));
  }
}
ok(cards === 0, 'the sample load cards are gone from every page (Luke, Dec 23), found ' + cards);

// ---- a made-up office
const now = Date.now(), ago = h => new Date(now - h * 36e5).toISOString(), ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
const facts = (count, more = {}) => ({ as_of: ago(0), milestone: ORDER[count - 1], cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: [], steps: ORDER.map((key, i) => ({ key, done: i < count, at: i < count ? ago(60 - i * 5) : null, source: i < count ? 'efg' : null, noted: false })),
  pickup: { date: null, how: 'open' }, delivery: { date: null, how: 'open' }, next: ORDER[count] || 'none', ...more });
const OWN = { quote: 'Quote sent', booked: 'Open', picked_up: 'Loaded', in_transit: 'Loaded', delivered: 'Delivered', cancelled: 'Cancelled', 'Held <i>here</i>': 'Held <i>here</i>', planned: 'Not picked up yet' };
const UP = 'Not picked up yet';      // the office's "planned": the truck has not left the pickup, and no more is known
const FEED = { planned: UP, open: 'Open', in_transit: 'Loaded', delivered: 'Delivered', cancelled: 'Cancelled', covered: 'Covered', dispatched: 'Dispatched', pickup: 'Pickup', customs: 'customs' };
const FACT = ['Open', 'Covered', 'Dispatched', 'Pickup', 'Loaded', 'Loaded', 'Delivered', 'Delivered'];
const own = [], feed = [], want = {};
const row = (ref, status) => own.push({ id: ('0000000' + own.length).slice(-8) + '-1111-4000-8000-000000000000', company_id: 'c', ref, status, origin: 'Erie, PA', destination: 'Reno, NV', pickup_date: '2026-12-20' });
const live = (ref, stage, more = {}) => feed.push({ ref, number: null, stage, origin: { city: 'Gary', state: 'IN' }, destination: { city: 'Tulsa', state: 'OK' }, equipment: 'Flatbed', pickup_date: '2026-12-21', delivery_date: null, last: null, expected_at: null, ...more });
Object.keys(OWN).forEach((s, i) => { row('OWN-' + i, s); want['OWN-' + i] = OWN[s]; });
Object.keys(FEED).forEach((s, i) => { live('FEED-' + i, s); want['FEED-' + i] = FEED[s]; });
FACT.forEach((s, i) => { live('FACT-' + (i + 1), 'planned', { facts: facts(i + 1) }); want['FACT-' + (i + 1)] = s; });
live('FACT-X', 'planned', { facts: facts(5, { milestone: 'at_customs' }) }); want['FACT-X'] = 'at_customs'; live('FACT-0', 'planned', { facts: facts(5, { milestone: null }) }); want['FACT-0'] = 'Stage not known';
// a heavy haul load, as tools/PORTAL-30.md says the office sends it
live('HEAVY-1', 'planned', { facts: facts(2, { heavy: { as_of: ago(1), size: { length: '28 ft', width: '13 ft 6 in', weight: 34000 }, axles: [{ name: 'Steer axle', weight: 12000 }], travel: 'Daylight hours only', needs: [{ what: 'A drawing <b>', by: '2027-01-04' }],
  states: [{ state: 'OK', permit: 'in_hand', from: '2027-01-04', to: '2027-01-08', road: 'I-40', escort: 'One escort' }, { state: 'AR', permit: 'needed', road: 'I-40' }] } }) }); want['HEAVY-1'] = 'Covered';
live('FACT-C', 'planned', { facts: facts(2, { milestone: 'cancelled', cancelled_at: ago(1), next: 'none' }) }); want['FACT-C'] = 'Cancelled';
// both lists know it: the office is newer; "planned" says only that the truck has not left, so our own list stands only when it says more than Open, by whichever word it was stored
for (const [ref, was, stage, reads] of [['BOTH-1', 'booked', 'in_transit', 'Loaded'], ['BOTH-2', 'picked_up', 'planned', 'Loaded'], ['BOTH-3', 'in_transit', 'planned', 'Loaded'], ['BOTH-4', 'delivered', null, 'Delivered'], ['BOTH-5', 'booked', 'customs', 'customs'], ['BOTH-6', 'delivered', 'planned', UP], ['BOTH-8', 'booked', 'planned', UP], ['BOTH-9', 'open', 'planned', UP], ['BOTH-10', 'planned', 'planned', UP], ['BOTH-11', 'quote', 'planned', UP], ['BOTH-12', 'truck', 'planned', 'Covered'], ['BOTH-13', 'dispatched', 'planned', 'Dispatched'], ['BOTH-14', 'at_pickup', 'planned', 'Pickup'], ['BOTH-15', 'booked', 'open', 'Open'], ['BOTH-16', 'booked', 'covered', 'Covered'], ['BOTH-17', 'planned', 'dispatched', 'Dispatched'], ['BOTH-7', 'canceled', null, 'Cancelled']]) { row(ref, was); live(ref, stage); want[ref] = reads; }
// on Home today: with no row of our own, with one that says no more than Open, with one that says more, and with a real word or facts from the office
const cst = d => new Date(Date.now() + d * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), HOME = [['HOME-1', null, 'planned', UP], ['HOME-2', 'booked', 'planned', UP], ['HOME-3', 'covered', 'planned', 'Covered'], ['HOME-4', 'booked', 'open', 'Open'], ['HOME-5', null, 'pickup', 'Pickup'], ['HOME-6', 'booked', 'planned', 'Dispatched', facts(3)]];
for (const [ref, was, stage, reads, f] of HOME) { if (was) row(ref, was); live(ref, stage, { pickup_date: cst(0), delivery_date: cst(1), ...(f ? { facts: { ...f, pickup: { date: cst(0), how: 'planned', said_at: ago(9), source: 'efg' }, delivery: { date: cst(1), how: 'planned', said_at: ago(9), source: 'efg' } } } : {}) }); want[ref] = reads; }
row('ALONE-1', 'booked'); own[own.length - 1].pickup_date = cst(0); want['ALONE-1'] = 'Open';      // today, and only on our own list
row('FACT-1', 'booked'); row('FACT-2', 'booked');      // dated facts say Open or Covered: they win over our own list and over the office's one word
const VAGUE = new Set(Object.keys(want).filter(k => { const f = feed.find(x => x.ref === k); return want[k] === UP || (f && f.stage === 'planned' && !f.facts); }));      // the loads of which the office said only "planned"
const outside = []; let mute = false, noPapers = false;
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'a'.repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
  if (u.pathname === '/rest/v1/companies') return json([{ id: '11111111-1111-4111-8111-111111111111', name: 'Alpha Steel (made up)' }]);
  if (u.pathname === '/rest/v1/loads') { const id = (/eq\.(.*)/.exec(u.searchParams.get('id') || u.searchParams.get('ref') || '') || [])[1]; return json(own.filter(r => !id || r.id === id || r.ref === id)); }
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = q.postData() ? JSON.parse(q.postData()) : {}; if (mute) return json({ error: 'down' }, 500); if (b.do === 'papers') return noPapers ? json({ error: 'down' }, 500) : json({ papers: [] });
    if (b.do === 'load') { const x = feed.find(f => f.ref === b.load); return x && x.facts ? json({ load: { ref: x.ref, number: null, ...x.facts, history: x.facts.steps.filter(s => s.done).map(s => ({ at: s.at, key: s.key, source: s.source, noted: false })), asks: [] } }) : json({ error: 'unavailable' }, 403); }
    return b.do ? json({ error: 'unavailable' }, 403) : json({ loads: feed });
  }
  if (/\/rpc\/site_request$/.test(q.url()) && q.postData() === '{"p":{"ask":"open"}}') return route.abort();      // the quote form asks if a file can be sent. It says nothing about anyone
  outside.push(q.url() + ' ' + q.postData()); return route.abort();
}

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], shots = process.env.SHOTS;
  const start = async (page, opt = {}) => { const c = await browser.newContext({ viewport: { width: 1366, height: 900 }, ...opt }); await c.addInitScript(() => { try { if (!/sample/.test(location.pathname)) sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} });  await c.route(u => !u.href.startsWith(base), office); const p = await c.newPage(); p.on('pageerror', e => noise.push(String(e))); await p.goto(base + '/' + page); return p; };
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); };
  const rows = p => p.evaluate(() => { const more = document.querySelector('#ap-more'); if (more) more.click(); return Object.fromEntries([...document.querySelectorAll('#pt-list a')].map(a => [a.querySelector('.pt-lid').textContent, a.querySelector('.pt-chip').textContent])); });
  const words = p => p.evaluate(() => document.querySelector('#pt-view').textContent);
  // the stages of the page: name and state, in order
  const steps = p => p.evaluate(() => [...document.querySelectorAll('.pt-steps > li')].map(x => x.querySelector('.pt-sn b').textContent.replace('Delivery', 'Delivered') + ':' + x.getAttribute('data-state')));
  const lit = (i, end) => SIX.map((s, k) => s + ':' + (k < i || (k === i && end) ? 'done' : k === i ? 'now' : 'later'));
  const unsure = i => SIX.map((s, k) => s + ':' + (k < i || (i < 0 && k === 0) ? 'done' : k === i ? 'now' : k < 4 ? 'unsure' : 'later'));

  const blind = i => SIX.map((s, k) => s + ':' + (k <= Math.max(i, 0) ? 'done' : 'unsure'));      // our own list alone: what was reached, and nothing after it

  let p = await start('portal.html'); await signIn(p);
  const got = await rows(p); for (const k in want) ok(got[k] === want[k], 'list, ' + k + ' reads ' + want[k] + ', got ' + got[k]);
  ok(!await p.locator('#pt-list i i, #pt-list .pt-chip i').count(), 'an unknown word is only text');
  ok(!OLD.test(await words(p)), 'no older name on the list: ' + (OLD.exec(await words(p)) || [''])[0]);
  // a load of our own list that the office did not send: Home says so on its row, and never that it is on its way
  const line = (p, ref) => p.evaluate(r => { const a = [...document.querySelectorAll('#pt-list .pt-load')].find(x => x.querySelector('.pt-lid').textContent === r); return a ? [...a.querySelectorAll('.c-now .pt-meta')].map(x => x.textContent).join('|') : null; }, ref), OLDER = 'We do not have the latest on this one';
  same([await line(p, 'OWN-3'), await line(p, 'ALONE-1'), await line(p, 'HOME-5')], [OLDER, OLDER + '|Pickup is today in Erie, PA', 'Pickup is today in Gary, IN'], 'the list, what the office did not send');
  if (shots) await p.screenshot({ path: path.join(shots, 'stages-home.png'), fullPage: true });
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li');
  // filters: All, the six in order, then only what is there and is none of the six
  const f = await p.evaluate(() => [...document.querySelectorAll('#pt-f option')].map(b => b.textContent)); same(f.slice(0, 7), ['All loads', ...SIX], 'the filters'); same(f.slice(7).sort(), [...new Set(Object.values(want))].filter(x => !SIX.includes(x)).sort(), 'the other filters');
  for (const s of f.slice(1)) { await p.selectOption('#pt-f', { label: s }); same(Object.keys(await rows(p)).sort(), Object.keys(want).filter(k => want[k] === s).sort(), 'filter ' + s); ok((await p.innerText('#pt-count')).endsWith('with status ' + s), 'the count says ' + s); }
  await p.selectOption('#pt-f', 'all'); await p.fill('#pt-q', 'dispatched'); same(Object.keys(await rows(p)).sort(), Object.keys(want).filter(k => want[k] === 'Dispatched').sort(), 'the search finds a stage'); await p.fill('#pt-q', '');
  // the search and the filters tell the two apart, and a filter on one of the first four says that others may be in it
  await p.fill('#pt-q', 'not picked up'); same(Object.keys(await rows(p)).sort(), Object.keys(want).filter(k => want[k] === UP).sort(), 'the search finds Not picked up yet'); await p.fill('#pt-q', 'Open'); same(Object.keys(await rows(p)).sort(), Object.keys(want).filter(k => want[k] === 'Open').sort(), 'a search for Open finds no load that is only not picked up yet'); await p.fill('#pt-q', '');
  const ups = Object.values(want).filter(x => x === UP).length;
  for (const s of f) { await p.selectOption('#pt-f', { label: s }); const t = await p.locator('#ap-hid').isVisible() ? await p.innerText('#ap-hid') : ''; ok(['Open', 'Covered', 'Dispatched', 'Pickup'].includes(s) ? t.startsWith(ups + ' loads are not picked up yet.') : !t, 'the note under the filter ' + s + ': ' + t); }
  await p.selectOption('#pt-f', 'all');
  // one load
  const go = async h => { await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector('#pt-view[data-view=load] .pt-lh'); };
  for (const k in want) {
    const mine = own.find(r => r.ref === k), i = SIX.indexOf(want[k]); await go('#/load/' + (mine ? mine.id : 'live:' + k));
    ok(await p.locator('.pt-lh .pt-chip').textContent() === want[k], 'page, ' + k + ' reads ' + want[k]); const s = await steps(p);
    const alone = !feed.some(f => f.ref === k);      // our own list only: the office answered, and did not send this one
    ok(await p.locator('#pt-behind').count() === (alone ? 1 : 0), k + ': the page says that it may be behind only when it is our own list alone');
    if (want[k] === 'Cancelled') ok(!s.length || s[s.length - 1] === 'Cancelled:off' && !s.some(x => /:(now|later)$/.test(x)) && /cancelled/.test(await words(p)), k + ': cancelled ends the timeline, with only what was done before it'); else same(s, alone && (i >= 0 || want[k] === UP) ? blind(i) : VAGUE.has(k) ? unsure(i) : k === 'FACT-6' ? lit(5, false) : lit(i < 0 ? -1 : i, i === 5), 'stages of ' + k);      // FACT-6 stands at the delivery
    if (alone && i >= 0) { const t = await words(p); ok(!/current stage|not yet/i.test(t.replace(/Not known here yet|not known here yet/g, '')), k + ': no current stage and no "not yet" from our own list alone'); }
    if (VAGUE.has(k) && !alone) {
      const t = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pt-steps > li')].map(x => [x.querySelector('.pt-sn b').textContent, x.querySelector('.pt-when').textContent + '|' + x.querySelector('.pt-sr').textContent.trim()])));
      if (i < 0) { same(t, { Open: 'Done|(done)', Covered: 'Not known here yet|(not known here yet)', Dispatched: 'Not known here yet|(not known here yet)', Pickup: 'Not known here yet|(not known here yet)', Loaded: 'Not yet|(not yet)', Delivered: 'Not yet|(not yet)' }, 'the words of ' + k); ok(!/current stage/.test(await words(p)), k + ': no stage is called the current one'); }
      else ok(SIX.slice(0, 4).every(x => !/not yet/i.test(t[x])), k + ': nothing up to Pickup is called not yet: ' + JSON.stringify(t));
    }
    ok(!OLD.test(await words(p)), 'no older name on ' + k + ': ' + (OLD.exec(await words(p)) || [''])[0]);
    if (i < 0) ok(!/\bbooked\b|is loaded|is covered/i.test((await words(p)).replace('Nothing is booked by this.', '')), k + ': nothing is claimed for a word nobody knows');
  }
  // a delivered load without dated facts: thank you, the POD or a plain word about it, and the next request, filled
  const idOf = ref => own.find(r => r.ref === ref).id; await go('#/load/' + idOf('BOTH-4')); await p.waitForFunction(() => /We will add the POD as soon as we have it/.test((document.querySelector('.lp-thx') || {}).textContent)); ok(await p.locator('#lp-repeat').count() === 1, 'delivered, no POD yet: said, with one button');
  await p.click('#lp-repeat'); await p.click('#lp-next'); await p.waitForSelector('#pt-qf'); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN' && await p.inputValue('[name=delivery_city]') === 'Tulsa, OK' && await p.inputValue('[name=trailer]') === 'Flatbed' && await p.inputValue('[name=pickup_date]') === '' && /Same as load BOTH-4/.test(await p.innerText('.pt-carried')), 'the request is filled from the load, without a date'); await p.click('.pt-carried a'); await p.waitForSelector('.lp-thx'); ok(true);
  const alone_ = own.find(r => r.status === 'delivered' && !feed.some(f => f.ref === r.ref)); for (const id of [alone_.id, idOf('BOTH-4'), 'live:FACT-7']) {      // the words follow the papers request alone, whoever knows the load
    for (const down of [false, true]) { noPapers = down; await go('#/load/' + id); await p.waitForFunction(() => !/Looking for/.test(document.querySelector('.lp-thx').textContent)); const t = await p.innerText('.lp-thx'); ok(/could not get the paperwork/.test(t) === down && /We will add the POD/.test(t) === !down, id + ', papers ' + (down ? 'not answered' : 'answered with none') + ': ' + t.replace(/\n+/g, ' | ')); }
    noPapers = false;
  }
  await go('#/load/live:FACT-6'); ok(/Truck is there since .*From EFG/.test(await p.textContent('.pt-steps li[data-key=delivered]')) && !/At the delivery/i.test(await p.textContent('.pt-steps li[data-key=picked_up]')), 'arriving at the delivery is told at the delivery, with its time');
  // the heavy haul page in the real portal: from the load, from the list and from "Needs you"
  await go('#/load/live:HEAVY-1'); await p.click('.hv-in a'); await p.waitForSelector('.hv-map svg'); let hv = await p.innerText('#pt-view'); ok(/1 of 2 in hand/.test(hv) && /Oklahoma/.test(hv) && /Jan 4 to Jan 8/.test(hv) && /12,000 lb/.test(hv) && /A drawing <b>/.test(hv) && !/Loaded, with the truck/.test(hv), 'heavy haul, only what the office sent: ' + hv); hv = await p.locator('.hv-pr').allTextContents(); ok(/Load HEAVY-1/.test(hv[0]) && !/sample/i.test(hv.join(' ')) && /<span>[^<]+<\/span>/.test(await p.locator('.hv-id').innerHTML()), 'the paper of a real load names it and the customer, and never says sample: ' + hv);
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); await p.waitForFunction(() => /HEAVY-1/.test((document.querySelector('.ap-ql') || {}).textContent)); ok(await p.evaluate(() => !document.querySelector('[data-v=heavy]').parentNode.hidden), 'Heavy haul is in the menu under the name');
  await p.evaluate(() => { location.hash = '#/heavy'; }); await p.waitForSelector('.hv-l li'); ok(await p.locator('.hv-l li').count() === 1, 'the list of heavy loads has the one');
  await p.evaluate(() => { location.hash = '#/load/live:FACT-2/heavy'; }); await p.waitForSelector('#pt-view[data-view=load] .pt-lh'); ok(!await p.locator('.hv-map').count(), 'an ordinary load has no heavy haul page');
  await go('#/load/live:FACT-8'); ok(/Signed POD/i.test(await p.textContent('.pt-steps li[data-key=delivered]')), 'the signed POD is told under Delivered');
  await p.context().close();

  // the office is silent: a load opened from a saved link says so, with Try again, and never calls Open the current stage
  mute = true; p = await start('portal.html'); await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])');
  const booked = own.find(r => r.ref === 'BOTH-1'); await p.evaluate(x => { location.hash = x; }, '#/load/' + booked.id); await p.waitForSelector('#pt-behind');
  ok(/may be behind\. Try again/.test(await p.innerText('#pt-behind')) && await p.isVisible('#pt-behind button'), 'silent: the page says it may be behind, with Try again'); same(await steps(p), blind(0), 'silent: the stages');
  same(await p.$$eval('.pt-steps .pt-when', a => a.map(x => x.textContent)), ['Done', ...Array(5).fill('Not known here yet')], 'silent: the words'); if (shots) await p.screenshot({ path: path.join(shots, 'stages-behind.png'), fullPage: true });
  await p.evaluate(() => { location.hash = '#/load/live:FEED-2'; }); await p.waitForSelector('#pt-retry'); ok(!/can.t find|link may be old/i.test(await words(p)), 'silent: a load that only the office knows is not said to be missing');
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list .pt-load'); await rows(p); ok(!/On its way|At the pickup/.test(await words(p)) && await line(p, 'OWN-3') === OLDER, 'silent: the list does not say that a load is on its way: ' + await line(p, 'OWN-3'));
  await p.evaluate(x => { location.hash = x; }, '#/load/' + booked.id); await p.waitForSelector('#pt-behind'); mute = false; await p.click('#pt-behind button'); await p.waitForFunction(() => document.querySelector('.pt-lh .pt-chip') && document.querySelector('.pt-lh .pt-chip').textContent === 'Loaded'); ok(!await p.$('#pt-behind'), 'Try again brings the stage from the office');
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list li'); await rows(p); same((await p.$$eval('#pt-list .pt-load', a => a.filter(x => /do not have the latest/.test(x.textContent)).map(x => x.querySelector('.pt-lid').textContent))).sort(), own.filter(r => !feed.some(f => f.ref === r.ref) && !/^(quote|delivered|cancelled)$/.test(r.status)).map(r => r.ref).sort(), 'the list marks each open load that the office did not send');
  await p.context().close();

  p = await start('portal-sample.html#/loads'); await p.waitForSelector('#pt-list li'); const sample = await rows(p); ok(Object.values(sample).every(x => SIX.includes(x)), 'the sample list: ' + JSON.stringify(sample)); ok(!OLD.test(await words(p)), 'no older name on the sample list');
  for (const k in sample) { await p.evaluate(h => { location.hash = h; }, '#/load/' + k); await p.waitForFunction(x => document.title.includes(x), k); same((await steps(p)).map(x => x.split(':')[0]), k === 'SAMPLE-5' ? ['Open', 'Covered', 'Dispatched', 'Pickup, Milwaukee, WI', 'Pickup, Joliet, IL', 'Loaded', 'Delivered, Indianapolis, IN', 'Delivered, Louisville, KY', 'Delivered'] : k === 'SAMPLE-7' ? ['Open', 'Covered', 'Dispatched', 'Pickup, Gary, IN', 'Pickup, Lafayette, IN', 'Loaded', 'Delivered, Louisville, KY', 'Delivered, Knoxville, TN', 'Delivered, Asheville, NC', 'Delivered, Charlotte, NC', 'Delivered'] : SIX, 'sample stages ' + k); ok(!OLD.test(await words(p)), 'no older name on ' + k); }
  await p.context().close();

  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    p = await start('portal.html', { viewport: { width: w, height: 900 }, colorScheme: w === 768 ? 'dark' : 'light', reducedMotion: w === 390 ? 'reduce' : 'no-preference' }); await signIn(p);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways scroll on the list'); if (shots) await p.screenshot({ path: path.join(shots, 'stages-list-' + w + '.png') });
    for (const v of [w, ...(w === 768 ? [700, 1000, 1100] : [])]) { await p.setViewportSize({ width: v, height: 900 }); const hit = await p.evaluate(() => [...document.querySelectorAll('#pt-list .pt-load')].filter(a => { const c = a.querySelector('.pt-chip').getBoundingClientRect(); return [...a.querySelectorAll('.pt-lid, .c-day, .pt-route')].some(x => { const b = x.getBoundingClientRect(); return b.width && c.left < b.right && b.left < c.right && c.top < b.bottom && b.top < c.bottom; }); }).map(a => a.querySelector('.pt-chip').textContent)); ok(!hit.length, v + ': no stage runs into the words beside it: ' + hit.slice(0, 3)); }
    await p.setViewportSize({ width: w, height: 900 });
    for (const k of ['FACT-6', 'FEED-0', 'FEED-8']) { await p.evaluate(h => { location.hash = h; }, '#/load/live:' + k); await p.waitForFunction(x => document.querySelector('.pt-lh .pt-lid') && document.querySelector('.pt-lh .pt-lid').textContent === x, k); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways scroll on ' + k); if (shots) await p.screenshot({ path: path.join(shots, 'stages-' + k + '-' + w + '.png'), fullPage: true }); }
    await p.context().close();
  }
  ok(!outside.length, 'nothing else was asked for: ' + outside.join(' ').slice(0, 300)); ok(!noise.length, 'no error: ' + noise.join(' | ').slice(0, 600));
  await browser.close(); server.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
