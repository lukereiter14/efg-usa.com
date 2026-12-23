// Checks for for-your-freight.html, its link and tools/make-company-link.js. Every company in here is made up.
// node tools/test-company-page.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
// SHOTS=/some/folder also saves pictures of the page there.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), PAGE = 'for-your-freight.html';
const C = require('../assets/company-link.js'), M = require('./make-company-link.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const file = f => fs.readFileSync(path.join(root, f), 'utf8');

const hold = M.holdList(['Bramblewick Forge & Steel, Inc.', 'Tolland Quay Mfg']);
const hashOf = row => { const r = M.makeLink(row, hold); if (!r.ok) throw new Error(row.company + ': ' + r.reason); return r.link.slice(r.link.indexOf('#')); };
const COMPANIES = [
  ['Example Harbor Steel, Inc.', 'steel', 'flatbed;conestoga', 'Gary', 'IN', 'IN-TX;OH-MI', 'public'],
  ['Sample Pines Lumber Co.', 'lumber;crane mats', '', 'Eugene', 'OR', '', ''],
  ['Fictional Vault & Pipe', 'precast;pipe', 'step deck', 'Joliet', 'IL', 'IL-IL', 'shipper'],
  ['Madeup Brickworks', 'brick', '', '', '', '', ''],
  ['Nowhere Truss LLC', 'building', 'flatbed', 'St. Cloud', 'MN', '', ''],
  ['Pretend Formwork Rentals', 'formwork;rental', '', "Coeur d'Alene", 'ID', '', ''],
  ['Imagined Presses', 'machinery', 'rgn;heavy haul', 'Winston-Salem', 'NC', 'NC-TN;NC-ON', 'public;shipper'],
  ['Invented Acre Implements', 'farm', 'hotshot', 'Moline', 'IL', '', ''],
  ['Placeholder Containers', 'containers', '', 'Mobile', 'AL', '', ''],
  ['Example Dump Bodies', 'truckbodies', '', 'Marion', 'OH', '', ''],
  ['Sample Conveyor Works', 'conveyors', 'flatbed', 'Holland', 'MI', '', ''],
  ['Fictional Tank & Vessel', 'tanks;steel', '', 'Tulsa', 'OK', 'OK-LA', 'public'],
  ['Madeup Air Handlers', 'hvac', '', 'Tyler', 'TX', '', ''],
  ['Nowhere Crushers', 'crushing', 'rgn', 'Eugene', 'OR', '', ''],
  ['Pretend Transformers', 'electrical', '', 'Waukesha', 'WI', '', ''],
  ['Imagined Poles and Towers', 'poles;guardrail', '', 'Hager City', 'WI', '', ''],
  ['Invented Wind Towers', 'wind;solar', '', 'Pueblo', 'CO', '', ''],
  ['Placeholder Nurseries', 'nursery', '', 'McMinnville', 'TN', '', ''],
  ['Exampl\u00e9 Modular', 'modular', '', 'Montr\u00e9al', 'QC', '', ''],
  ['3-Sample Marine and Play Group of Greater', 'boats;playground', '', 'Sturgeon Bay', 'WI', 'WI-FL;WI-MI;WI-NY;WI-WA', 'public']
].map(([company, products, trailers, city, state, lanes, source]) => ({ company, products, trailers, city, state, lanes, 'lane source': source }));

// ---- the tool
function tool() {
  ok(COMPANIES.length === 20 && new Set(COMPANIES.flatMap(c => c.products.split(';').map(p => p.replace(/ /g, '')))).size === 26, 'twenty companies over all 26 kinds of freight');
  for (const c of COMPANIES) {
    const link = M.makeLink(c, hold);
    ok(link.ok && link.link.startsWith(M.PAGE + '#') && !link.link.includes('?'), c.company + ': ' + link.reason);
  }
  // one held company, disguised
  const disguises = ['Bramblewick Forge & Steel, Inc.', 'BRAMBLEWICK FORGE AND STEEL', 'bramblewick forge steel llc', 'Bramblewick Forge & Steel Corporation', 'The Bramblewick Forge & Steel Company', 'Bramblewick-Forge-Steel',
    'Bramble Wick Forge Steel', 'BramblewickForgeSteel', 'B.r.a.m.b.l.e.w.i.c.k. Forge & Steel', 'Bramblewick   Forge  &  Steel', 'Bramblewick Forge & Steel of Ohio', 'Greater Bramblewick Forge & Steel Holdings', 'Steel Forge Bramblewick',
    'Bramblewick Midwest Forge & Steel', 'Br\u00e0mbl\u00e9wick Forge & Steel', 'Bramblew1ck F0rge & Steel', 'Bramblewik Forge & Steel', 'Bramblewick\u200b Forge & Steel', 'Br\u0430mblewick Forge & Steel', '\uff22ramblewick Forge & Steel', 'Bramblewick Forge', 'Bramblewick, Inc.'];
  ok(disguises.length >= 20, 'twenty disguises');
  for (const d of disguises) { const r = M.makeLink({ company: d, products: 'steel' }, hold); ok(!r.ok && /on the hold list/.test(r.reason), 'held name got through: ' + JSON.stringify(d) + ' ' + JSON.stringify(r)); }
  for (const d of ['Tolland Quay Manufacturing', 'TOLLAND QUAY MFG., LLC']) ok(!M.makeLink({ company: d, products: 'steel' }, hold).ok, 'short form got through: ' + d);
  ok(/hold list/.test(M.makeLink({ company: 'Example Plant', products: 'steel', 'sent by': 'Bramblewick Forge & Steel' }, hold).reason), 'held company as the sender');
  ok(M.makeLink({ company: 'Ace Example', products: 'steel' }, M.holdList(['Palace Example'])).ok, 'a short name inside a longer word is not a match');

  const no = (row, why) => { const r = M.makeLink(Object.assign({ company: 'Example Plant', products: 'steel' }, row), hold); ok(!r.ok && why.test(r.reason), JSON.stringify(row) + ' gave ' + JSON.stringify(r)); };
  no({ products: 'steel;unicorns' }, /unknown product "unicorns"/); no({ products: '' }, /no product/); no({ products: 'steel;pipe;lumber' }, /more than 2/); no({ products: 'constructor' }, /unknown product/);
  no({ trailers: 'reefer' }, /unknown trailer/); no({ city: 'Gary', state: 'ZZ' }, /unknown state/); no({ city: 'Gary' }, /no state/); no({ state: 'IN' }, /city is missing/);
  no({ lanes: 'IN-TX' }, /no source/); no({ lanes: 'IN-TX;OH-MI;MI-PA', 'lane source': 'public;shipper' }, /each lane/); no({ lanes: 'IN-TX', 'lane source': 'a guess' }, /unknown lane source/); no({ lanes: 'IN-ZZ', 'lane source': 'public' }, /two state codes/);
  no({ lanes: 'IN-TX;IN-OH;IN-MI;IN-PA;IN-NY', 'lane source': 'public' }, /more than 4/);
  for (const bad of ['', 'example.com', 'www example', 'Call us at 555-010-0199', '1-800-FLATBED', 'a@b.co', 'You owe us money', 'Example is a scam', 'We are closed. Goodbye now', '<b>Example</b>', 'x'.repeat(61), 'Example: Plant', '=SUM(1)', 'x.com', 'Click here', '12345'])
    ok(!M.makeLink({ company: bad, products: 'steel' }, hold).ok, 'not a name: ' + bad);
  for (const good of ['U.S. Example Pipe Co.', "O'Example & Sons", 'J. B. Sample Mfg., Inc.', '3E Plant', 'American Example Can Company', 'Example (Ohio) LLC', 'US Sample Steel'])
    ok(M.makeLink({ company: good, products: 'steel' }, hold).ok, 'a fair name was refused: ' + good + ' ' + M.makeLink({ company: good, products: 'steel' }, hold).reason);
  for (const h of [undefined, null, {}, { match: () => '' }]) { let threw = false; try { M.makeLink({ company: 'Example Plant', products: 'steel' }, h); } catch (e) { threw = true; } ok(threw, 'makeLink ran with no hold list'); }
  const quiet = M.makeLink({ company: 'Example Plant', products: 'steel', 'sent by': 'Sample Ridge', 'sent by said yes': '' }, hold);
  ok(quiet.ok && !/Sample/.test(quiet.link) && quiet.note, 'sender with no yes stays out of the link');

  // the command itself
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'company-link-')), at = f => path.join(dir, f);
  const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'make-company-link.js'), ...a], { encoding: 'utf8' });
  fs.writeFileSync(at('in.csv'), '\ufeffCompany,Products,Trailers,City,State,Lanes,Lane Source\r\n"Example Harbor Steel, Inc.",steel,flatbed,Gary,IN,IN-TX,public\r\nBramblewick Forge,steel,,,,,\r\nExample Plant,steel,,,,IN-TX,\r\n');
  fs.writeFileSync(at('hold.txt'), '# made up\nBramblewick Forge & Steel, Inc.\n'); fs.writeFileSync(at('empty.txt'), '\n'); fs.writeFileSync(at('hold16.txt'), '\ufeffBramblewick Forge & Steel\r\n', 'utf16le');
  fs.writeFileSync(at('hold.csv'), 'id,company\n1,"Bramblewick Forge & Steel, Inc."\n'); fs.writeFileSync(at('odd.csv'), 'id,thing\n1,x\n');
  for (const a of [[], ['--hold'], ['--hold', at('missing.txt')], ['--hold', at('empty.txt')], ['--hold', at('odd.csv')]]) { const r = run(at('in.csv'), ...a); ok(r.status === 2 && !r.stdout && /hold list/i.test(r.stderr), 'ran with no good hold list: ' + a.join(' ') + r.stderr); }
  for (const h of ['hold.txt', 'hold16.txt', 'hold.csv']) {
    const r = run(at('in.csv'), '--hold', at(h));
    ok(r.status === 1 && r.stdout.trim().split('\n').length === 2 && /REFUSED Company 2 .*hold list/.test(r.stderr) && /REFUSED Company 3 .*no source/.test(r.stderr), h + ': ' + r.stdout + r.stderr);
  }
  const inRepo = run(at('in.csv'), '--hold', at('hold.txt'), '--out', path.join(root, 'tools', 'links.csv'));
  ok(inRepo.status === 2 && !fs.existsSync(path.join(root, 'tools', 'links.csv')), 'links saved in the public folder');
  ok(run(at('in.csv'), '--hold', at('hold.txt'), '--out', at('links.csv')).status === 1 && /#n=Example_Harbor/.test(fs.readFileSync(at('links.csv'), 'utf8')), '--out');
  fs.rmSync(dir, { recursive: true });
}

