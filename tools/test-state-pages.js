// Browser checks for the state size table, the route check and the state pages.
// node tools/test-state-pages.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), M = require('./make-state-pages.js'), T = require('../assets/state-limits.json'), R = require('../assets/state-limits-check.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const WIDTHS = [360, 390, 768, 1366, 1920, 2560, 3440];

const made = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'make-state-pages.js'), '--check'], { encoding: 'utf8' });
ok(made.status === 0, 'the pages on disk are what the builder makes, shared versions included: ' + made.stdout.trim());

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', main = 'size-weight-limits-by-state.html';
  const browser = await chromium.launch(), errors = [];
  async function open(url, width, more) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 } }, more));
    await ctx.route(u => !u.href.startsWith(base), route => route.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(url + ': ' + e.message));
    await page.goto(base + url, { waitUntil: 'load' });
    return page;
  }
  const ready = p => p.waitForSelector('#sr:not([hidden])');
  const fill = async (p, states, load) => { for (const s of states) await p.check('#sr-map input[value=' + s + ']'); for (const k in load) await p.fill('#sr-' + k, load[k]); await p.click('#sr button[type=submit]'); };
  const cards = p => p.$$eval('.src-c', a => Object.fromEntries(a.map(c => [c.querySelector('h3').textContent, c.querySelector('.v').textContent])));

  for (const w of WIDTHS) {
    const p = await open(main, w); await ready(p);
    await fill(p, ['MI', 'OH', 'KS', 'TX'], { width: "14' 8", height: '13 9', gross: '85,000' });
    const f = await p.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('#sr-map label, #sr input[type=text], #sr button')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 40; }).length,
      cut: [...document.querySelectorAll('#main td, #main .src-c, #main .srt-t, #main .srfld, #main h1, #main h2')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName).slice(0, 3),
      laps: (() => { const r = [...document.querySelectorAll('.srt-t')].map(e => e.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); })()
    }));
    ok(f.over <= 0, main + ' at ' + w + ' scrolls sideways by ' + f.over); ok(!f.small, w + ': ' + f.small + ' small controls'); ok(!f.cut.length, w + ' cut off: ' + f.cut); ok(!f.laps, w + ': tiles overlap');
    ok((await cards(p)).Michigan === 'Oversize', w + ' result');
    await p.context().close();
    for (const c of ['MO', 'MI', 'WV', 'NY']) {
      const q = await open(M.slug(c), w), o = await q.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('#main td, #main li, #main p')].filter(e => e.scrollWidth > e.clientWidth + 1).length]);
      ok(o[0] <= 0 && !o[1], M.slug(c) + ' at ' + w + ': ' + o); await q.context().close();
    }
  }

  // every state page opens, on a phone, without sideways scroll or errors
  for (const c of M.FULL) { const p = await open(M.slug(c), 390); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('h1').length === 1), M.slug(c)); await p.context().close(); }

  // the page and the shared check give the same answer for every state
  let p = await open(main); await ready(p);
  await fill(p, Object.keys(T.states), { width: "12' 6\"", height: '14', trailer: '53', overall: '96', gross: '82000' });
  const W = { none: '', over: 'Oversize', depends: 'Depends on the road or axles', unknown: 'Not fully verified', if: 'Within, if:', ok: 'Within the limits we verified' }, got = await cards(p);
  for (const r of R.check(T, Object.keys(T.states), { width: 150, height: 168, trailer: 636, overall: 1152, gross: 82000 })) ok(got[r.name] === W[r.verdict], r.name + ': page says ' + got[r.name]);
  ok(await p.$$eval('.src-c .ask a', a => a.length > 10 && a.every(x => /^https:/.test(x.href))), 'not verified links to the office');
  ok(await p.$$eval('.src-c .go a', a => a.length === 51), 'every card links to its sources');
  ok(await p.$$eval('.src-c .esc', (a, line) => a.length === 51 && a.every(x => x.textContent.startsWith(line) && /^https:/.test(x.querySelector('a').href)), M.ESCORT), 'every card has the plain line and the permit office');
  ok(!/escort|police/i.test((await p.textContent('#sr-out')).split(M.ESCORT).join('')), 'no escort rule in the answer');
  ok(!(await p.$$eval('*', () => performance.getEntriesByType('resource').map(r => r.name))).some(u => /draft|escort/.test(u)), 'the draft is never asked for');
  ok(await p.$$eval('.srgo a', a => a.length === 1 && a[0].getAttribute('href') === 'send-a-load.html'), 'one quote button');
  ok(await p.$eval('.srt-t[data-s=MI] i', e => e.textContent) === 'over', 'the map says it in words, not only color');
  await p.uncheck('#sr-map input[value=OH]'); ok(!(await cards(p)).Ohio, 'the answer follows a change');
  await p.click('#sr-clear'); ok(!(await p.textContent('#sr-out')) && !(await p.$('.srt-t[data-r]')), 'clear');

  // only the overall length typed: the card still says something
  await fill(p, ['OH', 'IN'], { overall: "121'" });
  ok(Object.values(await cards(p)).every(v => v === 'No overall length limit read, ask the state') && await p.$$eval('.srt-t[data-r=none] i', a => a.length === 2 && a.every(x => x.textContent === 'ask')), 'no blank verdict');
  await p.click('#sr-clear');
  // a number that looks like inches or thousands is asked about, then taken as typed
  await fill(p, ['OH'], { width: '102' });
  ok(/Is the width really 102'/.test(await p.textContent('#sr-err')) && !(await p.textContent('#sr-out')), 'asks about 102');
  await p.click('#sr button[type=submit]'); ok((await cards(p)).Ohio === 'Oversize', 'second press takes it');
  await p.click('#sr-clear'); await fill(p, ['OH'], { gross: '80' });
  ok(/Is the weight really 80 lb/.test(await p.textContent('#sr-err')) && !(await p.textContent('#sr-out')), 'asks about 80 lb');
  await p.click('#sr-clear');

  // Tennessee measures from the kingpin: the card says so and never sets the whole trailer against that number
  await fill(p, ['TN'], { trailer: '53' });
  { const c = await p.$eval('.src-c', e => e.textContent); ok(/Measure the trailer first/.test(c) && /gives 50', but not for the whole trailer\. It is measured from the kingpin/.test(c) && /41' or less/.test(c) && !/53'|is over|[Ww]ithin/.test(c), 'Tennessee card: ' + c); }
  await p.click('#sr-clear');
  // within only with its condition: at 53', and with the weight typed too
  await fill(p, ['CT', 'WV', 'IN', 'KY', 'DE', 'GA', 'IA'], { trailer: '53', gross: '80,000' });
  { const c = await cards(p), all = await p.$$eval('.src-c', a => Object.fromEntries(a.map(x => [x.querySelector('h3').textContent, x.textContent])));
    ok(c.Connecticut === W.depends && c.Georgia === W.depends && ['Indiana', 'Delaware'].every(n => c[n] === W.if) && ['West Virginia', 'Indiana', 'Kentucky', 'Delaware', 'Georgia'].every(n => /is within 53', if: /.test(all[n])) && c.Iowa === W.if && /53' \(no condition stated\)/.test(all.Iowa), 'conditions on the cards: ' + JSON.stringify(c)); }
  await p.click('#sr-clear');

  // only 80,000 lb typed: the condition on axles or the class of road is on the card
  await fill(p, ['WI', 'GA', 'TX', 'VA', 'FL', 'OH', 'NY'], { gross: '80,000' });
  { const c = await cards(p); ok(Object.keys(c).length === 7 && ['Wisconsin', 'Georgia'].every(n => c[n] === W.depends) && ['Texas', 'Virginia', 'Florida', 'Ohio', 'New York'].every(n => c[n] === W.if) && !/no condition stated/.test(await p.textContent('#sr-out')), '80,000 lb alone: ' + JSON.stringify(c)); }
  await p.click('#sr-clear');
  // a weight alone, in every state: never a plain within, and each line that gives a figure has the axle clause
  for (const g of ['40,000', '80,000', '90,000']) {
    await fill(p, Object.keys(T.states), { gross: g });
    const a = await p.$$eval('.src-c', x => x.map(c => [c.querySelector('h3').textContent, c.querySelector('.v').textContent, [...c.querySelectorAll('li')].map(l => l.textContent).filter(t => / lb/.test(t)).join(' ')]));
    ok(a.length === 51 && a.every(([n, v, t]) => v !== W.ok && (/the axles meet the (state's axle weight and spacing limits|federal bridge formula)/.test(t) || !t && v === W.unknown)), g + ' lb in every state: ' + JSON.stringify(a.filter(x => x[1] === W.ok || !/the axles meet/.test(x[2])).map(x => x[0] + ' ' + x[1])));
    await p.click('#sr-clear');
  }
  await fill(p, ['OK', 'NE', 'WV', 'LA', 'AL', 'SC', 'GA'], { gross: '80,000' });
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
  await p.click('#sr-clear');

  // mistakes are said in words and take the cursor to the box
  await p.click('#sr button[type=submit]'); ok(/at least one state/.test(await p.textContent('#sr-err')), 'no state');
  await p.check('#sr-map input[value=MI]'); await p.click('#sr button[type=submit]'); ok(/at least one size/.test(await p.textContent('#sr-err')), 'no size');
  await p.fill('#sr-height', 'tall'); await p.click('#sr button[type=submit]');
  ok(/could not read the height/.test(await p.textContent('#sr-err')) && await p.evaluate(() => document.activeElement.id) === 'sr-height', 'bad size');
  await p.context().close();

  // keyboard only
  p = await open(main); await ready(p);
  await p.focus('#sr-map input[value=MI]'); await p.keyboard.press('Space'); await p.focus('#sr-width'); await p.keyboard.type('10'); await p.keyboard.press('Enter');
  ok((await cards(p)).Michigan === 'Oversize' && await p.evaluate(() => document.activeElement.id) === 'sr-out', 'keyboard');
  ok(await p.$$eval('#sr input', a => a.every(i => i.labels.length === 1 && i.labels[0].textContent.trim())), 'every input has a label');
  ok(await p.$eval('#sr-map input[value=MI]', i => i.labels[0].innerText.includes('Michigan') || i.labels[0].textContent.startsWith('Michigan')), 'tiles are read out by name');
  await p.context().close();

  // a state without a page opens its own lines; no script still leaves the tables
  p = await open(main + '#s-KS'); ok(await p.$eval('#s-KS', d => d.open), 'link to Kansas opens it'); await p.context().close();
  p = await open(main, 390, { javaScriptEnabled: false });
  ok(await p.isVisible('#sizes table') && await p.isHidden('#sr') && await p.isVisible('#route noscript p'), 'without script'); await p.context().close();

  ok(!errors.length, 'script errors: ' + errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
