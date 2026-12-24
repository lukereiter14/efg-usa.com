// load-plan.html in Chromium: the plan, the link in a clean profile, what leaves the browser, print, keyboard and every width.
// node tools/test-load-plan-page.js      Nothing is sent: every outside request is stopped and written down. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'load-plan.html', SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// ---- the file
const html = read(PAGE), main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), part = (h, a, b) => h.slice(h.indexOf(a), h.indexOf(b));
ok(!/lfeeder|ldfdr|cloudflareinsights|<script[^>]+src="https?:/.test(html), 'no visitor counter and no outside script: one could read the plan in the address');
ok(/http-equiv="Content-Security-Policy"[^>]*script-src 'self';/.test(html), 'the browser is told to refuse outside scripts');
ok(/connect-src https:\/\/docs\.google\.com https:\/\/nqavmzupxmjkdayovsbx\.supabase\.co;/.test(html), 'and to connect only to the visit log and our own system, for a request still waiting');
ok(!/location\.hash|\.hash\b(?!\))/.test(read('assets/visit-log.js').replace('u.pathname + u.search + u.hash', '')) && /location\.pathname/.test(read('assets/visit-log.js')), 'the visit log still sends the path only');
ok(!/location\.(hash|href)/.test(read('assets/site.js') + read('assets/motion.js')), 'the shared scripts do not read the address');
ok(!/tel:|mailto:|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/.test(main), 'no phone or email in the body');
ok(part(html, '<header', '</header>') === part(read('project-freight.html'), '<header', '</header>') && part(html, '<footer', '</footer>') === part(read('project-freight.html'), '<footer', '</footer>'), 'header and footer are the same as the others');
for (const re of [/assets\/site\.js\?v=(\d+)/, /assets\/site\.css\?v=(\d+)/, /assets\/look\.css\?v=(\d+)/, /quote-tools\.js\?v=(\d+)/, /quote-tools\.css\?v=(\d+)/]) ok((html.match(re) || [])[1] === (read('project-freight.html').match(re) || [0, 0])[1], 'same version: ' + re);
ok(read('equipment.html').split('href="' + PAGE + '"').length === 2, 'Equipment links here once');
ok(html.includes('<title>Open Deck Load Plan: Compare Trailers and Share It | EFG</title>') && html.includes('<h1>Plan the load. Send the plan.</h1>'), 'title and heading');

