// project-freight.html in Chromium: the count, the examples, the one request, its memory, and every width.  node tools/test-project-page.js
// The form post is caught: nothing is ever sent. People and jobs are made up. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'project-freight.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const parts = body => Object.fromEntries([...body.matchAll(/; name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n------?WebKit/g)].map(m => [m[1], m[2].replace(/\r/g, '')]));

// ---- the files
const html = read(PAGE), main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const words = (main + read('assets/project-freight.js').replace(/\/\*[\s\S]*?\*\//g, '')).replace(/<[^>]+>/g, ' ');
ok(!/tel:|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/.test(main), 'no phone number in the body');
for (const re of [/broker/i, /partner/i, /\bdesk\b/i, /founder/i, /hard one/i, /\$\d/, /\u2014/, /guarante/i, /automatic/i, /delivered cost/i, /dry van/i, /reefer/i]) ok(!re.test(words), 'words the page must not use: ' + re);
ok(main.split('type="submit"').length === 2 && !/type="file"/.test(main), 'one send button and no upload');
const names = f => { const h = read(f), b = h.slice(h.indexOf('class="msgf"')), e = b.slice(0, b.indexOf('</form>')); return [...new Set([...e.matchAll(/(?:input|select|textarea)[^>]* name="([^"]+)"/g)].map(m => m[1]))]; };
const extra = names(PAGE).filter(x => !names('send-a-load.html').includes(x)); ok(!extra.length, 'only field names the quote form has: ' + extra);
const one = (f, re) => (read(f).match(re) || [])[1];
for (const re of [/data-endpoint="([^"]+)"/, /name="access_key" value="([^"]+)"/, /name="source" value="([^"]+)"/, /data-to="([^"]+)"/, /assets\/site\.js\?v=(\d+)/, /assets\/site\.css\?v=(\d+)/, /assets\/look\.css\?v=(\d+)/, /quote-tools\.js\?v=(\d+)/, /quote-tools\.css\?v=(\d+)/]) ok(one(PAGE, re) && one(PAGE, re) === one('send-a-load.html', re), 'same as the quote page: ' + re);
const head = h => h.slice(h.indexOf('<header'), h.indexOf('</header>'));
ok(head(html) === head(read('steel-weight-calculator.html')), 'the header is untouched');
for (const f of ['steel-metals', 'pipe-tube', 'solar-racking', 'precast', 'building-materials', 'modular-buildings', 'utility-poles-towers', 'conveyors-material-handling', 'formwork-scaffold', 'guardrail-highway-products']) ok(read(f + '-freight.html').split(PAGE).length === 2, f + ' links here once');
ok(read('sitemap.xml').includes('/' + PAGE), 'in the sitemap');
{ // every tool in the free tools list is there, at the place the link names
  const r = read('resources.html'), s = r.slice(r.indexOf('id="free-tools"'), r.indexOf('id="resources-questions"')), links = [...s.matchAll(/href="([^"#]+)(?:#([^"]+))?"/g)];
  ok(links.length === 7 && links[0][1] === PAGE, 'seven free tools, this one first');
  links.forEach(m => ok(fs.existsSync(path.join(root, m[1])) && (!m[2] || read(m[1]).includes('id="' + m[2] + '"')), 'free tool link ' + m[0]));
}

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let posts = [], answer = true;
  async function context(width, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 740 : 900 }, reducedMotion: 'reduce' }, opts));
    await ctx.route(u => !u.href.startsWith(base), route => {
      const r = route.request(); if (!r.url().includes('web3forms')) return route.abort();
      posts.push(r.postData() || ''); return route.fulfill({ status: answer ? 200 : 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":' + answer + '}' });
    });
    return ctx;
  }
  async function go(ctx, file) { const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(base + (file || PAGE), { waitUntil: 'load' }); return page; }
  const line = (page, i) => page.locator('.pf-row').nth(i);
  async function type(page, i, v) { for (const k in v) { const c = line(page, i).locator('[data-k=' + k + ']'); if (k === 'stack') await c.selectOption(v[k]); else await c.fill(v[k]); } await page.waitForTimeout(600); }
  const out = page => page.locator('#pf-out').innerText();
  const BEAM = { name: 'W12x26 beam', n: '100', l: '40', w: '6.5 in', h: '12.25 in', wt: '1,040', stack: 'Yes' }, TANK = { name: 'Tank', n: '4', l: '18', w: '9', h: '9 6', wt: '10,000' };
  const wait = page => page.waitForSelector('.done:not([hidden])');

  { // the count, the request and what arrives
    const ctx = await context(1366), page = await go(ctx);
    ok(/Type a line/.test(await out(page)), 'waits for a line');
    await type(page, 0, BEAM);
    let t = await out(page); ok(/3 trucks/.test(t) && /Limited by weight/.test(t) && /Nothing here is over/.test(t), 'beams: ' + t);
    await page.locator('.qt-why summary').first().click(); t = await out(page);
    ok(/46,000 lb ÷ 1,040 lb = 44/.test(t) && /Trucks 1 to 2: 44 x W12x26 beam, 45,760 lb/.test(t), 'the arithmetic and one way to load it: ' + t);
    await page.click('#pf-add'); await type(page, 1, TANK); t = await out(page);
    ok(/5 trucks/.test(t) && /3 flatbeds, 2 step decks/.test(t) && /Line 2, Tank: 9 ft wide, over 8 ft 6 in/.test(t) && /likely count, not a load plan/.test(t) && /axle weights/.test(t), 'beams and wide tanks: ' + t);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-count-1366.png'), fullPage: true });
    await page.fill('#f-prj-delivery_city', 'Toledo, OH'); await page.fill('#f-prj-pickup_city', 'Gary, IN'); await page.fill('#f-prj-first', '2027-02-01'); await page.fill('#f-prj-weeks', '6'); await page.fill('#f-prj-sequence', 'Tanks first');
    await page.fill('#f-prj-perday', '2'); await page.selectOption('#f-prj-unload', 'Crane'); await page.selectOption('#f-prj-laydown', 'Room for several loads'); await page.fill('#f-prj-description', 'Gate opens at 6 AM');
    await page.waitForTimeout(600); ok(/104 pieces, likely 5 trucks. 5 trucks at 2 a day is 3 days of unloading/.test(await page.textContent('#pf-carried')), 'the request says back what goes with it: ' + await page.textContent('#pf-carried'));
    await page.click('button[type=submit]'); ok(!posts.length && await page.evaluate(() => document.activeElement.name) === 'name', 'the name is asked for');
    await page.fill('#f-prj-name', 'Dana Example'); await page.fill('#f-prj-email', 'dana@example.com');
    answer = false; await page.click('button[type=submit]'); await page.waitForSelector('.fail:not([hidden])'); ok(await page.inputValue('#f-prj-description') === 'Gate opens at 6 AM', 'a failed send keeps the message as typed');
    answer = true; posts = []; await page.click('button[type=submit]'); await wait(page);
    const p = parts(posts[0] || ''), d = p.description || '';
    ok(posts.length === 1 && p.subject === 'Website RFQ: Dana Example' && p.source === 'Request a quote page' && p.frequency === 'A project, several loads', 'one post, the subject HQ knows: ' + p.subject);
    ok(p.pieces === '104' && p.weight_lb === '144,000' && p.length_ft === '40' && p.width_ft === '9' && p.height_ft === '9\' 6"' && p.commodity === 'Project: W12x26 beam, Tank' && p.delivery_city === 'Toledo, OH', 'the usual fields: ' + JSON.stringify(p));
    ok(d.startsWith('Gate opens at 6 AM') && ['Jobsite: Toledo, OH', 'Has to arrive first: Tanks first', 'Unloads with: Crane', 'Laydown space: Room for several loads', '1) 100 x W12x26 beam', '2) 4 x Tank', 'LIKELY TRUCKS (website count, not confirmed): 5', 'OVER LEGAL SIZE'].every(w => d.includes(w)), 'the list and the count in the message: ' + d);
    ok(Object.keys(p).every(k => names('send-a-load.html').includes(k) || ['came_from', 'subject'].includes(k)), 'no other field');
    if (process.env.SHOTS) { fs.writeFileSync(path.join(process.env.SHOTS, 'pf-mail.txt'), d); await page.waitForTimeout(300); await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-sent-1366.png') }); }
    ok(/Email them to/.test(await page.innerText('.done')), 'files are asked for in the follow-up words');
    ok(await page.evaluate(() => localStorage.getItem('efg-project-draft')) === null, 'a sent request is forgotten');
    await page.click('.again'); ok(await page.locator('.pf-row').count() === 1 && await line(page, 0).locator('[data-k=n]').inputValue() === '' && /Type a line/.test(await out(page)), 'another project starts clean');
    await ctx.close();
  }
  { // examples have to be made the visitor's own
    const ctx = await context(390), page = await go(ctx); posts = [];
    await page.click('[data-start=steel]'); await page.waitForTimeout(100);
    ok(await page.locator('.pf-ok').count() === 2 && /not counted yet/.test(await out(page)), 'an example is not counted');
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-example-390.png'), fullPage: true });
    await page.fill('#f-prj-name', 'Dana Example'); await page.fill('#f-prj-phone', '5550100199'); await page.click('button[type=submit]'); await page.waitForTimeout(100); await page.click('button[type=submit]');
    ok(!posts.length && /still the example/.test(await page.textContent('#pf-fix')), 'an example is never sent');
    await line(page, 0).locator('.pf-ok').click(); await page.waitForTimeout(100); ok(/for line 1/.test(await out(page)) && /Line 2 is not counted yet/.test(await out(page)), 'one line confirmed counts alone');
    await type(page, 1, { n: '10', l: '20', w: '8', h: '1 in', wt: '6,500' }); ok(!await page.locator('.pf-ok').count() && /trucks?\b/.test(await out(page)) && !/not counted/.test(await out(page)), 'typing over every number confirms the other');
    await page.click('[data-start=pipe]'); ok(await page.locator('.pf-row').count() === 4, 'a second example keeps the confirmed lines');
    await page.click('[data-start=solar]'); ok(await page.locator('.pf-row').count() === 4 && /pile/.test(await line(page, 2).locator('[data-k=name]').inputValue()), 'and replaces the untouched example');
    await line(page, 3).locator('.pf-rm').click(); await line(page, 2).locator('.pf-rm').click();
    await type(page, 1, { l: '240' }); ok(/in inches/.test(await line(page, 1).innerText()), 'a length in inches is asked about');
    await line(page, 1).locator('.pf-ask button').first().click(); ok(await line(page, 1).locator('[data-k=l]').inputValue() === '20 ft', 'and put right in one tap');
    // half a line: stopped once, then sent as typed
    await page.click('#pf-add'); await type(page, 2, { name: 'Bolts', n: '6' }); await page.click('button[type=submit]'); ok(!posts.length && /line 3/i.test(await page.textContent('#pf-fix')), 'a half line stops the send once');
    await page.click('button[type=submit]'); await wait(page); ok(/3\) 6 x Bolts: \? x/.test(parts(posts[0]).description) && /LIKELY TRUCKS/.test(parts(posts[0]).description), 'then it goes as typed');
    await ctx.close();
  }
  { // a count typed key by key is never cut to a smaller one
    const ctx = await context(390), page = await go(ctx), box = line(page, 0).locator('[data-k=n]');
    await type(page, 0, { name: 'Clamp', l: '1', w: '1', h: '1', wt: '200' });
    for (const v of ['10,000', '12,500']) {
      await box.fill(''); await box.focus(); await page.keyboard.type(v); await page.waitForTimeout(600);
      ok(await box.inputValue() === v && /up to 9,999/.test(await line(page, 0).innerText()) && await box.getAttribute('aria-invalid') === 'true' && !/truck\b|flatbed/.test(await out(page)), v + ' is refused: ' + await out(page));
    }
    await box.fill(''); await box.focus(); await page.keyboard.type('9,999'); await page.waitForTimeout(600); ok(/9,999 pieces/.test(await out(page)), '9,999 counts: ' + await out(page));
    await type(page, 0, { wt: '1040 lbs each' }); ok(/Check the weight. Type pounds, like 1,040\.$/.test((await line(page, 0).locator('.pf-say').innerText()).trim()), 'a bad weight talks about pounds only');
    await ctx.close();
  }
  { // a swapped width, a weight with a point, a piece too tall, stacking never answered
    const ctx = await context(390), page = await go(ctx); posts = [];
    await type(page, 0, { name: 'Vessel', n: '2', l: '9', w: '20 ft', h: '12 6', wt: '20.000' });
    ok(/Is 20.000 meant as 20,000 lb/.test(await line(page, 0).innerText()) && !/truck\b|trucks\b.*RGN/.test(await out(page)), 'a point for a comma is asked about');
    await line(page, 0).locator('.pf-ask button').first().click(); ok(/swapped/.test(await line(page, 0).innerText()), 'then the width');
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-swap-390.png'), fullPage: true });
    await line(page, 0).locator('.pf-ask button').first().click(); await page.waitForTimeout(100);
    ok(await line(page, 0).locator('[data-k=l]').inputValue() === '20 ft' && await line(page, 0).locator('[data-k=w]').inputValue() === '9', 'one tap swaps them');
    const t = await out(page); ok(/2 RGNs/.test(t) && /Line 1 over height, needs a permit/.test(t), 'the table agrees with the headline: ' + t);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-tall-390.png'), fullPage: true });
    await type(page, 0, { l: '8', w: '9' }); await line(page, 0).locator('.pf-ask button').last().click(); await page.waitForTimeout(100); ok(/trucks?\b/.test(await out(page)) && !/swapped/.test(await line(page, 0).innerText()), 'a width that is right can be kept');
    await page.reload(); ok(!/swapped/.test(await line(page, 0).innerText()) && await line(page, 0).locator('[data-k=stack]').inputValue() === 'Not sure', 'and stays kept, stacking still open');
    await page.fill('#f-prj-name', 'Dana Example'); await page.fill('#f-prj-phone', '5550100199'); await page.click('button[type=submit]'); await wait(page);
    const d = parts(posts[0]).description; ok(/stacking not answered/.test(d) && !/not stacked/.test(d) && /RGN \d, line 1 over height/.test(d), 'and the mail says so: ' + d);
    await ctx.close();
  }
  { // memory, keyboard, the steel list
    const ctx = await context(1366); let page = await go(ctx);
    await line(page, 0).locator('[data-k=name]').focus();
    for (const v of ['Beam', '4', '40', '1', '1', '3000']) { await page.keyboard.type(v); await page.keyboard.press('Enter'); }
    ok(await page.evaluate(() => document.activeElement.getAttribute('data-k')) === 'stack', 'Enter walks the line'); await page.waitForTimeout(600); ok(/1 truck/.test(await out(page)), 'counted from the keyboard alone');
    await page.click('[data-start=pipe]'); await page.fill('#f-prj-sequence', 'Beams first'); await page.waitForTimeout(600);
    await page.goto(base + 'index.html'); await page.goto(base + PAGE);
    ok(await page.locator('.pf-row').count() === 3 && await page.locator('.pf-ok').count() === 2 && await page.inputValue('#f-prj-sequence') === 'Beams first' && /for line 1/.test(await out(page)), 'the unfinished request comes back, examples still marked');
    await page.click('#pf-over'); await page.reload(); ok(await page.locator('.pf-row').count() === 1 && await page.inputValue('#f-prj-sequence') === '', 'start over forgets it');
    await page.goto(base + 'steel-weight-calculator.html'); await page.selectOption('#sc-shape', 'plate'); await page.fill('#sc-t', '1/2'); await page.fill('#sc-w', '96'); await page.fill('#sc-l', '20'); await page.fill('#sc-count', '30'); await page.click('#sc-add');
    await page.goto(base + PAGE); await page.click('#pf-steel'); await page.waitForTimeout(100);
    ok(await line(page, 0).locator('[data-k=wt]').inputValue() === '3,267' && /3 trucks/.test(await out(page)) && await page.locator('#pf-steel').isHidden(), 'the steel calculator list comes across: ' + await out(page));
    await ctx.close();
  }
  { // without script the request still goes
    const ctx = await context(390, { javaScriptEnabled: false }), page = await go(ctx); posts = [];
    await page.fill('#f-prj-name', 'Dana Example'); await page.fill('#f-prj-phone', '5550100199'); ok(await page.locator('#f-prj-sequence').isHidden(), 'no box that would be lost');
    await page.click('button[type=submit]'); await page.waitForTimeout(400); const q = new URLSearchParams(posts[0] || ''); ok(q.get('subject') === 'Website RFQ' && q.get('commodity') === 'Project freight', 'no script: ' + posts[0]); await ctx.close();
  }
  for (const width of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    const ctx = await context(width), page = await go(ctx);
    await type(page, 0, BEAM); await page.click('#pf-add'); await type(page, 1, TANK); await page.click('[data-start=pipe]'); await page.waitForTimeout(100); await page.locator('.qt-why summary').first().click();
    const r = await page.evaluate(() => {
      const c = [...document.querySelectorAll('main input,main button,main select,main textarea,main summary')].filter(e => e.type !== 'hidden' && !e.closest('.hp') && e.offsetParent);
      const row = [...document.querySelectorAll('.pf-row')].flatMap(x => { const b = [...x.querySelectorAll('input,select,.pf-rm')].map(e => [e, e.getBoundingClientRect()]); return b.flatMap(([e, a], i) => b.slice(i + 1).filter(([, z]) => a.left < z.right - 1 && z.left < a.right - 1 && a.top < z.bottom - 1 && z.top < a.bottom - 1).map(() => e.id)); });
      return { wide: document.documentElement.scrollWidth - innerWidth, small: c.filter(e => e.getBoundingClientRect().height < 44).map(e => e.id || e.textContent), bare: c.filter(e => /INPUT|SELECT|TEXTAREA/.test(e.tagName) && !(e.labels && e.labels[0] && e.labels[0].textContent.trim())).map(e => e.id), cut: c.filter(e => e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON').map(e => e.textContent), row };
    });
    ok(r.wide <= 0, width + ': sideways scroll ' + r.wide); ok(!r.small.length, width + ': small ' + r.small); ok(!r.bare.length, width + ': no label ' + r.bare); ok(!r.row.length, width + ': boxes overlap ' + r.row); ok(!r.cut.length, width + ': cut ' + r.cut);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'pf-' + width + '.png'), fullPage: true });
    const res = await go(ctx, 'resources.html'); ok(await res.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ': resources has no sideways scroll');
    if (process.env.SHOTS && (width === 390 || width === 1366)) await res.locator('#free-tools').screenshot({ path: path.join(process.env.SHOTS, 'pf-tools-' + width + '.png') });
    await ctx.close();
  }
  ok(!errors.length, 'script errors: ' + errors.join(' / '));
  await browser.close(); server.close();
  console.log(n + ' browser checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
