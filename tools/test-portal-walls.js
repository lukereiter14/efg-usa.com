// One customer never sees another's records on this page.  node tools/test-portal-walls.js   (needs Playwright and Chromium)
// Everything outside this folder is caught: a made-up sign-in service and a made-up office answer. No real portal, form or person is touched.
// SHOTS=folder saves pictures at each width. The database side is tested in the HQ repository (ci/walls.sh).
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const html = fs.readFileSync(path.join(root, 'portal.html'), 'utf8'), js = fs.readFileSync(path.join(root, 'assets/portal.js'), 'utf8');

// ---- the files: no outside script beside a signed-in customer, and no address of a file
ok(!/<script[^>]+src="https?:/i.test(html) && !/lfeeder|ldfdr|googletagmanager|jsdelivr|unpkg/i.test(html + js), 'no outside script on the sign-in page');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => "'sha256-" + require('crypto').createHash('sha256').update(m[1]).digest('base64') + "'"), allowed = (/http-equiv="Content-Security-Policy"[^>]*script-src ([^;]*);/.exec(html) || [])[1];
ok(inline.length === 1 && allowed === "'self' " + inline[0] && !/ on(submit|click|load|error)=/.test(html), 'the page lets only its own scripts run, and the one short script in the page by its fingerprint. Changed that script? Its new fingerprint goes in the policy: ' + inline);
ok(!/createSignedUrl|getPublicUrl|\/storage\/v1\//.test(js), 'the page asks for no file address');
ok(!/already has an account\.|not have this email set up/.test(js), 'the page does not say who has an account');
const sha = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'assets/supabase-2.45.4.js'))).digest('hex');
ok(sha === '8596965fe918e656600a1b568d3a168f5c0d3d22a600886bb6f44a6555db01e7', 'our copy of the sign-in library is the published one');

