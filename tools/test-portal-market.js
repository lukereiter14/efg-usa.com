// Market in the portal: the Monday reports file, and the screen in the customer portal and the sample.  node tools/test-portal-market.js [data]   (needs Playwright and Chromium; "data" checks the file only)
// Run it after every change to assets/market-updates.json. Everything outside this folder is caught and answered here with a made-up company. No real portal or person is touched.
// SHOTS=folder saves pictures as it goes. KIND=real or KIND=sample runs one of the two.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), R = require('../assets/market-report.js'), K = require('./market-checks.js'), shots = process.env.SHOTS;
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), copy = o => JSON.parse(JSON.stringify(o));
const F = JSON.parse(read('assets/market-updates.json')), X = JSON.parse(read('tools/market-update-example.json')), D = JSON.parse(read('assets/market-data.json'));

// ================================================================ the file
for (const [name, f] of [['market-updates.json', F], ['the example', X]]) {
  ok(Array.isArray(f.updates) && (f.next === '' || !!R.dayName(f.next)), name + ': next is a day or empty, updates is a list');
  f.updates.forEach((u, i) => { same(R.faults(u), [], name + ' ' + u.date); if (!R.faults(u).length) R.tooLong(u).forEach(w => console.log('READS LONG ' + u.date + ': ' + w)); if (i) ok(f.updates[i - 1].date > u.date, name + ': newest first, one for each day'); });
}
// the newest report against the figures it quotes. An older one keeps the words it was posted with, whatever is revised later
// REFRESH=1 is the evening run that only brings new figures (.github/workflows/market-figures.yml): a revision is said, and does not hold the figures back
for (const f of [F, X]) if (f.updates[0]) { const off = R.check(f.updates[0], D); if (process.env.REFRESH || f === X && R.line(D, 'steel').last !== '2026-11' || f === F && R.age(f.updates[0].date, new Date().toISOString().slice(0, 10)) > 7) off.forEach(w => console.log('REVISED SINCE: ' + w)); else same(off, [], f.updates[0].date + ': its figures are the ones in the file'); }
same(R.tooLong(X.updates[0]), [], 'the example is a good length');
{ const u = copy(X.updates[0]), was = R.check(u, D).filter(x => !/steel/.test(x)).length; u.figures.find(f => f.from === 'steel').say = '12.4%'; ok(R.check(u, D).length === was + 1, 'a wrong figure is found'); }
ok(!/Test example|Test report|example\.com|_example/.test(JSON.stringify(F.updates)), 'no test report on the site');
ok(!/market-update-example/.test(['portal.html', 'portal-sample.html', 'open-deck-market.html', 'portal-tool-market-data.html', 'assets/portal-market.js', 'assets/portal-market-data.js', 'assets/insights.js', 'assets/market-report.js'].map(read).join('')), 'the site never loads the example');
// a rate, however it is written, in every place a report has words
const SPOTS = { head: (u, t) => { u.head = t; }, proof: (u, t) => { u.proof = t; }, takeaway: (u, t) => { u.takeaway = t; }, changed: (u, t) => { u.changed.text = t; }, next: (u, t) => { u.next.text = t; }, reading: (u, t) => { u.readings[0].line = t; }, chart: (u, t) => { u.charts[0].title = t; }, under: (u, t) => { u.charts[1].sub = t; }, source: (u, t) => { u.sources.one.name = t; } };
for (const t of ['Around $3.', 'USD 3.10', 'up 5 pct', 'Ten cents more.', 'About three per mile.', 'About 3/mi.', '3.25/mile', 'per-mile rates rose', 'Around 3.25 a loaded mile', 'three per\u00a0loaded mile', 'three per\u2011mile', '\u20ac3', '\u00a33', '5\u00a2', 'up 12 basis points', 'up 12 bps', '2500 a load', '2500 all-in', 'a percentage point', 'It cost 3 dollars.'])
  for (const k in SPOTS) { const u = copy(X.updates[0]); SPOTS[k](u, t); ok(R.faults(u).length, 'refused in ' + k + ': ' + t); }
