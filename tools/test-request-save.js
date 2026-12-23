// Checks for assets/send-request.js on the site.  node tools/test-request-save.js   (needs Playwright and Chromium; SHOTS=folder saves pictures)
// The form service and our own system are both answered inside the browser: nothing is ever sent. The people are made up.
// Every box of every form, against the real system on a scratch database, is tested in the HQ repo: docs/website-handoff/forms.test.mjs
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }

// 1. every page: the right file, once; the same address and key as the portal
const js = read('assets/send-request.js'), portal = read('assets/portal.js');
const pages = fs.readdirSync(root).filter(f => f.endsWith('.html') && !/^google/.test(f));
const forms = pages.filter(f => read(f).includes('api.web3forms.com'));
ok(forms.length === 10, 'ten pages with a form, got ' + forms.length);
for (const f of pages) {
  const s = read(f), a = s.split('assets/send-request.js?v=').length - 1, b = s.split('assets/request-retry.js?v=').length - 1, form = forms.includes(f);
  ok(form ? a === 1 && !b : b === 1 && !a, f + ': ' + (form ? 'send-request.js' : 'request-retry.js') + ' once');
  if (form) for (const m of s.matchAll(/name="source" value="([^"]+)"/g)) ok(js.includes("'" + m[1] + "': '"), f + ': its form is known: ' + m[1]);
}
ok(js.includes(/url: '(https:[^']+)'/.exec(portal)[1]) && js.includes(/anonKey: '([^']+)'/.exec(portal)[1]), 'the address and key are the portal\'s');
const v = [...new Set(pages.map(f => (/assets\/send-request\.js\?v=(\d+)/.exec(read(f)) || [])[1]).filter(Boolean))];
ok(v.length === 1 && read('assets/request-retry.js').includes('send-request.js?v=' + v[0]), 'one version everywhere');
// the words Luke signed, letter for letter
ok(read('privacy.html').split('<div><dt>When you send us a form</dt><dd>What you type in our forms, and any file you attach, is saved in our own system so we can answer you. That system runs on a hosting service called Supabase. What you type is also emailed to us through our form service. Your browser keeps a copy on your device until our system has it. If you do not come back to our site, the copy stays until you clear your browser data. On your next visit it is sent again, or removed if it is more than 7 days old. For a day your browser also keeps a short code made from your message, so the same message is not counted twice. We do not sell it.</dd></div>').length === 2, 'the privacy words');

