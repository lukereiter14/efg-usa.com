// The log in page: every way in, what is sent, and how it looks.  node tools/test-portal-login.js   (needs Playwright and Chromium)
// Everything outside this folder is caught and answered here by a made-up sign-in service. No real portal, form or person is touched.
// ROOT=folder runs the same paths on another copy and SENT=file writes down every call, so two copies can be compared. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT || path.join(__dirname, '..'), OLD = !!process.env.ROOT, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const sent = [], outside = [], noise = [];
const user = { id: 'a'.repeat(8) + '-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} };
const sess = () => ({ access_token: 'token.ann.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });
let down = false;
async function service(route) {
  const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json = (b, s = 200) => route.fulfill({ status: s, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
  if (!/supabase\.co$/.test(u.hostname)) { outside.push(q.url()); return route.abort(); }
  if (/^\/auth/.test(u.pathname)) { sent.push(q.method() + ' ' + u.pathname + u.search + ' ' + (q.postData() || '').replace(/"code_challenge":"[^"]*"/, '"code_challenge":"x"')); if (down) return json({ msg: 'down' }, 500); }
  const b = q.postData() && /json/.test(q.headers()['content-type'] || '') ? JSON.parse(q.postData()) : {};
  if (u.pathname === '/auth/v1/token') return b.password === 'made-up-word' ? json(sess()) : json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
  if (u.pathname === '/auth/v1/signup') return json(user);
  if (u.pathname === '/auth/v1/otp' || u.pathname === '/auth/v1/recover') return json({});
  if (u.pathname === '/auth/v1/verify') return (b.token || b.token_hash) === '000000' ? json({ error_code: 'otp_expired', msg: 'expired' }, 403) : json(sess());
  if (u.pathname === '/auth/v1/user') return json(user);
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: h });
  if (u.pathname === '/rest/v1/companies') return json([{ id: '1', name: 'Alpha Steel (made up)' }]);
  if (u.pathname === '/functions/v1/portal-loads') return json({ loads: [] });
  return json([]);
}
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), shots = process.env.SHOTS;
  const start = async (opt = {}, hash = '') => { const c = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', ...opt }); await c.route(u => !u.href.startsWith(base), service); const p = await c.newPage(); p.on('pageerror', e => noise.push(String(e))); p.on('console', m => { if (/Content Security/.test(m.text())) noise.push(m.text()); }); await p.goto(base + '/portal.html' + hash); return p; };
  const see = (p, s) => p.waitForSelector(s, { state: 'visible', timeout: 5000 }).then(() => ok(true), () => ok(false, 'not seen: ' + s));
  const text = (p, s) => p.innerText(s), snap = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png') }); };
  const end = p => p.context().close();
  for (const width of [1366, 390]) {
    const view = { viewport: { width, height: width < 500 ? 844 : 768 } };
    // password: nothing, a bad email, no password, the wrong one, the right one, out again
    let p = await start(view); await see(p, '#pt-pw-form'); await snap(p, 'in');
    await p.click('#pt-pw-go'); ok(await text(p, '#pt-pw-e') === 'Add your email.', 'no email'); ok(await p.evaluate(() => document.activeElement.id) === 'pt-pw-email', 'the email field is picked');
    if (!OLD) { const y = await p.evaluate(() => ['#pt-pw-email', '#pt-pw-e', '#pt-pw'].map(s => document.querySelector(s).getBoundingClientRect().top)); ok(y[0] < y[1] && y[1] < y[2], 'the words about the email stand under the email'); ok(await p.getAttribute('#pt-pw-email', 'aria-invalid') === 'true' && /pt-pw-e\b/.test(await p.getAttribute('#pt-pw-email', 'aria-describedby')), 'the field is tied to its words'); }
    await snap(p, 'noemail');
    await p.fill('#pt-pw-email', 'ann@example'); await p.click('#pt-pw-go'); ok(/should look like/.test(await text(p, '#pt-pw-e')), 'a bad email');
    await p.fill('#pt-pw-email', 'ann@example.com'); ok(await p.isHidden('#pt-pw-e') && !await p.getAttribute('#pt-pw-email', 'aria-invalid'), 'typing clears the words');
    await p.click('#pt-pw-go'); ok(await text(p, '#pt-pw-e') === 'Enter your password.', 'no password');
    if (!OLD) { const y = await p.evaluate(() => ['#pt-pw', '#pt-pw-e', '#pt-pw-go'].map(s => document.querySelector(s).getBoundingClientRect().top)); ok(y[0] < y[1] && y[1] < y[2], 'the words about the password stand under it'); }
    await p.fill('#pt-pw', 'wrong-word'); await p.press('#pt-pw', 'Enter'); await see(p, '#pt-pw-e'); ok(/did not match/.test(await text(p, '#pt-pw-e')), 'the wrong password'); await snap(p, 'wrong');
    down = true; await p.click('#pt-pw-go'); await p.waitForFunction(() => /not working right now/.test(document.querySelector('#pt-pw-e').textContent)).then(() => ok(true), () => ok(false, 'our own fault is said')); down = false; await snap(p, 'down');
    await p.click('#pt-pw-form .pt-show'); ok(await p.getAttribute('#pt-pw', 'type') === 'text' && await text(p, '#pt-pw-form .pt-show') === 'Hide', 'show password'); await p.click('#pt-pw-form .pt-show');
    await p.fill('#pt-pw', 'made-up-word'); await p.press('#pt-pw', 'Enter'); await see(p, '#pt-dash'); ok(await p.isHidden('#pt-signin'), 'the log in is gone once in');
    await see(p, '.ab h1'); await see(p, '#pt-nav'); ok(await p.locator('h1:visible').count() === 1, 'one heading at the top, signed in'); await p.waitForSelector('#pt-view h2'); await snap(p, 'dash');
    await p.reload(); await see(p, '#pt-dash'); ok(await p.isHidden('#pt-signin'), 'already signed in: straight to the loads');
    await p.click('#pt-me'); await p.click('#pt-out'); await see(p, '#pt-pw-form'); await p.waitForFunction(() => document.querySelector('#pt-say').textContent === 'You are signed out.').then(() => ok(true), () => ok(false, 'signing out is said'));
    ok(await p.locator('h1:visible').count() === 1 && (OLD || await p.isHidden('#pt-nav')), 'one heading at the top, signed out');
    if (!OLD) ok(await p.evaluate(() => getComputedStyle(document.querySelector('#pt-say').parentNode).display !== 'none'), 'the spoken line can be heard on the log in');
    await end(p);
    // a new account, then the code
    p = await start(view); await p.click('#pt-tab-new'); ok(await p.getAttribute('#pt-tab-new', 'aria-pressed') === 'true' && await p.getAttribute('#pt-pw', 'autocomplete') === 'new-password' && /work email/.test(await text(p, '#pt-lede')), 'create account'); await snap(p, 'new');
    await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'short'); await p.click('#pt-pw-go'); ok(/8 or more/.test(await text(p, '#pt-pw-e')), 'a short password');
    await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await see(p, '#pt-sent'); ok(await text(p, '#pt-sent-to') === 'ann@example.com' && await p.isVisible('#pt-sent-had') && await text(p, '#pt-code-go') === 'Confirm and sign in', 'check your email'); await snap(p, 'sent');
    await p.fill('#pt-code', '12'); await p.click('#pt-code-go'); ok(/numbers only/.test(await text(p, '#pt-code-e')), 'a code that is no code');
    await p.fill('#pt-code', '000000'); await p.click('#pt-code-go'); await see(p, '#pt-code-e'); ok(/did not work/.test(await text(p, '#pt-code-e')), 'the wrong code'); await snap(p, 'badcode');
    await p.fill('#pt-code', '123456'); await p.click('#pt-code-go'); await see(p, '#pt-dash'); await end(p);
    // forgot, code, new password
    p = await start(view); await p.click('#pt-pw-forgot'); ok(/Enter your email above/.test(await text(p, '#pt-pw-e')), 'forgot asks for the email first');
    await p.fill('#pt-pw-email', 'ann@example.com'); await p.click('#pt-pw-forgot'); await see(p, '#pt-sent'); await p.fill('#pt-code', '123456'); await p.click('#pt-code-go'); await see(p, '#pt-newpw-form'); ok(await p.isHidden('#pt-dash'), 'the loads stay shut until the new password is saved'); await snap(p, 'newpw');
    await p.fill('#pt-newpw', 'abc'); await p.click('#pt-newpw-form button[type=submit]'); ok(/8 or more/.test(await text(p, '#pt-newpw-e')), 'a short new password');
    await p.fill('#pt-newpw', 'made-up-word'); await p.click('#pt-newpw-form button[type=submit]'); await see(p, '#pt-dash'); await end(p);
    // an emailed link, asked for
    p = await start(view); await p.fill('#pt-pw-email', 'ann@example.com'); await p.click('#pt-pw-link'); await see(p, '#pt-signin-form'); ok(await p.inputValue('#pt-email') === 'ann@example.com' && await p.isHidden('#pt-pw-form'), 'the email comes along'); await snap(p, 'link');
    await p.click('#pt-link-back'); await see(p, '#pt-pw-form'); await p.click('#pt-pw-link'); await p.fill('#pt-email', 'x'); await p.click('#pt-signin-form button[type=submit]'); await see(p, '#pt-email-e'); await snap(p, 'linkbad');
    await p.fill('#pt-email', 'ann@example.com'); await p.click('#pt-signin-form button[type=submit]'); await see(p, '#pt-sent'); await p.click('#pt-sent-back'); await see(p, '#pt-pw-form'); await end(p);
    // a link opened: sign in, a new password, and one already used
    p = await start(view, '#/enter/email/' + 'k'.repeat(20)); await see(p, '#pt-enter'); ok(await p.isHidden('#pt-pw-form') && await p.isHidden('#pt-tabs') && !/enter/.test(p.url()), 'an emailed link waits for the button'); await snap(p, 'enter'); await p.click('#pt-enter-go'); await see(p, '#pt-dash'); await end(p);
    p = await start(view, '#/enter/recovery/' + 'k'.repeat(20)); await see(p, '#pt-enter'); ok(await text(p, '#pt-enter-h') === 'Choose a new password', 'a reset link'); await p.click('#pt-enter-go'); await see(p, '#pt-newpw-form'); await end(p);
    p = await start(view, '#/enter/email/' + 'k'.repeat(20)); down = true; await p.click('#pt-enter-go'); await see(p, '#pt-enter-e'); down = false; await p.click('#pt-enter-back'); await see(p, '#pt-pw-form'); await end(p);
  }
  if (!OLD) {
    const html = fs.readFileSync(path.join(root, 'portal.html'), 'utf8'), login = html.slice(html.indexOf('<main class="si"'), html.indexOf('<div class="ap"')), js = fs.readFileSync(path.join(root, 'assets/portal.js'), 'utf8'), look = fs.readFileSync(path.join(root, 'assets/tech-login.js'), 'utf8');
    for (const id of new Set([...js.matchAll(/\$\('#(pt-[\w-]+)'/g)].map(m => m[1]))) if (!new RegExp('id="' + id + '"').test(js)) ok(html.split('id="' + id + '"').length === 2, 'once in the page: ' + id);
    ok(!/fetch\(|XMLHttp|sendBeacon|\.value|submit/.test(look.replace(/\/\*[\s\S]*?\*\//g, '')), 'the look script reads and sends nothing');
    ok(/name="email"[^>]*autocomplete="username"/.test(login) && /name="password" type="password" autocomplete="current-password"/.test(login), 'a password manager knows the fields');
    ok(login.length > 2000 && login.indexOf('pt-pw-form') < login.indexOf('href="portal-sample.html"') && /href="portal-sample\.html">Try the sample portal</.test(login), 'the form first, then the way to the sample');
    ok(!/broker|partner|automatic|\$\d|%|\blive\b|[\u2014\u2013]/i.test(login.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/aria-live|href="[^"]*"/g, '')), 'the words keep the rules');
    for (const [width, height] of [[360, 740], [390, 664], [768, 1024], [1000, 800], [1240, 800], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440]]) for (const colorScheme of ['light', 'dark']) {
      const p = await start({ viewport: { width, height }, colorScheme }); await see(p, '#pt-pw-form');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' wide: no sideways scroll');
      ok(await p.evaluate(() => document.querySelector('#pt-pw-go').getBoundingClientRect().bottom <= innerHeight), width + ' by ' + height + ': the form is on the first screen');
      ok(await p.evaluate(() => [...document.querySelectorAll('#pt-signin input,#pt-signin button,#pt-signin summary,#pt-signin a')].filter(e => e.offsetParent).every(e => e.getBoundingClientRect().height >= 43.5)), width + ' wide: everything to press is 44 high');
      if (colorScheme === 'dark') { ok(await p.evaluate(() => { const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05), under = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$/.test(c)) return c; } return 'rgb(255,255,255)'; }; return lum(getComputedStyle(document.body).backgroundColor) < .05 && [...document.querySelectorAll('#pt-signin h2,#pt-signin p,#pt-signin li,#pt-signin label,#pt-signin button,#pt-signin a,.ab a,.af a,.af p')].filter(e => e.offsetParent).every(e => ratio(lum(getComputedStyle(e).color), lum(under(e))) >= 4.5); }), width + ' wide, a dark browser: dark, and every word can be read'); }
      else await snap(p, 'size');
      await end(p);
    }
    let p = await start({ javaScriptEnabled: false }); ok(await p.isVisible('#pt-signin .fail') && await p.isHidden('#pt-pw-form') && await p.isVisible('#pt-signin a[href="portal-sample.html"]'), 'scripts off: how to reach us, and the way to the sample'); await snap(p, 'nojs'); await end(p);
    p = await start({ reducedMotion: 'no-preference' }); await p.waitForTimeout(2600); ok(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect.target.closest('#pt-signin')).length) === 0, 'nothing moves after the one run'); await end(p);
  }
  ok(!outside.length, 'nothing else was asked for: ' + outside); ok(!noise.length, 'no error, nothing blocked: ' + noise.join(' | ').slice(0, 400));
  if (process.env.SENT) fs.writeFileSync(process.env.SENT, sent.join('\n').split(base).join('BASE'));
  await browser.close(); server.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
