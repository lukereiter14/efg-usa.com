// Browser checks for resources.html (search box, question list), tank-shipping-guide.html and open-deck-answers.html.
// node tools/test-knowledge-page.js [folder for pictures]   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), M = require('./make-knowledge.js'), shots = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const WIDTHS = [360, 390, 768, 1366, 1920, 2560, 3440], PAGES = ['resources.html'].concat(M.GUIDES);
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
(async () => {
  let dead = false;                                              // turns the index off, to see the page without it
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (dead && /knowledge-index/.test(file)) { res.statusCode = 500; return res.end(); }
    fs.readFile(file, (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [], outside = [];
  async function open(url, width, more) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 } }, more));
    await ctx.route(u => !u.href.startsWith(base), r => { outside.push(r.request().url()); r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(url + ': ' + e.message)); await p.goto(base + url, { waitUntil: 'load' }); return p;
  }
  const names = p => p.$$eval('#kn-list span', a => a.map(e => e.textContent)), said = p => p.textContent('#kn-say');
  const type = async (p, q) => { await p.fill('#kn-q', q); await p.waitForTimeout(220); await p.waitForLoadState('networkidle'); };
  try {
    ok((await (await fetch(base + 'resources.html')).text()) === fs.readFileSync(path.join(root, 'resources.html'), 'utf8'), 'serving another folder');
    for (const w of WIDTHS) for (const f of PAGES) {
      const p = await open(f, w, { reducedMotion: w % 3 ? 'reduce' : 'no-preference' });
      if (f === 'resources.html') { await type(p, 'weight'); ok((await names(p)).length === 6 && await p.isVisible('#kn-more'), w + ' results'); }
      const r = await p.evaluate(() => {
        const vis = e => { const b = e.getBoundingClientRect(); return b.width && b.height; };
        return { over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length,
          small: [...document.querySelectorAll('#main .gjump a,#main .glinks a,#main .kst a,#main .pt p>a:only-child,#main .gtab td>a,#main .gtab th>a,#main .hexl li>a,#main button,#main input')].filter(e => vis(e) && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).map(e => e.textContent).slice(0, 3),
          cut: [...document.querySelectorAll('#main td,#main th,#main li,#main p,#main h1,#main h2,#main h3,#main a')].filter(e => vis(e) && !(e.closest('thead') && getComputedStyle(e.closest('thead')).position === 'absolute') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.tagName + ' ' + e.textContent.trim().slice(0, 40)).slice(0, 3) };
      });
      ok(r.over <= 0, f + ' at ' + w + ' scrolls sideways by ' + r.over); ok(r.h1 === 1, f + ' h1'); ok(!r.small.length, f + ' at ' + w + ' small: ' + r.small); ok(!r.cut.length, f + ' at ' + w + ' cut off: ' + r.cut);
      if (shots && [390, 1366, 3440].includes(w)) await p.screenshot({ path: path.join(shots, f.replace('.html', '') + '-' + w + '.png'), fullPage: true });
      await p.context().close();
    }

    let p = await open('resources.html');
    ok(await p.isVisible('#kn-form') && await p.isHidden('#kn-list'), 'box shows, results wait'); ok(await p.evaluate(() => document.querySelector('label[for=kn-q]').textContent.length > 5), 'label');
    await type(p, 'tie downs'); ok(/Cargo securement/.test((await names(p))[0]), 'tie downs: ' + await names(p)); ok(/\d+ pages/.test(await said(p)), 'count is said');
    ok(p.url() === base + 'resources.html', 'the search is in the address: ' + p.url());
    await p.click('#kn-list a'); await p.waitForURL(/securement-guide/); await p.goBack(); await p.waitForSelector('#kn-list a'); ok(await p.inputValue('#kn-q') === 'tie downs', 'Back brings the results back'); await p.reload(); await p.waitForSelector('#kn-list a'); ok(await p.inputValue('#kn-q') === 'tie downs' && p.url() === base + 'resources.html', 'so does a reload');
    await p.press('#kn-q', 'Enter'); await p.waitForTimeout(200); ok(p.url() === base + 'resources.html', 'Enter put the search in the address');
    await type(p, 'zzzzqq'); ok(!(await names(p)).length && /Nothing here/.test(await said(p)), 'no match says so');
    await type(p, '<img src=x onerror=alert(1)>'); ok(await p.$$eval('#kn-form img', a => a.length) === 0, 'typed code stays text');
    await type(p, 'weight'); const before = (await names(p)).length; await p.focus('#kn-more'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); const after = await names(p);
    ok(after.length > before && await p.isHidden('#kn-more'), 'show all'); ok(await p.evaluate(b => document.activeElement === document.querySelectorAll('#kn-list a')[b], before), 'focus goes to the first new one');
    await type(p, ''); ok(await p.isHidden('#kn-list') && await said(p) === '' && !new URL(p.url()).search, 'cleared'); await p.reload(); await p.waitForTimeout(300); ok(await p.inputValue('#kn-q') === '', 'cleared stays cleared');
    // by keyboard only
    await p.focus('#kn-q'); await p.keyboard.type('ohio'); await p.keyboard.press('Enter'); await p.waitForSelector('#kn-list a'); await p.waitForTimeout(200); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    ok(/ohio/.test(await p.evaluate(() => document.activeElement.href || '')), 'Tab reaches the first result'); await p.keyboard.press('Enter'); await p.waitForURL(/ohio/); await p.context().close();
    p = await open('resources.html?c=x#know-legal'); await type(p, '40,000 lb press'); ok((await names(p))[0] === 'Twelve plain answers' && p.url() === base + 'resources.html?c=x#know-legal', 'the rest of the address stays'); await p.context().close();

    dead = true; p = await open('resources.html'); await type(p, 'coil'); ok(/didn't load/.test(await said(p)), 'index down: ' + await said(p)); dead = false; await type(p, 'coils'); ok((await names(p)).length > 0, 'and it tries again'); await p.context().close();
    p = await open('resources.html', 390, { javaScriptEnabled: false }); ok(await p.locator('#kn-form').isHidden() && await p.locator('#know-freight a').first().isVisible(), 'without script the list is all there'); await p.context().close();

    // every address on the page answers, and every place on a page is there
    p = await open('resources.html'); const hrefs = await p.$$eval('#main a[href]', a => [...new Set(a.map(e => e.getAttribute('href')).filter(h => !/^https?:/.test(h)))]);
    const seen = {}; for (const h of hrefs) { const [f, id] = h.split('#'), u = f || 'resources.html'; if (!(u in seen)) { const r = await fetch(base + u); seen[u] = r.ok ? await r.text() : ''; } ok(seen[u] && (!id || seen[u].includes('id="' + id + '"')), 'broken: ' + h); }
    console.log(hrefs.length + ' links opened'); await p.context().close();
    ok(!errors.length, 'errors: ' + errors); const own = outside.filter(u => !/lfeeder|cloudflareinsights/.test(u)); ok(!own.length, 'asked outside: ' + own.slice(0, 3));
  } catch (e) { ok(false, e.stack); }
  await browser.close(); server.close(); console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
