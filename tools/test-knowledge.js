// Node test for the knowledge center: the list, the index, the search, the two guides' sums, the page inspector and the search gap list.
// node tools/test-knowledge.js        no browser, no network
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require('./make-knowledge.js'), H = require('./page-parse.js'), K = require('../assets/knowledge.js'), P = require('./inspect-page.js'), G = require('./search-gaps.js'), T = require('../assets/state-limits.json');
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, throws = (f, re, m) => { try { f(); ok(false, m + ': no error'); } catch (e) { ok(re.test(e.message), m + ': ' + e.message); } };

// ---- the list and the index match the pages
const out = M.build(); for (const f in out) ok(read(f) === out[f], f + ' is out of date, run node tools/make-knowledge.js');
ok(Object.keys(M.build()).every(f => M.build()[f] === out[f]), 'a second build changes something');
const I = JSON.parse(read('assets/knowledge-index.json')), byU = Object.fromEntries(I.pages.map(p => [p.u, p]));
ok(Object.keys(byU).length === I.pages.length, 'an address is in the index twice');
ok(I.pages.length >= 55, 'only ' + I.pages.length + ' entries'); ok(Buffer.byteLength(read('assets/knowledge-index.json')) < 60000, 'the index is too big');
const res = H.parse(read('resources.html')), main = H.all(res, 'main')[0], links = new Set(H.all(main, 'a').map(a => a.attrs.href));
for (const p of I.pages) { const [f, id] = p.u.split('#'); ok(fs.existsSync(path.join(root, f)), 'broken: ' + p.u); ok(links.has(p.u), 'in the index and not on the page: ' + p.u); if (id) ok(new RegExp('\\sid="' + id + '"').test(read(f)), 'no such place: ' + p.u); ok(p.t && p.d, 'no words: ' + p.u); }
// every page a visitor can find is one click from this page, or is left out by name
for (const m of read('sitemap.xml').matchAll(/efg-usa\.com\/([^<]*)</g)) { const f = m[1] || 'index.html'; ok(fs.existsSync(path.join(root, f)), 'sitemap names a missing page: ' + f); ok(links.has(f) || M.LEFT_OUT[f], 'not reachable: ' + f); }
ok(M.siteFiles().filter(f => /-freight\.html$/.test(f) && !M.LEFT_OUT[f]).every(f => links.has(f)), 'a freight page is missing'); ok(M.siteFiles().filter(f => /^size-weight-limits-/.test(f)).every(f => links.has(f)), 'a state page is missing');
ok(M.lost(M.collect({}).groups, ['brand-new-guide.html']).length === 1, 'a new page would be lost without a word');
ok(!I.pages.some(p => /vendor|tools\/|gap/.test(p.u)), 'something is in the index that should not be'); ok(!/search-gaps|search-console/.test(M.siteFiles().map(read).join('') + read('sitemap.xml')), 'a page points at the gap list');

// ---- the search
const top = q => (K.search(I, q)[0] || {}).u, top3 = q => K.search(I, q).slice(0, 3).map(r => r.u);
for (const [q, u] of [['Ohio', 'size-weight-limits-ohio.html'], ['OR', 'size-weight-limits-oregon.html'], ['ok', 'size-weight-limits-oklahoma.html'], ['TX', 'size-weight-limits-texas.html'], ['IN', 'size-weight-limits-by-state.html'], ['Georgia', 'size-weight-limits-by-state.html'], ['new york', 'size-weight-limits-new-york.html'],
  ['lowboy', 'rgn-freight.html'], ['drop deck', 'step-deck-freight.html'], ['conestga', 'conestoga-freight.html'], ['CONESTOGA', 'conestoga-freight.html'], ['tie-downs', 'securement-guide.html'], ['conex', 'containers-storage-units-freight.html'], ['excavator', 'equipment-rental-freight.html'],
  ['wind turbine blades', 'wind-energy-freight.html'], ['how do I ship a tank?', M.TANK], ['bridge formula', 'oversize-permits-guide.html'], ['who pays wait time', M.ANSWERS], ['detention', M.ANSWERS], ['bol', M.ANSWERS], ['port', 'forwarders.html'], ['steel beam weight', 'steel-metals-freight.html'], ['oversize permit', 'oversize-permits-guide.html'], ['weight limit', 'size-weight-limits-by-state.html']]) ok(top3(q).slice(0, /excavator/.test(q) ? 3 : 1).includes(u), q + ' finds ' + top3(q));
