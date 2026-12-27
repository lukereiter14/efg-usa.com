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

// 1. every page: the right file, once; HQ's own address and key
const js = read('assets/send-request.js'), portal = read('assets/portal.js');
// every page of the site, in whatever folder: only the two Google proof files and the folder of tools are not pages
const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.name[0] === '.' || e.name === 'tools' || /^portal-tool-/.test(e.name) || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]);
// The tools inside the portal (Tools) send nothing either: the portal page around them holds the request.
const TOOLS = fs.readdirSync(root).filter(f => /^portal-tool-[a-z-]+\.html$/.test(f));
for (const f of TOOLS) { const s = read(f); ok(/connect-src '(none|self)';/.test(s) && /form-action 'none'/.test(s) && !/send-request\.js|request-retry\.js|visit-log\.js|web3forms|supabase/.test(s), f + ': sends nothing'); }
// The sample portal is made up and may reach nothing at all, so it holds no request and sends none. That is checked here and in tools/test-portal-load.js.
const SAMPLE = 'portal-sample.html', closed = read(SAMPLE);
ok(/connect-src 'none'/.test(closed) && /form-action 'none'/.test(closed) && !/send-request\.js|request-retry\.js|visit-log\.js/.test(closed), SAMPLE + ': reaches nothing');
// The page behind the link in our email talks to one door of our office and sends nothing else, not even a request that waits on the device: its address holds a key. Its rule is checked here and in tools/test-link-page.js.
const LINK = ['l.html', 'load.html']; for (const f of LINK) ok(!/send-request\.js|request-retry\.js|visit-log\.js|web3forms|docs\.google/.test(read(f)), f + ': sends no request and counts no visit');
const pages = walk('').filter(f => f.endsWith('.html') && !/^google/.test(f) && f !== SAMPLE && f !== 'sample.html' && !LINK.includes(f) && !(f in require('./make-forwards.js').MOVED)), overview = pages.filter(f => f.startsWith('overview/'));
ok(overview.length === 20, 'the 20 overview pages are read, got ' + overview.length);
const forms = pages.filter(f => read(f).includes('api.web3forms.com'));
ok(forms.length === 5, 'five pages with a form: the quote request, vendor setup, the two carrier forms and the log in page. Got ' + forms.length);
for (const f of pages) {
  const s = read(f), a = s.split('assets/send-request.js?v=').length - 1, b = s.split('assets/request-retry.js?v=').length - 1, form = forms.includes(f);
  ok(form ? a === 1 && !b : b === 1 && !a, f + ': ' + (form ? 'send-request.js' : 'request-retry.js') + ' once');
  if (f.includes('/')) ok(s.includes('src="/assets/request-retry.js?v='), f + ': the address works from a folder');
  if (form) for (const m of s.matchAll(/name="source" value="([^"]+)"/g)) ok(js.includes("'" + m[1] + "': '"), f + ': its form is known: ' + m[1]);
}
// HQ is the project of the portal's load feed. The portal's own url and anonKey are the customer sign-in, another project, which has no door for requests
const HQ = /url: '(https:[^']+)'/.exec(js)[1], signIn = /url: '(https:[^']+)'/.exec(portal)[1], signInKey = /anonKey: '([^']+)'/.exec(portal)[1];
ok(HQ === new URL(/feed: '([^']+)'/.exec(portal)[1]).origin && HQ !== signIn, 'the built-in address is HQ, the project of the load feed: ' + HQ);
ok(/key: 'sb_publishable_[\w-]+'/.test(js) && !js.includes(signInKey), 'with a publishable key that is not the sign-in project\'s');
// a page that tells the browser where it may connect has to name our system too, or a waiting request never leaves from it
const strict = pages.filter(f => read(f).includes('http-equiv="Content-Security-Policy"'));
ok(strict.includes('portal.html'), 'the page with a connection rule is found: ' + strict);
// the log in page also talks to its own files, the office's load list and the mail form
const more = { 'portal.html': "'self' " + signIn + ' ' + HQ + ' https://api.web3forms.com https://docs.google.com' };
for (const f of strict) ok((/connect-src ([^;"]*)/.exec(read(f)) || [])[1] === (more[f] || 'https://docs.google.com ' + HQ), f + ': may reach the visit log and our system, and nothing else');
const v = [...new Set(pages.map(f => (/assets\/send-request\.js\?v=(\d+)/.exec(read(f)) || [])[1]).filter(Boolean))];
ok(v.length === 1 && read('assets/request-retry.js').includes('send-request.js?v=' + v[0]), 'one version everywhere');
const again = [...new Set([...pages, 'tools/make-state-pages.js'].map(f => (/assets\/request-retry\.js\?v=(\d+)/.exec(read(f)) || [])[1]).filter(Boolean))];
ok(again.length === 1, 'request-retry.js has one version on every page, overview/ included, got ' + again);
// the words Luke signed, letter for letter
ok(read('privacy.html').split('<div><dt>When you send us a form</dt><dd>What you type in our forms, and any file you attach, is saved in our own system so we can answer you. That system runs on a hosting service called Supabase. Our system also keeps a scrambled form of the internet address you sent it from, so one sender cannot flood our forms. What you type is also emailed to us through our form service. Your browser keeps a copy on your device until our system has it. If you do not come back to our site, the copy stays until you clear your browser data. On your next visit it is sent again, or removed if it is more than 7 days old. For a day your browser also keeps a short code made from your message, so the same message is not counted twice. We do not sell it.</dd></div>').length === 2, 'the privacy words');

(async () => {
  const server = http.createServer((q, r) => { const file = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'); fs.readFile(path.join(root, file), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  let state = 'on', mails = [], calls = [], mailUp = true;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  async function open(file, width, clock) {
    const c = await browser.newContext({ viewport: { width: width || 1366, height: 900 }, reducedMotion: 'reduce' });
    await c.route(u => !u.href.startsWith(base), async route => {
      const q = route.request(), u = q.url();
      if (u.includes('api.web3forms.com')) { mails.push(q.postData() || ''); return mailUp ? route.fulfill({ json: { success: true }, headers: cors }) : route.abort(); }
      if (u !== HQ + '/rest/v1/rpc/site_request') { if (u.includes('/rest/v1/rpc/')) errors.push('asked the wrong project: ' + u); return route.abort(); }
      if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const p = JSON.parse(q.postData()).p; calls.push(p);
      if (state === 'hang') return;
      if (state === 'lost' && p.fields) return route.abort();                      // HQ said it is on, and then could not be reached
      if (state.startsWith('slow')) await new Promise(r => setTimeout(r, 1500));
      if (state === 'down') return route.fulfill({ status: 503, body: '{}', headers: cors });
      return route.fulfill({ headers: cors, json: /off$/.test(state) ? { ok: false, why: 'off' } : p.fields ? { ok: true, ref: 'W-' + p.key.slice(0, 6) } : { ok: false, why: 'on' } });
    });
    const page = await c.newPage(); if (clock) await page.clock.install(); page.on('pageerror', e => errors.push(file + ': ' + e.message));
    await page.goto(base + file, { waitUntil: 'load' }); return page;
  }
  // the copies (this browser's storage) and the short codes (cookies, which the browser itself removes after a day)
  const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^efg-(request|same)-/.test(k)).length + document.cookie.split('; ').filter(c => c.startsWith('efg-same-')).length);
  const codes = async p => (await p.context().cookies()).filter(c => c.name.startsWith('efg-same-'));
  const receipt = p => p.evaluate(() => [...document.querySelectorAll('.efg-receipt')].map(x => x.textContent).join(' '));
  const saves = () => calls.filter(c => c.fields);
  async function fillIn(p) {
    if (await p.locator('.vn-more').count()) await p.click('.vn-more > summary');      // the vendor page keeps the phone in a fold
    await p.fill('[name=name]', 'Dana Example'); await p.fill('[name=phone]', '555 010 0199');
    for (const [k, x] of Object.entries({ company: 'Sample Hauling', usdot_number: '1234567' })) if (await p.locator('[name=' + k + ']').count()) await p.fill('[name=' + k + ']', x);
    if (await p.locator('.cs-tile').count()) await p.locator('.cs-tile').first().click();
  }
  const send = p => p.click('.msgf button[type=submit]'), sent = p => p.waitForSelector('.done:not([hidden])');

  for (const file of ['carriers.html', 'approved-vendor.html']) {
    for (state of ['off', 'hang', 'down', 'on']) {
      mails = []; calls = []; const p = await open(file === 'approved-vendor.html' ? file + '#vendor-form-send' : file, 390); await fillIn(p); await p.waitForTimeout(200);
      const t = Date.now(); await send(p); await sent(p); const ms = Date.now() - t; await p.waitForTimeout(400);
      ok(mails.length === 1 && ms < 3000, file + ' ' + state + ': one mail, at once: ' + ms + ' ms');
      ok(/\[W-[A-Z2-9]{6}\]/.test(mails[0]) === (state === 'on'), file + ' ' + state + ': a reference in the mail only when on');
      ok((await receipt(p) !== '') === (state === 'on'), file + ' ' + state + ': words: ' + await receipt(p));
      if (state === 'off') ok(await kept(p) === 0 && !saves().length, file + ' off: nothing kept, nothing typed sent to us');
      if (state === 'hang' || state === 'down') ok(await kept(p) === 0, file + ' ' + state + ': HQ never said it is on and the mail went: nothing kept');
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
    state = 'lost'; const p = await open('carriers.html'); await fillIn(p); await p.waitForTimeout(200); await send(p); await sent(p); await p.waitForTimeout(300);
    ok(await kept(p) === 2, 'kept: the copy and the short code'); state = 'on'; calls = [];
    await p.goto(base + 'steel-metals-freight.html'); await p.waitForTimeout(800);
    ok(saves().length === 1 && await kept(p) === 1, 'sent from a page with no form');
    await p.evaluate(() => { localStorage.setItem('efg-request-OLD', JSON.stringify({ key: 'OLD', at: new Date(Date.now() - 7.1 * 864e5).toISOString(), fields: { name: 'x' } })); });
    calls = []; await p.goto(base + 'privacy.html'); await p.waitForTimeout(800);
    ok(!calls.length && await kept(p) === 1, 'a copy past 7 days is removed, not sent; today\'s short code stays');
    if (process.env.SHOTS) { await p.setViewportSize({ width: 390, height: 900 }); await p.locator('#privacy').screenshot({ path: path.join(process.env.SHOTS, 'privacy-390.png') }); }
    await p.context().close();
  }
  { // the short code lasts a day and no longer, whether the visitor comes back or not: the browser holds the end time, no page of ours has to run
    state = 'on'; const p = await open('carriers.html'); await fillIn(p); await p.waitForTimeout(200); await send(p); await sent(p); await p.waitForTimeout(400);
    const [c, ...more] = await codes(p), left = c.expires - Date.now() / 1000;
    ok(!more.length && left > 86300 && left <= 86400, 'the code ends within a day: ' + left + ' s'); ok(!/Dana|555|Example/.test(c.name + c.value), 'no word of the visitor in it');
    ok(await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('efg-same-'))), 'the code is nowhere it would outlast the day');
    // the same words an hour later do not start the day again
    await p.context().addCookies([{ ...c, value: c.value.split('.')[0] + '.' + (Date.now() - 36e5) }]); mails = []; await p.reload(); await fillIn(p); await p.waitForTimeout(200); await send(p); await sent(p); await p.waitForTimeout(300);
    const again = (await codes(p))[0]; ok(mails[0].includes('[W-' + c.value.slice(0, 6) + ']') && again.expires - Date.now() / 1000 <= 82800, 'the same words: the same reference, the first day still counts');
    // at its end time it goes by itself, with every page of ours closed
    await p.context().addCookies([{ ...c, expires: Date.now() / 1000 + 1 }]); await p.goto('about:blank'); await p.waitForTimeout(1600); ok((await codes(p)).length === 0, 'gone at its end time with no page of ours open');
    // many different requests: a few codes at most, so the cookies never grow heavy
    await p.goto(base + 'carriers.html');
    for (let i = 0; i < 11; i++) { await p.reload(); await fillIn(p); await p.fill('[name=name]', 'Dana ' + i); await p.waitForTimeout(150); await send(p); await sent(p); await p.waitForTimeout(150); }
    ok((await codes(p)).length === 8, 'eight short codes at most: ' + (await codes(p)).length); await p.context().close();
  }
  for (state of ['slow-off', 'slow-on']) { // HQ answers after the mail went: nothing is held meanwhile, and only "saved" brings the short code back
    mails = []; calls = []; const p = await open('carriers.html'); await fillIn(p); await send(p); await sent(p); await p.waitForTimeout(150);
    ok(await kept(p) === 0, state + ': the mail went, nothing held while HQ is silent'); await p.waitForTimeout(2600);
    ok(await kept(p) === (state === 'slow-on' ? 1 : 0) && (await receipt(p) !== '') === (state === 'slow-on'), state + ': after its answer: ' + await kept(p)); await p.context().close();
  }
  { // neither the mail nor HQ: the copy stays, it is all there is, and goes on the next visit
    state = 'hang'; mailUp = false; const p = await open('carriers.html'); await fillIn(p); await send(p); await p.waitForSelector('.fail:not([hidden])'); await p.waitForTimeout(300);
    ok(await kept(p) === 2, 'mail down and HQ silent: kept'); state = 'on'; mailUp = true; calls = []; await p.goto(base + 'privacy.html'); await p.waitForTimeout(800); ok(saves().length === 1, 'and sent on the next visit'); await p.context().close();
  }
  { // the overview pages, every page with a connection rule and the pages that lost their form or tool: each one sends what is waiting, and removes what is old
    for (const o of new Set([...overview, ...strict, 'data-center-freight.html', 'index.html', 'forwarders.html', 'equipment.html'])) {
      state = 'on'; calls = []; const p = await open('404.html'), at = d => new Date(Date.now() - d * 864e5).toISOString();
      await p.evaluate(([now, old]) => { localStorage.setItem('efg-request-NEWONE', JSON.stringify({ key: 'NEWONE', form: 'quote', at: now, fields: { name: 'Dana Example' } })); localStorage.setItem('efg-request-OLDONE', JSON.stringify({ key: 'OLDONE', form: 'quote', at: old, fields: { name: 'Dana Example' } })); }, [at(1), at(8)]);
      calls = []; await p.goto(base + o.replace('index.html', '')); for (let i = 0; i < 60 && await kept(p); i++) await p.waitForTimeout(50);
      ok(saves().length === 1 && saves()[0].key === 'NEWONE' && await kept(p) === 0, o + ': the waiting copy is sent, the 8 day old one removed'); await p.context().close();
    }
  }
  { // a visitor who stops for six minutes: HQ is asked again, and its last "on" stands while it does not answer
    const idle = async (first, then) => {
      state = first; mails = []; calls = []; const p = await open('carriers.html', 1366, true); await fillIn(p); await p.waitForTimeout(300);
      const asked = calls.length; state = then; await p.clock.fastForward(6 * 60e3); await p.waitForTimeout(300);
      ok(asked === 1 && calls.length > 1 && calls.every(c => !c.fields && c.ask === 'open'), 'idle, ' + first + ' then ' + then + ': asked again, with nothing typed: ' + asked + ', ' + calls.length);
      await send(p); await sent(p); await p.waitForTimeout(300); return p;
    };
    for (const then of ['on', 'hang', 'down']) { const p = await idle('on', then), ref = /\[(W-[A-Z2-9]{6})\]/.exec(mails[0]); ok(mails.length === 1 && ref && (await receipt(p)).includes(ref[1]), 'idle, then ' + then + ': the mail and the page carry one reference'); await p.context().close(); }
    { const p = await idle('on', 'off'); ok(mails.length === 1 && !/\[W-/.test(mails[0]) && await receipt(p) === '' && await kept(p) === 0 && !saves().length, 'idle, switched off meanwhile: today\'s form'); await p.context().close(); }
    { const p = await idle('off', 'on'); ok(/\[W-/.test(mails[0]) && saves().length === 1, 'idle, switched on meanwhile: saved'); await p.context().close(); }
    { const p = await idle('off', 'off'); ok(!/\[W-/.test(mails[0]) && await kept(p) === 0 && !saves().length, 'idle, still off: today\'s form'); await p.context().close(); }
  }
  // the shortest quote request: no commodity and no date. Saved, mailed and given its reference like any other
  {
    state = 'on'; mailUp = true; mails = []; calls = [];
    const p = await open('send-a-load.html');
    await p.fill('[name=pickup_city]', 'Gary, IN'); await p.waitForTimeout(300); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.click('#f-send-tr-flatbed'); await p.fill('[name=name]', 'Dana Example'); await p.fill('#f-send-reach', 'dana@example.com');
    await send(p); await sent(p); await p.waitForTimeout(300);
    const f = (saves()[0] || {}).fields || {}; delete f.came_from;
    ok(saves().length === 1 && JSON.stringify(f) === JSON.stringify({ pickup_city: 'Gary, IN', delivery_city: 'Tulsa, OK', name: 'Dana Example', trailer: 'Flatbed', email: 'dana@example.com', description: f.description }) && /^Request options:\nNeed the rate by: Today, [^\n]+\nRate valid through: [^\n]+$/.test(f.description), 'the shortest request is saved: ' + JSON.stringify(f));
    ok(mails.length === 1 && /Website RFQ: Dana Example \[W-[A-Z2-9]{6}\]/.test(mails[0]), 'and mailed with its subject'); await p.context().close();
  }
  ok(!errors.length, 'no script errors: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log(n - fail + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