for (const t of ['Rates rose 11.1% on the year.', 'Spot moved 18.2%.', 'Linehaul is up 7.4%.', 'Flatbed prices rose 18.2%.', 'Carriers are paid 58.', 'Trucking charges 41 more.', 'Rates hit 3.', 'Up 6.3% on the year.', 'It stands at 412.', 'It stands at $46.0 billion and 9,999 people.', 'A price of $4.79.'])
  for (const k of ['head', 'changed']) { const u = copy(X.updates[0]); SPOTS[k](u, t); ok(R.faults(u).length, 'refused in ' + k + ': ' + t); }
{ const u = copy(X.updates[0]); u.figures.push({ say: '4.2%', src: 'one', what: 'the flatbed rate' }); ok(R.faults(u).length, 'a rate cannot be declared as a figure'); u.figures.pop(); u.figures.push({ say: '4.2%', from: 'price', how: 'year', month: '2026-11' }); ok(R.faults(u).length, 'nor taken from the trucking price series'); }
// and what must pass
for (const t of ['The week ending December 18, 2026.', 'Dec 21, 2026 was a Monday.', 'It took 3 weeks, then 4 more in 2026.', 'All 10 regions rose, 7 of them twice.', 'Rates rose in most regions.', 'Loads posted rose 18.2% on the year.', 'Diesel fell to $4.79 a gallon.', 'Orders ran at $46.0 billion.', 'A few miles more.', 'It stands \u22127.4% on the year.', 'There were 10,900 fewer people.'])
  { const u = copy(X.updates[0]); u.changed.text = t; same(R.faults(u), [], 'passes: ' + t); }
