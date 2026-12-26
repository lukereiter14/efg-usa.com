// Checks for for-your-freight.html, its link and tools/make-company-link.js. Every company in here is made up.
// node tools/test-company-page.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
// SHOTS=/some/folder also saves pictures of the page there.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), PAGE = 'for-your-freight.html';
const C = require('../assets/company-link.js'), M = require('./make-company-link.js');
// a key made for this run. The page under test is served with its public half; the real one is never needed here.
const crypto = require('crypto');
const pair = () => { const p = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); return { pem: p.privateKey.export({ type: 'pkcs8', format: 'pem' }), pub: p.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }; };
const OURS = pair(), THEIRS = pair(), KEY = M.keyFrom(OURS.pem, OURS.pub), OTHER = M.keyFrom(THEIRS.pem, THEIRS.pub);
const keyJs = pub => file('assets/company-key.js').replace(/\}\)\(this, '[^']*'\);/, "})(this, '" + pub + "');");
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const file = f => fs.readFileSync(path.join(root, f), 'utf8');

const hold = M.holdList(['Bramblewick Forge & Steel, Inc.', 'Tolland Quay Mfg']);
const make = (row, h, opt) => M.makeLink(row, h || hold, KEY, opt);
const hashOf = (row, key) => { const r = M.makeLink(row, hold, key || KEY); if (!r.ok) throw new Error(row.company + ': ' + r.reason); return r.link.slice(r.link.indexOf('#')); };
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
    const link = make(c);
    ok(link.ok && link.link.startsWith(M.PAGE + '#') && !link.link.includes('?'), c.company + ': ' + link.reason);
  }
  // one held company, disguised
  const disguises = ['Bramblewick Forge & Steel, Inc.', 'BRAMBLEWICK FORGE AND STEEL', 'bramblewick forge steel llc', 'Bramblewick Forge & Steel Corporation', 'The Bramblewick Forge & Steel Company', 'Bramblewick-Forge-Steel',
    'Bramble Wick Forge Steel', 'BramblewickForgeSteel', 'B.r.a.m.b.l.e.w.i.c.k. Forge & Steel', 'Bramblewick   Forge  &  Steel', 'Bramblewick Forge & Steel of Ohio', 'Greater Bramblewick Forge & Steel Holdings', 'Steel Forge Bramblewick',
    'Bramblewick Midwest Forge & Steel', 'Br\u00e0mbl\u00e9wick Forge & Steel', 'Bramblew1ck F0rge & Steel', 'Bramblewik Forge & Steel', 'Bramblewick\u200b Forge & Steel', 'Br\u0430mblewick Forge & Steel', '\uff22ramblewick Forge & Steel', 'Bramblewick Forge', 'Bramblewick, Inc.'];
  ok(disguises.length >= 20, 'twenty disguises');
  for (const d of disguises) { const r = make({ company: d, products: 'steel' }); ok(!r.ok && /on the hold list/.test(r.reason), 'held name got through: ' + JSON.stringify(d) + ' ' + JSON.stringify(r)); }
  for (const d of ['Tolland Quay Manufacturing', 'TOLLAND QUAY MFG., LLC']) ok(!make({ company: d, products: 'steel' }).ok, 'short form got through: ' + d);
  ok(/hold list/.test(make({ company: 'Example Plant', products: 'steel', 'sent by': 'Bramblewick Forge & Steel' }).reason), 'held company as the sender');
  ok(make({ company: 'Ace Steel', products: 'steel' }, M.holdList(['Palace Steel'])).ok, 'a short name inside a longer word is not a match');

  const no = (row, why) => { const r = make(Object.assign({ company: 'Example Plant', products: 'steel' }, row)); ok(!r.ok && why.test(r.reason), JSON.stringify(row) + ' gave ' + JSON.stringify(r)); };
  no({ products: 'steel;unicorns' }, /unknown product "unicorns"/); no({ products: '' }, /no product/); no({ products: 'steel;pipe;lumber' }, /more than 2/); no({ products: 'constructor' }, /unknown product/);
  no({ trailers: 'reefer' }, /unknown trailer/); no({ city: 'Gary', state: 'ZZ' }, /unknown state/); no({ city: 'Gary' }, /no state/); no({ state: 'IN' }, /city is missing/);
  no({ lanes: 'IN-TX' }, /no source/); no({ lanes: 'IN-TX;OH-MI;MI-PA', 'lane source': 'public;shipper' }, /each lane/); no({ lanes: 'IN-TX', 'lane source': 'a guess' }, /unknown lane source/); no({ lanes: 'IN-ZZ', 'lane source': 'public' }, /two state codes/);
  no({ lanes: 'IN-TX;IN-OH;IN-MI;IN-PA;IN-NY', 'lane source': 'public' }, /more than 4/);
  for (const bad of ['', 'example.com', 'www example', 'Call us at 555-010-0199', '1-800-FLATBED', 'a@b.co', '<b>Example</b>', 'x'.repeat(61), 'Example: Plant', '=SUM(1)', 'x.com', '12345', 'Fuck Example'])
    ok(!make({ company: bad, products: 'steel' }).ok, 'not a name: ' + bad);
  for (const odd of ['You owe us money', 'Example is a scam', 'We are closed. Goodbye now', 'Click here']) { const r = make({ company: odd, products: 'steel' }); ok(r.ok && /check this one/.test(r.note), 'no line to check it: ' + odd + ' ' + JSON.stringify(r)); }
  for (const good of ['U.S. Example Pipe Co.', "O'Example & Sons", 'J. B. Sample Mfg., Inc.', '3E Plant', 'American Example Can Company', 'Example (Ohio) LLC', 'US Sample Steel',
    'Geo. M. Example Company', 'Wm. Sample & Sons', 'Sample Bldg. Products', 'Sample Hldgs. Inc.', 'Will Sample Tools', 'My Sample Barn', 'Sample Steel / Tube']) {
    const r = make({ company: good, products: 'steel' });
    ok(r.ok && !r.note, 'a fair name was refused or queried: ' + good + ' ' + JSON.stringify(r));
  }
  ok(make({ company: 'Example Plant', products: 'steel', city: '29 Palms', state: 'CA' }).ok, 'a city with a number');
  // a held company's other plant, a slip of a letter, a short form: each is stopped for a look
  for (const [held, names] of [['Bramblewick Forge & Steel, Inc.', ['Bramblewick Ohio', 'Bramblewick Tube Division', 'Bramblewick Mfg', 'Bramblewick\u2019s Forge', 'Bramblewik Forge', 'Bramblewyck Steel', 'Bramblewick Forge Stl']],
    ['Orvane Building Prods', ['Orvane Bldg Products']], ['Kestrand Metals', ['Kestrand Mtls']], ['Quorn Corp', ['Qu0rn']]]) {
    for (const d of names) { const r = make({ company: d, products: 'steel' }, M.holdList([held])); ok(!r.ok && /hold list/.test(r.reason), 'no warning for ' + d + ' against ' + held); }
  }
  // United States written any way, a word that is not first, and another ending: stopped whichever side of the list each spelling is on
  const stopped = (held, name) => { const r = make({ company: name, products: 'steel' }, M.holdList([held])); return !r.ok && /hold list/.test(r.reason); };
  for (const [a, b] of [['United States Glimmer Corporation', 'US Glimmer Corp'], ['United States Glimmer Corporation', 'USG Glimmer'], ['United States Glimmer Corporation', 'Glimmer Building Products'],
    ['United States of America Glimmer', 'USA Glimmer'], ['United States Glimmer Steel', 'U. S. Glimmer Steel'], ['United States Steel Corporation', 'U.S. Steel'], ['U.S. Steel', 'United States Steel'],
    ['United States Steel', 'USSteel'], ['Mid-States Zorvex', 'Zorvex Tube'], ['The Kettering-Vance Group', 'Vance Castings'],
    ['Great Lakes Forge', 'Great Lakes Forging'], ['American Steel Fab', 'American Steel Fabricators']]) {
    ok(stopped(a, b), 'no warning for ' + b + ' against ' + a);
    ok(stopped(b, a), 'no warning for ' + a + ' against ' + b);
  }
  // held names with no distinctive word: the first two words, or a first word of two letters
  for (const [held, other] of [['AK Steel', 'AK Tube'], ['A.K. Steel', 'AK Tube'], ['Great Lakes Forge', 'Great Lakes Example Tube'], ['American Steel Fab', 'American Steel Supply']])
    ok(stopped(held, other), 'no warning for ' + other + ' against ' + held);
  for (const [held, other] of [['National Steel Products', 'National Pipe Products'], ['Great Lakes Forge', 'Great Plains Example Tube'], ['AK Steel', 'Example Tube of AK'], ['Bramblewick Forge & Steel', 'Example Forge & Steel']])
    ok(make({ company: other, products: 'steel' }, M.holdList([held])).ok, 'common words alone stopped ' + other);
  const seen = make({ company: 'Bramblewick Dairy', products: 'steel' }, hold, { checked: ['bramblewick dairy'] });
  ok(!make({ company: 'Bramblewick Dairy', products: 'steel' }).ok && seen.ok, 'checked by hand lets another company through');
  ok(!make({ company: 'Bramblewick Forge', products: 'steel' }, hold, { checked: ['Bramblewick Forge'] }).ok, '--checked never lets a held name through');
  for (const k of [undefined, null, {}, { sign: () => '' }]) { let threw = false; try { M.makeLink({ company: 'Example Plant', products: 'steel' }, hold, k); } catch (e) { threw = true; } ok(threw, 'makeLink ran with no key'); }
  let wrong = false; try { M.keyFrom(THEIRS.pem, OURS.pub); } catch (e) { wrong = /not the key/.test(e.message); } ok(wrong, 'a key the page does not check against was taken');
  for (const h of [undefined, null, {}, { match: () => '' }]) { let threw = false; try { M.makeLink({ company: 'Example Plant', products: 'steel' }, h, KEY); } catch (e) { threw = true; } ok(threw, 'makeLink ran with no hold list'); }
  const quiet = make({ company: 'Example Plant', products: 'steel', 'sent by': 'Sample Ridge', 'sent by said yes': '' });
  ok(quiet.ok && !/Sample/.test(quiet.link) && quiet.note, 'sender with no yes stays out of the link');

  // the command itself, run in a copy of the folder so that it can make a key there
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'company-link-')), at = f => path.join(dir, f), site = at('site');
  for (const f of ['tools/make-company-link.js', 'assets/company-link.js', 'assets/company-key.js', PAGE]) { fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(site, f)); }
  fs.writeFileSync(path.join(site, 'assets/company-key.js'), keyJs(''));
  const run = (...a) => spawnSync(process.execPath, [path.join(site, 'tools', 'make-company-link.js'), ...a], { encoding: 'utf8' });
  fs.writeFileSync(at('in.csv'), '\ufeffCompany,Products,Trailers,City,State,Lanes,Lane Source\r\n"Example Harbor Steel, Inc.",steel,flatbed,Gary,IN,IN-TX,public\r\nBramblewick Forge,steel,,,,,\r\nExample Plant,steel,,,,IN-TX,\r\n');
  fs.writeFileSync(at('hold.txt'), '# made up\nBramblewick Forge & Steel, Inc.\n'); fs.writeFileSync(at('empty.txt'), '\n'); fs.writeFileSync(at('hold16.txt'), '\ufeffBramblewick Forge & Steel\r\n', 'utf16le');
  fs.writeFileSync(at('hold.csv'), 'id,company\n1,"Bramblewick Forge & Steel, Inc."\n'); fs.writeFileSync(at('odd.csv'), 'id,thing\n1,x\n');
  for (const a of [[], ['--hold'], ['--hold', at('missing.txt')], ['--hold', at('empty.txt')], ['--hold', at('odd.csv')]]) { const r = run(at('in.csv'), ...a); ok(r.status === 2 && !r.stdout && /hold list/i.test(r.stderr), 'ran with no good hold list: ' + a.join(' ') + r.stderr); }
  const pem = at('key.pem'), H = ['--hold', at('hold.txt')];
  let r = run(at('in.csv'), ...H); ok(r.status === 2 && !r.stdout && /No key/.test(r.stderr), 'ran with no key: ' + r.stderr);
  r = run('--new-key', path.join(site, 'key.pem')); ok(r.status === 2 && !fs.existsSync(path.join(site, 'key.pem')), 'private key saved in the public folder');
  const version = () => +/company-key\.js\?v=(\d+)/.exec(fs.readFileSync(path.join(site, PAGE), 'utf8'))[1], was = version();
  r = run('--new-key', pem);
  ok(r.status === 0 && /PRIVATE KEY/.test(fs.readFileSync(pem, 'utf8')) && !/PRIVATE/.test(fs.readFileSync(path.join(site, 'assets/company-key.js'), 'utf8')) && version() === was + 1, '--new-key: ' + r.stderr);
  const first = fs.readFileSync(path.join(site, 'assets/company-key.js'), 'utf8');
  r = run('--new-key', at('key2.pem')); ok(r.status === 2 && fs.readFileSync(path.join(site, 'assets/company-key.js'), 'utf8') === first && !fs.existsSync(at('key2.pem')), 'a second key replaced the first unasked');
  fs.writeFileSync(at('other.pem'), THEIRS.pem);
  r = run(at('in.csv'), ...H, '--key', at('other.pem')); ok(r.status === 2 && !r.stdout && /not the key/.test(r.stderr), 'signed with a key the page does not know');
  const K = ['--key', pem];
  for (const h of ['hold.txt', 'hold16.txt', 'hold.csv']) {
    r = run(at('in.csv'), '--hold', at(h), ...K);
    ok(r.status === 1 && r.stdout.trim().split('\n').length === 2 && /REFUSED Company 2 .*hold list/.test(r.stderr) && /REFUSED Company 3 .*no source/.test(r.stderr), h + ': ' + r.stdout + r.stderr);
  }
  for (const inside of [[path.join(site, 'tools', 'make-company-link.js'), ...H], [at('in.csv'), '--hold', path.join(site, 'tools', 'make-company-link.js')]]) ok(run(...inside, ...K).status === 2 && /is in the website folder/.test(run(...inside, ...K).stderr), 'no list from the public folder');
  r = run(at('in.csv'), ...H, ...K, '--out', path.join(site, 'tools', 'links.csv'));
  ok(r.status === 2 && !fs.existsSync(path.join(site, 'tools', 'links.csv')), 'links saved in the public folder');
  ok(run(at('in.csv'), ...H, ...K, '--out', at('links.csv')).status === 1 && /&n=Example_Harbor/.test(fs.readFileSync(at('links.csv'), 'utf8')), '--out');
  // empty columns after the last one, and the same company twice
  fs.writeFileSync(at('blank.csv'), 'company,products,,\r\n' + Array(20).fill(0).map((x, i) => 'Madeup Works ' + i + ',steel,,').join('\r\n') + '\r\n');
  r = run(at('blank.csv'), ...H, ...K); ok(r.status === 0 && /20 links made/.test(r.stderr) && !/same company/.test(r.stderr), 'empty columns stopped the run: ' + r.stderr);
  fs.writeFileSync(at('stray.csv'), 'company,products,\nMadeup Works,steel,x\n'); r = run(at('stray.csv'), ...H, ...K); ok(r.status === 2 && /Column 3/.test(r.stderr), 'text under no header: ' + r.stderr);
  fs.writeFileSync(at('twice.csv'), 'company,products\nMadeup Works,steel\nMadeup Works,steel\n"MADEUP WORKS, Inc.",pipe\n');
  r = run(at('twice.csv'), ...H, ...K); ok((r.stderr.match(/same company as Company 1/g) || []).length === 2, 'no note for a repeat: ' + r.stderr);
  fs.writeFileSync(at('near.csv'), 'company,products\nBramblewick Dairy,steel\n');
  ok(run(at('near.csv'), ...H, ...K).status === 1 && run(at('near.csv'), ...H, ...K, '--checked', 'Bramblewick Dairy').status === 0, '--checked');
  fs.rmSync(dir, { recursive: true });
}