(async () => {
  const server = http.createServer((q, r) => { fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let state = 'on', mails = [], calls = [], mailUp = true;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  async function open(file, width) {
    const c = await browser.newContext({ viewport: { width: width || 1366, height: 900 }, reducedMotion: 'reduce' });
    await c.route(u => !u.href.startsWith(base), async route => {
      const q = route.request(), u = q.url();
      if (u.includes('api.web3forms.com')) { mails.push(q.postData() || ''); return mailUp ? route.fulfill({ json: { success: true }, headers: cors }) : route.abort(); }
      if (!u.endsWith('/rest/v1/rpc/site_request')) return route.abort();
      if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const p = JSON.parse(q.postData()).p; calls.push(p);
      if (state === 'hang') return;
      if (state === 'down') return route.fulfill({ status: 503, body: '{}', headers: cors });
      return route.fulfill({ headers: cors, json: state === 'off' ? { ok: false, why: 'off' } : p.fields ? { ok: true, ref: 'W-' + p.key.slice(0, 6) } : { ok: false, why: 'on' } });
    });
    const page = await c.newPage(); page.on('pageerror', e => errors.push(file + ': ' + e.message));
    await page.goto(base + file, { waitUntil: 'load' }); return page;
  }
  const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^efg-(request|same)-/.test(k)).length);
  const receipt = p => p.evaluate(() => [...document.querySelectorAll('.efg-receipt')].map(x => x.textContent).join(' '));
  const saves = () => calls.filter(c => c.fields);
  async function fillIn(p) {
    await p.fill('[name=name]', 'Dana Example'); await p.fill('[name=phone]', '555 010 0199');
    for (const [k, x] of Object.entries({ company: 'Sample Hauling', usdot_number: '1234567' })) if (await p.locator('[name=' + k + ']').count()) await p.fill('[name=' + k + ']', x);
    if (await p.locator('.cs-tile').count()) await p.locator('.cs-tile').first().click();
  }
  const send = p => p.click('.msgf button[type=submit]'), sent = p => p.waitForSelector('.done:not([hidden])');

  for (const file of ['carriers.html', 'truck-canceled.html', 'approved-vendor.html']) {
    for (state of ['off', 'hang', 'down', 'on']) {
      mails = []; calls = []; const p = await open(file, 390); await fillIn(p); await p.waitForTimeout(200);
      const t = Date.now(); await send(p); await sent(p); const ms = Date.now() - t; await p.waitForTimeout(400);
      ok(mails.length === 1 && ms < 3000, file + ' ' + state + ': one mail, at once: ' + ms + ' ms');
      ok(/\[W-[A-Z2-9]{6}\]/.test(mails[0]) === (state === 'on'), file + ' ' + state + ': a reference in the mail only when on');
      ok((await receipt(p) !== '') === (state === 'on'), file + ' ' + state + ': words: ' + await receipt(p));
      if (state === 'off') ok(await kept(p) === 0 && !saves().length, file + ' off: nothing kept, nothing typed sent to us');
      if (state === 'on') { ok(await kept(p) === 1 && saves().length === 1, file + ' on: saved once, only the short code stays'); if (process.env.SHOTS) await p.locator('.msg').screenshot({ path: path.join(process.env.SHOTS, 'on-' + file + '.png') }); }
      await p.context().close();
    }
  }
  { // the hidden box is a tick box on most pages: an unfinished form is never saved or kept
    state = 'on'; calls = []; const p = await open('carriers.html'); await p.fill('[name=name]', 'Half Done'); await p.waitForTimeout(200); await send(p); await p.waitForTimeout(400);
    ok(!saves().length && await kept(p) === 0, 'an unfinished form stays with the visitor');
    mails = []; await fillIn(p); await p.evaluate(() => { document.querySelector('[name=botcheck]').checked = true; }); await send(p); await sent(p); await p.waitForTimeout(400);
    ok(!mails.length && saves().length === 1 && saves()[0].fields.botcheck, 'a robot: no mail, set aside by us'); await p.context().close();
  }
  { // the mail fails and we have it: said so, and a carrier is promised no reply
    state = 'on'; mailUp = false; const p = await open('carriers.html', 390); await fillIn(p); await p.waitForTimeout(200); await send(p); await p.waitForSelector('.efg-receipt.saved');
    ok(/^We did get your request here, reference W-[A-Z2-9]{6}\. You do not need to send it again\.$/.test(await receipt(p)), 'mail down: ' + await receipt(p));
    if (process.env.SHOTS) await p.locator('.msg').screenshot({ path: path.join(process.env.SHOTS, 'maildown.png') });
    mailUp = true; await p.context().close();
  }
  { // left before we had it: the next page, any page, sends it; an old copy is removed
    state = 'down'; const p = await open('truck-canceled.html'); await fillIn(p); await send(p); await sent(p); await p.waitForTimeout(300);
    ok(await kept(p) === 2, 'kept: the copy and the short code'); state = 'on'; calls = [];
    await p.goto(base + 'steel-metals-freight.html'); await p.waitForTimeout(800);
    ok(saves().length === 1 && await kept(p) === 1, 'sent from a page with no form');
    await p.evaluate(() => { localStorage.setItem('efg-request-OLD', JSON.stringify({ key: 'OLD', at: new Date(Date.now() - 7.1 * 864e5).toISOString(), fields: { name: 'x' } })); for (const k of Object.keys(localStorage)) if (k.startsWith('efg-same-')) localStorage.setItem(k, JSON.stringify({ key: 'x', at: Date.now() - 25 * 36e5 })); });
    calls = []; await p.goto(base + 'privacy.html'); await p.waitForTimeout(800);
    ok(!calls.length && await kept(p) === 0, 'a copy past 7 days and a code past a day are removed');
    if (process.env.SHOTS) { await p.setViewportSize({ width: 390, height: 900 }); await p.locator('#privacy').screenshot({ path: path.join(process.env.SHOTS, 'privacy-390.png') }); }
    await p.context().close();
  }
  ok(!errors.length, 'no script errors: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log(n - fail + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
