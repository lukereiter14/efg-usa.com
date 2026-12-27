// Market in the portal: the file of updates, and the screen in the customer portal and the sample.  node tools/test-portal-market.js [data]   (needs Playwright and Chromium; "data" checks the file only)
// Run it after every change to assets/market-updates.json. Everything outside this folder is caught and answered here with a made-up company. No real portal or person is touched.
// SHOTS=folder saves pictures as it goes.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), M = require('../assets/portal-market.js'), shots = process.env.SHOTS;
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), copy = o => JSON.parse(JSON.stringify(o));
const F = JSON.parse(read('assets/market-updates.json')), X = JSON.parse(read('tools/market-update-example.json')), NOTE = JSON.parse(read('assets/market-note.json'));

// ================================================================ the file
const isDay = s => !!M.dayName(s);
for (const [name, f] of [['market-updates.json', F], ['the example', X]]) {
  ok(Array.isArray(f.updates) && (f.next === '' || isDay(f.next)), name + ': next is a day or empty, updates is a list');
  f.updates.forEach((u, i) => { same(M.faults(u), [], name + ' ' + u.date); if (i) ok(f.updates[i - 1].date > u.date, name + ': newest first, one for each day'); });
}
ok(!/Test example|example\.com|_example/.test(JSON.stringify(F.updates)), 'no test example on the site');
ok(!/market-update-example/.test(['portal.html', 'portal-sample.html', 'portal-tool-market-data.html', 'assets/portal-market.js', 'assets/portal-market-data.js'].map(read).join('')), 'the site never loads the example');
// the same words that tools/test-market-note.js refuses
for (const t of ['Around $3.', 'Up 5%.', 'Around 3 dollars.', 'One dollar more.', 'Up 5 percent.', 'Ten cents more.', 'About three per mile.', 'About three a mile.', 'About 3/mi.', '3.25/mile', '3 / mile', '3/loaded mile', 'per-mile rates rose to 3.10', 'USD 3.10', 'USD3', 'up 5 pct', 'up 5pct', 'up 5percent', 'a percentage point', 'up 5 per cent', 'Around 3.25 a loaded mile', 'three a loaded mile', 'three per\u00a0loaded mile', 'three per\u2011mile', '3 per mi', 'rates hit 3.12', 'only .50 more', '\u20ac3', '\u00a33', '5\u00a2', '\uff043', '5\uff05', 'up 12 basis points', 'up one basis point', 'up 12 bps', 'up 12bps', 'up 12 points', '2,500 all in', '2500 all-in', '2500 a load', '3,25', '40 bucks', '1.2k', '3k', '3 K', 'Ask your broker.', 'Our partner says so.', 'From the desk.', 'The founder says so.', 'Tight \u2014 again.', 'On the lanes we run.'])
  for (const put of [u => { u.text = t; }, u => { u.changed = t; }, u => { u.suggest[0].why = t; }, u => { u.regions[1].text = t; }, u => { u.trailers[0].text = t; }, u => { u.sources.one.name = t; }]) { const u = copy(X.updates[0]); put(u); ok(M.faults(u).length, 'refused: ' + t); }
