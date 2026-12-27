// Browser checks for the state size table and the state pages. The route check itself moved into the customer portal's tools; its sums are in test-state-limits.js.
// node tools/test-state-pages.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), M = require('./make-state-pages.js'), T = require('../assets/state-limits.json');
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
  for (const w of WIDTHS) {
    const p = await open(main, w);
    const f = await p.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll('#main td, #main h1, #main h2')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName).slice(0, 3)
    }));
    ok(f.over <= 0, main + ' at ' + w + ' scrolls sideways by ' + f.over); ok(!f.cut.length, w + ' cut off: ' + f.cut);
    await p.context().close();
    for (const c of ['MO', 'MI', 'WV', 'NY']) {
      const q = await open(M.slug(c), w), o = await q.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('#main td, #main li, #main p')].filter(e => e.scrollWidth > e.clientWidth + 1).length]);
      ok(o[0] <= 0 && !o[1], M.slug(c) + ' at ' + w + ': ' + o); await q.context().close();
    }
  }

  // every state page opens, on a phone, without sideways scroll or errors
  for (const c of M.FULL) { const p = await open(M.slug(c), 390); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('h1').length === 1), M.slug(c)); await p.context().close(); }

  let p = await open(main); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
  ok(await p.locator('#main form, #main input, #main button').count() === 0 && await p.locator('#main select').count() === 1, 'one list to pick from, nothing else to fill in');
  // picking a state shows the same words as its row in the table, for every state, and a number is never shown without its condition
  const same = await p.evaluate(() => { const s = document.getElementById('st'), bad = [], big = [...document.querySelectorAll('.lim dd')]; for (const o of s.options) { s.value = o.value; s.dispatchEvent(new Event('change')); const th = document.getElementById('t-' + o.value), td = [...th.parentElement.querySelectorAll('td')]; if (big.some((d, i) => d.innerHTML !== td[i].innerHTML) || document.getElementById('st-name').textContent !== th.textContent || document.getElementById('st-more').getAttribute('href') !== th.querySelector('a').getAttribute('href') || document.getElementById('st-office').href !== td[4].querySelector('a').href || big.some(d => !/Not verified/.test(d.textContent) && !d.querySelector('.but'))) bad.push(o.value); } return bad; });
  ok(!same.length, 'the picked state differs from its row: ' + same);
  ok(await p.locator('label[for=st]').innerText() === 'Your state', 'the list has a name');
  await p.locator('.usm a[data-s=TX] path').click(); ok(await p.inputValue('#st') === 'TX' && await p.innerText('#st-name') === 'Texas' && !await p.$eval('#sizes details', d => d.open), 'the map picks a state');
  ok((await p.$$eval('.usm a', a => a.map(x => x.dataset.s))).length >= 50, 'the map has every state');
  ok(await p.locator('#sizes tbody tr').count() === Object.keys(T.states).length, 'every state is in the table');
  ok(await p.locator('#route').count() === 1, 'an old link to #route still lands on the page'); await p.context().close();

  // a state without a page opens its own lines; no script still leaves the tables
  p = await open(main + '#s-KS'); ok(await p.$eval('#s-KS', d => d.open && d.closest('#partial').open), 'link to Kansas opens it'); await p.context().close();
  p = await open(main, 390, { javaScriptEnabled: false }); ok(!await p.isVisible('#st') && /Michigan/.test(await p.innerText('#answer')), 'without script'); await p.click('#sizes summary'); ok(await p.isVisible('#sizes table'), 'the table opens without script'); await p.context().close();

  ok(!errors.length, 'script errors: ' + errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
