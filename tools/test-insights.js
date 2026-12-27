// Checks the trend, the cycle and the moves on open-deck-market.html.  node tools/test-insights.js [folder for screenshots]
// The rules and data run alone; the page checks need Playwright and Chromium. Serves this folder; every other request is stopped.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const R = require('../assets/insights.js'), M = require('./make-insights.js');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), shots = process.argv[2];
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const src = JSON.parse(read('tools/data/insights-source.json')), csv = read(src.file), rows = M.parse(csv, src.id), html = read('open-deck-market.html');
const throws = (f, m) => { let t = false; try { f(); } catch (e) { t = true; } ok(t, m); };

// the file and its source
ok(/^\d{4}-\d\d-\d\d$/.test(src.read) && /^https:\/\/fred\.stlouisfed\.org\//.test(src.page) && src.download.endsWith(src.id), 'the source needs a date, a page and a download address');
ok(spawnSync(process.execPath, [path.join(__dirname, 'make-insights.js'), '--check']).status === 0, 'the page is behind the file: run node tools/make-insights.js');
throws(() => M.parse(csv.replace(/2020-04-01.*\n/, ''), src.id), 'a missing month must stop the build');
throws(() => M.parse(csv.replace(/2020-04-01,.*/, '2020-04-01,.'), src.id), 'an empty value must stop the build');
throws(() => M.parse('<html>Access Denied</html>', src.id), 'a web page is not the file');
throws(() => M.parse(csv, 'OTHER'), 'the wrong series must stop the build');

// the rules, on made-up lines
const line = vs => vs.map((v, i) => ({ m: (2000 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'), v }));
const id = vs => R.now(line(vs)).phase.id;
ok(id([-9, -8, -7, -6, -5, -4]) === 'firming', 'below and rising'); ok(id([1, 2, 3, 4, 5, 6]) === 'tightening', 'above and rising');
ok(id([9, 8, 7, 6, 5, 4]) === 'easing', 'above and falling'); ok(id([-1, -2, -3, -4, -5, -6]) === 'softening', 'below and falling');
ok(R.now(line([-3, -2, -1, 1, 2, 3])).since === '2000-04', 'the phase starts in its first month');
ok(id([1, 2, 3, 4, 5, 6, 7, 5, 3.5]) === 'tightening', 'a two month dip is not a turn');
const turn = R.now(line([1, 2, 3, 4, 5, 6, 7, 5, 4, 3, 2])); ok(turn.phase.id === 'easing' && turn.since === '2000-08', 'a held turn is dated from its first month: ' + turn.since);
for (const [d, s] of [['2026-12-27', 'holiday'], ['2027-01-07', 'holiday'], ['2027-01-08', 'winter'], ['2027-02-15', 'spring'], ['2027-05-16', 'summer'], ['2027-10-31', 'summer'], ['2027-11-01', 'fall'], ['2027-12-01', 'holiday']]) ok(R.season(new Date(d + 'T12:00:00')).id === s, d + ' is ' + R.season(new Date(d + 'T12:00:00')).id);
const t = R.trend(rows); ok(t.length === rows.length - 14 && M.MONTHS === 120, 'ten years of months');

// each reading against the official file: add up the three months it names, and the same three a year before
let near = 0; t.forEach((p, i) => { const k = i + 14, sum = j => rows[j][1] + rows[j - 1][1] + rows[j - 2][1], ch = sum(k) / sum(k - 12) - 1, w = R.say(t, i); if (/^about/.test(w)) { near++; ok(Math.abs(ch) < 0.006, p.m + ' is not about the same'); } else ok(/^above/.test(w) === ch > 0, R.span(p.m) + ' reads ' + w); });
ok(near < t.length / 3, 'too many months read about the same');
ok(/averaged over three months/.test(html.slice(html.indexOf('class="in-what"'), html.indexOf('class="in-read"'))), 'the sentence above the chart must say the line is an average');
ok(html.includes('aria-valuetext="' + R.span(rows[rows.length - 1][0])) && html.includes('>Three months ending</th>'), 'the first reading and the table name three months');
{ // no way out to the internet: the error says what to do, and nothing is written
  const env = Object.assign({}, process.env, { NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9', NO_PROXY: '', no_proxy: '' }), g = spawnSync(process.execPath, [path.join(__dirname, 'make-insights.js'), '--get'], { env, encoding: 'utf8' });
  ok(g.status === 1 && g.stderr.includes(src.download) && /save that address/.test(g.stderr) && read(src.file) === csv, 'a failed download must name the address and the way round it: ' + g.stderr);
}

{ // the portal's Market section shows the same line, the same phase and the same season days
  const T = JSON.parse(M.feed(rows, src)), D = JSON.parse(/id="in-data">(.*?)<\/script>/.exec(html)[1]).slice(-60), st = R.now(t);
  ok(read('assets/market-trend.json') === M.feed(rows, src), 'assets/market-trend.json is behind: run node tools/make-insights.js');
  ok(JSON.stringify(T.points) === JSON.stringify(D.map(d => [d[0], d[1]])) && T.phase === st.phase.id && T.last === st.last && T.seasons.every((x, i) => x.from === R.SEASONS[i].from), 'the page and the portal draw the same line');
  for (const p of R.PHASES) ok(/harder/.test(p.plain) === p.over && /easier/.test(p.plain) === !p.over && p.line && p.plain.length <= 60, p.id + ': its plain headline says the same side of the year before');
}

// every phase builds, and none of it breaks the word rules
const BAD = /[$%\u2014]|\bpercent\b|\bdollars?\b|\bcents?\b|per mile|a mile\b|\bbroker|\bpartner|\bdesk\b|\bfounder|\bcall\b|our lanes|our network|our carriers/i;
for (const p of R.PHASES) for (const w of [p.head, p.means, p.plain, p.line, ...p.moves.flat()]) ok(!BAD.test(w), p.id + ': ' + w);
for (const s of R.SEASONS) for (const w of [s.when, ...s.now, ...s.moves.flat()]) ok(!BAD.test(w), s.id + ': ' + w);
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), text = main.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
ok(!BAD.test(text), 'the page uses a word or sign it should not: ' + (BAD.exec(text) || [])[0]); ok(!/\d\.\d/.test(text), 'a figure shows on the page');
ok(!/<(input|form|select|textarea)/.test(main), 'nothing to fill in');

(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not here: only the rules and data were checked.'); }
  if (chromium) {
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
    const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch();
    async function open(w, o) {
      o = o || {}; const c = await browser.newContext(Object.assign({ viewport: { width: w, height: 850 }, reducedMotion: 'reduce' }, o.ctx)), p = await c.newPage();
      p.on('pageerror', e => ok(false, w + ' script error: ' + e.message)); await c.route(u => !u.href.startsWith(base), r => r.abort());
      await p.clock.setFixedTime(new Date(o.date || '2026-12-27T12:00:00')); await p.goto(base + 'open-deck-market.html'); await p.waitForSelector('#mk:not([aria-busy])'); return p;
    }
    for (const w of [360, 393, 768, 1024, 1440, 1920]) {
      const p = await open(w), f = await p.evaluate(() => {
        const box = e => e.getBoundingClientRect(), vis = e => box(e).width > 0 && getComputedStyle(e).display !== 'none', hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const T = [...document.querySelectorAll('.in-tag,.in-ends span,.in-years span')].filter(vis);
        return { over: document.documentElement.scrollWidth - innerWidth, clash: T.flatMap((a, i) => T.slice(i + 1).filter(b => hit(box(a), box(b))).map(b => a.textContent + ' / ' + b.textContent)), off: T.filter(e => box(e).right > innerWidth || box(e).left < 0).map(e => e.textContent), cut: [...document.querySelectorAll('.in-track b,.in-moves h3,#in p')].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), moves: [...document.querySelectorAll('.in-moves li')].filter(vis).length, on: document.querySelectorAll('.in-track .on').length, stuck: [...document.querySelectorAll('main *')].filter(e => /fixed|sticky/.test(getComputedStyle(e).position)).length };
      });
      ok(f.over <= 0, w + ' scrolls sideways by ' + f.over); ok(!f.clash.length, w + ' labels overlap: ' + f.clash); ok(!f.off.length, w + ' label off the screen: ' + f.off); ok(!f.cut.length, w + ' cut off: ' + f.cut);
      ok(f.moves === 4, w + ' shows ' + f.moves + ' moves'); ok(f.on === 1, w + ' marks ' + f.on + ' phases'); ok(!f.stuck, w + ' something is pinned');
      if (shots) await p.screenshot({ path: path.join(shots, 'insights-' + w + '.png'), fullPage: true });
      await p.context().close();
    }
    // mouse and keyboard
    let p = await open(1440); const plot = p.locator('.in-plot'), out = p.locator('.in-read'), rest = await out.innerText();
    await plot.scrollIntoViewIfNeeded(); let b = await plot.boundingBox();
    const data = JSON.parse(await p.textContent('#in-data')), i = data.findIndex(d => d[0] === '2022-05');
    await p.mouse.move(b.x + b.width * i / (data.length - 1), b.y + 60); ok(await out.innerText() === 'Three months to May 2022: ' + data[i][2] && /^above the year before, and rising$/.test(data[i][2]), 'hover: ' + await out.innerText());
    if (shots) await p.screenshot({ path: path.join(shots, 'insights-hover-1440.png') });
    await p.mouse.move(5, 5); ok(await out.innerText() === rest, 'the line goes back to its hint');
    for (let k = 0; k < 60 && !await plot.evaluate(e => e === document.activeElement); k++) await p.keyboard.press('Tab');
    const val = () => plot.getAttribute('aria-valuetext'); ok((await val()).startsWith(R.span(rows[rows.length - 1][0])), 'keys start at the newest month');
    await p.keyboard.press('ArrowLeft'); ok((await val()).startsWith(R.span(data[data.length - 2][0])), 'left arrow: ' + await val()); await p.keyboard.press('PageDown'); await p.keyboard.press('Home'); ok((await val()).startsWith(R.span(data[0][0])), 'home'); await p.keyboard.press('ArrowLeft'); ok((await val()).startsWith(R.span(data[0][0])), 'stops at the start'); await p.keyboard.press('End'); ok((await val()).startsWith(R.span(rows[rows.length - 1][0])), 'end');
    await p.keyboard.press('Tab'); ok(await out.innerText() === rest, 'leaving by key puts the hint back'); await p.context().close();
    // touch: a tap reads a month, and a finger moving up or down still scrolls the page
    p = await open(393, { ctx: { hasTouch: true, isMobile: true } }); await p.locator('.in-plot').scrollIntoViewIfNeeded(); b = await p.locator('.in-plot').boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + 80); ok(/^Three months to \w+ \d{4}: /.test(await p.innerText('.in-read')), 'a tap reads a month'); ok(await p.locator('.in-plot').evaluate(e => getComputedStyle(e).touchAction) === 'pan-y', 'the page can still scroll over the chart'); await p.context().close();
    // the season follows the reader's day, and an old chart stops saying now
    p = await open(1440, { date: '2027-03-10T12:00:00' }); ok(/Get ahead of the thaw/.test(await p.innerText('.in-moves')), 'spring moves in March'); await p.context().close();
    const [y, m] = rows[rows.length - 1][0].split('-').map(Number);
    p = await open(1440, { date: new Date(y, m, 1 + 74, 12).toISOString() }); ok(await p.innerText('.in-track em') === 'Now', 'still now at 74 days'); await p.context().close();
    p = await open(1440, { date: new Date(y, m, 1 + 77, 12).toISOString() }); ok(await p.innerText('.in-track em') === 'Latest', 'an old chart says latest'); await p.context().close();
    p = await open(393); ok(await p.locator('.in-fold details').count() === 4 && !await p.locator('.in-fold details[open]').count(), 'four folded parts, all closed'); await p.context().close();
    // on paper the dark part keeps its ground; with no script nothing says loading
    p = await open(816); await p.emulateMedia({ media: 'print' }); ok(await p.evaluate(() => ['.hd', '.hd .lg', '#in', '.in-head', '.in-plot path'].every(s => getComputedStyle(document.querySelector(s)).printColorAdjust === 'exact')), 'the dark parts print as they look'); if (shots) await p.pdf({ path: path.join(shots, 'insights-print.pdf'), format: 'Letter' }); await p.context().close();
    { const c = await browser.newContext({ viewport: { width: 393, height: 850 }, javaScriptEnabled: false }), q = await c.newPage(); await c.route(u => !u.href.startsWith(base), r => r.abort()); await q.goto(base + 'open-deck-market.html'); const s = await q.locator('#mk-wait').innerText(); ok(/needs JavaScript/.test(s) && !/Loading/.test(s), 'no script: ' + s); await c.close(); }
    // reading a month never moves the chart
    for (const w of [360, 393, 1440]) { p = await open(w); const y0 = await p.locator('.in-plot').evaluate(e => e.offsetTop + e.offsetParent.offsetTop); await p.locator('.in-plot').evaluate((e, k) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * k, clientY: r.top + 9 })); }, data.findIndex(d => /^about/.test(d[2]) && d[0].endsWith('-02')) / (data.length - 1)); ok(await p.locator('.in-plot').evaluate(e => e.offsetTop + e.offsetParent.offsetTop) === y0, w + ' the chart jumps when a month is read'); if (shots && w === 393) await p.screenshot({ path: path.join(shots, 'insights-read-393.png') }); await p.context().close(); }
    await browser.close(); server.close();
  }
  console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