// and what must pass: dates, plain whole numbers, road names, words that only look alike
for (const t of ['The week ending December 18, 2026.', 'Dec 21, 2026', 'Dec 21,2026', '2026-12-28', '12/28/2026', 'Dec 12-18', 'It was 3 weeks. Then 4 more in 2026.', 'All 10 of the regions, 7 of them up.', 'I-75 and US 31 are open.', 'A 53 foot trailer, 48000 pounds.', 'About 500 miles, a few miles more.', 'More loads per truck than last year.', 'In recent weeks the center of it moved.', 'Milestones a million times over.', 'Week 51, 2 days late.', 'A key point. 5 kinds of freight.'])
  { const u = copy(X.updates[0]); u.text = t; u.sources.one.when = 'Dec 21, 2026'; same(M.faults(u), [], 'passes: ' + t); }
{ const u = copy(X.updates[0]); u.sources.one.name = 3.25; ok(M.faults(u).length, 'refused: a number that is not text'); }
// the part of the market note that the portal draws keeps to the same list
(function walk(v) { if (typeof v === 'string') ok(!M.price(v), 'market-note.json reads as a price: ' + v); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k !== 'url' && k !== 'months') walk(v[k]); }); })([NOTE.season, NOTE.todo, NOTE.sources]);
for (const [what, put] of Object.entries({ 'a word that is no direction': u => { u.word = 'crazy'; }, 'a region direction': u => { u.regions[0].dir = 'hot'; }, 'an unknown region': u => { u.regions[0].region = 'texas'; }, 'an unknown trailer': u => { u.trailers[0].trailer = 'van'; }, 'a region twice': u => { u.regions.push(u.regions[0]); }, 'no source': u => { delete u.src; }, 'a region with no source': u => { u.regions[0].src = []; }, 'an http link': u => { u.sources.one.url = 'http://example.com'; }, 'a script link': u => { u.sources.one.url = 'javascript:alert(1)'; }, 'a source with no date': u => { u.sources.one.when = 'last week'; }, 'no such day': u => { u.date = '2026-02-30'; }, 'no text': u => { u.text = ' '; }, 'a list that is no list': u => { u.regions = 'x'; }, 'a gap in a list': u => { u.trailers = [null]; } })) { const u = copy(X.updates[0]); put(u); ok(M.faults(u).length, 'refused: ' + what); }
// what shows on which day
const on = (d, f = X) => { const r = M.ready(f, d); return [r.list.map(u => u.date), r.next]; };
same(on('2026-12-27', { next: '2026-12-28', updates: [] }), [[], '2026-12-28'], 'the day before'); same(on('2026-12-28', { next: '2026-12-28', updates: [] })[1], '2026-12-28', 'on the day'); same(on('2026-12-29', { next: '2026-12-28', updates: [] }), [[], ''], 'the day after');
same(on('2027-01-03'), [['2026-12-28'], '2027-01-11'], 'an update waits for its day'); same(on('2027-01-04')[0], ['2027-01-04', '2026-12-28'], 'and then stands first'); same(M.ready({ nothing: 1 }, '2027-01-04'), null, 'a file of another shape is no file');
same(on('2026-12-28', { next: '2026-12-28', updates: [X.updates[1]] }), [['2026-12-28'], ''], 'the planned day goes once its update is there');
// states and trailers
const all = M.REGIONS.flatMap(r => r[2].split(' ')); ok(all.length === 49 && new Set(all).size === 49, 'each of the lower 48 and DC is in one region');
same(['Flatbed', '48ft flat bed', 'Step deck', 'Drop Deck', 'RGN', 'Lowboy', 'Double drop', 'Stretch', 'Heavy haul', 'Conestoga', 'Step deck conestoga', 'Hotshot', 'Hot shot', 'Not sure', '', null].map(M.trailerOf), ['flatbed', 'flatbed', 'step-deck', 'step-deck', 'rgn', 'rgn', 'rgn', 'rgn', 'rgn', 'conestoga', 'conestoga', 'hotshot', 'hotshot', '', '', ''], 'trailers');
same(['MI', 'tx', 'ON', 'AK', '', null].map(M.regionOf), ['great-lakes', 'south-central', '', '', '', ''], 'states');
same(M.freight([{ status: 'loaded', origin: { state: 'IN' }, dest: { state: 'OK' }, equipment: 'Flatbed' }, { status: 'cancelled', origin: { state: 'CA' }, dest: { state: 'CA' }, equipment: 'RGN' }], [{ pickup: 'Gary, IN', delivery: 'Erie, PA 16501', trailer: 'Flatbed', stands: 'open' }, { pickup: 'Reno, NV', delivery: 'Reno, NV', trailer: 'RGN', stands: 'won', load: 'x' }]),
  { regions: [{ key: 'great-lakes', from: 2, to: 0 }, { key: 'south-central', from: 0, to: 1 }, { key: 'northeast', from: 0, to: 1 }], trailers: [{ key: 'flatbed', n: 2 }] }, 'loads and quotes counted, cancelled ones and quotes that became a load left out');
for (let m = 1; m <= 12; m++) { const r = M.turned(NOTE.season.rows, m); ok(r[0].months.includes(m) && r.length === NOTE.season.rows.length, 'month ' + m + ' has its part of the season first'); }

