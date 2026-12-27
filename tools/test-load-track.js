// The highways behind the map on a load, and the tracking screen itself.  node tools/test-load-track.js   (the page part needs Playwright and Chromium; "roads" as an argument leaves it out)
// Nothing leaves this folder: the sample portal is served from here and may connect to nothing.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), root = path.join(__dirname, '..');
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('FAIL ' + t); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// ---- the files
const js = read('assets/load-track.js'), data = read('assets/load-track-data.js'), pages = ['portal.html', 'portal-sample.html'].map(read);
ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(js), 'no code that could send or ask');
ok(!/broker|partner|automatic|[\u2014\u2013]|No word from the truck|live track/i.test(js.replace(/\/\*[\s\S]*?\*\//g, '')), 'the words keep the rules');
ok(pages.every(p => p.includes('assets/load-track.js?v=') && p.includes('assets/load-track.css?v=') && !p.includes('load-track-data')), 'both pages have the screen, and neither loads the highways before a load is open');
ok(require('zlib').gzipSync(data).length < 130e3, 'the highways stay a small download');

// ---- the roads: known trips, highway miles from a road atlas, within a tenth
const w = { document: { querySelector() {} } }; w.window = w; const ctx = vm.createContext(w);
for (const f of ['load-map-data', 'load-track-data', 'load-page', 'load-track']) vm.runInContext(read('assets/' + f + '.js'), ctx);
const T = w.EFGTrack, M = w.EFGMapData, G = T.roads(w.EFGTrackData), p = (c, s) => T.point(M, { city: c, state: s });
const TRIPS = [['Gary', 'IN', 'Tulsa', 'OK', 665], ['Chicago', 'IL', 'Dallas', 'TX', 925], ['Cleveland', 'OH', 'Nashville', 'TN', 525], ['Toledo', 'OH', 'Atlanta', 'GA', 650], ['Grand Rapids', 'MI', 'Pittsburgh', 'PA', 435], ['Detroit', 'MI', 'Louisville', 'KY', 360],
  ['Indianapolis', 'IN', 'Charlotte', 'NC', 560], ['Houston', 'TX', 'Denver', 'CO', 1030], ['Seattle', 'WA', 'Los Angeles', 'CA', 1135], ['New York City', 'NY', 'Miami', 'FL', 1280], ['Salt Lake City', 'UT', 'Omaha', 'NE', 930], ['Baltimore', 'MD', 'Columbus', 'OH', 420], ['Phoenix', 'AZ', 'El Paso', 'TX', 430], ['Minneapolis', 'MN', 'Kansas City', 'MO', 440]];
const said = process.argv.includes('show');
for (const [a, b, c, d, m] of TRIPS) { const t0 = Date.now(), r = T.path(G, p(a, b), p(c, d)); if (said) console.log(a, c, m, r && Math.round(r.m), r && r.by.filter(x => x[1] > 25).map(x => x[0] + ' ' + Math.round(x[1])).join(', '), Date.now() - t0 + ' ms'); ok(r && Math.abs(r.m - m) < m * .1, a + ' to ' + c + ': about ' + m + ' miles, found ' + (r && Math.round(r.m))); }
// many towns, picked over and over the same way: nearly every pair has a road that makes sense
{ const all = []; for (const s in M.towns) if (!/^(AK|HI)$/.test(s)) for (const t of M.towns[s].split('|')) all.push([t.slice(0, -6), s]); let miss = 0, k = 7; const N = 300, lost = []; for (let i = 0; i < N; i++) { const a = all[k = (k * 7919 + 13) % all.length], b = all[k = (k * 7919 + 13) % all.length], r = T.path(G, p(...a), p(...b)); if (!r) { miss++; lost.push(a + ' > ' + b); } } if (said) console.log('no road:', miss, 'of', N, lost.join(' | ')); ok(miss < N * .06, 'towns with no road between them: ' + miss + ' of ' + N); }
ok(T.trip.toString().indexOf('left:') < 0 && !/' miles|mi left|Miles left|Whole route/.test(js), 'the screen has no words for miles');

// ---- the page: every sample load, at a phone and at a desk
const done = () => { console.log(n - bad + ' of ' + n + ' passed'); process.exit(bad ? 1 : 0); };
if (process.argv.includes('roads')) done();
else (async () => {
  let pw; for (const k of ['playwright', '/opt/node22/lib/node_modules/playwright']) try { pw = require(k); break; } catch (e) { /* the next one */ }
  if (!pw) { console.log('no Playwright: the page part was left out'); return done(); }
  const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, b = await pw.chromium.launch(), noise = [], asked = [];
  const open = async (w, hash, before) => { const c = await b.newContext({ viewport: { width: w, height: 852 }, reducedMotion: 'reduce' }), g = await c.newPage(); g.on('pageerror', e => noise.push(w + hash + ' ' + e)); g.on('request', q => asked.push(q.url())); if (before) await before(g); await g.goto(base + '/portal-sample.html' + hash); await g.waitForSelector('#pt-view .pt-card, #pt-view h2'); return g; };
  let g = await open(393, '#/loads'); await g.waitForTimeout(200); ok(!asked.some(u => /load-track-data/.test(u)), 'the list of loads does not read the highways'); await g.context().close();
  const say = v => v.evaluate(() => { const v = document.querySelector('.lp'); v.querySelectorAll('details').forEach(d => { d.open = true; }); const id = location.hash.split('/').pop(); return { all: v.textContent + ' ' + [...v.querySelectorAll('*')].map(e => [...e.attributes].filter(a => /^(aria-|data-|title|alt)/.test(a.name)).map(a => a.value).join(' ')).join(' '), tops: { map: v.querySelector('.lt-map').getBoundingClientRect(), now: v.querySelector('.lp-now').getBoundingClientRect() }, card: v.getBoundingClientRect().width, cap: v.querySelector('.lt-cap').textContent, h: v.querySelector('.lt-h').textContent, lists: v.querySelectorAll('.pt-steps').length, line: (v.querySelector('.lp-line') || {}).textContent || '', pins: v.querySelectorAll('.lt-pin').length, truck: v.querySelectorAll('.lt-truck').length, gone: v.querySelectorAll('.lt-gone').length, togo: v.querySelectorAll('.lt-togo').length, dash: v.querySelectorAll('.lt-dash').length, wide: document.documentElement.scrollWidth - innerWidth, id }; });
  for (const w of [360, 393, 768, 1440]) for (let i = 1; i < 7; i++) {
    g = await open(w, '#/load/SAMPLE-' + i); await g.waitForSelector('.lt-map svg'); const copy = g.locator('.lp-x button', { hasText: 'Copy the status' }); await copy.click(); const r = await say(g), t = w + ', load ' + i + ': ', copied = await g.evaluate(i => window.EFGLoad.line.toString(), i);
    ok(!/\bmiles?\b|\d mi\b/i.test(r.all + copied), t + 'no miles anywhere, not in words, labels or the copied status'); ok(!/No word from the truck since|A change you asked for is not confirmed|broker|live track/i.test(r.all), t + 'the words keep the rules'); ok(r.wide <= 0, t + 'nothing runs off the side: ' + r.wide);
    ok(w < 1000 ? r.tops.map.bottom <= r.tops.now.top && r.tops.map.width > r.card - 4 : r.tops.map.right <= r.tops.now.left + 1, t + 'the map first, the answer under or beside it'); ok(r.lists === 1, t + 'one timeline'); ok(!r.dash, t + 'the line follows roads');
    ok(r.pins === (i === 3 ? 4 : 2), t + 'every stop is on the map'); const on = i > 2 && i < 6; ok(r.truck === (on ? 1 : 0) && (on ? /Position last reported .*\d:\d\d [AP]M/.test(r.cap) && /^Near /.test(r.h) && r.gone === 1 && r.togo === 1 : !/Position/.test(r.cap)), t + 'the truck and the time of its position, only when there is one: ' + r.cap); await g.context().close();
  }
  g = await open(393, '#/load/SAMPLE-3', p => p.route('**/load-track-data.js*', r => r.abort())); await g.waitForSelector('.lt-map svg'); const r = await say(g); ok(r.dash === 1 && /Straight lines between the stops, not the road\./.test(r.cap), 'no highways to read: straight lines, and it says so'); await g.context().close();
  g = await open(393, '#/load/SAMPLE-3', p => p.route('**/load-map-data.js*', r => r.abort())); await g.waitForTimeout(500); ok(await g.locator('.lp-mapbox').isHidden() && await g.locator('.lt-sub').isVisible() && /Reported /.test(await g.textContent('.lt-sub')), 'no map at all: the answer still says when it was reported'); await g.context().close();
  ok(!asked.some(u => !u.startsWith(base)) && !noise.length, 'nothing leaves the page and nothing breaks: ' + noise.join(' | ')); await b.close(); srv.close(); done();
})();
