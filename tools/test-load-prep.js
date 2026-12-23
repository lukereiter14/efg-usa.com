// Checks for load-prep-guide.html.  node tools/test-load-prep.js [folder for pictures]
// Every number on the page has to be on the list below with where it comes from. The list, the count, the memory, the widths and the printed sheet are checked in a browser. Nothing is sent.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2], PAGE = 'load-prep-guide.html';
const LIB = process.env.EFG_LIBRARY || '/mnt/project-files/efg-research/logistics-expert';
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const src = fs.readFileSync(path.join(root, PAGE), 'utf8');
const inMain = f => { const t = fs.readFileSync(path.join(root, f), 'utf8'), i = t.indexOf('<main'); return i < 0 ? '' : t.slice(i, t.indexOf('</main>')).replace(/<(script|style|svg|form)\b[\s\S]*?<\/\1>/g, ' '); };
const plain = t => t.replace(/<[^>]+>/g, ' ').replace(/&[lr]dquo;/g, '"').replace(/&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const text = plain(inMain(PAGE));

/* numbers: [what the page says, library file, what the file says] */
const NUMBERS = [
  [/8'6" is 102 inches/, '08 Quoting path.md', '8\'6" is 102 in'],
  [/"8\.6" is not clear\. It could be 8'6" or 8\.6 feet/, '08 Quoting path.md', '"8.6" alone is unclear'],
  [/4, 6 (?:and|or) 8 ft/g, '02 Securement and tarps.md', '4, 6 or 8 ft'],
  [/about 5' off the road/g, 'data/trailers.json', '~5ft/60in typical'],
  [/about 8' by 8'/g, '01 Trailers and weights.md', '8 ft 0 in to 8 ft 2 in under the frame'],   // the height only; the width is checked below
  [/49 CFR 393\.100/g, '02 Securement and tarps.md', '393.100(b)'],
  [/49 CFR 393\.104(?:\(f\)\(4\))?/g, null, 'https://www.ecfr.gov/current/title-49/section-393.104'],
  [/Dec(?:ember)? 23, 2026/g, null, 'datetime="2026-12-23"'], [/Dec 2, 2026/g, 'data/trailers.json', '2026-12-02'],
  [/0 of 14 ready/, null, 'lp-n']
];
let left = text;
for (const [re, file, says] of NUMBERS) {
  ok(re.test(left), 'not on the page: ' + re); re.lastIndex = 0; left = left.replace(re, ' ');
  if (!file) ok(src.includes(says), 'not in the page source: ' + says);
  else if (fs.existsSync(LIB)) ok(fs.readFileSync(path.join(LIB, file), 'utf8').includes(says), file + ' does not say: ' + says);
}
if (!fs.existsSync(LIB)) console.log('note: the freight library is not on this machine, so its lines were not read');
ok(!/\d/.test(left), 'a number with no source: ' + (left.match(/.{0,40}\d.{0,40}/) || [''])[0]);
/* the library has no inside width for a conestoga: this site's own conestoga page is where it stands */
ok(fs.readFileSync(path.join(root, 'conestoga-freight.html'), 'utf8').includes("<dt>Inside width</dt><dd>about 8'</dd>"), 'conestoga-freight.html does not give the inside width');
ok(/<th scope="row">Trailers<\/th>.*href="conestoga-freight\.html"/.test(src), 'the Trailers source row does not link the conestoga page');
/* freight named beside the lumber tarp: each one has a lumber tarp line in the library */
ok(src.includes('Finished lumber, plywood, drywall and roofing. Freight'), 'the lumber tarp row changed: check each kind of freight against the library, then this test');
if (fs.existsSync(LIB)) {
  const kinds = fs.readFileSync(path.join(LIB, '03 Commodities.md'), 'utf8').split(/^## /m);
  for (const w of ['lumber', 'plywood', 'drywall', 'roofing']) ok(kinds.some(s => s.split('\n')[0].toLowerCase().includes(w) && /\*\*Tarp:\*\*.*lumber tarp/.test(s)), 'no lumber tarp line in the library for ' + w);
}
/* practice lines the page leans on */
if (fs.existsSync(LIB)) for (const [f, s] of [['02 Securement and tarps.md', 'no federal rule says freight must be tarped against weather'], ['02 Securement and tarps.md', 'steel, drywall, finished lumber and machinery usually tarp'], ['02 Securement and tarps.md', 'Cold-rolled and galvanized coil almost always'], ['03 Commodities.md', 'some mills use smoke'], ['03 Commodities.md', 'smoke tarp or machinery tarp'], ['01 Trailers and weights.md', 'The gooseneck comes off and machines drive on. A step deck needs ramps. A plain double drop is loaded by crane or forklift'], ['data/trailers.json', 'crane/top with tarp fully retracted']])
  ok(fs.readFileSync(path.join(LIB, f), 'utf8').includes(s), f + ' does not say: ' + s);
ok(!/[$]|accessorial|\bfee\b|\bprice\b/i.test(text), 'reads as a price');
ok(!/upload/i.test(text), 'tells people to upload');
ok(!/score|grade|broker|\bdesk\b|partner|\u2014/i.test(text), 'a word that stays out');
ok(!/href="(?:tel|mailto|sms):|send-a-load|approved-vendor/.test(inMain(PAGE)), 'contact details or a second quote button in the body');
const title = 'How to Measure, Tarp and Load Open Deck Freight | EFG';
ok(src.includes('<title>' + title + '</title>'), 'title');
/* same header and footer as the other guides */
const cut = (f, a, b) => { const t = fs.readFileSync(path.join(root, f), 'utf8'); return t.slice(t.indexOf(a), t.indexOf(b)); };
ok(cut(PAGE, '<header', '</header>') === cut('tank-shipping-guide.html', '<header', '</header>'), 'header differs from the other guides');
ok(cut(PAGE, '<footer', '</footer>') === cut('tank-shipping-guide.html', '<footer', '</footer>'), 'footer differs from the other guides');
/* wording shared with every other page, in runs of five words, like page-overlap.py */
const words = t => plain(t).toLowerCase().match(/[a-z0-9]+(?:[.'"][a-z0-9]+)*/g) || [], mine = words(inMain(PAGE));
const runs = w => new Set(w.map((x, i) => w.slice(i, i + 5).join(' ')));
const over = fs.readdirSync(root).filter(f => /\.html$/.test(f) && f !== PAGE && !/^google/.test(f)).map(f => {
  const have = runs(words(inMain(f))), hit = mine.map(() => false);
  for (let i = 0; i + 5 <= mine.length; i++) if (have.has(mine.slice(i, i + 5).join(' '))) hit.fill(true, i, i + 5);
  return [100 * hit.filter(Boolean).length / mine.length, f];
}).sort((a, b) => b[0] - a[0]);
console.log('most wording shared with: ' + over.slice(0, 3).map(o => o[1] + ' ' + o[0].toFixed(1) + '%').join(', '));
ok(over[0][0] < 15, 'too much shared with ' + over[0][1]);

(async () => {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), errors = [];
  const open = async (w, opt) => {
    const c = await browser.newContext(Object.assign({ viewport: { width: w, height: 900 } }, opt)); await c.route(u => !u.href.startsWith(base), r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(base + PAGE); return p;
  };
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    const p = await open(w, w === 768 ? { reducedMotion: 'reduce' } : {});
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), w + ': scrolls sideways');
    ok(await p.$$eval('main svg text', a => a.every(t => t.getBoundingClientRect().height >= 11)), w + ': letters in a drawing are too small');
    ok(await p.$$eval('.lp-tab td,.lp-fig dd,.lp-it label', a => a.every(e => e.scrollWidth <= e.clientWidth + 1)), w + ': words run out of their box');
    ok(await p.$$eval('.lp-it label,.lp-bt button:not([hidden])', a => a.every(e => e.getBoundingClientRect().height >= 44)), w + ': too small to tap');
    if (shots) { await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}.hd{position:static!important}' }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, 'load-prep-' + w + '.png'), fullPage: true }); }
    await p.context().close();
  }
  for (const w of [360, 768, 1024, 1366, 1920, 2560, 3440]) {
    const p = await open(w); await p.evaluate(() => document.fonts.ready); const low = await p.$$eval('main table a', a => a.filter(x => {
      const t = x.nextSibling; if (!t || t.nodeType !== 3 || !/^[.,]/.test(t.data)) return false;
      const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 1);
      return r.getBoundingClientRect().left < [...x.getClientRects()].pop().right - 2;   // it sits right after the link unless it has dropped
    }).map(x => x.textContent));
    ok(!low.length, w + ': a full stop or comma alone on the next line after ' + low.join(', ')); await p.context().close();
  }
  let p = await open(1366);
  ok(await p.$$eval('.lp-fig', a => {
    const s = a.find(f => f.querySelector('h3').textContent === 'Coil').querySelector('svg'), all = [...s.querySelectorAll('path')];
    const cradle = all.find(e => e.getAttribute('fill') === '#F2641B').getBBox(), L = all.map(e => e.getBBox()).find(b => b.y >= 90 && b.x < 150);
    return Math.abs(L.x - cradle.x) < 1 && Math.abs(L.width - cradle.width) < 1;
  }), 'the coil length arrow spans the cradle');
  ok(await p.$$eval('main svg', a => a.length === 6 && a.every(s => s.getAttribute('role') === 'img' && (s.getAttribute('aria-label') || '').length > 40)), 'every drawing has words');
  const boxes = await p.$$('.lp-it input'), total = boxes.length;
  ok(total === 14 && await p.$$eval('.lp-it input', a => a.every(b => b.labels.length === 1 && b.labels[0].textContent.trim() && b.closest('fieldset').querySelector('legend').textContent)), 'every tick box has a label and a group');
  const count = () => p.textContent('.lp-n b'), miss = () => p.textContent('.lp-n span');
  ok(await count() === '0 of ' + total + ' ready', 'starts at none');
  for (let i = 0; i < 9; i++) { await boxes[i].focus(); await p.keyboard.press('Space'); }
  const rest = await p.$$eval('.lp-it input', a => a.slice(9).map(b => b.dataset.s));
  ok(await count() === '9 of ' + total + ' ready', '9 ticked by keyboard: ' + await count());
  ok(await miss() === 'Still to get: ' + rest.join(', ') + '.', 'names the rest: ' + await miss());
  await p.reload(); ok(await count() === '9 of ' + total + ' ready', 'remembered after a reload');
  const q = await p.context().newPage(); await q.goto(base + PAGE);
  const tenth = (await q.$$('.lp-it input'))[9], says = (g, k) => g.waitForFunction(s => document.querySelector('.lp-n b').textContent === s, k + ' of ' + total + ' ready', { timeout: 3000 }).then(() => true, () => false);
  await tenth.check(); ok(await says(p, 10), 'a tick in a second tab shows in the first');
  await p.uncheck('.lp-it input'); ok(await says(q, 9), 'and the other way round');
  await p.reload(); ok(await says(p, 9), 'two tabs keep each other\'s ticks');
  await p.check('.lp-it input'); await says(q, 10); await tenth.uncheck(); await says(p, 9); await q.close();
  await p.evaluate(() => { window.print = () => { window.__p = 1; }; }); await p.click('[data-lp=print]'); ok(await p.evaluate(() => window.__p === 1), 'the print button prints');
  const sheet = async () => {
    await p.emulateMedia({ media: 'print' }); const t = await p.evaluate(() => document.body.innerText); await p.emulateMedia({ media: null });
    ok(/efg-usa\.com/.test(t) && /Ready list/.test(t), 'the sheet has its name and the address'); ok(!/\(?616|@|Call or text|Measure it/i.test(t), 'the sheet has no phone, email or guide text');
    const pdf = await p.pdf({ preferCSSPageSize: true, path: shots ? path.join(shots, 'load-prep-sheet.pdf') : undefined }), s = pdf.toString('latin1');
    ok((s.match(/\/Type\s*\/Page\b/g) || []).length === 1, 'the sheet is one page'); ok(/MediaBox\s*\[0 0 612 792\]/.test(s), 'the sheet is Letter');
  };
  await sheet();
  for (const b of await p.$$('.lp-it input')) await b.check(); ok(await miss() === 'Nothing missing.', 'all ticked'); await sheet();
  await p.click('[data-lp=clear]'); ok(await count() === '0 of ' + total + ' ready' && await p.evaluate(() => localStorage.getItem('efg-load-ready') === null), 'clear empties the list and the memory');
  ok(await p.isVisible('[data-lp=undo]') && (await p.locator('[data-lp=undo]').boundingBox()).height >= 44, 'after Clear there is a way back, big enough to tap'); await p.click('[data-lp=undo]');
  ok(await miss() === 'Nothing missing.' && !await p.isVisible('[data-lp=undo]') && await p.evaluate(() => document.activeElement.getAttribute('data-lp') === 'clear' && JSON.parse(localStorage.getItem('efg-load-ready')).length === document.querySelectorAll('.lp-it input').length), 'Undo puts every tick back, remembers them, and the focus is not lost');
  await p.click('[data-lp=clear]'); await p.locator('.lp-it input').first().check(); ok(!await p.isVisible('[data-lp=undo]'), 'a new tick ends the way back');
  await p.click('[data-lp=clear]'); await p.click('[data-lp=clear]'); ok(await p.isVisible('[data-lp=undo]'), 'Clear pressed twice keeps the way back'); await p.click('[data-lp=undo]'); ok((await count()).startsWith('1 of '), 'and it still works');
  await p.evaluate(() => localStorage.setItem('efg-load-ready', '{"broken')); await p.reload(); ok(await count() === '0 of ' + total + ' ready', 'a broken memory is ignored');
  await p.context().close();
  p = await open(1366, { javaScriptEnabled: false }); ok(!await p.isVisible('.lp-bar') && await p.isVisible('.lp-it input'), 'without scripts the list still shows'); await p.context().close();
  ok(!errors.length, 'script errors: ' + errors.join('; '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