// ================================================================ the pages
(async () => {
  if (process.argv[2] === 'data') return end();
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not here: only the data was checked.'); return end(); }
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r)); if (shots) fs.mkdirSync(shots, { recursive: true });
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), outside = [];
  const CO = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Example Steel (made up)' }, { id: '22222222-2222-4222-8222-222222222222', name: 'Example Rail (made up)' }];
  const load = (ref, a, b, eq) => ({ ref, number: ref, stage: 'planned', origin: { city: a[0], state: a[1] }, destination: { city: b[0], state: b[1] }, equipment: eq, pickup_date: '2027-01-20', delivery_date: '2027-01-21', last: null, expected_at: null });
  const LOADS = [load('T-1', ['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed'), load('T-2', ['Lima', 'OH'], ['Atlanta', 'GA'], 'Step deck'), load('T-3', ['Detroit', 'MI'], ['Reno', 'NV'], 'Flatbed')];
  /* o: today, file (the updates; null: missing), note null: missing, loads, down, cos, w, hash */
  async function open(kind, o = {}) {
    const c = await browser.newContext({ viewport: { width: o.w || 1440, height: (o.w || 1440) < 700 ? 852 : 900 }, reducedMotion: 'reduce', deviceScaleFactor: (o.w || 1440) < 700 ? 2 : 1, colorScheme: o.dark ? 'dark' : 'light' }), p = await c.newPage(); p.where = kind + ' ' + (o.w || 1440);
    p.on('pageerror', e => ok(false, p.where + ' script error: ' + e.message)); p.on('console', m => { if (/Content Security Policy|Refused/i.test(m.text())) ok(false, p.where + ' content policy: ' + m.text()); });
    await c.route(u => !u.href.startsWith(base), async r => {
      const q = r.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = b => r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (kind === 'sample') { outside.push(q.url()); return r.abort(); }
      if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 9e8, expires_at: 2e9, user: { id: (o.who || 'a').repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { pw_set: true }, app_metadata: {} } });
      if (u.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, headers: h });
      if (u.pathname === '/rest/v1/companies') return json(o.cos || [CO[0]]);
      if (u.pathname === '/rest/v1/loads') return o.down ? r.abort() : json([]);
      if (u.pathname === '/functions/v1/portal-loads') { if (o.down) return r.abort(); const b = q.postData() ? JSON.parse(q.postData()) : {}; return json(b.do === 'quotes' ? { on: !!o.quotes, quotes: o.quotes || [] } : b.do === 'papers' ? { papers: [] } : { loads: o.loads || [] }); }
      return r.abort();
    });
    await c.route('**/market-updates.json', r => o.file === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.file || { next: '2026-12-28', updates: [] } }));
    if (o.note !== undefined) await c.route('**/market-note.json', r => o.note === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.note }));
    await p.clock.setFixedTime(new Date((o.today || '2026-12-27') + 'T12:00:00-06:00'));
    p.o = o; await p.goto(base + (kind === 'sample' ? '/portal-sample.html' : '/portal.html') + '#/market'); if (kind === 'real') await signIn(p); await ready(p);
    return p;
  }
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); if (!/market/.test(p.url())) await p.evaluate(() => { location.hash = '#/market'; }); };
  const ready = p => p.waitForFunction(() => document.querySelector('#mk') && !document.querySelector('#mk .ap-wait') && !/Looking at your/.test(document.querySelector('#mk').textContent));
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), done = p => p.context().close();
  const snap = async (p, name) => { if (shots) { await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(shots, p.where.replace(' ', '-') + '-' + name + '.png'), fullPage: true }); } };
  const heads = p => p.$$eval('#mk .ap-p>h3', a => a.map(e => e.textContent));
  const kinds = (process.env.KIND || 'real,sample').split(',');

  for (const k of kinds) {
    // ---- today: no update
    for (const w of [1440, 768, 600, 393, 360]) {
      const p = await open(k, { w, loads: LOADS }); await snap(p, 'none');
      ok(await wide(p) <= 0, p.where + ': sideways ' + await wide(p));
      same(await heads(p), ['First update: Monday, December 28', 'For your freight', 'What we suggest to shippers', 'What the season does next', 'Sources'], p.where + ': complete without an update');
      ok(await p.$eval('.ap-nav', e => e.scrollWidth <= e.clientWidth) && await p.isVisible('.ap-nav a[data-v=market]') && await p.getAttribute('.ap-nav a[data-v=market]', 'aria-current') === 'page', p.where + ': the menu holds, Market is in it');
      ok(await p.$$eval('.ap-nav a', a => a.filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.width >= 40; })), p.where + ': a menu entry is large enough to tap');
      if (w === 393) for (const h of ['#/market/2026-12-01', '#/news']) { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); ok(await wide(p) <= 0, p.where + ' ' + h + ': sideways'); }
      await done(p);
    }
    let p = await open(k, { loads: LOADS });
    same(await p.$$eval('.ap-nav a', a => a.map(e => e.textContent)), ['Home', 'Loads', 'Quotes', 'Market', 'Tools', 'Account', 'What\u2019s new'], k + ': the menu'); ok(await p.title() === (k === 'sample' ? 'Sample: ' : '') + 'Market | EFG Portal', k + ': the tab');
    ok(await p.evaluate(() => document.activeElement.textContent) === 'Market', k + ': the focus is on the heading'); ok(/Late December to mid-January/.test(await text(p, '#mk-season li')) && /this time of year/i.test(await text(p, '#mk-season li')), k + ': the season it is comes first'); ok(/Usual for this time of year/.test(await text(p, '#mk-season li')) && /Our advice as of Wednesday, December 23/.test(await text(p, '#mk-do')) && !/tight market/.test(await text(p, '#mk-do')), k + ': dated advice beside the usual season, no contradiction');
    ok(/Great Lakes/.test(await text(p, '#mk-mine .row')) && !await p.$('.mk-pick') && !await p.$('#mk-mine .mk-dir'), k + ': their own freight, and no reading made up'); ok(await p.locator('#pt-view a[href="#/quotes"]').count() === 1, k + ': one quote button');
    ok(!/[$%]|per mile/.test(await text(p, '#pt-view')), k + ': nothing that reads as a price');
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': no line on Home without an update');
    await p.evaluate(() => { location.hash = '#/news'; }); await p.click('.ap-news~.ap-all a[href="#/market"]'); await ready(p); ok(await p.isVisible('#mk-first'), k + ': What\u2019s new leads to it');
    await p.click('#pt-view a[href="#/quotes"]'); await p.waitForSelector('#pt-qf'); ok(true, k + ': the button opens the form'); await done(p);
    // ---- the day itself, and the day after
    p = await open(k, { today: '2026-12-28', loads: LOADS }); ok(/December 28/.test((await heads(p))[0]), k + ': the plan stands on the day'); await done(p);
    p = await open(k, { today: '2026-12-29', loads: LOADS }); ok((await heads(p))[0] === 'No update is posted right now' && !/December 28|each Monday/.test(await text(p, '#pt-view')), k + ': a day that has passed is gone'); await snap(p, 'passed'); await done(p);
    p = await open(k, { today: '2027-03-20', loads: LOADS }); ok(!await p.$('#mk-do') && /Mid-February/.test(await text(p, '#mk-season li')), k + ': old holiday advice goes, the season turns'); await done(p);

    // ---- one update, several, an old one
    for (const w of [1440, 768, 393, 360]) { p = await open(k, { w, today: '2027-01-05', file: X, loads: LOADS }); await snap(p, 'example'); ok(await wide(p) <= 0, p.where + ' with updates: sideways ' + await wide(p)); await done(p); }
    p = await open(k, { today: '2027-01-05', file: { next: '2027-01-11', updates: [X.updates[0]] }, loads: LOADS });
    same(await heads(p), ['Update of Monday, January 4, 2027', 'For your freight', 'Region and trailer', 'What the season does next', 'Sources'], k + ': one update, no empty list of past ones'); ok(/Next update: Monday, January 11/.test(await text(p, '#mk-next')), k + ': the next one'); ok(!await p.$('.mk-old'), k + ': one day old is current'); ok(/Open deck market:\s*Tighter/.test(await text(p, '#mk-now .mk-word')), k + ': the big word says what it is about'); same(await p.$$eval('.mk-top>div', a => a.map(e => e.querySelectorAll('.mk-ref').length)), [2, 2], k + ': what changed shows its sources too');
    ok(await p.$$eval('.mk-dir', a => a.every(e => e.querySelector('svg path').getAttribute('d') && e.textContent.trim())), k + ': each direction has a word and a shape'); ok(/Great Lakes[\s\S]*Tighter/.test(await text(p, '#mk-mine li')), k + ': the reading for a matched region'); ok(/No reading in this update/.test(await text(p, '#mk-mine')), k + ': a region with no reading says so');
    ok(await p.$$eval('.mk-ref,.mk-src a', a => a.length > 5 && a.every(e => /^https:/.test(e.href) && e.rel === 'noopener')) && /Jan 4, 2027/.test(await text(p, '#mk-src')), k + ': sources with dates and links');
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForSelector('.mk-line'); ok(/Market update, Monday, January 4\s*Open deck market:\s*Tighter/.test(await text(p, '.mk-line')), k + ': the line on Home'); await snap(p, 'home'); await p.click('.mk-line a'); await ready(p); ok(await p.isVisible('#mk-you') && /market\/2027-01-04/.test(p.url()), k + ': and it opens the update'); await done(p);
    p = await open(k, { today: '2027-01-05', file: X, loads: LOADS }); same(await p.$$eval('.mk-past a', a => a.map(e => e.textContent)), ['Monday, December 28, 2026'], k + ': the past ones'); await p.click('.mk-past a'); await p.waitForSelector('#mk .pt-back'); ok(/Shutdowns took freight/.test(await text(p, '#mk')) && /Loose/.test(await text(p, '#mk-now')) && /2026-12-28/.test(p.url()) && /Market, Monday, December 28/.test(await p.title()), k + ': an older one opens in full'); await snap(p, 'past');
    await p.evaluate(() => { location.hash = '#/market/2026-12-21'; }); await p.waitForFunction(() => /no update for that date/.test(document.querySelector('#pt-view').textContent)); await p.click('.pt-back'); await p.waitForSelector('#mk-you'); await done(p);
    p = await open(k, { today: '2027-01-12', file: X, loads: LOADS }); ok(/8 days old/.test(await text(p, '.mk-old')) && !/this week/.test(await text(p, '#mk-now')) && !await text(p, '#mk-next'), k + ': an old one says so'); await snap(p, 'old'); await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': and leaves Home'); await done(p);
    for (const t of ['Up 5 percent.', '3.25/mile']) { const bad = copy(X); bad.updates[0].text = t; p = await open(k, { today: '2027-01-05', file: bad, loads: LOADS }); ok(/December 28/.test((await heads(p))[0]) && !/percent|3\.25/.test(await text(p, '#pt-view')), k + ': an update with a price-like word is not shown'); await done(p); }
    const long = copy(X); long.updates[0].text = long.updates[0].changed = long.updates[0].regions[0].text = long.updates[0].suggest[0].do = long.updates[0].sources.one.name = 'w'.repeat(200); p = await open(k, { w: 360, today: '2027-01-05', file: long, loads: LOADS }); ok(await wide(p) <= 0, k + ': a word without end does not push the page: ' + await wide(p)); await done(p);
    const evil = copy(X); evil.updates[0].text = '<img src=x onerror=alert(1)>'; p = await open(k, { today: '2027-01-05', file: evil, loads: LOADS }); ok(!await p.$('#mk img') && /<img/.test(await text(p, '.mk-say')), k + ': text is only text'); await done(p);

    // ---- files that do not come
    p = await open(k, { file: null, loads: LOADS }); ok(/can\u2019t show the market update right now/.test(await text(p, '#mk')) && await p.isVisible('#mk-season') && !/First update|No update is posted/.test(await text(p, '#mk')), k + ': a missing file says so and the rest stays'); await snap(p, 'missing');
    await p.context().unroute('**/market-updates.json'); await p.context().route('**/market-updates.json', r => r.fulfill({ json: { next: '2026-12-28', updates: [] } })); await p.click('#mk-again'); await p.waitForSelector('#mk-first'); ok(true, k + ': Try again works'); await done(p);
    p = await open(k, { note: null, loads: LOADS }); ok(/can\u2019t show the season/.test(await text(p, '#mk-season')) && await p.isVisible('#mk-first'), k + ': without the note the update part stays'); await done(p);
    const hole = copy(NOTE); hole.season.rows[0] = null; p = await open(k, { note: hole, loads: LOADS }); ok(/can\u2019t show the season/.test(await text(p, '#mk-season')) && await p.isVisible('#mk-first'), k + ': a broken season row costs the season only'); await done(p);
    const gap = copy(NOTE); gap.todo.items[0] = null; p = await open(k, { note: gap, loads: LOADS }); ok(await p.isVisible('#mk-down') && await p.isVisible('#mk-again') && !/Getting the market/.test(await text(p, '#mk')), k + ': any other broken part is said plainly'); await done(p);

    // ---- keyboard
    p = await open(k, { today: '2027-01-05', file: X, loads: LOADS }); await p.focus('.ap-nav a[data-v=home]'); await p.keyboard.press('Enter'); await p.waitForSelector('#ap-needs, .ap-note'); await p.focus('.ap-nav a[data-v=market]'); await p.keyboard.press('Enter'); await ready(p);
    const seen = []; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('#pt-view')) return ''; if (e.localName === 'summary' && !e.parentNode.open) e.dataset.now = 1; return e.localName + (parseFloat(getComputedStyle(e).outlineWidth) >= 2 ? '' : ' NO RING'); }); if (!s) break; seen.push(s); if (s === 'summary') { await p.keyboard.press('Enter'); ok(await p.$eval('.mk-more', e => e.open), k + ': Enter opens the rest of the year'); } }
    ok(seen.length > 6 && seen.includes('summary') && !seen.some(s => /NO RING/.test(s)), k + ': every stop can be reached and seen: ' + seen.join()); await done(p);
  }

  // ---- no loads: a pick, kept on the device for one person and one company, gone at sign out
  if (kinds.includes('real')) {
    let p = await open('real', { cos: CO, today: '2027-01-05', file: X });
    const kept = () => p.evaluate(() => Object.keys(localStorage).filter(k => /efg-mk/.test(k)).map(k => localStorage.getItem(k)));
    ok(await p.isVisible('.mk-pick') && !await p.$('.mk-mine') && !(await kept()).length, 'no loads: nothing is guessed'); ok(await p.$$eval('.mk-pick select', a => a.every(e => e.labels.length === 1)), 'each box has a label');
    await p.focus('#mk-from'); await p.keyboard.type('Great'); await p.selectOption('#mk-from', 'great-lakes'); await p.selectOption('#mk-trailer', 'step-deck'); await p.waitForSelector('.mk-mine'); ok(/Great Lakes[\s\S]*Tighter[\s\S]*Step deck[\s\S]*Flat/.test(await text(p, '#mk-got')), 'the pick shows its readings'); await snap(p, 'pick');
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(200); await p.evaluate(() => { location.hash = '#/market'; }); await ready(p); ok(await p.inputValue('#mk-from') === 'great-lakes', 'the pick is remembered');
    await p.selectOption('#pt-co', CO[1].id); await ready(p); ok(await p.inputValue('#mk-from') === '', 'the other company has its own'); await p.selectOption('#pt-co', CO[0].id); await ready(p); ok(await p.inputValue('#mk-from') === 'great-lakes', 'and the first one keeps its own');
    await p.evaluate(() => localStorage.setItem('efg-mk-pick:somebody:x', '{"from":"plains"}')); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-email', { state: 'visible' }); same(await kept(), [], 'signed out: gone'); await done(p);
    p = await open('real', { w: 393 }); await snap(p, 'pick-none'); await p.selectOption('#mk-to', 'southeast'); ok(await wide(p) <= 0 && /show here/.test(await text(p, '#mk-got')) && !await p.$('#mk-got .mk-dir'), 'a pick with no update makes nothing up'); await done(p);
    p = await open('real', { down: true }); ok(/can\u2019t read your loads right now/.test(await text(p, '#mk-mine')), 'the office does not answer: said plainly'); await done(p);
    p = await open('real', { quotes: [{ quote: '1', pickup: 'Waco, TX', delivery: 'Erie, PA', trailer: 'RGN', stands: 'open' }] }); ok(/South Central, Northeast[\s\S]*RGN/.test(await text(p, '#mk-mine')), 'quotes alone are enough'); await done(p);
    p = await open('real', { w: 393, dark: true, today: '2027-01-05', file: X, loads: LOADS }); await snap(p, 'dark'); await done(p);
  }
  same(outside, [], 'the sample asks nobody outside'); await browser.close(); server.close(); end();
})().catch(e => { console.log(e); process.exit(1); });
function end() { console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0); }