(async () => {
  tool();

  // ---- the page stays unlisted
  const src = file(PAGE);
  ok(/<meta name="robots" content="noindex/.test(src), 'noindex');
  ok(!/lfeeder|cloudflareinsights|https?:\/\/[^"]*\.js/.test(src), 'no outside script');
  ok(/connect-src https:\/\/docs\.google\.com https:\/\/axyntpuyafmslzarlgds\.supabase\.co;/.test(src), 'connects only to the visit log and our own system');
  ok(!/\bbroker|\u2014|\bpartner|web3forms/i.test(src.slice(src.indexOf('<main'), src.indexOf('</main>')) + file('assets/for-your-freight.js')), 'words we do not use');
  for (const f of fs.readdirSync(root).filter(f => /\.(html|xml|txt)$/.test(f) && f !== PAGE)) ok(!file(f).includes('for-your-freight'), 'named in ' + f);

  let served = OURS.pub;
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      if (req.url.startsWith('/assets/company-key.js')) body = keyJs(served);
      res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch(), errors = [], sent = [], left = [], missing = [];
  async function open(hash, width, opt, more) {
    const away = opt && opt.away; if (away) { opt = Object.assign({}, opt); delete opt.away; }
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 } }, opt));
    await ctx.route(u => !u.href.startsWith(base), route => { left.push(route.request().url()); return route.abort(); });
    if (more) await more(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('dialog'); d.dismiss(); });
    page.on('request', r => sent.push(r.url() + ' ' + (r.postData() || '') + ' ' + JSON.stringify(r.headers())));
    page.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
    await page.goto(base + PAGE + (hash || ''), { waitUntil: 'load' });
    if (away) await page.waitForURL(/industries\.html/, { timeout: 10000 }); else await ready(page);
    return page;
  }
  const ready = page => page.waitForSelector('html[data-fy]', { timeout: 10000 });
  const main = p => p.innerText('main'), done = p => p.context().close();
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ---- every kind of freight has its template, and its photo stands on no other page
  const HOME = 'industries.html', others = fs.readdirSync(root).filter(f => /\.html$/.test(f) && f !== PAGE).map(file).join('');
  for (const k of Object.keys(C.PRODUCTS)) {
    const t = (new RegExp('<template id="fy-' + k + '">([\\s\\S]*?)</template>').exec(src) || [])[1] || '';
    ok(t.includes('href="' + C.PRODUCTS[k][1] + '"') && t.includes('<h2>' + C.PRODUCTS[k][0] + '</h2>') && (t.match(/<tr><th scope="row">/g) || []).length === 5, k + ': template');
    const img = /assets\/img\/(k-[a-z]+)-/.exec(t); ok(img ? img[1] === 'k-' + k : ['poles', 'boats'].includes(k), k + ': its own photo');
  }
  ok(!/assets\/img\/k-/.test(others), 'a photo of this page stands on another page');
  const body = src.slice(src.indexOf('<main'), src.indexOf('</main>'));
  ok(!/<form|<input|<textarea|tel:|mailto:|approved-vendor\.html|send-a-load|616\D*272/.test(body), 'no form and no contact block in the page itself');

  // ---- twenty companies
  for (const c of COMPANIES) {
    const p = await open(hashOf(c)), text = await main(p), keys = c.products.split(';').map(x => x.replace(/ /g, ''));
    ok(await p.textContent('#fy-h1') === 'Open deck freight for ' + c.company, c.company + ' headline');
    ok((!c.city || text.includes('in ' + c.city + ', ' + C.STATES[c.state])) && !/undefined|null/.test(text), c.company + ' city');
    ok((await p.$$eval('.fy-kind h2', a => a.map(e => e.textContent))).join() === keys.map(k => C.PRODUCTS[k][0]).join(), c.company + ' freight sections');
    const pics = await p.$$eval('main img', a => a.map(i => i.getAttribute('src'))), withPhoto = keys.filter(k => !['poles', 'boats'].includes(k));
    ok(pics.length === withPhoto.length && new Set(pics).size === pics.length && pics.every(s => fs.existsSync(path.join(root, s))) && await p.locator('.top>img').count() === Math.min(1, pics.length), c.company + ' photos: ' + pics);
    const want = c.trailers ? c.trailers.split(';').map(x => x.replace(/ /g, '')) : null, shown = await p.$$eval('[data-trailer]', a => a.filter(e => !e.hidden).map(e => e.dataset.trailer));
    ok(want ? want.slice().sort().join() === shown.slice().sort().join() : shown.length >= 3, c.company + ' trailers: ' + shown);
    ok(await p.textContent('#fy-trailers-h') === (shown.length > 1 ? 'The trailers it rides on' : 'The trailer it rides on'), c.company + ' trailer heading');
    ok(await p.locator('#fy-lanes-list>tr').count() === (c.lanes ? c.lanes.split(';').length : 0) && await p.locator('#fy-lanes').isVisible() === !!c.lanes, c.company + ' lanes');
    ok(/Set us up as an approved vendor/.test(text) && !/\$|customer of|our customer|\bper mile|\bbroker/i.test(text) && !/616\D*272/.test(text), c.company + ' one ask, no price, no phone number in the body');
    await done(p);
  }
  // a browser that reads srcset but not WebP ends on the jpg
  let p = await open(hashOf(COMPANIES[6]), 1366, {}, ctx => ctx.route('**/*.webp', r => r.fulfill({ contentType: 'image/webp', body: 'not a picture' })));
  ok(await p.waitForFunction(() => { const a = [...document.querySelectorAll('main img')]; return a.length && a.every(i => i.naturalWidth && /\.jpg/.test(i.currentSrc)); }, null, { timeout: 15000 }).then(() => true, () => false), 'photos show without WebP');
  await done(p);
  p = await open(hashOf(COMPANIES[6]));
  ok(/North Carolina to Tennessee\s+From public information/.test(await main(p)) && /North Carolina to Ontario\s+From your team/.test(await main(p)), 'each lane says where it came from');
  // moving around the page keeps the picks in the address, so a reload keeps the page
  await p.focus('.skip'); await p.keyboard.press('Enter');
  ok((await p.evaluate(() => location.hash)).startsWith('#k=') && await p.evaluate(() => document.activeElement.id) === 'main', 'links inside the page leave the address alone');
  await p.reload(); await ready(p); ok(/Imagined Presses/.test(await main(p)), 'still there after a reload');
  await p.evaluate(h => { location.hash = h; }, hashOf(COMPANIES[3])); await p.waitForFunction(() => /Madeup Brickworks/.test((document.getElementById('fy-h1') || {}).textContent));
  ok(await p.locator('.fy-kind').count() === 1, 'another link in the same tab');
  await done(p);

  // ---- a sister plant or a supplier
  const by = { company: 'Example Plant Two', products: 'steel', 'sent by': 'Sample Ridge', 'sent by said yes': 'yes' }, yes = hashOf(by);
  p = await open(yes); ok(/Sent to you by Sample Ridge/.test(await main(p)), 'sender shown'); await done(p);
  p = await open(hashOf(Object.assign({}, by, { 'sent by': 'Example Harbor Steel, Inc.' }))); ok(await p.textContent('#fy-by') === 'Sent to you by Example Harbor Steel, Inc.', 'one period after a sender that ends in one'); await done(p);
  p = await open(hashOf(Object.assign({}, by, { 'sent by said yes': '' }))); ok(/Example Plant Two/.test(await main(p)) && !/Sample Ridge|Sent to you/.test(await main(p)), 'sender shown with no yes'); await done(p);

  // ---- lanes with no flag, and what mail programs do to a link
  p = await open(hashOf({ company: 'Example', products: 'steel', lanes: 'OH-MI', 'lane source': 'public' }).replace('&l=', '&l=IN-TX.').replace('OH-MI-p', 'OH-MI-p.MI-PA-z'));
  ok(await p.locator('#fy-lanes-list>tr').count() === 1 && !/Texas|Pennsylvania/.test(await main(p)), 'a lane with no source is not shown'); await done(p);
  const fv = hashOf({ company: 'Fictional Vault & Pipe', products: 'precast' });
  for (const h of [fv.replace('%26', '%2526'), fv.replace(/&n=[^&]*/, m => m.replace(/_/g, '%20')), fv + '?utm_source=x', fv + '.', fv.replace('&p=', '&z=9&p=')]) { p = await open(h); ok(await p.textContent('#fy-h1') === 'Open deck freight for Fictional Vault & Pipe', 'mail program: ' + h); await done(p); }
  p = await open(hashOf({ company: 'Exampl\u00e9 Modular', products: 'modular', city: 'Montr\u00e9al', state: 'QC' })); ok(/in Montr\u00e9al, Quebec/.test(await main(p)), 'accents'); await done(p);

  // ---- hostile and broken links: the Industries page, never an error, never their words
  const e = encodeURIComponent, HOSTILE = ['', '#', '#main', '#x', '#n=', '#p=steel', '#n=Example', '#n=%E0%A4%A&p=steel', '#n=%&p=steel', '#n=Ex%00ample&p=steel', '#n=ZZTOP&p=steel&p=pipe', '#n=ZZTOP&n=Example&p=steel',
    '#n=' + e('<script>alert(1)</script>') + '&p=steel', '#n=' + e('<img src=x onerror=alert(1)>') + '&p=steel', '#n=' + e('"><svg onload=alert(1)>') + '&p=steel', '#n=' + e('javascript:alert(1)') + '&p=steel', '#n=ZZTOP&p=steel&c=' + e('<b>Gary</b>') + '&s=IN',
    '#n=' + 'A'.repeat(100) + '&p=steel', '#n=ZZTOP&p=steel&z=' + 'A'.repeat(200000), '#n=' + e('EFG owes you money') + '&p=steel', '#n=' + e('Please call 555 010 0199') + '&p=steel', '#n=' + e('zztop.example') + '&p=steel', '#n=' + e('visit zztop dot com') + '&p=steel', '#n=' + e('me@zztop.example') + '&p=steel',
    '#n=' + e('Closed for good. Go home now') + '&p=steel', '#n=' + e('Ex\u202Eample') + '&p=steel', '#n=' + e('\u0415xample') + '&p=steel', '#n=ZZTOP&p=unicorn', '#n=ZZTOP&p=__proto__', '#n=ZZTOP&p=constructor', '#n=ZZTOP&p=steel.pipe.lumber', '#n=ZZTOP&p=steel.steel', '#n=ZZTOP&p=steel&t=reefer',
    '#n=ZZTOP&p=steel&c=Gary&s=ZZ', '#n=ZZTOP&p=steel&c=Gary', '#n=ZZTOP&p=steel&c=' + e('Gary 5550100') + '&s=IN', '#n=ZZTOP&p=steel&l=XX-YY-p', '#n=ZZTOP&p=steel&l=' + Array(9).fill('IN-TX-p').join('.'), '#n=ZZTOP&p=steel&b=' + e('We are a scam') + '&y=1', '#%23n=ZZTOP&p=steel', '?n=ZZTOP&p=steel'];
  // made-up and changed links: every one reads well enough, none was signed by us
  const good = hashOf({ company: 'ZZTOP Works', products: 'steel', city: 'Gary', state: 'IN', lanes: 'IN-TX', 'lane source': 'public' });
  HOSTILE.push('#n=EFG_Filed_Bankruptcy_Last_Week&c=Default_Of_Payment&s=TX&b=Do_Not_Use_EFG&y=1&p=steel', '#n=ZZTOP&p=steel', '#n=EFG_Rates_2.10_Per_Mile&p=steel', good.replace(/k=[^&]*&/, ''), good.replace(/k=[^&]*/, 'k=' + 'A'.repeat(86)),
    good.replace('ZZTOP_Works', 'ZZTOP_Frauds'), good.replace('c=Gary', 'c=Toledo'), good.replace('IN-TX-p', 'IN-TX-s'), good.replace('IN-TX-p', 'IN-OH-p'), good.replace('p=steel', 'p=pipe'),
    good.replace('&n=', '&b=Example_Ridge&y=1&n='), yes.replace('&y=1', ''), yes.replace('Sample_Ridge', 'Do_Not_Use_EFG'), hashOf({ company: 'ZZTOP Works', products: 'steel' }, OTHER));
  const gone = async (hash, why, opt, q) => {
    const q0 = q || '', page = await open(q0 + hash, 1366, Object.assign({ away: true }, opt)), at = await page.evaluate(() => location.pathname + location.search + location.hash);
    ok(at === '/' + HOME + q0 && !/ZZTOP/.test(await main(page)), 'not the Industries page: ' + why + ' ' + at.slice(0, 80)); await done(page);
  };
  for (const h of HOSTILE) if (h[0] !== '?') await gone(h, h.slice(0, 80));
  await gone('#n=ZZTOP&p=steel', 'our email code goes along', {}, '?c=abcdef');
  p = await open('?n=ZZTOP&p=steel', 1366, { away: true }); ok(await p.evaluate(() => location.pathname + location.search) === '/' + HOME, 'words in the query stay behind'); await done(p);
  ok(/<noscript><meta http-equiv="refresh" content="0; url=industries\.html"><\/noscript>/.test(src), 'goes to Industries with JavaScript off');
  served = ''; await gone(yes, 'a page with no key believed a link'); served = OURS.pub;

  // ---- nothing that leaves the page carries the picks, with the visit counter awake and links followed
  sent.length = 0;
  p = await open('?c=abcdef' + hashOf({ company: 'Zebulon Quixote Works', products: 'pipe', city: 'Kalamazoo', state: 'MI', lanes: 'MI-TX', 'lane source': 'public' }), 1366);
  await p.context().addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await p.reload(); await ready(p); await p.waitForTimeout(900); await p.mouse.move(200, 300); await p.mouse.wheel(0, 900); await p.waitForTimeout(400);
  ok(/Zebulon/.test(await main(p)), 'counter page is filled in');
  const counted = sent.filter(s => s.startsWith('https://docs.google.com/'));
  ok(counted.length === 1 && /for-your-freight/.test(counted[0]), 'the visit counter sends its one line: ' + counted.length);
  await p.evaluate(() => { const i = new Image(); i.src = 'https://outside.example/x.png'; return fetch('https://outside.example/').catch(() => {}); });
  await p.waitForTimeout(200);
  await p.click('text=More on pipe and tube'); await p.waitForURL(/pipe-tube-freight/);
  ok(!(await p.evaluate(() => document.referrer + location.href + JSON.stringify(sessionStorage) + JSON.stringify(localStorage) + document.cookie)).match(/Zebulon|Quixote|Kalamazoo/), 'the next page does not learn the picks');
  ok(left.some(s => s.startsWith('https://docs.google.com/')) && !left.some(s => s.startsWith('https://outside.example')), 'the page can reach an outside address');
  ok(sent.length > 10 && !sent.some(s => /zebulon|quixote|kalamazoo|MI-TX/i.test(s)), 'a request carried the picks');
  await done(p);

  // ---- all widths, the longest name there can be, one and two kinds, with and without a photo. On a phone every line starts at one left edge or runs edge to edge
  const long = { company: 'Wxamplesworthington Manufacturingham & Sampleton Fabricators', products: 'steel;rental', trailers: 'flatbed;stepdeck;heavyhaul', city: 'Truth or Consequences', state: 'NM', lanes: 'NM-TX;DC-PE', 'lane source': 'public', 'sent by': 'Sample Ridge', 'sent by said yes': 'yes' };
  for (const width of [360, 393, 430, 768, 1366, 1440, 1920, 2560, 3440]) for (const [name, row] of [['long', long], ['nophoto', { company: 'Example Poles', products: 'poles;boats' }]]) {
    p = await open(hashOf(row), width, { reducedMotion: 'reduce' });
    ok(await wide(p) <= 0, name + ' scrolls sideways at ' + width + ' by ' + await wide(p));
    const cut = await p.$$eval('main h1, main h2, main h3, main p, main td, main dd', a => a.filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => e.textContent.slice(0, 40)));
    ok(!cut.length, name + ' text cut at ' + width + ': ' + cut);
    if (width < 700) {
      const off = await p.evaluate(() => { const g = document.getElementById('fy-h1').getBoundingClientRect().left, W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('main :is(h1,h2,h3,p,th,td,dt,dd,img)')].filter(e => e.offsetParent && !e.closest('thead')).filter(e => { const r = e.getBoundingClientRect(); return !(Math.abs(r.left - g) < 1 || (e.tagName === 'IMG' && Math.abs(r.left) < 1 && Math.abs(r.width - W) < 1)); }).map(e => e.tagName + ' ' + e.textContent.slice(0, 30)); });
      ok(!off.length, name + ' off the left edge at ' + width + ': ' + off);
    }
    if (process.env.SHOTS) { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(process.env.SHOTS, name + '-' + width + '.png'), fullPage: true }); }
    await done(p);
  }

  ok(!errors.length, 'page errors: ' + [...new Set(errors)].join(' | '));
  ok(!missing.length, 'missing files: ' + [...new Set(missing)].join(' '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