for (const [what, put] of Object.entries({ 'no such day': u => { u.date = '2026-02-30'; }, 'no takeaway': u => { delete u.takeaway; }, 'no source': u => { delete u.src; }, 'text with no source': u => { u.why.src = []; }, 'an http link': u => { u.sources.one.url = 'http://example.com'; }, 'a script link': u => { u.sources.one.url = 'javascript:alert(1)'; }, 'a source with no date': u => { u.sources.one.when = 'last week'; }, 'two readings': u => { u.readings.length = 2; }, 'an undated reading': u => { u.readings[0].when = 'now'; }, 'one chart': u => { u.charts.length = 1; }, 'an unknown chart': u => { u.charts[0].id = 'toString'; }, 'a chart with no month': u => { delete u.charts[0].through; }, 'a bar that is no number': u => { u.charts[1].rows[0][1] = '18'; }, 'a bar nobody declared': u => { u.charts[1].rows[0][1] = 19.9; }, 'a word we do not use': u => { u.why.text = 'Brokers say so.'; }, 'a long dash': u => { u.head = 'Up \u2014 again'; }, 'text that is a number': u => { u.head = 5; } })) { const u = copy(X.updates[0]); put(u); ok(R.faults(u).length, 'refused: ' + what); }
for (const x of [null, 5, 'x', {}, []]) ok(R.faults(x).length, 'not a report: ' + JSON.stringify(x));
// what shows on which day
const on = (d, f = X) => { const r = R.ready(f, d); return [r.list.map(u => u.date), r.next]; }, plan = { next: '2026-12-28', updates: [] };
same(on('2026-12-27', plan), [[], '2026-12-28'], 'the day before'); same(on('2026-12-28', plan)[1], '2026-12-28', 'on the day'); same(on('2026-12-29', plan), [[], ''], 'the day after');
same(on('2027-01-03')[0], ['2026-12-28'], 'a report waits for its day'); same(on('2027-01-04')[0], ['2027-01-04', '2026-12-28'], 'and then stands first'); same(on('2026-12-28', { nothing: 1 }), [[], ''], 'a file of another shape');
same(on('2026-12-28', { next: '2026-12-28', updates: [X.updates[1]] }), [['2026-12-28'], ''], 'the planned day goes once its report is there');
{ const bad = copy(X); bad.updates[0].head = 'Rates rose 18.2%'; same(on('2027-01-05', bad)[0], ['2026-12-28'], 'a report with a fault stays out, the others stand'); }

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
  /* o: today, file (the updates; null: missing), note and data null: missing, loads, down, cos, w, hash */
  async function open(kind, o = {}) {
    const c = await browser.newContext({ viewport: { width: o.w || 1440, height: (o.w || 1440) < 700 ? 852 : 900 }, reducedMotion: 'reduce', deviceScaleFactor: (o.w || 1440) < 700 ? 2 : 1, colorScheme: o.dark ? 'dark' : 'light' }), p = await c.newPage(); p.where = kind + ' ' + (o.w || 1440);
    await c.addInitScript(() => { try { if (!/sample/.test(location.pathname)) sessionStorage.setItem('efg-sc-all', '1'); else sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} });
    p.on('pageerror', e => ok(false, p.where + ' script error: ' + e.message)); p.on('console', m => { if (/Content Security Policy|Refused/i.test(m.text())) ok(false, p.where + ' content policy: ' + m.text()); });
    await c.route(u => !u.href.startsWith(base), async r => {
      const q = r.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = b => r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (kind === 'sample') { outside.push(q.url()); return r.abort(); }
      if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 9e8, expires_at: 2e9, user: { id: (o.who || 'a').repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
      if (u.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, headers: h });
      if (u.pathname === '/rest/v1/companies') return json(o.cos || [CO[0]]);
      if (u.pathname === '/rest/v1/loads') return o.down ? r.abort() : json([]);
      if (u.pathname === '/functions/v1/portal-loads') { if (o.down) return r.abort(); const b = q.postData() ? JSON.parse(q.postData()) : {}; return json(b.do === 'quotes' ? { on: !!o.quotes, quotes: o.quotes || [] } : b.do === 'papers' ? { papers: [] } : { loads: o.loads || [] }); }
      return r.abort();
    });
    await c.route('**/market-updates.json', r => o.file === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.file || { next: '2026-12-28', updates: [] } }));
    if (o.note !== undefined) await c.route('**/market-note.json', r => o.note === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.note }));
    if (o.data !== undefined) await c.route('**/market-data.json', r => o.data === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ json: o.data }));
    await p.clock.setFixedTime(new Date((o.today || '2026-12-27') + 'T12:00:00-06:00'));
    p.o = o; await p.goto(base + (kind === 'sample' ? '/portal-sample.html' : '/portal.html') + (o.hash || '#/market')); if (kind === 'real') await signIn(p); await ready(p);
    return p;
  }
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); if (!/market/.test(p.url())) await p.evaluate(() => { location.hash = '#/market'; }); };
  const ready = p => p.waitForFunction(() => document.querySelector('#mk') && !document.querySelector('#mk .ap-wait') );
  const text = (p, s) => p.innerText(s), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), done = p => p.context().close();
  const snap = async (p, name) => { if (shots) { await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(shots, p.where.replace(' ', '-') + '-' + name + '.png'), fullPage: true }); } };
  const kinds = (process.env.KIND || 'real,sample').split(','), one = s => s.replace(/\s+/g, ' ').trim(), HEAD = R.lead(D, '2026-12-27').head, head = async p => one(await text(p, '#mr-h')), go = (p, h) => p.evaluate(x => { location.hash = x; }, h);
  const shut = p => p.$$eval('#mr details', a => a.forEach(d => { d.open = true; }));
  const clean = async (p, at) => {
    const f = await p.evaluate(() => {
      const v = document.querySelector('#mr'), box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const small = [...v.querySelectorAll('button,summary,.mr-foot a')].filter(e => e.offsetParent && box(e).height < 40).map(e => e.textContent), over = [];
      v.querySelectorAll('.mr-fig').forEach(g => { const T = [...g.querySelectorAll('.mr-end')].filter(e => box(e).width); T.forEach((a, i) => T.slice(i + 1).forEach(b => { if (hit(box(a), box(b))) over.push(a.textContent + ' / ' + b.textContent); })); });
      return { text: v.innerText, small, over, out: [...v.querySelectorAll('h2,h3,p,b,li,svg,.mr-end')].filter(e => { const r = box(e); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.textContent.slice(0, 30)), pinned: [...v.querySelectorAll('*')].some(e => /fixed|sticky/.test(getComputedStyle(e).position)), quote: v.querySelectorAll('a[href="#/quotes/new"]').length, take: v.querySelectorAll('.mr-take').length, figs: v.querySelectorAll('.mr-fig').length };
    });
    const lab = await K.labels(p); ok(!lab.length, at + ': time labels: ' + lab); ok(await wide(p) <= 0, at + ': sideways ' + await wide(p)); ok(!f.small.length, at + ': too small for a thumb: ' + f.small); ok(!f.over.length && !f.out.length, at + ': on top of each other or outside: ' + f.over + f.out); ok(!f.pinned, at + ': nothing is pinned'); ok(f.quote === 1 && f.take <= 1, at + ': one quote link, one takeaway');
    ok(!/\u2014|\bloose|\bbroker|what to do|not a promise|per mile|test source/i.test(f.text.replace(/Sources and dates[\s\S]*/, '')), at + ': plain words'); f.text.split(/\n|[.!?] /).forEach(x => ok(!(/\brates?\b|\bspot\b|line ?haul/i.test(x) && /\d%|\$\d/.test(x)), at + ': a rate with a figure: ' + x));
    return f;
  };

  for (const k of kinds) {
    // ---- before the first report
    for (const w of [1440, 768, 600, 393, 360]) {
      const p = await open(k, { w, loads: LOADS }); await snap(p, 'market'); const f = await clean(p, p.where);
      ok(await head(p) === HEAD && f.figs === 6 && f.take === 1 && await p.locator('.mr-tiles>*').count() >= 4, p.where + ': whole before the first report: ' + f.figs); ok(!/No report|not posted|coming soon/i.test(f.text) && !await p.$('.mr-past'), p.where + ': nothing says something is missing');
      ok(await text(p, '#mk-next') === 'Next report Monday, December 28', p.where + ': the next one');
      if (w === 393) ok(await p.$$eval('.mr-tiles .mr-tb', a => a.slice(0, 4).every(e => e.getBoundingClientRect().bottom < 852)), p.where + ': four key figures on the first screen');
      ok(await p.$eval('.ap-nav', e => e.scrollWidth <= e.clientWidth) && await p.getAttribute('.ap-nav a[data-v=market]', 'aria-current') === 'page', p.where + ': the menu holds, Market is in it');
      ok(await p.$$eval('.ap-nav a', a => a.filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.width >= 40; })), p.where + ': a menu entry is large enough to tap');
      await shut(p); ok(await wide(p) <= 0, p.where + ': sideways when all is open: ' + await wide(p)); await done(p);
    }
    let p = await open(k, { loads: LOADS });
    same(await p.$$eval('.ap-nav a', a => a.map(e => e.textContent)), ['Loads', 'Get a quote', 'Messages', 'Market'], k + ': the menu'); ok(await p.title() === (k === 'sample' ? 'Sample: ' : '') + 'Market | EFG Portal', k + ': the tab'); ok(await p.evaluate(() => innerWidth < 1100 || document.querySelector('#pt-view').firstElementChild.clientWidth > 1000), k + ': the report has the whole width, as it had'); ok(await p.evaluate(() => innerWidth < 1100 || [...document.querySelectorAll('#pt-view *')].filter(e => e.offsetParent && /^\d{3},\d{3}$/.test(e.textContent.trim()) && !e.children.length).every(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right <= e.parentNode.getBoundingClientRect().right; })), k + ': no number runs out of its cell');
    ok(await p.evaluate(() => document.activeElement.textContent) === 'Market', k + ': the focus is on the heading'); ok(await p.$$eval('#mr .mr-plot', a => a.length > 0 && a.every(e => e.getAttribute('role') === 'slider' && e.getAttribute('aria-label') && e.getAttribute('aria-valuetext'))), k + ': every chart speaks');
    await p.click('#mr-src summary'); ok(await p.$$eval('#mr-src a', a => a.length > 5 && a.every(e => /^https:/.test(e.href) && /noopener/.test(e.rel))) && /20\d\d/.test(await text(p, '#mr-src')), k + ': sources with dates and links');
    ok(await p.$$eval('#mr-num table', a => a.length) >= 6, k + ': every chart as a table');
    ok(await p.getAttribute('#mr .mr-foot a[target]', 'href') === 'open-deck-market.html', k + ': the way to the public page');
    { const g = p.locator('.mr-fig').first(), r = g.locator('.mr-read'), was = await r.innerText(); await g.locator('.mr-plot').scrollIntoViewIfNeeded(); const b = await g.locator('.mr-plot').boundingBox(); await p.mouse.move(b.x + b.width / 3, b.y + b.height / 2); ok(await r.innerText() !== was, k + ': a chart reads out under the mouse'); await p.mouse.move(2, 2); ok(await r.innerText() === was, k + ': and goes back to the newest'); }
    for (const w of [1440, 768, 393, 360]) { await p.setViewportSize({ width: w, height: 900 }); for (const y of ['3Y', '10Y', '20Y', '5Y']) { const g = p.locator('[data-mr=gap]'); await g.locator('button', { hasText: new RegExp('^' + y + '$') }).click(); await p.waitForTimeout(60); const L = await K.labels(p), t = await g.locator('h3').innerText(); ok(!L.length, k + ' ' + w + ' ' + y + ': ' + L); ok(!K.agrees(R, D, t).length, k + ' ' + y + ' against the headline: ' + K.agrees(R, D, t)); } } await p.setViewportSize({ width: 1440, height: 900 });
    await go(p, '#/home'); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': no line on Home before the first report');
    await go(p, '#/news'); await p.click('.ap-news~.ap-all a[href="#/market"]'); await ready(p); ok(await p.isVisible('#mr-h'), k + ': What\u2019s new leads to it');
    await p.click('#mr a[href="#/quotes/new"]'); await p.waitForSelector('#pt-qf'); ok(true, k + ': the link opens the form'); await done(p);
    p = await open(k, { today: '2026-12-29' }); ok(!await text(p, '#mk-next') && await head(p) === HEAD, k + ': a planned day that has passed is gone, and nothing else is'); await done(p);
    p = await open(k, { today: '2027-02-10' }); ok(!await p.$('.mr-wire') && !await p.$('.mr-next') && await p.$$eval('.mr-fig', a => a.length) === 6, k + ': facts and dates that have passed leave without a gap'); await clean(p, k + ' February'); await done(p);
    p = await open(k, { today: '2027-06-02' }); ok(/^Steel output in November 2026 was/.test(await head(p)) && !/\b(is|are) (up|down|climbing|above|buying)/.test((await p.$$eval('#mr :is(h2,h3,.mr-say,.mr-text)', a => a.map(e => e.textContent))).join(' ')) && !await p.$('.mr-take'), k + ': old figures are not called new: ' + await head(p)); await done(p);

    // ---- with reports
    for (const w of [1440, 768, 393, 360]) {
      p = await open(k, { w, today: '2027-01-05', file: X, loads: LOADS }); await snap(p, 'fresh'); await clean(p, p.where + ' fresh'); ok(await head(p) === X.updates[0].head && one(await text(p, '.mr-take')) === X.updates[0].takeaway && /January 4, 2027/.test(await text(p, '#mr-lead')), p.where + ': the new report leads, with its day');
      await p.click('.mr-go'); await p.waitForSelector('.mr-rep'); ok(/market\/2027-01-04$/.test(p.url()), p.where + ': and opens'); await snap(p, 'report'); const f = await clean(p, p.where + ' report'); if (w >= 1080) ok(await p.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), last = [...document.querySelectorAll('.mr-side2 .mr-pair i')].pop().getBoundingClientRect(); return last.height > 45 && b('.mr-side2 .mr-take').top - last.bottom < 60; }), p.where + ': nothing stands empty between the bars and the takeaway'); ok(f.figs === X.updates[0].charts.length && ['changed', 'why', 'next'].every(x => one(f.text).includes(X.updates[0][x].text)), p.where + ': the whole report');
      await shut(p); ok(await wide(p) <= 0, p.where + ' report: sideways when all is open'); await done(p);
    }
    p = await open(k, { today: '2027-01-05', file: X }); ok(await text(p, '#mk-next') === 'Next report Monday, January 11', k + ': the next one'); same(await p.$$eval('.mr-past a', a => a.map(e => e.getAttribute('href'))), ['#/market/2026-12-28'], k + ': earlier reports, a line each');
    await p.click('.mr-past a'); await p.waitForSelector('.mr-rep'); ok(await head(p) === X.updates[1].head && /Market report, Monday, December 28/.test(await p.title()), k + ': an earlier one opens'); ok(await p.getAttribute('#mr .mr-foot a[target]', 'href') === 'open-deck-market.html?report=2026-12-28', k + ': with a link to forward');
    await p.click('#mr-src summary'); ok(/Test source one/.test(await text(p, '#mr-src')), k + ': and its own sources'); await p.click('.mk-back'); await p.waitForSelector('#mr-lead'); await go(p, '#/market/2026-12-21'); await p.waitForFunction(() => /no report for that date/.test(document.querySelector('#pt-view').textContent)); await p.click('.mk-back'); await p.waitForSelector('#mr-lead');
    await go(p, '#/home'); await p.waitForSelector('.mk-line'); ok(one(await text(p, '.mk-line')) === 'Market report ' + X.updates[0].head, k + ': the line on Home'); await snap(p, 'home'); await p.click('.mk-line a'); await p.waitForSelector('.mr-rep'); ok(/2027-01-04/.test(p.url()), k + ': opens the report'); await done(p);
    p = await open(k, { today: '2027-01-12', file: X }); ok(await head(p) === R.lead(D, '2027-01-12').head && await p.$$eval('.mr-past li', a => a.length) === 2 && !await text(p, '#mk-next'), k + ': after eight days the market leads again and the report is in the list'); await go(p, '#/home'); await p.waitForTimeout(400); ok(!await p.$('.mk-line'), k + ': it leaves Home'); await done(p);
    { const bad = copy(X); bad.updates.length = 1; bad.updates[0].head = 'Rates rose 18.2%'; p = await open(k, { today: '2027-01-05', file: bad }); ok(await head(p) === R.lead(D, '2027-01-05').head && !/Rates rose 18/.test(await text(p, '#pt-view')), k + ': a report with a rate in it is not shown'); await done(p); }
    { const long = copy(X), u = long.updates[0], w = 'w'.repeat(200); u.head = u.proof = u.takeaway = u.changed.text = u.readings[0].line = u.readings[0].name = u.charts[0].title = u.charts[1].rows[0][0] = u.sources.one.name = w; for (const h of ['#/market', '#/market/2027-01-04']) { p = await open(k, { w: 360, today: '2027-01-05', file: long, hash: h }); if (h !== '#/market') { await go(p, h); await p.waitForSelector('.mr-rep'); } await shut(p); ok(await wide(p) <= 0, k + ' ' + h + ': a word without end does not push the page: ' + await wide(p)); await done(p); } }
    { const evil = copy(X), u = evil.updates[0]; u.head = u.proof = u.takeaway = u.why.text = u.readings[0].line = u.charts[0].title = '<img src=x onerror=alert(1)>'; p = await open(k, { today: '2027-01-05', file: evil }); await go(p, '#/market/2027-01-04'); await p.waitForSelector('.mr-rep'); ok(!await p.$('#mk img') && /<img/.test(await text(p, '#mr-h')), k + ': text is only text'); await done(p); }

    // ---- files that do not come
    p = await open(k, { file: null }); ok(await head(p) === HEAD && !await text(p, '#mk-next'), k + ': without the reports file the market stands'); await done(p);
    p = await open(k, { note: null }); ok(await head(p) === HEAD && !await p.$('.mr-wire') && !await p.$('.mr-next'), k + ': without the note too'); await done(p);
    p = await open(k, { data: null, w: 393 }); ok(await head(p) === HEAD && await p.locator('.mr-tiles li').count() === 6 && !/in a row/.test(await text(p, '#mk')) && await p.getAttribute('#mk-down a[target]', 'href') === 'open-deck-market.html' && await wide(p) <= 0, k + ': without the figures file the headline and the six figures still stand'); await snap(p, 'missing'); await p.context().unroute('**/market-data.json'); await p.click('#mk-again'); await p.waitForSelector('#mr-h'); ok(true, k + ': Try again works'); await done(p);
    p = await open(k, { data: null, today: '2027-07-10' }); ok(!await p.$('.mr-tiles') && /open deck market/i.test(await head(p)) && await p.isVisible('#mk-again'), k + ': and leave once they are old'); await done(p);
    p = await open(k, { data: { ...D, series: {} } }); ok(!!await p.$('#mk-down'), k + ': a broken figures file is no file'); await done(p);

    // ---- keyboard
    p = await open(k, { today: '2027-01-05', file: X, loads: LOADS }); await p.focus('.ap-nav a[data-v=loads]'); await p.keyboard.press('Enter'); await p.waitForSelector('#ap-loads'); await p.focus('.ap-nav a[data-v=market]'); await p.keyboard.press('Enter'); await ready(p);
    const seen = []; for (let i = 0; i < 80; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('#pt-view')) return ''; return (e.getAttribute('role') || e.localName) + (parseFloat(getComputedStyle(e).outlineWidth) >= 2 ? '' : ' NO RING'); }); if (!s) break; seen.push(s); if (s === 'slider') { const a = await p.evaluate(() => document.activeElement.getAttribute('aria-valuetext')); await p.keyboard.press('ArrowLeft'); ok(await p.evaluate(() => document.activeElement.getAttribute('aria-valuetext')) !== a, k + ': an arrow key moves the chart'); } if (s === 'summary') { await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.parentNode.open), k + ': Enter opens a link that folds'); await p.keyboard.press('Enter'); } }
    ok(seen.filter(s => s === 'summary').length === 2 && seen.filter(s => s === 'slider').length === 6 && !seen.some(s => /NO RING/.test(s)), k + ': every stop can be reached and seen: ' + seen.join()); await done(p);
  }

  if (kinds.includes('real')) {
    let p = await open('real', { w: 393 }); await p.evaluate(() => localStorage.setItem('efg-mk-pick:somebody:x', '{"from":"plains"}')); await p.click('#pt-me'); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-email', { state: 'visible' }); same(await p.evaluate(() => Object.keys(localStorage).filter(k => /efg-mk/.test(k))), [], 'what an earlier version kept goes'); await done(p);
    p = await open('real', { down: true }); ok(await head(p) === HEAD, 'the market does not wait for the loads'); await done(p);
    p = await open('real', { w: 393, dark: true, today: '2027-01-05', file: X }); await snap(p, 'dark'); await clean(p, 'dark'); await done(p);
  }
  same(outside, [], 'the sample asks nobody outside'); await browser.close(); server.close(); end();
})().catch(e => { console.log(e); process.exit(1); });
function end() { console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0); }