(async () => {
  const asked = [], server = http.createServer((req, res) => {
    asked.push(req.url + ' ' + JSON.stringify(req.headers));
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => (function go(p) { server.once('error', () => go(p + 1)); server.listen(p, '127.0.0.1', r); })(19231));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [], outside = [];
  async function profile(width, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 780 : 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] }, opts));
    await ctx.route(u => !u.href.startsWith(base), r => { outside.push(r.request().url() + ' ' + (r.request().postData() || '') + ' ' + JSON.stringify(r.request().headers())); return r.abort(); });
    ctx.on('request', r => asked.push(r.url() + ' ' + (r.postData() || '') + ' ' + JSON.stringify(r.headers())));
    return ctx;
  }
  async function go(ctx, hash, file) { const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(base + (file || PAGE) + (hash || ''), { waitUntil: 'load' }); return page; }
  async function type(page, i, v) { for (const k in v) await page.locator('.lp-row').nth(i).locator('[data-k=' + k + ']').fill(v[k]); await page.waitForTimeout(600); }
  const rowsOf = page => page.$$eval('#lp-table tbody tr', a => a.map(r => r.innerText.replace(/\s+/g, ' '))), shot = async (page, name, o) => { if (SHOTS) await page.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png'), fullPage: true }, o)); };
  const TYPED = { name: 'Zebrapump', n: '1', l: "12'", w: "8'", h: "9'4\"", wt: '28,000' };

  let link;
  { // the load in the brief, typed
    const ctx = await profile(1366), page = await go(ctx);
    ok(await page.isHidden('#lp-result') && /Type the first piece/.test(await page.innerText('#lp-wait')), 'waits for a piece');
    await shot(page, 'empty-1366');
    await type(page, 0, TYPED); const t = await rowsOf(page);
    ok(/Flatbed Does not fit 8 in too tall for a flatbed/.test(t[0]) && /Step deck Fits/.test(t[1]) && /RGN Fits/.test(t[2]) && /Conestoga Does not fit/.test(t[3]), 'the four answers: ' + t.join(' / '));
    ok(await page.innerText('#lp-pick') === 'Step deck' && await page.isChecked('input[value=step_deck]'), 'the pick is drawn');
    await page.fill('#lp-name', 'Quagga line'); await page.fill('#lp-from', 'Xeniaville, OH'); await page.fill('#lp-to', 'Yukonburg, OK'); await page.waitForTimeout(600);
    ok(await page.innerText('#lp-title') === 'Quagga line' && /^Xeniaville, OH to Yukonburg, OK\. Made /.test(await page.innerText('#lp-lane')), 'name and lane');
    await page.locator('#lp-showing label').nth(2).click(); ok(/RGN from the side/.test(await page.innerText('#lp-say')) && /Zebrapump/.test(await page.innerText('#lp-say')), 'the drawing has a text version');
    ok(await page.getAttribute('#lp-draw svg', 'aria-label') === await page.innerText('#lp-say'), 'and the picture carries it');
    await page.click('#lp-copy'); await page.waitForTimeout(100); link = await page.evaluate(() => navigator.clipboard.readText());
    ok(link.startsWith(base + PAGE + '#plan=1.') && /Link copied/.test(await page.innerText('#lp-copied')), 'copied: ' + link);
    await page.reload(); ok(await page.innerText('#lp-title') === 'Quagga line', 'the draft is still here after a reload');
    // the quote page gets the numbers, and only there
    ok(await page.getAttribute('#lp-go', 'href') === 'send-a-load.html#load=144,96,112,28000', 'quote link');
    await page.click('#lp-go'); await page.waitForLoadState('load'); await page.waitForTimeout(500);
    const got = await page.$$eval('.msg input', a => a.map(i => i.name + '=' + i.value).filter(x => /(length|width|height|weight)_/.test(x)).join(' '));
    ok(/length_ft=12/.test(got) && /width_ft=8/.test(got) && /weight_lb=28,?000/.test(got), 'the quote form holds them: ' + got);
    await ctx.close();
  }
  { // the link in a clean profile
    const ctx = await profile(1366), page = await go(ctx, link.slice(link.indexOf('#'))), t = await rowsOf(page);
    ok(await page.innerText('#lp-title') === 'Quagga line' && /Xeniaville, OH to Yukonburg, OK/.test(await page.innerText('#lp-lane')), 'same name and lane');
    ok(/8 in too tall/.test(t[0]) && /Fits/.test(t[1]) && /Zebrapump/.test(await page.innerText('#lp-pieces')) && /RGN from the side/.test(await page.innerText('#lp-say')), 'same plan, same drawing');
    ok(await page.evaluate(() => localStorage.getItem('efg-load-plan')) === null, 'reading a plan stores nothing');
    ok(await page.evaluate(() => document.getElementById('lp').querySelector('#lp-result').compareDocumentPosition(document.getElementById('lp-form')) & 4), 'the plan stands above the boxes');
    const again = await page.evaluate(() => { document.getElementById('lp-copy').click(); return new Promise(r => setTimeout(() => navigator.clipboard.readText().then(r), 200)); }); ok(again === link, 'copied again it is the same link');
    await type(page, 0, { l: '14' }); ok(!(await page.url()).includes('#') && /14 ft/.test(await page.innerText('#lp-pieces')), 'changed: it is their own now');
    await ctx.close();
  }
  { // nothing typed left the browser: not in an address, not in a header, not in a body
    const all = asked.concat(outside).join('\n');
    for (const w of ['Zebrapump', 'Quagga', 'Xeniaville', 'Yukonburg', '28000', '28,000', '28%2C000', 'plan=1', link.split('.').pop().slice(0, 30)]) ok(!all.includes(w), 'sent somewhere: ' + w);
    const here = outside.filter(u => !/lfeeder|cloudflareinsights/.test(u)); ok(!here.length, 'asked outside: ' + here.slice(0, 3)); asked.length = 0;
  }
  { // this page alone asks for nothing outside
    outside.length = 0; const ctx = await profile(1366), page = await go(ctx, link.slice(link.indexOf('#'))); await page.waitForTimeout(500); ok(!outside.length, 'this page asked outside: ' + outside); await ctx.close();
  }
  { // bad and cut links, and names that try to be code
    const ctx = await profile(1366), h = link.slice(link.indexOf('#'));
    for (const bad of [h.slice(0, -9), '#plan=9.1.x', '#plan', h + '%3Cb%3E']) { const page = await go(ctx, bad); ok(/can’t be read/.test(await page.innerText('#lp-note')) && await page.isHidden('#lp-result') && await page.locator('.lp-row').count() === 1 && !(await page.inputValue('.lp-row [data-k=l]')), 'bad link: ' + bad.slice(0, 30)); if (bad === h.slice(0, -9)) await shot(page, 'bad-link'); await page.close(); }
    const page = await go(ctx); await type(page, 0, Object.assign({}, TYPED, { name: '<img src=x onerror=alert(1)>' })); await page.fill('#lp-name', '<script>alert(1)</script>'); await page.waitForTimeout(600);
    ok(await page.locator('#lp-result img, #lp-result script, #lp-sheet img, #lp-sheet script').count() === 0 && (await page.innerText('#lp-title')).includes('<script>'), 'typed text stays text');
    const next = await go(ctx, h); ok(/plan of your own/.test(await next.innerText('#lp-note')), 'their own draft is not lost'); await next.click('#lp-note button'); ok(/<script>/.test(await next.innerText('#lp-title')), 'and opens');
    await next.goto(base + PAGE + '?r' + h); await next.click('#lp-over'); ok(await next.evaluate(() => localStorage.getItem('efg-load-plan')) !== null, 'start over on a plan from a link keeps their own'); await next.goto(base + PAGE);
    ok(await next.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('#lp-form') < y('#lp-result'); }), 'boxes first on their own plan');
    await next.click('#lp-over'); ok(await next.isHidden('#lp-result') && await next.evaluate(() => localStorage.getItem('efg-load-plan')) === null && await next.evaluate(() => document.activeElement.dataset.k) === 'name', 'start over clears it');
    await ctx.close();
  }
  { // the example never takes the place of something typed, and is not kept until it is changed
    const ctx = await profile(390), page = await go(ctx), kept = () => page.evaluate(() => localStorage.getItem('efg-load-plan')), own = { name: 'MY PRESS', n: '3', l: '20', w: '8', h: '7', wt: '9,000' };
    ok(await page.isVisible('#lp-try'), 'an example on an empty form');
    const y = () => page.evaluate(() => document.querySelector('.lp-row').getBoundingClientRect().top), y0 = await y(); await page.locator('.lp-row [data-k=name]').fill('M'); ok(await page.isHidden('#lp-try'), 'gone with the first letter'); ok(await y() === y0, 'and the boxes stay where they are: ' + y0 + ' ' + await y());
    await type(page, 0, own); ok(/MY PRESS/.test(await kept()), 'their plan is kept');
    await page.goto(base + PAGE + '?a#plan=1.x'); const mine = await kept(); ok(await page.isVisible('#lp-try'), 'a bad link leaves an empty form'); await page.click('#lp-try');
    ok(/Pump on a skid/.test(await page.innerText('#lp-pieces')) && await page.evaluate(() => document.activeElement.id) === 'lp-title', 'the example shows and has the focus');
    await page.locator('#lp-showing label').nth(2).click(); await page.waitForTimeout(600); ok(await kept() === mine, 'the example is not kept over their plan');
    await page.click('#lp-note button'); ok(await page.inputValue('.lp-row [data-k=name]') === 'MY PRESS', 'and theirs opens again');
    await page.click('#lp-over'); ok(await page.isVisible('#lp-try'), 'back after start over'); await page.click('#lp-try'); await page.reload(); ok(await page.isHidden('#lp-result') && await kept() === null, 'an example left alone is not kept');
    await page.click('#lp-try'); await type(page, 0, { wt: '30,000' }); ok(/30,000/.test(await kept()), 'changed, it is'); await ctx.close();
  }
  { // copy, print and quote take what stands in the boxes, with no wait
    const ctx = await profile(1366), page = await go(ctx); await type(page, 0, TYPED); const L = require('../assets/load-plan.js');
    const now = (id, v) => page.evaluate(([id, v]) => { const i = document.querySelector('.lp-row [data-k=wt]'); window.printed = ''; window.print = () => { window.printed += document.querySelector('.lp-sheet').textContent; }; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); const b = document.getElementById(id); let went = ''; b.addEventListener('click', e => { went = e.defaultPrevented ? 'stopped' : b.getAttribute('href'); e.preventDefault(); }, { once: true }); b.click(); return { went, printed: window.printed }; }, [id, v]);
    await now('lp-copy', '31,000'); await page.waitForTimeout(100); const got = L.unpack('#' + (await page.evaluate(() => navigator.clipboard.readText())).split('#')[1]); ok(got && got.rows[0].wt === 31000, 'copied at once: ' + JSON.stringify(got));
    ok(/32,000 lb/.test((await now('lp-print', '32,000')).printed), 'printed at once'); ok(/,33000$/.test((await now('lp-go', '33,000')).went), 'quoted at once');
    await page.evaluate(() => navigator.clipboard.writeText('before')); await now('lp-copy', ''); await page.waitForTimeout(100); ok(await page.evaluate(() => navigator.clipboard.readText()) === 'before', 'no copy of an unfinished plan');
    await now('lp-print', '9,000'); ok((await now('lp-print', '')).printed === '', 'no print of one'); await now('lp-print', '9,000'); ok((await now('lp-go', '')).went === 'stopped', 'no quote from one'); await ctx.close();
  }
  { // the amounts can be worked back from the page, and from the paper
    const ctx = await profile(1366), page = await go(ctx); await type(page, 0, TYPED);
    ok(/Flatbed: 8 ft 8 in tall\. Conestoga: 8 ft 2 in tall\./.test(await page.innerText('#lp-table')), 'said under the table'); ok(/Flatbed: 8 ft 8 in tall/.test(await page.evaluate(() => document.querySelector('.lp-sheet').textContent)), 'and on the paper');
    await page.click('#how summary'); ok(/Flatbed 53 ft 8 ft 8 in 48,000 lb Step deck 43 ft lower, 53 ft in all 10 ft 8 in 48,000 lb RGN 50 ft well 12 ft 44,000 lb Conestoga 52 ft 8 ft 2 in 44,000 lb/.test((await page.innerText('#lp-most')).replace(/\s+/g, ' ')), 'the second figures: ' + await page.innerText('#lp-most')); await ctx.close();
  }
  { // slips, the ten line limit, and no clipboard
    const ctx = await profile(1366), page = await go(ctx); await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await type(page, 0, { l: '144', w: '8', h: '8', wt: '9,000' }); ok(/Is the length of 144 in inches/.test(await page.innerText('.lp-row')) && await page.isHidden('#lp-result'), 'asks about 144');
    await page.click('.lp-ask button'); ok(await page.isVisible('#lp-result') && await page.inputValue('[data-k=l]') === '12 ft', 'and goes on');
    await page.click('#lp-copy'); ok(await page.isVisible('#lp-link') && (await page.inputValue('#lp-link')).includes('#plan=1.'), 'the link can be copied by hand');
    for (let i = 0; i < 9; i++) await page.click('#lp-add'); ok(await page.locator('.lp-row').count() === 10 && await page.isHidden('#lp-add'), 'ten lines');
    await type(page, 1, { n: '99', l: '1', w: '1', h: '1', wt: '100' }); ok(/plans up to 60/.test(await page.innerText('#lp-wait')), 'sixty pieces');
    await ctx.close();
  }
  const FULL = { name: 'Riverside pump station, second delivery', rows: [['Pump on a skid', 2, "12'", "8'", "9'4\"", '14,000'], ['Control panel crate', 1, '6 ft', '4 ft', '7 ft', '2,100'], ['Pipe spool', 4, '9 ft', '3 ft', '3 ft', '650'], ['Valve crate', 3, '4 ft', '4 ft', '4 ft', '900'], ['Grating bundle', 2, '10 ft', '3 ft', '2 ft', '1,400'], ['Ladder section', 1, '16 ft', '2 ft', '2 ft', '380'], ['Handrail bundle', 1, '20 ft', '3 ft', '2 ft', '900'], ['Motor', 2, '5 ft', '4 ft', '5 ft', '3,200'], ['Tall tank', 1, '9 ft', "9 ft", '11 ft 2 in', '4,000'], ['Base plate', 1, '8 ft', '8 ft 10 in', '4 in', '5,000']] };
  async function full(page, k) { for (let i = 0; i < k; i++) { if (i) await page.click('#lp-add'); const r = FULL.rows[i]; await page.locator('.lp-row').nth(i).evaluate((e, r) => ['name', 'n', 'l', 'w', 'h', 'wt'].forEach((k, j) => { e.querySelector('[data-k=' + k + ']').value = r[j]; }), r); } await page.fill('#lp-name', FULL.name); await page.fill('#lp-from', 'Dayton, OH'); await page.fill('#lp-to', 'Tulsa, OK'); await page.waitForTimeout(600); }
  { // the worst sheet: ten long names, every kind of question at once
    const ctx = await profile(1366), page = await go(ctx); await full(page, 10);
    const L = 'Welded frame, left hand, with guards on.', worst = [['20', '8 ft', '9 ft'], ['30', '9 ft', '9 ft 2 in'], ['55', '9 ft 4 in', '11 ft'], ['54', '10', '12 ft 6 in'], ['56', '9', '8 ft 10 in'], ['20', '9', '12 ft 8 in'], ['20', '9', '11 ft 2 in'], ['20', '9', '10 ft 11 in'], ['20', '9 ft 1 in', '9 ft'], ['20', '9', '12 ft 11 in']];
    for (let i = 0; i < 10; i++) await page.locator('.lp-row').nth(i).evaluate((e, r) => ['name', 'n', 'l', 'w', 'h', 'wt'].forEach((k, j) => { e.querySelector('[data-k=' + k + ']').value = r[j]; }), [L, '2', ...worst[i], '49,000']);
    await page.fill('#lp-name', 'Wide plan name that runs all the way to the sixty letters ok'); await page.waitForTimeout(600);
    const pdf = await page.pdf({ preferCSSPageSize: true }); ok((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length === 1, 'the worst list still prints on one page'); if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'print-worst.pdf'), pdf); await ctx.close();
  }
  { // one Letter page, with one piece and with the longest list
    const ctx = await profile(1366), page = await go(ctx);
    for (const k of [1, 3, 10]) {
      await page.click('#lp-over'); await full(page, k);
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false }); ok((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length === 1, k + ' lines print on one page'); ok(/MediaBox\s*\[\s*0 0 61[12]\S* 79[12]/.test(pdf.toString('latin1')), 'Letter');
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'print-' + k + '.pdf'), pdf);
      await page.emulateMedia({ media: 'print' }); const t = await page.innerText('body');
      ok(t.startsWith('Riverside') && /Made \w+ \d+, 20\d\d/.test(t) && /efg-usa\.com/.test(t) && /What to settle/i.test(t) && /Planning figures, not limits/.test(t) && !/@|\(\d{3}\)/.test(t) && await page.isHidden('header.hd') && await page.isHidden('#lp-form'), 'the sheet holds the plan and nothing else');
      await page.emulateMedia({ media: null });
    }
    await ctx.close();
  }
  { // by keyboard alone
    const ctx = await profile(1366), page = await go(ctx); await page.focus('.lp-row [data-k=name]');
    for (const v of ['Pump', '1', '12', '8', '9 4', '28000']) { await page.keyboard.type(v); await page.keyboard.press('Tab'); } await page.waitForTimeout(600);
    ok(await page.innerText('#lp-pick') === 'Step deck', 'typed with the keyboard'); await page.focus('input[name=lp-show]:checked'); await page.keyboard.press('ArrowRight'); ok(/RGN/.test(await page.innerText('#lp-dname')), 'arrow keys change the trailer');
    ok(await page.$$eval('#lp input', a => a.every(i => i.labels && i.labels.length || i.getAttribute('aria-label'))), 'every box has a label'); await ctx.close();
  }
  { // the 53 ft note reaches the paper, a second truck is said once, and every figure has its label on a phone
    const ctx = await profile(390), page = await go(ctx), paper = () => page.evaluate(() => document.querySelector('.lp-sheet').textContent), N = 'It needs a 53 ft flatbed. Many are 48 ft.';
    await type(page, 0, { name: 'Beam', n: '2', l: '25', w: '8', h: '5', wt: '15,000' }); ok((await page.innerText('#lp-settle')).includes(N) && (await paper()).split(N).length === 3, 'the 53 ft note, on the page and twice on the paper'); await shot(page, 'long-390');
    await type(page, 0, { l: '48' }); ok(/No room for piece 1, Beam \(1 of 2\)/.test(await page.innerText('#lp-say')) && /No room for piece 1 \(1 of 2\)/.test(await paper()), 'part of a line');
    ok(/It does not go on one deck/.test(await page.innerText('#lp-line')) && !/one deck/.test(await page.innerText('#lp-settle')), 'the second truck is said once');
    await page.click('#how summary'); ok(await page.$$eval('.lp-fig tbody td[data-k]', a => a.length === 24 && a.every(e => getComputedStyle(e, '::before').content === JSON.stringify(e.dataset.k))), 'a label on every figure'); if (SHOTS) await page.locator('#how').screenshot({ path: path.join(SHOTS, 'how-390.png') });
    await ctx.close();
  }
  { // the answer over the drawing, and the total height clear of the 13 ft 6 in line at every height near it
    for (const w of [360, 768, 1366]) {
      const ctx = await profile(w), page = await go(ctx), name = () => page.innerText('#lp-dname');
      await type(page, 0, { n: '20', l: '4', w: '4', h: '4', wt: '1,000' }); await page.locator('#lp-showing label').nth(3).click(); ok(await name() === 'Conestoga: close, with pieces side by side', w + ': side by side needs no measuring: ' + await name());
      await page.locator('#lp-showing label').nth(0).click();
      await type(page, 0, { n: '1', l: '20', w: '8', h: '8', wt: '47,000' }); ok(await name() === 'Flatbed: close, needs a light truck and trailer', w + ': weight needs no measuring: ' + await name());
      await type(page, 0, { h: '8 ft 4 in' }); ok(await name() === 'Flatbed: close, needs a measured trailer and a light truck', w + ': height does: ' + await name());
      for (const len of ['4 ft', '20 ft', '60 ft']) for (const h of ['8 ft', '8 ft 2 in', '8 ft 5 in', '8 ft 6 in', '8 ft 8.25 in', '8 ft 10.25 in', '9 ft 4 in']) {
        await page.evaluate(([l, h]) => { const r = document.querySelector('.lp-row'); r.querySelector('[data-k=l]').value = l; r.querySelector('[data-k=h]').value = h; document.getElementById('lp-form').requestSubmit(); }, [len, h]);
        const g = await page.evaluate(() => [...document.querySelectorAll('#lp-draw svg, #lp-sheet svg')].filter(s => s.getBoundingClientRect().width).map(s => { const t = s.querySelector('.lp-total').getBBox(), l = s.querySelector('.lp-lim').getBBox(), v = s.viewBox.baseVal, fs = +s.querySelector('.lp-total').getAttribute('font-size'); return { gap: (t.x - l.x - l.width) / fs, room: (v.x + v.width - t.x - t.width) / fs }; }));
        ok(g.length > 0 && g.every(x => x.gap >= .3 && x.room >= 0), w + ', ' + len + ' by ' + h + ': the total height against the line ' + JSON.stringify(g));
        if (len === '20 ft' && h === '8 ft 5 in' && w !== 768 && SHOTS) await page.locator('.lp-fg').screenshot({ path: path.join(SHOTS, 'line-' + w + '.png') });
      }
      await ctx.close();
    }
    const ctx = await profile(390), page = await go(ctx); for (let i = 0; i < 10; i++) { if (i) await page.click('#lp-add'); await page.locator('.lp-row').nth(i).evaluate(e => [['l', '4'], ['w', '8 ft 7 in'], ['h', '4'], ['wt', '900']].forEach(([k, v]) => { e.querySelector('[data-k=' + k + ']').value = v; })); } await page.evaluate(() => document.getElementById('lp-form').requestSubmit());
    ok(/wide: pieces 1 to 10 by 1 in each\./.test(await page.innerText('#lp-settle')) && /pieces 1 to 10 by 1 in each\./.test(await page.evaluate(() => document.querySelector('.lp-sheet').textContent)), 'ten the same, said once on the page and the paper'); if (SHOTS) await page.locator('#lp-settle').screenshot({ path: path.join(SHOTS, 'settle-390.png') }); await ctx.close();
  }
  for (const w of [360, 390, 768, 1024, 1366, 1920, 2560, 3440]) { // every width
    const ctx = await profile(w), page = await go(ctx); await full(page, w === 390 || w === 1366 ? 3 : w === 1920 ? 1 : 6); await page.click('#how summary');
    const r = await page.evaluate(() => { const W = document.documentElement.clientWidth, z = document.documentElement.currentCSSZoom || 1, bad = [...document.querySelectorAll('#lp *, #how *')].filter(e => { if (e.closest('thead')) return false; const b = e.getBoundingClientRect(); return b.width > 1 && (b.right > W * z + 1.5 && b.right > innerWidth + 1.5 || b.left < -1.5); }).slice(0, 3).map(e => e.className && e.className.baseVal || e.className || e.tagName);
      const svg = document.querySelector('#lp-draw svg'), texts = [...svg.querySelectorAll('text')], px = Math.min(...texts.map(t => t.getAttribute('font-size') * svg.getBoundingClientRect().width / svg.viewBox.baseVal.width)), sb = svg.getBoundingClientRect();
      const boxes = texts.map(t => t.getBoundingClientRect()), hit = boxes.some((a, i) => boxes.some((b, j) => j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 5 && b.top < a.bottom - 5));
      return { side: document.documentElement.scrollWidth - W, bad, px, cut: boxes.some(b => b.right > sb.right + 3 || b.left < sb.left - 3), hit, small: [...document.querySelectorAll('#lp button, #lp a.btn')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43).length }; });
    ok(r.side <= 0 && !r.bad.length, w + ': runs off the side ' + JSON.stringify(r)); ok(r.px >= 11.9 && !r.cut && !r.hit, w + ': the drawing lettering ' + JSON.stringify(r)); ok(!r.small, w + ': small buttons');
    if ([390, 1366, 1920, 768, 3440].includes(w)) await shot(page, 'plan-' + w); await ctx.close();
  }
  ok(!errors.filter(e => !/ERR_FAILED|404/.test(e)).length, 'errors: ' + [...new Set(errors)].slice(0, 5).join(' | '));
  await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' failed' : 'All ' + n + ' load plan page checks pass.'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
