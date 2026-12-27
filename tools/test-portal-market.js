// Market in the portal: the file of updates, and the screen in the customer portal and the sample.  node tools/test-portal-market.js [data]   (needs Playwright and Chromium; "data" checks the file only)
// Run it after every change to assets/market-updates.json. Everything outside this folder is caught and answered here with a made-up company. No real portal or person is touched.
// SHOTS=folder saves pictures as it goes.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), M = require('../assets/portal-market.js'), shots = process.env.SHOTS;
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), copy = o => JSON.parse(JSON.stringify(o));
const F = JSON.parse(read('assets/market-updates.json')), X = JSON.parse(read('tools/market-update-example.json')), NOTE = JSON.parse(read('assets/market-note.json')), T = JSON.parse(read('assets/market-trend.json'));

// ================================================================ the file
const isDay = s => !!M.dayName(s);
for (const [name, f] of [['market-updates.json', F], ['the example', X]]) {
  ok(Array.isArray(f.updates) && (f.next === '' || isDay(f.next)), name + ': next is a day or empty, updates is a list');
  f.updates.forEach((u, i) => { same(M.faults(u), [], name + ' ' + u.date); if (f === F) M.long(u).forEach(w => console.log('TOO LONG FOR THE VIEW ' + u.date + ': ' + w)); if (i) ok(f.updates[i - 1].date > u.date, name + ': newest first, one for each day'); });
}
same(M.long(X.updates[0]), [], 'the example is short enough for the view');
ok(!/Test example|example\.com|_example/.test(JSON.stringify(F.updates)), 'no test example on the site');
ok(!/market-update-example/.test(['portal.html', 'portal-sample.html', 'portal-tool-market-data.html', 'assets/portal-market.js', 'assets/portal-market-data.js'].map(read).join('')), 'the site never loads the example');
// the same words that tools/test-market-note.js refuses
for (const t of ['Around $3.', 'Up 5%.', 'Around 3 dollars.', 'One dollar more.', 'Up 5 percent.', 'Ten cents more.', 'About three per mile.', 'About three a mile.', 'About 3/mi.', '3.25/mile', '3 / mile', '3/loaded mile', 'per-mile rates rose to 3.10', 'USD 3.10', 'USD3', 'up 5 pct', 'up 5pct', 'up 5percent', 'a percentage point', 'up 5 per cent', 'Around 3.25 a loaded mile', 'three a loaded mile', 'three per\u00a0loaded mile', 'three per\u2011mile', '3 per mi', 'rates hit 3.12', 'only .50 more', '\u20ac3', '\u00a33', '5\u00a2', '\uff043', '5\uff05', 'up 12 basis points', 'up one basis point', 'up 12 bps', 'up 12bps', 'up 12 points', '2,500 all in', '2500 all-in', '2500 a load', '3,25', '40 bucks', '1.2k', '3k', '3 K', 'Ask your broker.', 'Our partner says so.', 'From the desk.', 'The founder says so.', 'Tight \u2014 again.', 'On the lanes we run.'])
  for (const put of [u => { u.text = t; }, u => { u.head = t; }, u => { u.changed = t; }, u => { u.suggest[0].why = t; }, u => { u.regions[1].text = t; }, u => { u.trailers[0].text = t; }, u => { u.sources.one.name = t; }]) { const u = copy(X.updates[0]); put(u); ok(M.faults(u).length, 'refused: ' + t); }
