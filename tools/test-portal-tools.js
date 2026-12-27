// Tools in the portal: the menu, every tool opening, carry-over to the quote request, the Urgent button, and whose numbers stay on a device.
// node tools/test-portal-tools.js   (needs Playwright and Chromium). Every request that leaves this folder is caught and answered here with made-up data. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.txt': 'text/plain', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }, read = f => fs.readFileSync(path.join(root, f), 'utf8');
const same = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ': ' + JSON.stringify(a) + ' should be ' + JSON.stringify(b));
const KEYS = ['load-plan', 'how-many', 'steel', 'machine', 'project', 'crane-day', 'shutdown', 'states', 'bridge', 'tiedowns', 'metric', 'load-ready', 'checklists', 'branch'], doc = k => 'portal-tool-' + k + '.html';

/* ---- the files */
same(fs.readdirSync(root).filter(f => /^portal-tool-.*\.html$/.test(f)).sort(), KEYS.map(doc).sort(), 'one page for each tool');
const ver = (h, f) => (new RegExp('assets/' + f.replace(/[.]/g, '\\.') + '(\\?v=[\\w]+)?"').exec(h) || [])[1] || '';
const PUBLIC = { 'load-plan': 'load-plan.html', 'how-many': 'how-many-per-truck.html', steel: 'steel-weight-calculator.html', machine: 'machine-sizes.html', project: 'project-freight.html', 'crane-day': 'crane-day-planner.html', shutdown: 'shutdown-freight-planner.html', states: 'size-weight-limits-by-state.html', bridge: 'oversize-permits-guide.html', tiedowns: 'securement-guide.html', metric: 'us-trailer-sizes-metric.html', 'load-ready': 'load-prep-guide.html', checklists: 'shipper-checklists.html', branch: 'machine-moves.html' };
for (const k of KEYS) {
  const h = read(doc(k)), body = h.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' '), csp = (/Content-Security-Policy" content="([^"]*)"/.exec(h) || [])[1] || '';
  ok(/default-src 'none'/.test(csp) && /script-src 'self';/.test(csp) && /form-action 'none'/.test(csp) && /connect-src '(none|self)'/.test(csp), k + ' may not send anything: ' + csp);
  ok(!/<script(?![^>]*\bsrc="assets\/)/.test(h) && !/\son[a-z]+=/.test(h), k + ' has no script written in the page');
  ok(/name="robots" content="noindex"/.test(h) && !read('sitemap.xml').includes(doc(k)), k + ' is not for search engines');
  ok(!/web3forms|supabase|access_key|visit-log|docs\.google|site\.js/.test(h), k + ' knows no address to send to');
  ok(!/\bbrokers?\b|\bpartners?\b|\bdesk\b|founder|hard one|automatic|dry van|reefer|call ?back|\u2014|\$\d/i.test(body), k + ' words: ' + (body.match(/.{0,20}(\bbrokers?\b|\bpartners?\b|\bdesk\b|founder|hard one|automatic|dry van|reefer|call ?back|\u2014|\$\d).{0,20}/i) || [''])[0]);
  if (fs.existsSync(path.join(root, PUBLIC[k]))) for (const [, f] of h.matchAll(/(?:src|href)="assets\/([\w.-]+)(?:\?v=\w+)?"/g)) if (!/^portal-tool/.test(f) && read(PUBLIC[k]).includes('assets/' + f)) same(ver(h, f), ver(read(PUBLIC[k]), f), k + ' loads the same ' + f + ' as the public page');
}
const pt = read('assets/portal-tools.js'), one = read('assets/portal-tool.js');
ok(!/fetch\(|XMLHttp|sendBeacon|supabase|web3forms/.test(pt), 'the list and the frame talk to no server');
same([...one.matchAll(/fetch\('([^']*)'/g)].map(m => m[1]), ['assets/machine-sizes.json?v=4'], 'a tool reads one list of ours and nothing else');
for (const f of ['portal.html', 'portal-sample.html']) ok(/frame-src 'self';/.test(read(f)), f + ' frames only our own pages');

/* ---- a made-up office */
const WHO = { 'ann@example.com': ['a', [['1', 'Alpha Steel (made up)'], ['2', 'Alpha West (made up)']]], 'bob@example.com': ['b', [['3', 'Beta Pipe (made up)']]] };
const uid = c => c.repeat(8) + '-0000-4000-8000-000000000000', cid = c => c.repeat(8) + '-1111-4111-8111-111111111111';
const outside = [], sent = [], saved = [];
async function office(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/auth/v1/token') { const b = JSON.parse(q.postData()), w = WHO[b.email]; return w ? json({ access_token: 'token.' + w[0] + '.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: uid(w[0]), email: b.email, user_metadata: { pw: true } } }) : json({ error: 'no' }, 400); }
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/rest/v1/companies') { const w = Object.values(WHO).find(x => (q.headers().authorization || '').includes('token.' + x[0] + '.')); return json(w ? w[1].map(c => ({ id: cid(c[0]), name: c[1] })) : []); }
  if (u.pathname === '/rest/v1/loads') return json([]);
  if (u.pathname === '/functions/v1/portal-loads') return json({ loads: [] });
  if (u.pathname === '/auth/v1/user') return json({ id: uid('a'), email: 'ann@example.com', user_metadata: { pw: true } });
  // the copy send-request.js already saves of every request on the site
  if (u.pathname === '/rest/v1/rpc/site_request') { const b = JSON.parse(q.postData()); if (b.fields) saved.push(b); return json(b.ask ? { open: true } : { ok: true }); }
  if (u.host === 'api.web3forms.com') { sent.push(q.postData() || ''); return json({ success: true }); }
  outside.push(q.method() + ' ' + q.url()); return route.abort();
}
const field = (body, name) => (new RegExp('name="' + name + '"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--').exec(body) || [])[1];

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], shots = process.env.SHOTS;
  const shot = async (p, name) => { if (shots) { await p.waitForTimeout(120); await p.screenshot({ path: path.join(shots, name + '.png'), fullPage: true }); } };
  async function fresh(o = {}) {
    const c = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', ...o }), p = await c.newPage();
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) noise.push(m.text()); }); p.on('pageerror', e => noise.push('script error: ' + e.message));
    p.loaded = []; p.on('request', q => p.loaded.push(q.url().replace(base, '')));
    await p.route(u => !u.href.startsWith(base) && /^http/.test(u.protocol), office); return p;
  }
  async function signIn(p, who = 'ann@example.com', hash = '') { await p.goto(base + '/portal.html' + hash); await typeIn(p, who); }
  async function typeIn(p, who) { await p.fill('#pt-pw-email', who); await p.fill('#pt-pw', 'made-up-pass'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-dash:not([hidden])'); }
  const tool = p => p.frameLocator('.pt-toolframe');
  async function openTool(p, k, page = '/portal.html') {
    await p.evaluate(h => { location.hash = h; }, '#/tools/' + k); await p.waitForSelector('.pt-toolframe:not([data-wait])[title]');
    await p.waitForFunction(k => document.querySelector('.pt-toolframe').contentDocument.documentElement.getAttribute('data-tool') === k, k);
    return tool(p);
  }
  const noSide = p => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

  /* ---- the menu and the list */
  let p = await fresh(); p.setDefaultTimeout(8000); await signIn(p);
  same(await p.locator('#pt-nav a').allTextContents(), ['Home', 'Loads', 'Quotes', 'Tools', 'Account', 'What\u2019s new'], 'Tools has its place in the menu');
  ok(!p.loaded.some(u => /portal-tool-|load-plan|crane-day|machine-sizes/.test(u)), 'nothing of a tool is loaded before one is opened');
  await p.click('#pt-nav a[data-v=tools]'); await p.waitForSelector('.pt-tools');
  same(await p.locator('#pt-nav [aria-current]').allTextContents(), ['Tools'], 'Tools is marked in the menu');
  const names = await p.locator('.pt-tool b').allTextContents(); same(names.length, 10, 'a short list'); ok(!names.some(n => /ASAP|rush/i.test(n)), 'no rush tool: urgent is a button on the request');
  ok(!p.loaded.some(u => /portal-tool-/.test(u)), 'the list loads no tool'); ok(await p.evaluate(() => document.activeElement.textContent) === 'What do you need to do?', 'the heading has the focus');
  await shot(p, 'list-1366');

  /* ---- every tool opens, in the frame, at its own height */
  const MARK = { 'load-plan': '#lp-form', 'how-many': '#tf-out b', steel: '#sc-shape', machine: '#mz-q', project: '#pf-rows input', 'crane-day': '#cd-rows input', shutdown: '#sd input', states: '#pc-from', bridge: 'form.gcalc output', tiedowns: 'form.gcalc output', metric: '#mt-l', 'load-ready': '.lp-it label', checklists: '[data-print]', branch: '#mm-machine' };
  for (const k of KEYS) {
    p.loaded.length = 0; const t = await openTool(p, k); await t.locator(MARK[k]).first().waitFor({ state: 'visible' }); await p.waitForTimeout(150); if (/data-sample/.test(read(doc(k)))) ok(/until you (press Clear or )?sign out/.test(await t.locator('body').innerText()), 'signed in, it says what is kept until sign out: ' + k);
    ok(p.loaded.filter(u => /portal-tool-[\w-]+\.html/.test(u)).length === 1, k + ' loads one tool');
    const m = await p.evaluate(() => { const f = document.querySelector('.pt-toolframe'), b = f.contentDocument.body; return { f: f.clientHeight, b: b.getBoundingClientRect().height, side: f.contentDocument.documentElement.scrollWidth - f.contentWindow.innerWidth, h2: document.querySelector('#pt-view h2').textContent, focus: document.activeElement.tagName }; });
    ok(Math.abs(m.f - m.b) < 3 && m.f > 200, k + ' is as tall as its frame: ' + JSON.stringify(m)); ok(m.side <= 1, k + ' does not run off the side'); ok(m.focus === 'H2', k + ' puts the focus on its heading, got ' + m.focus);
    ok((await t.locator('header.hd, footer, .phd, .bc').count()) === 0, k + ' brings no second menu');
    const bare = await t.locator('input:not([type=hidden]),select,textarea').evaluateAll(a => a.filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')).map(e => e.id || e.name)); same(bare, [], k + ' labels every box');
    await shot(p, 'tool-' + k + '-1366');
  }
  await p.evaluate(() => { location.hash = '#/tools/no-such-tool'; }); await p.waitForSelector('.pt-tools'); ok(await p.locator('.pt-toolhost').isHidden(), 'an unknown tool shows the list');

  /* ---- carry-over: load plan, there and back */
  const PLAN = [['1', '12 ft', '8 ft', '9 ft 4 in', '28,000'], ['2', '5 ft', '4 ft', '5 ft', '3,200']];
  const box = async () => p.evaluate(() => { const o = {}; [].forEach.call(document.querySelector('#pt-qf').elements, e => { if (e.name && e.value && !/access_key|from_name|source|portal_email/.test(e.name)) o[e.name] = e.value; }); return o; });
  let t = await openTool(p, 'load-plan');
  await t.locator('#lp-try').click(); await t.locator('#lp-go').click(); ok(/still the example/.test(await t.locator('.tool-say').textContent()) && /tools\/load-plan/.test(p.url()), 'the example is never carried as a real load');
  await t.locator('#lp-over').click();
  await t.locator('#lp-name').fill('Line 2'); await t.locator('#lp-from').fill('Erie, PA'); await t.locator('#lp-to').fill('Gary, IN');
  await t.locator('#lp-add').click();
  const rows = await t.locator('#lp-rows > *').evaluateAll(a => a.length); ok(rows >= 2, 'two lines to fill, got ' + rows);
  for (let i = 0; i < 2; i++) { const cells = t.locator('#lp-rows > *').nth(i).locator('input'); await cells.nth(0).fill(i ? 'Crated motor' : 'Pump on a skid'); for (let j = 0; j < 5; j++) await cells.nth(j + 1).fill(PLAN[i][j]); }
  await t.locator('#lp-result').waitFor({ state: 'visible' }); await p.waitForTimeout(600); await shot(p, 'load-plan-full-1366');
  await t.locator('#lp-go').click(); await p.waitForSelector('#pt-qf .pt-carried, .pt-carried');
  let b = await box();
  same([b.commodity, b.pieces, b.length_ft, b.width_ft, b.height_ft, b.weight_lb, b.pickup_city, b.delivery_city, b.trailer], ['Pump on a skid, Crated motor', '3', '12', '8', '9\' 4"', '34,400', 'Erie, PA', 'Gary, IN', 'Step deck'], 'the plan is in the request');
  ok(/Load plan: Line 2\n1\. Pump on a skid: 1 x 12 ft long, 8 ft wide, 9 ft 4 in tall, 28,000 lb each\n2\. Crated motor: 2 x 5 ft long/.test(b.description), 'each piece is in the notes: ' + b.description);
  ok(b.email === 'ann@example.com' && b.company === 'Alpha Steel (made up)', 'who asks is still filled in by the portal'); ok(sent.length === 0, 'nothing was sent by carrying it over'); await shot(p, 'quote-carried-1366');
  await p.click('.pt-carried a'); await p.waitForSelector('.pt-toolhost:not([hidden])'); ok(await tool(p).locator('#lp-name').inputValue() === 'Line 2' && await tool(p).locator('#lp-rows > *').count() === 2, 'back at the tool, what was typed is still there');
  await tool(p).locator('#lp-go').click(); await p.waitForSelector('.pt-carried'); await p.fill('#q-name', 'Ann Example');
  await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForTimeout(100); await p.evaluate(() => { location.hash = '#/quote'; }); await p.waitForSelector('.pt-carried'); ok(await p.inputValue('#q-name') === 'Ann Example', 'a look at the loads loses nothing');
  await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])');
  same(sent.length, 1, 'one press, one request'); same([field(sent[0], 'source'), (field(sent[0], 'subject') || '').replace(/ \[W-\w+\]$/, ''), field(sent[0], 'pieces'), field(sent[0], 'urgent')], ['portal quote request', 'Portal quote request: Ann Example at Alpha Steel (made up)', '3', undefined], 'it goes the way every portal request goes');
  await p.click('.pt-done .again'); same(await p.locator('.pt-carried').count(), 0, 'once sent, the next request starts empty');
  ok(!(await box()).commodity, 'and its boxes too');

  /* ---- the other tools */
  t = await openTool(p, 'how-many'); await t.locator('#tf-go').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(/^Steel pipe and tube/.test(b.commodity) && +b.pieces > 0 && b.trailer === 'Flatbed' && /estimates/.test(b.description), 'how many: ' + JSON.stringify(b));
  await p.click('.pt-carried button'); same(await p.locator('.pt-carried').count(), 0, 'an empty form when asked'); ok(!(await box()).pieces, 'the numbers are gone');
  t = await openTool(p, 'how-many'); await t.locator('#tf-kind').selectOption('lumber'); for (const [k, v] of [['w', '48'], ['h', '32'], ['l', '16'], ['wt', '3,000']]) await t.locator('#tf-' + k).fill(v); await t.locator('#tf-out b').first().waitFor(); await p.waitForTimeout(500);
  await t.locator('#tf-go').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(/bundles/.test(b.description) && b.length_ft === '16' && +b.pieces > 1 && b.weight_lb, 'bundles: ' + JSON.stringify(b));
  t = await openTool(p, 'steel'); await t.locator('#sc-shape').selectOption('plate'); { const f = t.locator('#sc-fields input'); await f.nth(0).fill('1/2'); await f.nth(1).fill('96'); await f.nth(2).fill('20 ft'); } await t.locator('#sc-count').fill('4'); await p.waitForTimeout(500); await t.locator('#sc-add').click(); await t.locator('#sl-rows li').first().waitFor();
  await t.locator('#sl-send a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.commodity, b.pieces, b.length_ft, b.width_ft], ['Steel plate', '4', '20', '8'], 'the steel list is in the request');
  t = await openTool(p, 'steel'); await t.locator('.tool-plan').click(); await p.waitForFunction(() => /load-plan/.test(location.hash)); t = await openTool(p, 'load-plan'); await t.locator('#lp-result').waitFor({ state: 'visible' }); same(await t.locator('#lp-rows > *').count(), 3, 'the steel joins the load plan, beside what was there');
  t = await openTool(p, 'machine'); await t.locator('#mz-q').fill('Cat 320'); await t.locator('#mz-q').press('Enter'); await t.locator('.mz-card h3').waitFor(); await shot(p, 'machine-picked-1366');
  await t.locator('.mz-btns a').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(/^Cat 320/.test(b.commodity) && b.length_ft && b.weight_lb && /Built as/.test(b.description), 'the machine is in the request: ' + JSON.stringify(b));
  t = await openTool(p, 'machine'); await t.locator('#tool-machines summary').first().click(); await t.locator('#tool-machines a').nth(1).click(); await p.waitForTimeout(200); ok(await t.locator('.mz-card h3').textContent() !== 'Cat 320 excavator', 'a machine can be picked from the list');
  t = await openTool(p, 'metric'); for (const [k, v] of [['l', '6000'], ['w', '2500'], ['h', '2900'], ['wt', '12000']]) await t.locator('#mt-' + k).fill(v); await t.locator('#mt-go').waitFor({ state: 'visible' }); await t.locator('#mt-link').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(b.length_ft === '19\' 8.25"' && /6,?000 x 2,?500 x 2,?900 mm/.test(b.description), 'metric: ' + JSON.stringify(b));
  t = await openTool(p, 'states'); for (const [k, v] of [['from', 'Toledo, OH'], ['to', 'Atlanta, GA'], ['l', '24'], ['w', '12 ft 6 in'], ['h', '9'], ['wt', '38,000']]) await t.locator('#pc-' + k).fill(v); await t.locator('#pc button[type=submit]').click(); await t.locator('#pc-list > li').first().waitFor(); await shot(p, 'states-checked-1366');
  await t.locator('.pc-go a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.pickup_city, b.delivery_city, b.length_ft, b.width_ft, b.height_ft, b.weight_lb], ['Toledo, OH', 'Atlanta, GA', '24', '12\' 6"', '9', '38,000'], 'the permit check fills the boxes'); ok(/^Permit and oversize check, a first look\nLikely path: Ohio, Kentucky, Tennessee, Georgia\n/.test(b.description) && /\nKentucky: Permit likely, escort likely\n/.test(b.description), 'states: ' + b.description);
  t = await openTool(p, 'crane-day'); await t.locator('#cd-eg').click(); await t.locator('.cd-quote a').click(); ok(/example/.test(await t.locator('.cd-quote .tool-say').textContent()), 'the crane example is not carried'); await shot(p, 'crane-example-1366');
  await t.locator('#cd-rows input').first().fill('Truck 1 '); await t.locator('#cd-use').click(); await t.locator('.cd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(b.commodity === 'Crane day, 6 trucks' && b.pickup_city === 'Grand Rapids, MI' && b.delivery_city === 'Lansing, MI' && /somewhere else\nTruck 5: Toledo, OH\n/.test(b.description) && /Truck 1, What is on it: Wall panels 1 to 4, Be there at: /.test(b.description) && /Site sheet\n/.test(b.description), 'crane day: ' + b.description);
  t = await openTool(p, 'shutdown'); await t.locator('.sd-quote a').click(); ok(/not ready/.test(await t.locator('.sd-quote .tool-say').textContent()), 'an empty shutdown plan says what is missing'); await t.locator('#sd-eg').click(); await t.locator('#sd-rows input').first().press('End'); await t.locator('#sd-rows input').first().pressSequentially('x'); await t.locator('#sd-use').click(); await t.locator('.sd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(/^Shutdown freight, \d+ pieces$/.test(b.commodity) && b.description.split('\n').length > 3, 'shutdown: ' + b.description);
  t = await openTool(p, 'project'); await t.locator('[data-start=steel]').click(); await t.locator('form .send').click(); ok(await t.locator('#pf-fix').isVisible() && /tools\/project/.test(p.url()), 'the project example is not carried');
  while (await t.locator('.pf-ok:visible').count()) await t.locator('.pf-ok:visible').first().click(); await t.locator('#f-prj-delivery_city').fill('Columbus, OH'); await t.locator('form .send').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(/^Project: /.test(b.commodity) && b.delivery_city === 'Columbus, OH' && b.pieces && b.description.length > 60, 'project: ' + JSON.stringify(b)); await shot(p, 'quote-from-project-1366');
  t = await openTool(p, 'branch'); await t.locator('form .send').click(); ok(await t.locator('#mm-machine-e').isVisible(), 'a branch move asks for what is missing');
  await t.locator('#mm-machine').fill('Two JLG 450AJ lifts'); await t.locator('#mm-from').fill('Toledo, OH'); await t.locator('#mm-to').fill('Lansing, MI'); await t.locator('#mm-by').fill('2099-01-05'); await t.locator('form .send').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(b.commodity === 'Two JLG 450AJ lifts' && b.pickup_city === 'Toledo, OH' && b.delivery_city === 'Lansing, MI' && /--- Machine move ---/.test(b.description) && /Branch transfer/i.test(b.description), 'branch: ' + JSON.stringify(b));
  /* ---- from where to where: the list of cities in the frame, and the cities in the request */
  const type = async (sel, words, want) => { await t.locator(sel).fill(''); await t.locator(sel).pressSequentially(words); await t.locator('.cf-list li').first().waitFor(); const seen = await p.evaluate(() => { const f = document.querySelector('.pt-toolframe'), d = f.contentDocument; return [...d.querySelectorAll('.cf-list li')].every(li => { const q = li.getBoundingClientRect(); return q.bottom <= f.clientHeight && d.elementFromPoint(q.left + 20, q.top + q.height / 2) === li; }); }); ok(seen, sel + ' shows the whole list, nothing cut off or covered'); await t.locator('.cf-list li', { hasText: want }).first().click(); same(await t.locator(sel).inputValue(), want, sel + ' takes the city from the list'); };
  t = await openTool(p, 'crane-day'); await t.locator('#cd-clear').click(); if (await t.locator('#cd-yes').isVisible()) await t.locator('#cd-yes').click(); same([await t.locator('#cd-pickup').inputValue(), await t.locator('#cd-delivery').inputValue(), await t.locator('.cd-own input:visible').count(), await t.locator('#cd-way').isVisible()], ['', '', 0, false], 'Clear empties the cities, and no extra box stands there');
  ok(await t.locator('.cd-form input').first().getAttribute('id') === 'cd-pickup', 'the pickup city is the first box of the crane tool');
  for (const [k, v] of [['date', '2099-03-04'], ['first', '07:00'], ['perPick', '15'], ['between', '10'], ['early', '20']]) await t.locator('#cd-' + k).fill(v); for (let i = 0; i < 3; i++) await t.locator('.cd-picks input').nth(i).fill('2');
  await t.locator('#cd-res').waitFor({ state: 'visible' }); ok(!/Loads in|Pickup:|Delivery/.test(await t.locator('#times').innerText() + await t.locator('#cd-sheet').innerText()), 'the times work without a city, and say nothing of one'); await t.locator('.cd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.pickup_city, b.delivery_city], [undefined, undefined], 'no city typed, none in the request');
  t = await openTool(p, 'crane-day'); await type('#cd-pickup', 'grand r', 'Grand Rapids, MI'); await type('#cd-delivery', 'lans', 'Lansing, MI');
  await t.locator('.cd-link').nth(1).focus(); await p.keyboard.press('Enter'); await p.keyboard.type('toledo'); await t.locator('.cf-list li').first().waitFor(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); same(await t.locator('.cd-own input').nth(1).inputValue(), 'Toledo, OH', 'by keyboard: one truck gets its own pickup'); same(await t.locator('.cd-own input:visible').count(), 1, 'one box, on that truck only');
  same(await t.locator('#cd-tb .cd-from').allTextContents(), ['Loads in Toledo, OH'], 'the table says so'); ok(/Pickup: Grand Rapids, MI\. Delivery: Lansing, MI\./.test(await t.locator('#cd-way').textContent()) && /Loads in\s+Grand Rapids, MI\nTruck 2: Toledo, OH\s+Delivery city\s+Lansing, MI/.test(await t.locator('#cd-sheet').innerText()), 'and the cities are on both sheets'); await t.locator('#cd-s-gate').fill('Gate 4');
  { const [d] = await Promise.all([p.waitForEvent('download'), t.locator('#cd-ics').click()]), x = fs.readFileSync(await d.path(), 'utf8').replace(/\r\n /g, ''); ok(/SUMMARY:Truck 2\\, from Toledo\\, OH/.test(x) && /SUMMARY:Truck 1\\, from Grand Rapids\\, MI/.test(x) && /LOCATION:Lansing\\, MI/.test(x), 'the calendar file has title, place and where it comes from'); }
  await p.emulateMedia({ media: 'print' }); ok(await t.locator('#cd-way').isVisible() && await t.locator('.cd-from').isVisible() && !await t.locator('#cd-pickup').isVisible(), 'the cities print'); await p.emulateMedia({ media: null });
  await t.locator('.cd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.pickup_city, b.delivery_city], ['Grand Rapids, MI', 'Lansing, MI'], 'the cities are in Pickup and Delivery'); ok(/\n\nTrucks that load somewhere else\nTruck 2: Toledo, OH\n\nTruck 1, /.test(b.description) && /Truck 2, What is on it: Not filled in, Be/.test(b.description) && /Site sheet\nGate and hours: Gate 4$/.test(b.description) && !await p.locator('#pt-qf .st-c').count(), 'the other pickup is a clear line in the notes: ' + b.description); await shot(p, 'quote-from-crane-1366');
  await p.reload(); await p.waitForSelector('#pt-dash:not([hidden])'); t = await openTool(p, 'crane-day'); same([await t.locator('#cd-pickup').inputValue(), await t.locator('#cd-delivery').inputValue(), await t.locator('.cd-own input:visible').inputValue()], ['Grand Rapids, MI', 'Lansing, MI', 'Toledo, OH'], 'the saved plan keeps the cities');
  await t.locator('.cd-link').nth(1).click(); same([await t.locator('.cd-own input:visible').count(), await t.locator('.cd-from').count()], [0, 0], 'one tap and it loads with the others again');
  await t.locator('#cd-pickup').fill(''); for (let i = 0; i < 3; i++) { await t.locator('.cd-link').nth(i).click(); await t.locator('.cd-own input').nth(i).fill('Toledo, OH'); } await t.locator('.cd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); ok(b.pickup_city === 'Toledo, OH' && !/somewhere else/.test(b.description), 'the same city typed on every truck is the pickup');
  await p.evaluate(() => localStorage.setItem('efg-crane-day', JSON.stringify({ day: { date: '2099-01-05', first: '08:00', perPick: '10', between: '5', early: '10' }, site: { gate: 'Old gate' }, trucks: [{ id: 'oldplan1', name: 'Old truck', load: 'Beams', picks: '3' }], seq: 2, example: false, edited: false }))); await p.reload(); await p.waitForSelector('#pt-dash:not([hidden])'); t = await openTool(p, 'crane-day'); await t.locator('#cd-res').waitFor({ state: 'visible' }); same([await t.locator('#cd-pickup').inputValue(), await t.locator('.cd-name input').first().inputValue(), await t.locator('#cd-s-gate').inputValue()], ['', 'Old truck', 'Old gate'], 'a plan saved before there were cities still opens');
  t = await openTool(p, 'shutdown'); await type('#sd-pickup', 'tole', 'Toledo, OH'); await type('#sd-delivery', 'gary', 'Gary, IN'); ok(/Pickup: Toledo, OH\. Delivery: Gary, IN\./.test(await t.locator('#sd-way').textContent()), 'the shutdown dates say from where to where'); await t.locator('.sd-quote a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.pickup_city, b.delivery_city], ['Toledo, OH', 'Gary, IN'], 'and so does the request');
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('efg-shutdown-plan')); delete s.lane; localStorage.setItem('efg-shutdown-plan', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('#pt-dash:not([hidden])'); t = await openTool(p, 'shutdown'); await t.locator('#sd-res').waitFor({ state: 'visible' }); same(await t.locator('#sd-pickup').inputValue(), '', 'an old shutdown plan still opens');
  t = await openTool(p, 'steel'); await type('#sl-from', 'gary', 'Gary, IN'); await type('#sl-to', 'tulsa', 'Tulsa, OK'); await t.locator('#sl-send a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.commodity, b.pickup_city, b.delivery_city], ['Steel plate', 'Gary, IN', 'Tulsa, OK'], 'the steel list goes with its cities');
  t = await openTool(p, 'load-plan'); t = await openTool(p, 'steel'); same([await t.locator('#sl-from').inputValue(), await t.locator('#sl-to').inputValue()], ['Gary, IN', 'Tulsa, OK'], 'they are kept with the list'); while (await t.locator('#sl-rows button').count()) await t.locator('#sl-rows button').first().click(); ok(!await t.locator('#sl-from').isVisible(), 'no list, no city boxes');
  t = await openTool(p, 'load-plan'); { const was = [await t.locator('#lp-from').inputValue(), await t.locator('#lp-to').inputValue()]; await type('#lp-from', 'phoe', 'Phoenix, AZ'); await type('#lp-to', 'gary', 'Gary, IN'); await t.locator('#lp-from').fill(was[0]); await t.locator('#lp-to').fill(was[1]); await t.locator('#lp-name').focus(); }
  t = await openTool(p, 'project'); await type('#f-prj-delivery_city', 'colum', 'Columbus, OH'); await t.locator('#f-prj-pickup_city').fill('Gary, IN and Toledo, OH'); await t.locator('#f-prj-pickup_city').blur(); await p.waitForTimeout(400); same([await t.locator('#f-prj-pickup_city').inputValue(), await t.locator('.cf-note:visible').count()], ['Gary, IN and Toledo, OH', 0], 'two places in one box stay as typed');
  t = await openTool(p, 'branch'); await type('#mm-from', 'tole', 'Toledo, OH'); await type('#mm-to', 'lans', 'Lansing, MI');
  t = await openTool(p, 'states'); await type('#pc-from', 'tole', 'Toledo, OH'); await t.locator('#pc-to').fill('30303'); await t.locator('#pc-w').fill('12'); await t.locator('#pc button[type=submit]').click(); await t.locator('#pc-list > li').first().waitFor(); await t.locator('.pc-go a').click(); await p.waitForSelector('.pt-carried'); b = await box(); same([b.pickup_city, b.delivery_city], ['Toledo, OH', 'Atlanta, GA'], 'the permit center reads a ZIP code too');
  t = await openTool(p, 'tiedowns'); await t.locator('#sg-len').fill('30'); await p.waitForTimeout(400); same(await t.locator('[data-o=count]').textContent(), '4', 'the tiedown check counts');
  t = await openTool(p, 'bridge'); for (const [axles, feet, lb] of [['3', '20', '51,000 lb'], ['4', '35', '65,500 lb'], ['4', '36', '66,000 lb'], ['3', '9', '42,500 lb'], ['2', '8', '34,000 lb'], ['5', '51', 'the federal cap']]) { await t.locator('#op-n').selectOption(axles); await t.locator('#op-l').fill(feet); same(await t.locator('[data-o=limit]').textContent(), lb, 'bridge formula, ' + axles + ' axles over ' + feet + ' ft'); }
  await t.locator('#op-l').fill('two'); await p.waitForTimeout(400); ok(/Enter the distance/.test(await t.locator('[data-o=say]').textContent()), 'the bridge check says what is missing');
  for (const [k, to] of [['checklists', 'steel'], ['project', 'steel'], ['shutdown', 'crane-day']]) { t = await openTool(p, k); if (k === 'shutdown') await t.locator('summary', { hasText: 'Settle these' }).click(); await t.locator('a[href="portal.html#/tools/' + to + '"]').click(); await p.waitForFunction(k => { const f = document.querySelector('.pt-toolframe'); const h = f && f.contentDocument && f.contentDocument.documentElement; return h && h.getAttribute('data-tool') === k; }, to); same(p.context().pages().length, 1, k + ' leads to ' + to + ' inside the portal'); }
  t = await openTool(p, 'load-ready'); await t.locator('#lpi-what').check(); ok(/1 of 14/.test(await t.locator('.lp-n').textContent()), 'the ready list ticks');
  same(sent.length, 1, 'no tool sent anything by itself');

  /* ---- urgent: a button on the normal request, not a request of its own */
  await p.evaluate(() => { location.hash = '#/quote/rush'; }); await p.waitForSelector('#pt-qf .ug'); await shot(p, 'urgent-1366');
  ok(await p.locator('.pt-view h2').first().textContent() === 'Request a freight quote' && await p.isChecked('#q-urgent'), 'an old rush link opens the normal request with Urgent on'); same(await p.locator('#pt-qf .req').count(), 4, 'it asks for the same things as any request');
  await p.click('#q-urgent'); same(await p.inputValue('#q-urgent'), '', 'one tap takes it off'); await p.click('#q-urgent');
  await p.fill('#q-name', 'Ann Example'); await p.fill('#q-pickup_city', 'Gary, IN'); await p.fill('#q-delivery_city', 'Tulsa, OK'); await p.selectOption('#q-trailer', 'Flatbed'); ok(await p.isChecked('#q-urgent') && await p.inputValue('#q-urgent') === 'Truck needed ASAP', 'typing does not take it off');
  await p.reload(); await p.waitForSelector('#pt-qf .ug'); await p.click('#pt-nav a[data-v=loads]'); await p.click('#pt-nav a[data-v=quotes]'); await p.waitForSelector('#pt-qf .ug'); ok(await p.isChecked('#q-urgent') && await p.inputValue('#q-pickup_city') === 'Gary, IN', 'a request that waits is still urgent when it comes back');
  await p.click('#pt-qf button[type=submit]'); await p.waitForSelector('.pt-done:not([hidden])');
  same(sent.length, 2, 'the urgent request goes once'); same([(field(sent[1], 'subject') || '').replace(/ \[W-\w+\]$/, ''), field(sent[1], 'urgent'), field(sent[1], 'source')], ['URGENT: Portal quote request: Ann Example at Alpha Steel (made up)', 'Truck needed ASAP', 'portal quote request'], 'marked as tools/URGENT-MARKS.md says');
  if (saved.length) { const x = saved.filter(b => b.fields.urgent); ok(x.length > 0 && x.every(b => b.form === 'portal_quote' && b.fields.urgent === 'Truck needed ASAP'), 'the saved copy carries the same mark'); }
  const said = await p.locator('.pt-done').innerText(); ok(/marked urgent\. No truck is booked until/.test(said) && /Urgent: Truck needed ASAP/.test(said), 'it says it is urgent, and that nothing is booked'); await shot(p, 'urgent-done-1366');
  await p.click('.again'); await p.waitForSelector('#pt-qf'); ok(!await p.isChecked('#q-urgent'), 'the next request is not urgent');

  /* ---- whose numbers */
  const stored = () => p.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(k => /^efg-/.test(k) && !/tools-owner|industry|visit|efg-from|efg-req/.test(k)).sort());
  ok((await stored()).includes('efg-load-plan'), 'a plan is kept while signed in');
  await openTool(p, 'load-plan'); await p.selectOption('#pt-co', cid('2')); await p.waitForSelector('.pt-toolframe:not([data-wait])'); await p.waitForTimeout(200); same(await tool(p).locator('#lp-name').inputValue(), '', 'the other company sees nothing of the first one');
  await tool(p).locator('#lp-name').fill('West plan'); await tool(p).locator('#lp-name').press('Enter'); await p.waitForTimeout(600);
  await p.selectOption('#pt-co', cid('1')); await p.waitForSelector('.pt-toolframe:not([data-wait])'); await p.waitForTimeout(200); same(await tool(p).locator('#lp-name').inputValue(), 'Line 2', 'and the first one gets its own again');
  await tool(p).locator('#lp-to').fill('Typed last'); await p.click('#pt-out'); await p.waitForSelector('#pt-signin:not([hidden])'); await p.waitForTimeout(100);
  same(await stored(), [], 'signing out leaves nothing typed on the device'); same(await p.locator('.pt-toolframe').count(), 0, 'and no tool in the page');
  await typeIn(p, 'bob@example.com'); t = await openTool(p, 'load-plan'); same(await t.locator('#lp-name').inputValue(), '', 'the next person starts clean');
  await t.locator('#lp-name').fill('Of Bob'); await t.locator('#lp-name').press('Enter'); await p.waitForTimeout(600);
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('efg-tools-owner')); o.uid = 'somebody-else'; localStorage.setItem('efg-tools-owner', JSON.stringify(o)); }); await p.goto(base + '/robots.txt'); await p.goto(base + '/portal.html#/tools/load-plan'); await p.waitForSelector('.pt-toolframe:not([data-wait])'); same(await tool(p).locator('#lp-name').inputValue(), '', 'numbers of another sign-in are wiped, not shown');

  /* ---- a shared plan, and a tool opened by its own address */
  t = tool(p); await t.locator('#lp-try').click(); await t.locator('#lp-copy').click(); await t.locator('#lp-copied', { hasText: /./ }).waitFor(); const link = await t.locator('#lp-link').inputValue().catch(() => '') || await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(/portal-tool-load-plan\.html#plan=/.test(link), 'the plan link: ' + link.slice(0, 80));
  let g = await fresh(); await g.goto(link || base + '/' + doc('load-plan')); await g.waitForURL(/portal\.html#\/tools\/load-plan/); await g.waitForSelector('#pt-pw-email'); ok(await g.locator('#pt-signin').isVisible() && await g.locator('.pt-toolframe').count() === 0, 'the link asks for a sign-in first'); await typeIn(g, 'ann@example.com'); await g.waitForSelector('.pt-toolframe:not([data-wait])'); ok(/came with the link/.test(await tool(g).locator('#lp-note').textContent()) && await tool(g).locator('#lp-name').inputValue() === 'Example plan', 'then it opens the plan');
  await tool(g).locator('#lp-over').click(); await g.waitForFunction(() => location.hash === '#/tools/load-plan'); ok(true, 'started over, the address lets go of the shared plan');

  /* ---- messages from anywhere else are not heard */
  await g.evaluate(() => { window.postMessage({ efgTool: 'load-plan', do: 'carry', fields: { commodity: 'Planted' } }, location.origin); }); await g.waitForTimeout(100); ok(!/quote/.test(g.url()), 'a message that is not from the open tool does nothing');
  const cleaned = await g.evaluate(() => EFGTools.clean({ commodity: 'A\u0000B', email: 'x@y.zz', access_key: 'k', subject: 's', pieces: '1234567890123456', pickup_date: 'soon', description: 5 })); same(cleaned, { commodity: 'A B', pieces: '123456789012' }, 'only the known boxes, cut to size'); await g.context().close();

  /* ---- a tool that does not load */
  g = await fresh(); await g.route(/portal-tool-metric\.html/, r => r.abort()); await g.clock.install(); await signIn(g); await g.evaluate(() => { location.hash = '#/tools/metric'; }); await g.waitForSelector('.pt-toolframe', { state: 'attached' }); await g.clock.fastForward(13000); await g.waitForSelector('.pt-toolwait button'); ok(/did not open/.test(await g.locator('.pt-toolwait').textContent()), 'it says so and offers to try again'); await shot(g, 'did-not-open'); await g.context().close();

  /* ---- the demo */
  g = await fresh(); await g.goto(base + '/robots.txt'); await g.evaluate(() => localStorage.setItem('efg-load-plan', '{"t":' + Date.now() + ',"name":"Mine","rows":[]}')); g.loaded.length = 0;
  await g.goto(base + '/portal-sample.html'); same(await g.locator('#pt-nav a').allTextContents(), ['Home', 'Loads', 'Quotes', 'Tools', 'Account', 'What\u2019s new'], 'the demo has the menu'); await g.click('#pt-nav a[data-v=tools]'); await g.waitForSelector('.pt-tools'); await shot(g, 'sample-list');
  for (const k of KEYS) { t = await openTool(g, k); await t.locator(MARK[k]).first().waitFor({ state: 'visible' }); ok(await g.locator('.sp-strip').isVisible(), 'the demo opens ' + k + ', under the sample notice'); const said = await t.locator('body').innerText(); ok(!/sign(ed)? out/i.test(said), 'the demo says nothing of signing out: ' + k); if (/sign out/.test(read(doc(k))) && k !== 'load-ready') ok(/What you type is not sent to us\./.test(said), 'the demo says what is typed is not sent: ' + k); }
  t = await openTool(g, 'load-plan'); same(await t.locator('#lp-name').inputValue(), '', 'the demo shows nothing real that is on the device');
  t = await openTool(g, 'how-many'); await t.locator('#tf-go').click(); await g.waitForSelector('.pt-carried'); ok(/^\d+$/.test(await g.locator('#pt-qf [name=pieces]').inputValue()) && await g.locator('#pt-qf [name=pickup_city]').inputValue() === '' && /nothing is sent/.test(await g.locator('#q-off').innerText()), 'the demo puts the numbers in the request, and says nothing is sent'); await shot(g, 'sample-carried');
  await g.evaluate(() => { location.hash = '#/quote/rush'; }); await g.waitForFunction(() => { const u = document.querySelector('#q-urgent'); return u && u.checked; }); await g.click('#pt-nav a[data-v=loads]'); await g.waitForSelector('#pt-list'); await g.goto(base + '/robots.txt'); ok(/"Mine"/.test(await g.evaluate(() => localStorage.getItem('efg-load-plan'))), 'what was on the device is back after the demo');
  ok(!g.loaded.some(u => /^http/.test(u) && /supabase|web3forms/.test(u)), 'the demo reaches no server of ours'); await g.context().close();

  /* ---- keyboard: from the menu into a tool and to the request */
  g = await fresh(); await signIn(g); await g.focus('#pt-nav a[data-v=tools]'); await g.keyboard.press('Enter'); await g.waitForSelector('.pt-tools'); await g.keyboard.press('Tab'); await g.keyboard.press('Enter'); await g.waitForSelector('.pt-toolframe:not([data-wait])'); ok(/tools\/load-plan/.test(g.url()), 'the keyboard opens the first tool');
  let inside = false; for (let i = 0; i < 9 && !inside; i++) { await g.keyboard.press('Tab'); inside = await g.evaluate(() => document.activeElement.tagName === 'IFRAME' && document.activeElement.contentDocument.activeElement.tagName === 'INPUT'); } ok(inside, 'Tab goes on into the tool');
  await g.context().close();

  /* ---- widths, dark, contrast */
  const LUM = () => {      // text of the parent page whose contrast is under 4.5 (3 for large)
    const c = s => (s.match(/[\d.]+/g) || []).map(Number), lum = a => a.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const back = e => { for (; e; e = e.parentElement) { const b = c(getComputedStyle(e).backgroundColor); if (b.length === 3 || b[3] > .9) return b; } return [255, 255, 255]; }, out = [];
    document.querySelectorAll('#pt-view *, .pt-toolhost *').forEach(e => { if (e.tagName === 'OPTION' || e.tagName === 'OPTGROUP' || !e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return; const s = getComputedStyle(e), a = lum(c(s.color)), b = lum(back(e)), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), big = parseFloat(s.fontSize) >= 24 || parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700; if (r < (big ? 3 : 4.5)) out.push(e.tagName + ' ' + e.textContent.trim().slice(0, 30) + ' ' + r.toFixed(2)); });
    return out;
  };
  for (const [w, h, dark] of [[360, 740], [390, 844], [390, 844, 1], [768, 1024], [1366, 900, 1], [1920, 1080], [2560, 1440], [3440, 1440]]) {
    const at = w + (dark ? ' dark' : ''); g = await fresh({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light' }); await signIn(g); await g.evaluate(() => { location.hash = '#/tools'; }); await g.waitForSelector('.pt-tools');
    ok(await noSide(g), at + ' list fits'); same(await g.evaluate(LUM), [], at + ' list contrast'); ok(await g.locator('.pt-tool').evaluateAll(a => a.every(e => e.getBoundingClientRect().height >= 44)), at + ' rows are easy to press'); await shot(g, 'list-' + at);
    for (const k of KEYS) {
      t = await openTool(g, k); await t.locator(MARK[k]).first().waitFor({ state: 'visible' }); await g.evaluate(() => document.querySelector('.pt-toolframe').contentDocument.fonts.ready.then(() => 0)); await g.waitForTimeout(200); const read1 = () => g.evaluate(() => { const f = document.querySelector('.pt-toolframe'), d = f.contentDocument; return [f.clientHeight, Math.ceil(d.body.getBoundingClientRect().height), d.documentElement.scrollWidth - f.contentWindow.innerWidth]; }), a = await read1(); await g.waitForTimeout(80); const z = await read1();
      ok(await noSide(g) && z[2] <= 1, at + ' ' + k + ' fits across: ' + z); ok(a[0] === z[0] && Math.abs(z[0] - z[1]) < 3, at + ' ' + k + ' keeps its height: ' + a + ' / ' + z); same(await g.evaluate(LUM), [], at + ' ' + k + ' contrast around it');
      if (w === 360 || w === 390 || w === 2560) await shot(g, k + '-' + at);
    }
    await g.evaluate(() => { location.hash = '#/quote/rush'; }); await g.waitForSelector('.ug'); ok(await noSide(g), at + ' urgent fits'); same(await g.evaluate(LUM), [], at + ' urgent contrast'); await shot(g, 'urgent-' + at); await g.context().close();
  }

  /* ---- print */
  g = await fresh(); await signIn(g); t = await openTool(g, 'metric'); await g.evaluate(() => { document.querySelector('.pt-toolframe').contentWindow.print = () => { window.printed = (window.printed || 0) + 1; }; }); await g.click('.pt-toolprint'); same(await g.evaluate(() => window.printed), 1, 'Print prints the tool, not the portal');
  for (const [k, b] of [['load-plan', '#lp-print'], ['crane-day', '#cd-print'], ['shutdown', '#sd-print'], ['load-ready', '[data-lp=print]'], ['checklists', '[data-print]']]) {
    t = await openTool(g, k); same(await g.locator('.pt-toolprint').count(), 0, k + ' has its own print button only'); await g.evaluate(() => { window.printed = 0; document.querySelector('.pt-toolframe').contentWindow.print = () => { window.printed++; }; });
    const eg = { 'load-plan': '#lp-try', 'crane-day': '#cd-eg', shutdown: '#sd-eg' }[k]; if (eg) await t.locator(eg).click(); await t.locator(b).first().click(); same(await g.evaluate(() => window.printed), 1, k + ' prints');
  }

  same(outside, [], 'nothing else left the page'); same(noise, [], 'no errors in the console');
  await browser.close(); server.close();
  console.log((fail ? fail + ' of ' : 'ok, ') + n + ' checks' + (fail ? ' failed' : '')); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.stack); process.exit(1); });