// ---- a made-up portal: three people, three companies
const CO = { a: ['11111111-1111-4111-8111-111111111111', 'Alpha Steel (made up)'], b: ['22222222-2222-4222-8222-222222222222', 'Alpha Steel Co (made up)'], c: ['33333333-3333-4333-8333-333333333333', 'Third Plant (made up)'] };
const PEOPLE = { ann: ['a'], bob: ['b'], cat: ['a', 'c'] }, uid = p => ({ ann: 'a', bob: 'b', cat: 'c' })[p].repeat(8) + '-0000-4000-8000-000000000000';
const calls = [], outside = [];
const session = p => ({ access_token: 'token.' + p + '.abcdefghijklmnop', refresh_token: 'refresh-' + p, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: uid(p), email: p + '@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
const live = k => ({ ref: 'EFG-LIVE-' + k.toUpperCase(), number: 'RV-' + k.toUpperCase(), stage: 'in_transit', origin: { city: 'Gary', state: 'IN' }, destination: { city: 'Tulsa', state: 'OK' }, equipment: 'Flatbed', pickup_date: '2026-12-22', delivery_date: null, last: null, expected_at: null });
let papersDown = false;
const signups = [];
async function answer(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': 'content-disposition' };
  const json = (body, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(body) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  const who = (/token\.(\w+)\./.exec(q.headers().authorization || '') || [])[1], mine = PEOPLE[who] || [];
  if (u.pathname === '/auth/v1/token') { const p = q.postDataJSON().email.split('@')[0]; return PEOPLE[p] ? json(session(p)) : json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400); }
  if (u.pathname === '/auth/v1/signup') { signups.push(1); return json({ code: 422, error_code: 'user_already_exists', msg: 'User already registered' }, 422); }
  if (u.pathname === '/auth/v1/otp') return json({ code: 422, error_code: 'otp_disabled', msg: 'Signups not allowed for otp' }, 422);
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/rest/v1/companies') return json(mine.map(k => ({ id: CO[k][0], name: CO[k][1] })));
  if (u.pathname === '/rest/v1/loads') { const id = (/eq\.(.*)/.exec(u.searchParams.get('ref') || '') || [])[1]; return json(mine.map(k => ({ id: k.repeat(8) + '-1111-4000-8000-000000000000', company_id: CO[k][0], ref: 'WEB-' + k.toUpperCase(), status: 'booked', origin: 'Erie, PA', destination: 'Reno, NV', pickup_date: '2026-12-20' })).filter(r => !id || r.ref === id)); }
  if (u.pathname === '/functions/v1/portal-loads') {
    const b = q.postData() ? JSON.parse(q.postData()) : {}; calls.push({ who, ...b });
    const k = b.company ? mine.find(x => CO[x][0] === b.company) : mine.length === 1 ? mine[0] : null;
    if (!k) return json({ error: 'unavailable' }, 403);
    if (b.do === 'papers') return papersDown ? json({ error: 'unavailable' }, 403) : json({ papers: [{ paper: 'paper-' + k, kind: 'bol', ref: 'EFG-LIVE-' + k.toUpperCase(), number: null, date: '2026-12-22T10:00:00Z' }] });
    if (b.do === 'link') return b.paper === 'paper-' + k && !papersDown ? json({ link: k.repeat(64), expires_at: 'x' }) : json({ error: 'unavailable' }, 403);
    if (b.do === 'open') return b.link === k.repeat(64) ? route.fulfill({ status: 200, headers: { ...h, 'content-disposition': 'attachment; filename="EFG-LIVE-' + k.toUpperCase() + '-BOL.pdf"' }, contentType: 'application/pdf', body: '%PDF-1.4 ' + k }) : json({ error: 'unavailable' }, 403);
    return json({ loads: [live(k)].concat(Array.from({ length: 12 }, (_, i) => ({ ...live(k), ref: 'EFG-OLD-' + k.toUpperCase() + i, number: 'RX-' + k.toUpperCase() + i, stage: 'delivered', pickup_date: '2026-11-0' + (1 + i % 9) }))) });      // enough of them for the search to be there
  }
  outside.push(q.url()); return route.abort();
}

(async () => {
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [];
  const world = async (opt = {}) => { const c = await browser.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 }, ...opt }); await c.addInitScript(() => { try { if (!/sample/.test(location.pathname)) sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} });  await c.route(u => !u.href.startsWith(base), answer); return c; };
  const open = async (c, hash = '') => { const p = await c.newPage(); p.on('console', m => { if (/Content Security Policy/i.test(m.text())) noise.push(m.text()); }); p.on('pageerror', e => noise.push(String(e))); await p.goto(base + '/portal.html' + hash); return p; };
  const signIn = async (p, who) => { await p.fill('#pt-pw-email', who + '@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#ap-loads > :not(.ap-wait)', { state: 'attached' }); home = await seen(p); await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list'); };      // the first screen is read before anything else is pressed
  let home = '';
  const seen = p => p.evaluate(() => document.body.innerText + document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''));

  // one after the other on the same computer: nothing of the first is left for the second
  let c = await world(), p = await open(c);
  await signIn(p, 'ann');
  ok(/WEB-A/.test(await seen(p)) && /EFG-LIVE-A|RV-A/.test(await seen(p)), 'Ann sees her own loads');
  await p.fill('#pt-q', 'secret search'); await p.fill('#pt-q', 'RV-A');
  await p.click('#pt-me'); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-email', { state: 'visible' });
  ok(!/WEB-A|RV-A|Alpha Steel|ann@/.test((await seen(p)).replace(/value="[^"]*"/g, '')), 'signed out: nothing of Ann in the page');
  ok(await p.evaluate(() => !JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes('ann@')), 'signed out: nothing of Ann in the browser');
  await signIn(p, 'bob'); ok(/RV-B/.test(home) && !/WEB-A|RV-A|Alpha Steel \(|ann@/.test(home), 'the first screen shows Bob his own and nothing of Ann');
  let t = await seen(p);
  ok(/WEB-B/.test(t) && /RV-B/.test(t) && !/WEB-A|RV-A/.test(t), 'Bob sees his own loads and none of Ann\'s');
  ok(await p.inputValue('#pt-q') === '', 'the search Ann typed is gone');
  // guessed addresses
  for (const h of ['#/load/WEB-A', '#/load/live:EFG-LIVE-A', '#/load/' + 'a'.repeat(8) + '-1111-4000-8000-000000000000', '#/load/NOT-THERE']) {
    await p.evaluate(x => { location.hash = x; }, h); await p.waitForFunction(() => /can\u2019t find that load|WEB-|RV-/.test(document.querySelector('#pt-view').innerText) && document.querySelector('#pt-view').getAttribute('data-view') === 'load');
    ok(/We can\u2019t find that load/.test(await p.innerText('#pt-view')) || /WEB-B/.test(await p.innerText('#pt-view')), 'a guessed address: ' + h);
    ok(!/WEB-A|RV-A|LIVE-A/.test(await p.innerText('#pt-view')), 'a guessed address shows nothing of Ann: ' + h);
    await p.evaluate(() => { location.hash = '#/loads'; }); await p.waitForSelector('#pt-list');
  }
  // two tabs: signing out in one closes the other; someone else signing in replaces it
  const p2 = await open(c, '#/loads'); await p2.waitForSelector('#pt-list');
  await p2.click('#pt-me'); await p2.click('#pt-out'); await p2.waitForSelector('#pt-pw-email', { state: 'visible' });
  await p.waitForSelector('#pt-pw-email', { state: 'visible', timeout: 5000 }).then(() => ok(true), () => ok(false, 'the other tab still shows loads after sign out'));
  ok(!/WEB-B|RV-B/.test(await seen(p)), 'the other tab let go of the loads');
  await signIn(p2, 'bob'); await p.reload(); await p.waitForSelector('#pt-list');
  await p2.evaluate(s => { localStorage.setItem(Object.keys(localStorage).find(k => /auth-token/.test(k)), s); }, JSON.stringify(session('ann')));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForFunction(() => /RV-A/.test(document.body.innerText), null, { timeout: 5000 }).then(() => ok(true), () => ok(false, 'a tab keeps the old person\'s loads after someone else signed in'));
  ok(!/WEB-B|RV-B/.test(await seen(p)), 'nothing of the old person stays');
  await c.close();

  // papers: a link asked for at the tap, used once, never in the page
  c = await world(); p = await open(c); await signIn(p, 'ann'); calls.length = 0;
  await p.evaluate(() => { location.hash = '#/load/live:EFG-LIVE-A'; }); await p.waitForSelector('.pt-dl');
  ok(!calls.some(x => x.do === 'link'), 'no link is made before the tap');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('.pt-dl')]);
  ok(d.suggestedFilename() === 'EFG-LIVE-A-BOL.pdf' && d.url().startsWith('blob:'), 'the paper is handed over as a file, with no address: ' + d.url().slice(0, 40));
  ok(calls.filter(x => x.do === 'link').length === 1 && calls.filter(x => x.do === 'open').length === 1, 'one link, used once');
  ok(!(await seen(p)).includes('a'.repeat(64)), 'the link is not in the page');
  papersDown = true; await p.click('.pt-dl'); await p.waitForSelector('.pt-derr', { state: 'visible' }); ok(/That did not open/.test(await p.innerText('.pt-docs')), 'a dead link says so plainly'); papersDown = false;
  await c.close();

  // one person, two companies: one at a time
  c = await world(); p = await open(c); await signIn(p, 'cat'); ok(/RV-A/.test(home) && !/WEB-C|RV-C/.test(home), 'two companies: the first screen shows the first only'); t = await seen(p);
  ok(/WEB-A/.test(t) && /RV-A/.test(t) && !/WEB-C|RV-C/.test(t), 'two companies: the first only');
  await p.selectOption('#pt-co', CO.c[0]); await p.waitForFunction(() => /RV-C/.test(document.querySelector('#pt-view').innerText));
  t = await p.innerText('#pt-view'); ok(/WEB-C/.test(t) && !/WEB-A|RV-A/.test(t), 'two companies: the other only');
  ok(calls.filter(x => x.who === 'cat').every(x => x.company === CO.a[0] || x.company === CO.c[0]), 'each question names the company');
  await c.close();

  // the same screen whether or not an address is known
  c = await world(); p = await open(c);
  await p.click('#pt-tab-new'); await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#pt-sent', { state: 'visible' });
  ok(signups.length === 1 && /Check your email/.test(await p.innerText('#pt-sent')), 'an address with an account: the same screen as a new one');
  await p.reload(); await p.click('#pt-pw-link'); await p.fill('#pt-email', 'nobody@example.com'); await p.click('#pt-signin-form button[type=submit]'); await p.waitForSelector('#pt-sent', { state: 'visible' }); ok(true);
  await c.close();

  // looks: every width, no sideways scroll, labels, keyboard
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    c = await world({ viewport: { width: w, height: 900 } }); p = await open(c); await signIn(p, 'cat');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' wide: no sideways scroll on the list');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'list-' + w + '.png') });
    await p.evaluate(() => { location.hash = '#/load/live:EFG-LIVE-A'; }); await p.waitForSelector('.pt-dl');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' wide: no sideways scroll on the load');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'load-' + w + '.png'), fullPage: w < 800 });
    if (w === 1366) { await p.focus('#pt-co'); ok(await p.evaluate(() => document.activeElement.labels[0].innerText === 'Company'), 'the company list has its label'); ok(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#pt-co')); return c.color !== c.backgroundColor && c.color !== 'rgb(255, 255, 255)'; }), 'the company name can be read'); await p.focus('.pt-dl'); const [k] = await Promise.all([p.waitForEvent('download'), p.keyboard.press('Enter')]); ok(!!k, 'a paper opens with the keyboard'); }
    await c.close();
  }
  ok(outside.length === 0, 'nothing else was asked for: ' + outside.join(' ').slice(0, 300));
  ok(noise.length === 0, 'no blocked script, style or error: ' + noise.join(' | ').slice(0, 500));
  await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