// and what must pass: dates, plain whole numbers, road names, words that only look alike
for (const t of ['The week ending December 18, 2026.', 'Dec 21, 2026', 'Dec 21,2026', '2026-12-28', '12/28/2026', 'Dec 12-18', 'It was 3 weeks. Then 4 more in 2026.', 'All 10 of the regions, 7 of them up.', 'I-75 and US 31 are open.', 'A 53 foot trailer, 48000 pounds.', 'About 500 miles, a few miles more.', 'More loads per truck than last year.', 'In recent weeks the center of it moved.', 'Milestones a million times over.', 'Week 51, 2 days late.', 'A key point. 5 kinds of freight.'])
  { const u = copy(X.updates[0]); u.text = t; u.sources.one.when = 'Dec 21, 2026'; same(M.faults(u), [], 'passes: ' + t); }
{ const u = copy(X.updates[0]); u.sources.one.name = 3.25; ok(M.faults(u).length, 'refused: a number that is not text'); }
// what the view shows without an update: the file tools/make-insights.js writes, and the sources it names in the note
ok(M.sound(T), 'market-trend.json is whole'); for (const bad of [null, {}, { ...T, points: [] }, { ...T, points: [null, ...T.points] }, { ...T, seasons: [null] }, { ...T, last: 'soon' }]) ok(!M.sound(bad), 'a broken trend file is no file');
{ const words = [T.head, T.line, ...T.seasons.flatMap(x => [x.when, ...x.now])]; for (const w of words) ok(!M.price(w) && !/\u2014|\bbroker|\bcall\b|\bloose|\btight/i.test(w), 'plain words: ' + w); ok(T.head.length <= 60 && T.line.length <= 90, 'the headline and its line are short'); for (const x of T.seasons) ok(x.now.length === 3 && x.now.every(w => w.length <= 36), x.when + ': three things, a line each'); }
ok(NOTE.portal.src.length && NOTE.portal.src.every(k => /^https:/.test(NOTE.sources[k].url) && NOTE.sources[k].when), 'the note names dated sources for the view');
for (const [d, w] of [['2026-12-27', 'December to early January'], ['2027-01-07', 'December to early January'], ['2027-01-08', 'January and February'], ['2027-02-15', 'Mid-February to mid-May'], ['2027-07-01', 'Mid-May to October'], ['2027-11-01', 'November']]) { const r = M.turned(T.seasons, d); ok(r[0].when === w && new Set(r).size === 5, d + ': ' + r[0].when); }
same([M.behind('2026-11', '2026-12-27'), M.behind('2026-11', '2027-04-01')], [1, 5], 'months behind');
same([M.first('Short. And whole.'), M.first('Test example here. This is the first real sentence of it. ' + 'More words. '.repeat(20))], ['Short. And whole.', 'Test example here. This is the first real sentence of it.'], 'one line of a long text');
same(M.groups(X.updates[0].regions, 'region', M.REGIONS), [['tight', ['South Central']], ['tighter', ['Great Lakes', 'Southeast']], ['flat', ['Northeast']], ['looser', ['West Coast']]], 'regions that say the same stand together');
for (const [what, put] of Object.entries({ 'a word that is no direction': u => { u.word = 'crazy'; }, 'a region direction': u => { u.regions[0].dir = 'hot'; }, 'an unknown region': u => { u.regions[0].region = 'texas'; }, 'an unknown trailer': u => { u.trailers[0].trailer = 'van'; }, 'a region twice': u => { u.regions.push(u.regions[0]); }, 'no source': u => { delete u.src; }, 'a region with no source': u => { u.regions[0].src = []; }, 'an http link': u => { u.sources.one.url = 'http://example.com'; }, 'a script link': u => { u.sources.one.url = 'javascript:alert(1)'; }, 'a source with no date': u => { u.sources.one.when = 'last week'; }, 'no such day': u => { u.date = '2026-02-30'; }, 'no text': u => { u.text = ' '; }, 'a list that is no list': u => { u.regions = 'x'; }, 'a gap in a list': u => { u.trailers = [null]; } })) { const u = copy(X.updates[0]); put(u); ok(M.faults(u).length, 'refused: ' + what); }
// what shows on which day
const on = (d, f = X) => { const r = M.ready(f, d); return [r.list.map(u => u.date), r.next]; };
same(on('2026-12-27', { next: '2026-12-28', updates: [] }), [[], '2026-12-28'], 'the day before'); same(on('2026-12-28', { next: '2026-12-28', updates: [] })[1], '2026-12-28', 'on the day'); same(on('2026-12-29', { next: '2026-12-28', updates: [] }), [[], ''], 'the day after');
same(on('2027-01-03'), [['2026-12-28'], '2027-01-11'], 'an update waits for its day'); same(on('2027-01-04')[0], ['2027-01-04', '2026-12-28'], 'and then stands first'); same(M.ready({ nothing: 1 }, '2027-01-04'), null, 'a file of another shape is no file');
same(on('2026-12-28', { next: '2026-12-28', updates: [X.updates[1]] }), [['2026-12-28'], ''], 'the planned day goes once its update is there');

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
  /* o: today, file (the updates; null: missing), note and trend null: missing, loads, down, cos, w, hash */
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
    if (o.trend !== undefined) await c.route('**/market-trend.json', r => o.trend === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.trend }));
    await p.clock.setFixedTime(new Date((o.today || '2026-12-27') + 'T12:00:00-06:00'));
    p.o = o; await p.goto(base + (kind === 'sample' ? '/portal-sample.html' : '/portal.html') + '#/market'); if (kind === 'real') await signIn(p); await ready(p);
    return p;
  }
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); if (!/market/.test(p.url())) await p.evaluate(() => { location.hash = '#/market'; }); };
  const ready = p => p.waitForFunction(() => document.querySelector('#mk') && !document.querySelector('#mk .ap-wait') );
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), done = p => p.context().close();
  const snap = async (p, name) => { if (shots) { await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(shots, p.where.replace(' ', '-') + '-' + name + '.png'), fullPage: true }); } };
  const kinds = (process.env.KIND || 'real,sample').split(','), HEAD = 'Trucks are harder to get than a year ago', nextText = p => text(p, '#mk-next');
  // a full length update: every region and trailer, long text, more than three things to do
  const FULL = copy(X), W = ['tighter', 'flat', 'tighter', 'tight', 'looser', 'tighter', 'flat', 'loose'];
  Object.assign(FULL.updates[0], { text: 'Test example. More open deck freight was posted than the week before, and fewer trucks were free to take it. Most of the change was in the Great Lakes and the South. Mills and job sites are back at work, so freight came back before all the trucks did.', suggest: ['Send firm orders a day or two sooner', 'Open the pickup window to two days', 'Set your February dates this week', 'Settle tarps before pickup day'].map(d => ({ do: d, why: 'Test example. More trucks to choose from.' })),
    regions: M.REGIONS.map((r, i) => ({ region: r[0], dir: W[i], text: 'Test example. More loads posted.', src: ['one'] })), trailers: M.TRAILERS.map((r, i) => ({ trailer: r[0], dir: W[i], text: 'Test example. More loads posted.', src: ['two'] })) });
  const clean = async (p, at) => {
    const f = await p.evaluate(() => { const v = document.querySelector('#pt-view'), lines = e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)); return { text: v.innerText, tall: [...v.querySelectorAll('.mk-do ol li')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length > 1; }).map(e => e.textContent), n: v.querySelectorAll('.mk-do ol li').length, head: lines(v.querySelector('#mk-h')), open: v.querySelectorAll('details[open]').length, quote: v.querySelectorAll('a[href="#/quotes"]').length, cut: [...v.querySelectorAll('#mk h3,#mk p,#mk li,#mk dd,#mk summary')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), small: [...v.querySelectorAll('summary,.btn')].filter(e => e.getBoundingClientRect().height < 44).length,
      over: (() => { const T = [...v.querySelectorAll('.mk-end,.mk-now,.mk-years span,.mk-fig figcaption')].map(e => [e.textContent, e.getBoundingClientRect()]); return T.flatMap((a, i) => T.slice(i + 1).filter(b => a[1].left < b[1].right && b[1].left < a[1].right && a[1].top < b[1].bottom && b[1].top < a[1].bottom).map(b => a[0] + ' / ' + b[0])); })() }; });
    ok(await wide(p) <= 0, at + ': sideways ' + await wide(p)); ok(f.n > 0 && f.n <= 3 && !f.tall.length, at + ': at most three things to do, a line each: ' + f.tall); ok(f.head <= 2, at + ': the headline takes ' + f.head + ' lines'); ok(!f.open && f.quote === 1 && !f.small, at + ': the rest is folded, one quote button, room for a thumb'); ok(!f.cut.length && !f.over.length, at + ': cut or on top of each other: ' + f.cut + f.over);
    ok(!/[$%]|per mile|\bloose|\btight|promise|general trade|not a measured/i.test(f.text), at + ': plain words, no price, no hedge: ' + f.text);
    return f.text;
  };

  for (const k of kinds) {
    // ---- today: no update
    for (const w of [1440, 768, 600, 393, 360]) {
      const p = await open(k, { w, loads: LOADS }); await snap(p, 'none'); const t = await clean(p, p.where);
      ok(t.includes(HEAD) && /November 2026/.test(t) && /What to do now/.test(t) && !/No update|First update|not posted/i.test(t), p.where + ': whole without an update, and it says from when'); ok(await nextText(p) === 'Next update Monday, December 28', p.where + ': the next one');
      if (w === 393) { const n = t.replace(/\n(20\d\d)(?=\n)/g, '').split(/\s+/).length; ok(n < 90, p.where + ': ' + n + ' words'); ok(await p.$eval('.mk-card', e => e.getBoundingClientRect().bottom) < 852, p.where + ': the reading and the line stand on the first screen'); }
      ok(await p.$eval('.ap-nav', e => e.scrollWidth <= e.clientWidth) && await p.isVisible('.ap-nav a[data-v=market]') && await p.getAttribute('.ap-nav a[data-v=market]', 'aria-current') === 'page', p.where + ': the menu holds, Market is in it');
      ok(await p.$$eval('.ap-nav a', a => a.filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.width >= 40; })), p.where + ': a menu entry is large enough to tap');
      await p.$$eval('#mk details', a => a.forEach(d => { d.open = true; })); ok(await wide(p) <= 0, p.where + ': sideways when all is open'); await snap(p, 'none-open');
      if (w === 393) for (const h of ['#/market/2026-12-01', '#/news']) { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); ok(await wide(p) <= 0, p.where + ' ' + h + ': sideways'); }
      await done(p);
    }
    let p = await open(k, { loads: LOADS });
    same(await p.$$eval('.ap-nav a', a => a.map(e => e.textContent)), ['Home', 'Loads', 'Quotes', 'Market', 'Tools', 'Account', 'What\u2019s new'], k + ': the menu'); ok(await p.title() === (k === 'sample' ? 'Sample: ' : '') + 'Market | EFG Portal', k + ': the tab');
    ok(await p.evaluate(() => document.activeElement.textContent) === 'Market', k + ': the focus is on the heading');
    same(await p.$$eval('.mk-do ol li', a => a.map(e => e.textContent)), T.seasons[4].now, k + ': the season it is'); await p.click('#mk-year summary'); same(await p.$$eval('#mk-year b', a => a.map(e => e.textContent)), T.seasons.slice(0, 4).map(x => x.when), k + ': the rest of the year behind its link');
    ok(await p.$eval('.mk-in .hi .l', e => e.getAttribute('d')) === T.points.map((q, i) => (i ? 'L' : 'M') + (i / (T.points.length - 1) * 1000).toFixed(1) + ' ' + q[1]).join('') && await text(p, '.mk-now') === 'Now', k + ': the line is the file, and now is marked'); ok(/newest point is above/.test(await p.getAttribute('.mk-in svg', 'aria-label')), k + ': the picture in words');
    await p.click('#mk-src summary'); ok(await p.$$eval('#mk-src a', a => a.length === 4 && a.every(e => /^https?:/.test(e.href) && e.rel === 'noopener')) && /Dec 21, 2026[\s\S]*November 2026/.test(await text(p, '#mk-src')), k + ': sources with dates and links');
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': no line on Home without an update');
    await p.evaluate(() => { location.hash = '#/news'; }); await p.click('.ap-news~.ap-all a[href="#/market"]'); await ready(p); ok(await p.isVisible('#mk-now'), k + ': What\u2019s new leads to it');
    await p.click('#pt-view a[href="#/quotes"]'); await p.waitForSelector('#pt-qf'); ok(true, k + ': the button opens the form'); await done(p);
    // ---- the day itself, the day after, later
    p = await open(k, { today: '2026-12-28' }); ok(/December 28/.test(await nextText(p)), k + ': the plan stands on the day'); await done(p);
    p = await open(k, { today: '2026-12-29' }); ok(!await nextText(p) && !/December 28/.test(await text(p, '#pt-view')) && await text(p, '#mk-h') === HEAD, k + ': a day that has passed is gone, and nothing else is'); await done(p);
    p = await open(k, { today: '2027-03-20' }); ok(await text(p, '#mk-h') === HEAD && /Michigan/.test(await text(p, '.mk-do ol')), k + ': the season turns'); await done(p);
    p = await open(k, { today: '2027-04-02' }); ok(await text(p, '#mk-h') === 'The open deck market through November 2026' && await text(p, '.mk-now') === 'November 2026' && !await p.$('.mk-say'), k + ': old figures are not called now'); await snap(p, 'late'); await done(p);

    // ---- one update, a full length one, several, an old one
    for (const w of [1440, 768, 393, 360]) for (const [name, f] of [['example', X], ['full', FULL]]) { p = await open(k, { w, today: '2027-01-05', file: f, loads: LOADS }); await snap(p, name); const t = await clean(p, p.where + ' ' + name); ok(/Trucks are getting harder to get/.test(t) && /January 4/.test(t) && /What to do this week/.test(t), p.where + ' ' + name + ': the update, with its day'); await done(p); }
    p = await open(k, { w: 393, today: '2027-01-05', file: FULL }); ok(/free to take it\.$/.test(await text(p, '.mk-say')), k + ': a long text gives its first line'); await p.click('#mk-full summary'); const all = await text(p, '#mk-full'); ok(all.includes(FULL.updates[0].text) && all.includes(FULL.updates[0].changed) && /Settle tarps/.test(all) && /West Coast Test example/.test(all), k + ': and all of it stands behind one link'); await done(p);
    p = await open(k, { today: '2027-01-05', file: { next: '2027-01-11', updates: [X.updates[0]] } });
    same(await p.$$eval('#mk summary', a => a.map(e => e.textContent)), ['The rest of the year', 'The full update', 'Sources'], k + ': one update, no empty list of past ones'); ok(await nextText(p) === 'Next update Monday, January 11', k + ': the next one'); same(await p.$$eval('.mk-do ol li', a => a.map(e => e.textContent)), X.updates[0].suggest.map(x => x.do), k + ': its own three things');
    ok(/Getting harder\s*Great Lakes, Southeast/.test(await text(p, '.mk-where')), k + ': regions in one row'); await p.click('#mk-src summary'); ok(/Test source one Jan 4, 2027/.test(await text(p, '#mk-src')) && !/DAT/.test(await text(p, '#mk-src')), k + ': its own sources');
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForSelector('.mk-line'); ok(/Market update\s*Trucks are getting harder to get/.test(await text(p, '.mk-line')), k + ': the line on Home'); await snap(p, 'home'); await p.click('.mk-line a'); await ready(p); ok(await p.isVisible('.mk-fig') && /market\/2027-01-04/.test(p.url()), k + ': and it opens the update'); await done(p);
    { const bare = { date: '2027-01-04', word: 'loose', text: 'Test example. Plenty of trucks.', src: ['one'], sources: X.updates[0].sources }; p = await open(k, { w: 393, today: '2027-01-05', file: { next: '', updates: [bare] } }); const t = await clean(p, k + ' the smallest update'); ok(/Trucks are easy to get/.test(t) && /What to do now/.test(t) && !await p.$('.mk-where') && !await p.$('#mk-full'), k + ': the smallest update is whole too'); await done(p); }
    p = await open(k, { w: 393, today: '2027-01-05', file: X }); await p.click('#mk-past summary'); same(await p.$$eval('#mk-past li', a => a.map(e => e.textContent)), ['December 28, 2026 Trucks are easy to get'], k + ': the past ones, a line each'); await p.click('#mk-past a'); await p.waitForSelector('#mk .pt-back'); ok(/Shutdowns took freight/.test(await text(p, '#mk')) && /What to do that week/.test(await text(p, '#mk')) && !await p.$('.mk-fig') && /2026-12-28/.test(p.url()) && /Market, Monday, December 28/.test(await p.title()), k + ': an older one opens by itself'); await snap(p, 'past');
    await p.evaluate(() => { location.hash = '#/market/2026-12-21'; }); await p.waitForFunction(() => /no update for that date/.test(document.querySelector('#pt-view').textContent)); await p.click('.pt-back'); await p.waitForSelector('.mk-fig'); await done(p);
    p = await open(k, { today: '2027-01-12', file: X }); ok(await text(p, '#mk-h') === HEAD && !await nextText(p), k + ': after 8 days the standing reading is back'); await p.click('#mk-past summary'); ok((await p.$$('#mk-past li')).length === 2, k + ': and the update is a past one'); await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': it leaves Home'); await done(p);
    for (const t of ['Up 5 percent.', '3.25/mile']) { const bad = copy(X); bad.updates[0].head = t; p = await open(k, { today: '2027-01-05', file: bad }); ok(!/percent|3\.25/.test(await text(p, '#pt-view')) && await text(p, '#mk-h') === HEAD, k + ': an update with a price-like word is not shown'); await done(p); }
    const long = copy(X); long.updates[0].head = long.updates[0].text = long.updates[0].changed = long.updates[0].regions[0].text = long.updates[0].suggest[0].do = long.updates[0].sources.one.name = 'w'.repeat(200); p = await open(k, { w: 360, today: '2027-01-05', file: long }); await p.$$eval('#mk details', a => a.forEach(d => { d.open = true; })); ok(await wide(p) <= 0, k + ': a word without end does not push the page: ' + await wide(p)); await done(p);
    const evil = copy(X); evil.updates[0].head = evil.updates[0].text = evil.updates[0].suggest[0].do = '<img src=x onerror=alert(1)>'; p = await open(k, { today: '2027-01-05', file: evil }); ok(!await p.$('#mk img') && /<img/.test(await text(p, '.mk-say')), k + ': text is only text'); await done(p);

    // ---- files that do not come
    p = await open(k, { file: null }); ok(await text(p, '#mk-h') === HEAD && !await nextText(p), k + ': without the updates the standing reading stays'); await done(p);
    p = await open(k, { note: null }); ok(await text(p, '#mk-h') === HEAD && await p.$$eval('#mk-src li', a => a.length) === 1, k + ': without the note one source is left'); await done(p);
    p = await open(k, { trend: null, today: '2027-01-05', file: X }); ok(/getting harder/.test(await text(p, '#mk-h')) && !await p.$('.mk-fig') && !await p.$('#mk-year'), k + ': without the line the update stays'); await done(p);
    p = await open(k, { trend: { ...T, points: [null] }, file: null }); ok(/can\u2019t show the market right now/.test(await text(p, '#mk')), k + ': nothing to show is said plainly'); await snap(p, 'missing');
    await p.context().unroute('**/market-trend.json'); await p.click('#mk-again'); await p.waitForSelector('#mk-now'); ok(true, k + ': Try again works'); await done(p);

    // ---- keyboard
    p = await open(k, { today: '2027-01-05', file: X, loads: LOADS }); await p.focus('.ap-nav a[data-v=home]'); await p.keyboard.press('Enter'); await p.waitForSelector('#ap-needs, .ap-note'); await p.focus('.ap-nav a[data-v=market]'); await p.keyboard.press('Enter'); await ready(p);
    const seen = []; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('#pt-view')) return ''; return e.localName + (parseFloat(getComputedStyle(e).outlineWidth) >= 2 ? '' : ' NO RING'); }); if (!s) break; seen.push(s); if (s === 'summary') { await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.parentNode.open), k + ': Enter opens a link that folds'); } }
    ok(seen.filter(s => s === 'summary').length === 4 && !seen.some(s => /NO RING/.test(s)), k + ': every stop can be reached and seen: ' + seen.join()); await done(p);
  }

  if (kinds.includes('real')) {
    let p = await open('real', { w: 393 }); await p.evaluate(() => localStorage.setItem('efg-mk-pick:somebody:x', '{"from":"plains"}')); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-email', { state: 'visible' }); same(await p.evaluate(() => Object.keys(localStorage).filter(k => /efg-mk/.test(k))), [], 'what an earlier version kept goes'); await done(p);
    p = await open('real', { down: true }); ok(await text(p, '#mk-h') === HEAD, 'the market does not wait for the loads'); await done(p);
    p = await open('real', { w: 393, dark: true, today: '2027-01-05', file: X }); await snap(p, 'dark'); await done(p);
  }
  same(outside, [], 'the sample asks nobody outside'); await browser.close(); server.close(); end();
})().catch(e => { console.log(e); process.exit(1); });
function end() { console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0); }