(async () => {
  tool();

  // ---- the page stays unlisted
  const src = file(PAGE);
  ok(/<meta name="robots" content="noindex/.test(src), 'noindex');
  ok(!/lfeeder|cloudflareinsights|https?:\/\/[^"]*\.js/.test(src), 'no outside script');
  ok(!/\bbroker|\u2014|\bpartner|web3forms/i.test(src.slice(src.indexOf('<main'), src.indexOf('</main>')) + file('assets/for-your-freight.js')), 'words we do not use');
  for (const f of fs.readdirSync(root).filter(f => /\.(html|xml|txt)$/.test(f) && f !== PAGE)) ok(!file(f).includes('for-your-freight'), 'named in ' + f);

  const server = http.createServer((req, res) => {
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch(), errors = [], sent = [], left = [], missing = [];
  async function open(hash, width, opt) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 } }, opt));
    await ctx.route(u => !u.href.startsWith(base), route => { left.push(route.request().url()); return route.abort(); });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('dialog'); d.dismiss(); });
    page.on('request', r => sent.push(r.url() + ' ' + (r.postData() || '') + ' ' + JSON.stringify(r.headers())));
    page.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
    await page.goto(base + PAGE + (hash || ''), { waitUntil: 'load' });
    return page;
  }
  const main = p => p.innerText('main'), done = p => p.context().close();
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ---- twenty companies
  const squash = t => t.replace(/\s+/g, ' ').trim();
  const plain = f => { const s = file(f); return squash(s.slice(s.indexOf('<main'), s.indexOf('</main>')).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')); };
  for (const c of COMPANIES) {
    const p = await open(hashOf(c)), text = await main(p), keys = c.products.split(';').map(x => x.replace(/ /g, ''));
    ok(await p.textContent('#fy-h1') === 'Open deck freight for ' + c.company, c.company + ' headline');
    ok((!c.city || text.includes('in ' + c.city + ', ' + C.STATES[c.state])) && !/undefined|null/.test(text), c.company + ' city');
    ok(await p.locator('.fy-load').count() === keys.length && await p.locator('#fy-general').isHidden(), c.company + ' freight sections');
    for (const [i, k] of keys.entries()) {
      // every sentence is one that stands on the industry page, and so is every photograph
      const there = plain(C.PRODUCTS[k][1]), here = await p.$$eval('.fy-load', (a, j) => [...a[j].querySelectorAll('.lbs dt,.lbs dd,.lbk li b,.lbk li span,.fy-sec')].map(e => e.textContent), i);
      here.push(...await p.$$eval('.iask', (a, j) => [...a[j].children].map(e => e.textContent), i));
      const ln = await p.$$eval('.fy-load .ln', (a, j) => a[j].textContent, i);
      here.push(...ln.split(/\. (.*)/).slice(0, 2));
      for (const s of here) ok(there.includes(squash(s)), k + ' says what its page does not: ' + s);
      ok(await p.locator('.fy-links a[href="' + C.PRODUCTS[k][1] + '"]').isVisible(), k + ' links to its page');
    }
    const pics = await p.$$eval('#fy-photo img, .ps img', a => a.map(i => i.getAttribute('src'))), pages = keys.map(k => file(C.PRODUCTS[k][1])).join('');
    ok(pics.length && new Set(pics).size === pics.length && pics.every(s => pages.includes('"' + s + '"')), c.company + ' photos: ' + pics);
    const sets = await p.$$eval('#fy-photo img, .ps img', a => a.flatMap(i => i.srcset.split(', ').map(s => s.split(/[ ?]/)[0])));
    ok(sets.every(s => fs.existsSync(path.join(root, s))), c.company + ' photo files');
    const want = c.trailers ? c.trailers.split(';').map(x => x.replace(/ /g, '')) : null, shown = await p.$$eval('[data-trailer]', a => a.filter(e => !e.hidden).map(e => e.dataset.trailer));
    ok(want ? want.sort().join() === shown.sort().join() : shown.length > 1 && shown.length < 4, c.company + ' trailers: ' + shown);
    ok(await p.locator('#fy-lanes-list>div').count() === (c.lanes ? c.lanes.split(';').length : 0) && await p.locator('#fy-lanes').isVisible() === !!c.lanes, c.company + ' lanes');
    ok(!/\$|customer of|\bper mile/i.test(text) && !/616\D*272/.test(text), c.company + ' no price, no phone number in the body');
    await done(p);
  }
  let p = await open(hashOf(COMPANIES[6]));
  ok(/North Carolina to Tennessee\s+From public information/.test(await main(p)) && /North Carolina to Ontario\s+From your team/.test(await main(p)), 'each lane says where it came from');
  // moving around the page keeps the picks in the address, so a reload keeps the page
  await p.click('text=Set EFG up as a vendor'); await p.focus('.skip'); await p.keyboard.press('Enter');
  ok((await p.evaluate(() => location.hash)).startsWith('#n=') && await p.evaluate(() => document.activeElement.id) === 'main', 'links inside the page leave the address alone');
  await p.reload(); ok(/Imagined Presses/.test(await main(p)), 'still there after a reload');
  await p.evaluate(h => { location.hash = h; }, hashOf(COMPANIES[3])); await p.waitForFunction(() => /Madeup Brickworks/.test(document.getElementById('fy-h1').textContent));
  ok(await p.locator('.fy-load').count() === 1, 'another link in the same tab');
  await done(p);

  // ---- a sister plant or a supplier
  const by = { company: 'Example Plant Two', products: 'steel', 'sent by': 'Sample Ridge', 'sent by said yes': 'yes' }, yes = hashOf(by);
  p = await open(yes); ok(/Sent to you by Sample Ridge/.test(await main(p)), 'sender shown'); await done(p);
  for (const h of [yes.replace('&y=1', ''), yes.replace('&y=1', '&y=0')]) { p = await open(h); ok(/Example Plant Two/.test(await main(p)) && !/Sample Ridge|Sent to you/.test(await main(p)), 'sender shown with no yes'); await done(p); }

  // ---- lanes with no flag, and what mail programs do to a link
  p = await open('#n=Example&l=IN-TX.OH-MI-p.MI-PA-z&p=steel'); ok(await p.locator('#fy-lanes-list>div').count() === 1 && !/Texas|Pennsylvania/.test(await main(p)), 'a lane with no source is not shown'); await done(p);
  for (const h of ['#n=Fictional_Vault_%2526_Pipe&p=precast', '#n=Fictional%20Vault%20%26%20Pipe&p=precast?utm_source=x', '#n=Fictional_Vault_%26_Pipe&p=precast.', '#n=Fictional_Vault_%26_Pipe&z=9&p=precast']) { p = await open(h); ok(await p.textContent('#fy-h1') === 'Open deck freight for Fictional Vault & Pipe', 'mail program: ' + h); await done(p); }

  // ---- hostile and broken links: the general page, never an error, never their words
  const e = encodeURIComponent, HOSTILE = ['', '#', '#main', '#x', '#n=', '#p=steel', '#n=Example', '#n=%E0%A4%A&p=steel', '#n=%&p=steel', '#n=Ex%00ample&p=steel', '#n=ZZTOP&p=steel&p=pipe', '#n=ZZTOP&n=Example&p=steel',
    '#n=' + e('<script>alert(1)</script>') + '&p=steel', '#n=' + e('<img src=x onerror=alert(1)>') + '&p=steel', '#n=' + e('"><svg onload=alert(1)>') + '&p=steel', '#n=' + e('javascript:alert(1)') + '&p=steel', '#n=ZZTOP&p=steel&c=' + e('<b>Gary</b>') + '&s=IN',
    '#n=' + 'A'.repeat(100) + '&p=steel', '#n=ZZTOP&p=steel&z=' + 'A'.repeat(200000), '#n=' + e('EFG owes you money') + '&p=steel', '#n=' + e('Please call 555 010 0199') + '&p=steel', '#n=' + e('zztop.example') + '&p=steel', '#n=' + e('visit zztop dot com') + '&p=steel', '#n=' + e('me@zztop.example') + '&p=steel',
    '#n=' + e('Closed for good. Go home now') + '&p=steel', '#n=' + e('Ex\u202Eample') + '&p=steel', '#n=' + e('\u0415xample') + '&p=steel', '#n=ZZTOP&p=unicorn', '#n=ZZTOP&p=__proto__', '#n=ZZTOP&p=constructor', '#n=ZZTOP&p=steel.pipe.lumber', '#n=ZZTOP&p=steel.steel', '#n=ZZTOP&p=steel&t=reefer',
    '#n=ZZTOP&p=steel&c=Gary&s=ZZ', '#n=ZZTOP&p=steel&c=Gary', '#n=ZZTOP&p=steel&c=' + e('Gary 5550100') + '&s=IN', '#n=ZZTOP&p=steel&l=XX-YY-p', '#n=ZZTOP&p=steel&l=' + Array(9).fill('IN-TX-p').join('.'), '#n=ZZTOP&p=steel&b=' + e('We are a scam') + '&y=1', '#%23n=ZZTOP&p=steel', '?n=ZZTOP&p=steel'];
  let general = '';
  for (const h of HOSTILE) {
    p = await open(h); const t = await main(p); general = general || t;
    ok(t === general && await p.locator('#fy-general').isVisible() && await p.locator('main script, main iframe, #fy-freight *').count() === 0, 'not the general page: ' + h.slice(0, 80));
    await done(p);
  }
  p = await open('', 1366, { javaScriptEnabled: false }); ok(/Your freight, and the trailer it takes/.test(await main(p)) && await p.locator('#fy-print').isHidden(), 'reads with JavaScript off'); await done(p);

  // ---- nothing that leaves the page carries the picks, with the visit counter awake and links followed
  sent.length = 0;
  p = await open('?c=abcdef' + hashOf({ company: 'Zebulon Quixote Works', products: 'pipe', city: 'Kalamazoo', state: 'MI', lanes: 'MI-TX', 'lane source': 'public' }), 1366);
  await p.context().addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await p.reload(); await p.waitForTimeout(900); await p.mouse.move(200, 300); await p.mouse.wheel(0, 900); await p.waitForTimeout(400);
  ok(/Zebulon/.test(await main(p)), 'counter page is filled in');
  const counted = sent.filter(s => s.startsWith('https://docs.google.com/'));
  ok(counted.length === 1 && /for-your-freight/.test(counted[0]), 'the visit counter sends its one line: ' + counted.length);
  await p.evaluate(() => { const i = new Image(); i.src = 'https://outside.example/x.png'; return fetch('https://outside.example/').catch(() => {}); });
  await p.waitForTimeout(200);
  await p.click('text=The full pipe and tube page'); await p.waitForURL(/pipe-tube-freight/);
  ok(!(await p.evaluate(() => document.referrer + location.href + JSON.stringify(sessionStorage) + JSON.stringify(localStorage) + document.cookie)).match(/Zebulon|Quixote|Kalamazoo/), 'the next page does not learn the picks');
  ok(left.some(s => s.startsWith('https://docs.google.com/')) && !left.some(s => s.startsWith('https://outside.example')), 'the page can reach an outside address');
  ok(sent.length > 10 && !sent.some(s => /zebulon|quixote|kalamazoo|MI-TX/i.test(s)), 'a request carried the picks');
  await done(p);

  // ---- seven widths, the longest name there can be, all three trailers
  const long = { company: 'Wxamplesworthington Manufacturingham & Sampleton Fabricators', products: 'steel;rental', trailers: 'flatbed;stepdeck;heavyhaul', city: 'Truth or Consequences', state: 'NM', lanes: 'NM-TX;DC-PE', 'lane source': 'public', 'sent by': 'Sample Ridge', 'sent by said yes': 'yes' };
  for (const width of [360, 390, 768, 1366, 1920, 2560, 3440]) for (const [name, h] of [['company', hashOf(long)], ['general', '']]) {
    p = await open(h, width, { reducedMotion: 'reduce' });
    ok(await wide(p) <= 0, name + ' scrolls sideways at ' + width + ' by ' + await wide(p));
    const cut = await p.$$eval('main h1, main h2, main h3, main p, main li, main dd', a => a.filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => e.textContent.slice(0, 40)));
    ok(!cut.length, name + ' text cut at ' + width + ': ' + cut);
    ok(await p.$$eval('main img', a => a.every(i => i.loading === 'lazy' || i.naturalWidth > 0)), name + ' photo loads at ' + width);
    if (process.env.SHOTS) { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(process.env.SHOTS, name + '-' + width + '.png'), fullPage: true }); }
    await done(p);
  }

  // ---- print: words only, all of them showing, on two sheets (motion allowed, nothing scrolled into view yet)
  p = await open(hashOf(long));
  await p.evaluate(() => { window.print = () => { window.printed = true; }; }); await p.click('#fy-print');
  ok(await p.evaluate(() => window.printed), 'print button');
  await p.emulateMedia({ media: 'print' });
  ok(await p.locator('.hd').isHidden() && await p.locator('footer').isHidden() && await p.locator('#fy-photo').isHidden() && await p.locator('.fy-ph').isVisible(), 'print leaves out the site menu and photos');
  ok(await p.$$eval('main li, main dd, main p, main dl>div', a => a.filter(e => e.offsetParent).every(e => +getComputedStyle(e).opacity === 1)), 'print shows blocks not yet scrolled to');
  ok(/Getting EFG set up as a vendor/.test(await main(p)) && /What to have ready/.test(await main(p)), 'print has the vendor part');
  const pdf = await p.pdf({ preferCSSPageSize: true }), sheets = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
  ok(sheets === 2, 'prints on two sheets, got ' + sheets);
  if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'print.pdf'), pdf);
  await done(p);

  ok(!errors.length, 'page errors: ' + [...new Set(errors)].join(' | '));
  ok(!missing.length, 'missing files: ' + [...new Set(missing)].join(' '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