for (const q of ['', '   ', '?!', 'zzzzqq', '<script>alert(1)</script>zz', 'zz'.repeat(400)]) ok(K.search(I, q).length === 0, JSON.stringify(q.slice(0, 20)) + ' finds something');
// numbers the way people type them
for (const q of ['40,000 lb press', '40000 lb press', '40,000 lb', '40000 lbs', '40k press', '40,000 pound press']) { const r = K.search(I, q)[0]; ok(r && r.all && r.u === M.ANSWERS, q + ' finds ' + top3(q)); }
for (const q of ['80,000', "13'6", '13\'6"', '13\u20196\u201d', '13 ft 6 in', '13-6']) { const r = K.search(I, q)[0]; ok(r && r.all && r.u === 'size-weight-limits-by-state.html' && top3(q).includes(M.ANSWERS), q + ' finds ' + top3(q)); }
{ const r = K.search(I, 'cat 320'); ok(r.length && !r[0].all && r.some(x => x.u === 'equipment-rental-freight.html'), 'cat 320 shows the closest'); } ok(K.search(I, 'tank zzzzq yyyyq')[0], 'one word in three still shows the closest');
// "from" and "&" are never the thing searched for; a freight and a state after "from" is a lane
for (const q of ['from', '&', 'where from', 'A&P', 'R&R']) ok(!K.search(I, q).length, q + ' finds ' + top3(q));
ok(top3('steel & metals').join() === top3('steel metals').join() && top('from OH') === 'size-weight-limits-ohio.html' && top('permits from Ohio') === 'size-weight-limits-ohio.html', '& and from change nothing else');
for (const [q, u] of [['steel from Michigan', 'steel-metals-freight.html'], ['lumber from OR', 'lumber-freight.html'], ['freight from Texas to Ohio', 'size-weight-limits-texas.html'], ['from West Virginia to New York', 'size-weight-limits-west-virginia.html'], ['steel from PA & NJ', 'steel-metals-freight.html']]) { const l = K.search(I, q); ok(l[0].u === 'open-deck-lanes.html' && l.slice(0, 4).some(r => r.u === u), q + ' finds ' + top3(q)); }
ok(top('OH & IN') === 'size-weight-limits-by-state.html' && top3('in OR')[0] === 'size-weight-limits-oregon.html', 'two capitals are a state');
// one state's page stays under the guides unless the search names the state
const oneState = u => /^size-weight-limits-(?!by-state)/.test(u);
for (const q of ['overhang', 'permit', 'height limit', 'legal width']) { const l = K.search(I, q).map(r => oneState(r.u)); ok(!l[0] && l.lastIndexOf(false) < l.indexOf(true), q + ' puts a state above a guide'); }
ok(top('overhang') === M.ANSWERS, 'overhang finds ' + top3('overhang'));
for (const [q, s] of [['overhang michigan', 'michigan'], ['overhang MI', 'michigan'], ['new york permit', 'new-york'], ['ohio height limit', 'ohio']]) ok(top3(q).slice(0, 2).includes('size-weight-limits-' + s + '.html'), q + ' finds ' + top3(q));
ok(['constructor', '__proto__', 'toString', '.*', '\\', '%'].every(q => Array.isArray(K.search(I, q))), 'odd words break it');
ok(K.search(I, 'tank zzzzq')[0] && !K.search(I, 'tank zzzzq')[0].all, 'a half match says it is one');
ok(!K.near('coil', 'pipe') && K.near('flatbde', 'flatbed') && K.near('lumbr', 'lumber') && !K.near('steel', 'steeple'), 'near');

// ---- the sums in the two guides, worked by hand
ok(M.biggest(60, 162) === 96 && M.biggest(42, 162) === 114 && M.biggest(24, 162) === 132 && M.biggest(42, 168) === 120, 'tank diameters');
ok([5, 10, 10.1, 20, 21, 30, 40, 50].map(M.count).join() === '2,2,3,3,4,4,5,6', 'tiedown counts');
const tank = H.text(H.all(H.parse(read(M.TANK)), 'main')[0]), ans = read(M.ANSWERS);
for (const s of ["8'0\"", "9'6\"", "11'0\"", "15'6\"", "14'0\"", "12'6\"", 'at least 4 tiedowns', 'at least 9,000 lb', 'no room to spare', "Past 8'6\" across it still takes a width permit"]) ok(tank.includes(s), 'tank guide lost ' + s);
for (const c of ['MI', 'TN', 'TX', 'LA']) ok(new RegExp(T.states[c].name + '\\n' + M.ft(T.states[c].limits.height.max).replace(/['"]/g, '.')).test(tank), 'tank guide height for ' + c);
ok(T.states.TX.limits.height.max === 168 && T.states.MI.limits.height.max === 162 && T.states.TN.limits.height.max === 162, 'the sentences about Texas, Michigan and Tennessee no longer hold');
ok(M.FAQ.length === 12 && M.FAQ.every(f => f.src.length && f.a), 'twelve answers, each with a source');
{ const ld = [...ans.matchAll(/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(o => o['@type'] === 'FAQPage'); ok(ld && ld.mainEntity.length === 12 && ld.mainEntity.every((q, i) => q.name === M.FAQ[i].q && q.acceptedAnswer.text.startsWith(M.FAQ[i].a)), 'search data and page differ'); }

// ---- the page inspector: 10 good pages pass, 10 planted faults are caught
const GOOD = ['resources.html', M.TANK, 'load-prep-guide.html', M.ANSWERS, 'forwarders.html', 'size-weight-limits-by-state.html', 'size-weight-limits-ohio.html', 'securement-guide.html', 'flatbed-freight.html', 'machinery-freight.html'];
const look = (src, file) => P.inspect(src, { root, file: file || 'page.html' });
ok(GOOD.length === 10, 'ten good pages'); ok(!look(read('machinery-freight.html'), 'machinery-freight.html').length, 'machinery page is clean before a fault goes in');
for (const f of GOOD) { const got = look(read(f), f); ok(!got.length, f + ' should pass: ' + got.map(x => x.line + ' ' + x.kind + ' ' + x.msg).slice(0, 3).join(' / ')); }
const slow = 'assets/img/planted-slow.jpg', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'inspect-'));
fs.cpSync(root, tmp, { recursive: true, filter: s => !/[\\/]\.git(?:[\\/]|$)|[\\/]overview(?:[\\/]|$)/.test(s) });
fs.writeFileSync(path.join(tmp, slow), Buffer.concat([fs.readFileSync(path.join(root, 'assets/img/c-lumber.jpg')), Buffer.alloc(210 * 1024)]));
const swap = (f, a, b) => { const s = read(f); if (!s.includes(a)) throw new Error('fault can no longer be planted in ' + f + ': ' + a); return s.replace(a, () => b); };
const into = (f, html) => swap(f, '</main>', html + '</main>'), sec = h => `<section class="band"><div class="in">${h}</div></section>`;
const plain = 'who-we-are.html';                          // a good page with no sources table, so a bare rule has nothing to lean on
const FAULTS = [
  ['source', plain, into(plain, sec("<p>Federal law limits a load to 8'6\" wide.</p>")), 'a rule with a number and no link'],
  ['source', 'securement-guide.html', into('securement-guide.html', sec('<p>Boats follow 49 CFR 393.999.</p>')), 'a rule named and never linked'],
  ['word', 'flatbed-freight.html', into('flatbed-freight.html', sec('<p>Work with a freight <b>brok</b>er you can reach.</p>')), 'a banned word split by a tag'],
  ['word', 'machinery-freight.html', swap('machinery-freight.html', 'alt="', 'alt="Your shipping partner. '), 'a banned word in a picture description'],
  ['price', 'forwarders.html', into('forwarders.html', sec('<p>Most loads run &#36;1,250.</p>')), 'a price behind a character code'],
  ['price', M.ANSWERS, into(M.ANSWERS, sec('<p>Flatbeds run 2.75 a mile this month.</p>')), 'a price with no money sign'],
  ['photo', 'flatbed-freight.html', into('flatbed-freight.html', sec(`<img src="${slow}" width="720" height="450" alt="" loading="lazy">`)), 'a slow photo'],
  ['photo', 'machinery-freight.html', into('machinery-freight.html', sec('<img src="assets/img/c-lumber.jpg" alt="" loading="lazy">')), 'a photo with no size, so the page jumps'],
  ['label', 'resources.html', swap('resources.html', 'for="kn-q"', 'for="kn-x"'), 'a label that points at nothing'],
  ['label', 'forwarders.html', into('forwarders.html', sec('<input type="text" name="zip" placeholder="ZIP code">')), 'a box with only grey words inside']
];
ok(FAULTS.length === 10, 'ten faults');
for (const [kind, f, src, what] of FAULTS) { const got = P.inspect(src, { root: tmp, file: f }); ok(got.length === 1 && got[0].kind === kind, 'planted ' + what + ': ' + (got.map(x => x.kind + ' ' + x.msg).join(' / ') || 'not caught')); }
// "usually" does not excuse a sentence about the law
for (const h of ['Max load is 48,000 lb by law, usually.', "The legal width is typically 8'6\".", "It must be under about 13'6\".", 'The limit is usually 80,000 lb.']) { const got = look(into(plain, sec('<p>' + h + '</p>')), plain); ok(got.length === 1 && got[0].kind === 'source', h + ' was not caught'); }
ok(!look(into(plain, sec("<p>At least 40' of deck is typical.</p>")), plain).length, 'a typical figure is not a rule');
// things that look like faults and aren't
for (const h of ['<p>A step deck sits lower.</p>', '<p>The desktop page.</p>', "<p>An example, not a real load: 10' long.</p>", '<label>ZIP <input type="text" name="z"></label>', '<input type="hidden" name="k">', '<p>It takes 3 trucks a day.</p>', '<script>var a = "$5 broker";</script>', '<svg><text>$5</text></svg>', '<!-- partner $5 -->']) { const got = look(into(plain, sec(h)), plain); ok(!got.length, h + ' flagged: ' + got.map(x => x.msg)); }
for (const [h, kind] of [['<p>Broker</p>', 'word'], ['<p>one \u2014 two</p>', 'word'], ['<p>one &mdash; two</p>', 'word'], ['<p>$ 40</p>', 'price'], ['<p>rates start at 900</p>', 'price'], ['<p>two hundred dollars</p>', 'price'], ['<img src="assets/img/none.jpg" width="9" height="9" alt="" loading="lazy">', 'photo'], ['<textarea name="x"></textarea>', 'label'], ['<select aria-labelledby="nope"></select>', 'label'], ['<a href="nope.html">x</a>', 'link'], ['<a href="securement-guide.html#nope">x</a>', 'link'], ['<a href="tel:1">x</a>', 'contact']]) { const got = look(into(plain, sec(h)), plain); ok(got.length && got.every(x => x.kind === kind), h + ' gave ' + (got.map(x => x.kind) || 'nothing')); }
const run = (file, ...a) => spawnSync(process.execPath, [path.join(tmp, 'tools', file), ...a], { encoding: 'utf8' });
fs.writeFileSync(path.join(tmp, 'planted.html'), FAULTS[4][2]);
ok(run('inspect-page.js', path.join(tmp, 'planted.html')).status === 1 && run('inspect-page.js', path.join(tmp, plain)).status === 0 && run('inspect-page.js', 'nowhere.html').status === 2, 'exit codes');

// ---- the search gap list
const sample = fs.readFileSync(G.SAMPLE, 'utf8'), rows = G.read(sample), { list, left } = G.rank(rows, I);
ok(sample.startsWith('Top queries,Clicks,Impressions,CTR,Position\n'), 'the sample is not in the real column format'); ok(rows.length === 35, 'rows ' + rows.length);
const two = rows.find(r => /^flatbed freight companies$/i.test(r.query)); ok(two.impressions === 1000 && two.clicks === 2 && Math.abs(two.position - 18.58) < 1e-9, 'the same search twice is added up'); ok(rows.some(r => r.query === 'oversize load, texas'), 'a comma inside a search');
ok(list.length >= 20 && left.ours === 2 && left.other === 4, 'left out ' + JSON.stringify(left)); ok(list.every((r, i) => !i || list[i - 1].gap >= r.gap), 'order');
{ const s = list.find(r => r.query === 'steel beam weight calculator'); ok(s.gap === 6477 && !s.page && /steel-metals-freight.*write one/.test(s.todo), 'worked by hand: (2200 - 41) x 3 x 1'); const b = list.find(r => r.query === 'bill of lading template'); ok(b.gap === 1140 && !b.page && /open-deck-answers.*write one/.test(b.todo), 'worked by hand: 1900 x 1 x 0.6'); }
ok(list.every(r => !r.page || byU[r.page]), 'names a page that is not there');
for (const [t, re] of [['', /empty/], ['Page,Clicks\na,1', /No "query"/], ['Top queries,Clicks,Impressions,CTR,Position\na,1,x,1%,2', /Line 2/], ['Top queries,Clicks,Impressions,CTR,Position\na,1,2', /Line 2 has 3/], ['Top queries,Clicks,Impressions,CTR,Position\na,9,2,1%,2', /more clicks/], ['Top queries,Clicks,Impressions,CTR,Position\n"a,1,2,1%,2', /never closed/]]) throws(() => G.read(t), re, 'bad file');
ok(G.read('\ufeffTop queries,Clicks,Impressions,CTR,Position\r\n"a ""b""","1,200","3,400",35.29%,2.1\r\n')[0].impressions === 3400, 'a file from Excel');
ok(G.cell('=HYPERLINK("x")') === '"\'=HYPERLINK(""x"")"' && G.cell('+1').startsWith("'"), 'a search that is a formula');
const away = path.join(tmp, '..', path.basename(tmp) + '-list.csv'), gap = (...a) => spawnSync(process.execPath, [path.join(root, 'tools/search-gaps.js'), ...a], { encoding: 'utf8' });
let r = gap(G.SAMPLE, '--out', away); ok(r.status === 0 && fs.readFileSync(away, 'utf8').trim().split('\n').length === 21, 'twenty ranked searches: ' + r.stderr); fs.rmSync(away, { force: true });
r = gap(G.SAMPLE, '--out', path.join(root, 'gap-list.csv')); ok(r.status === 2 && !fs.existsSync(path.join(root, 'gap-list.csv')), 'it wrote into the website');
ok(gap(path.join(root, 'sitemap.xml')).status === 2 && /public/.test(gap(path.join(root, 'sitemap.xml')).stderr), 'it read an export kept inside the website'); ok(gap().status === 2 && gap('/nope.csv').status === 2, 'no file');
fs.rmSync(tmp, { recursive: true, force: true });

console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
