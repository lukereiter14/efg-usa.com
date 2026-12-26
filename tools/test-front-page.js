// The front page: node tools/test-front-page.js   (SHOTS=/folder saves pictures). Nothing leaves this machine.
// The words in index.html against the figures, then the page in Chromium: 27 industries by hand, the lanes, the zoom, the deck and its table, the carrier record, no script, reduced motion, eight widths.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const M = require('../assets/front-map.js'), E = require('../assets/freight-data.js'), F = JSON.parse(fs.readFileSync(path.join(root, 'assets/freight/first.json')));
const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), main = src.slice(src.indexOf('<main'), src.indexOf('</main>')), words = main.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&rsquo;/g, "'").replace(/\s+/g, ' ');
const dec = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();

/* ---- the page as written ---- */
const page = i => i.page.replace('-freight.html', '');
ok(M.ORDER.length === 27 && F.industries.length === 27 && F.industries.every(i => M.SAY[page(i)]), 'the map knows every industry');
M.ORDER.forEach(k => { ok(fs.existsSync(path.join(root, k + '-freight.html')), k + ' has its page'); ok(main.includes('href="' + k + '-freight.html"'), k + ' is linked without a script'); ok(!/broker|partner|\bdesk\b|receipt|\u2014|\$/i.test(M.SAY[k].join(' ')), k + ' words'); });
const steel = F.industries.find(i => page(i) === M.ORDER[0]), top = M.rows(E, F, steel.from[0], 'long'), li = [...main.matchAll(/<li><button type="button"><span class="n">([\s\S]*?)<\/span><span class="t">(.*?)<\/span><span class="m">(.*?)<\/span>/g)];
ok(li.length === M.ROWS && li.every((r, i) => dec(r[1]) === top[i].name && r[2] === M.tons(top[i].tons) + ' tons' && r[3] === M.miles(top[i].miles) + ' miles'), 'the lanes written in index.html are the ones in the data');
F.industries.forEach(i => i.from.forEach(g => ['long', 'states'].forEach(l => { const r = M.rows(E, F, g, l); ok(r.length === M.ROWS && r.every(x => x.jump === false && x.miles > 0 && x.tons >= 1), i.page + ' ' + g + ' ' + l + ' has its lanes, none in doubt'); if (l === 'long') ok(r.every(x => x.miles >= 250), i.page + ' ' + g + ': 250 miles or more'); })));
ok((words.match(/not our loads/g) || []).length === 1, 'says once that the figures are not our loads'); ok(/Freight Analysis Framework 6\.0/.test(words), 'names the source');
ok(!/luke-reiter|tel:|mailto:|@efg|272-5369|send-a-load|approved-vendor/i.test(main), 'no portrait, phone, email or vendor link in the page'); ok(!/\b(I|I'm|I'll|my|me)\b/.test(words.replace(/GR, MI/g, '')), 'company voice'); ok(!/broker|partner|\bdesk\b|receipt|founder|\u2014/i.test(words), 'words we do not use');
ok(/proof of delivery \(POD\)/i.test(words) && /<h2[^>]*>One Dedicated Point of Contact<\/h2>/.test(main), 'POD and the header'); ok(/[Ss]ample record/.test(words), 'the record is called a sample');
const order = [...main.matchAll(/<section[^>]* id="([^"]+)"/g)].map(m => m[1]); ok(order.join() === 'map,home-deck,home-proof,vet-where,home-heavy,home-industries,home-check', 'order of the page: ' + order);
ok((main.match(/<ul>[\s\S]*?<\/ul>/g) || []).some(u => (u.match(/fp-(steel|building|lumber|containers)-800\.jpg/g) || []).length === 4), 'four photographs'); ok(['will-it-fit', 'home-equipment'].every(i => main.includes('id="' + i + '"')), 'old addresses still land');
[...main.matchAll(/<img[^>]*>/g)].forEach(m => ok(/ width="\d+"/.test(m[0]) && / height="\d+"/.test(m[0]) && /loading="lazy"/.test(m[0]) && / alt="[^"]+/.test(m[0]), 'picture is complete: ' + m[0].slice(0, 60)));
[...main.matchAll(/assets\/img\/fp-[\w-]+\.\w+/g)].forEach(m => ok(fs.existsSync(path.join(root, m[0])) && fs.statSync(path.join(root, m[0])).size < 200 * 1024, m[0] + ' is there and under 200 KB'));

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'text/html'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + server.address().port + '/', b = await chromium.launch(), errs = [];
  const open = async (width, o, block) => { const c = await b.newContext({ viewport: { width, height: width < 700 ? 852 : 900 }, reducedMotion: 'reduce', ...o }); await c.route(u => u.hostname !== '127.0.0.1' || block && block.test(u.pathname), r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(20000); if (!block) p.on('pageerror', e => errs.push(width + ' ' + e.message)); await p.goto(url); return p; };
  const up = p => p.waitForFunction(() => window.EFGFrontMap && EFGFrontMap.at && EFGFrontMap.at().net > 0), at = p => p.evaluate(() => EFGFrontMap.at()), over = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  // each width: nothing sideways, every control big enough, photographs of one size, the table and the deck of one mind
  const widths = async list => { for (const w of list) {
    const p = await open(w); await up(p); ok(await over(p) <= 0, w + ': no sideways scroll');
    const small = await p.evaluate(() => [...document.querySelectorAll('main :is(button,select,summary,input:not([type=radio]):not([type=checkbox]),.fm-link,.ldk-o span)')].filter(e => e.getClientRects().length).map(e => [e.className || e.tagName, e.getBoundingClientRect().height]).filter(r => r[1] < 43.5)); ok(!small.length, w + ': controls under 44: ' + JSON.stringify(small));
    const im = await p.evaluate(() => [...document.querySelectorAll('.ff4 li')].map(e => { const r = e.querySelector('img').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })); ok(im.length === 4 && new Set(im).size === 1, w + ': photographs of one size ' + im);
    await p.locator('.ldk-o input[value=tall]').check({ force: true }); ok(await p.evaluate(() => { const on = document.querySelectorAll('.tv tr.on'); return on.length === 1 && on[0].dataset.t === document.querySelector('[data-live-deck]').dataset.trailer && on[0].dataset.t === 'rgn'; }), w + ': the table marks the trailer on the deck');
    const cut = await p.evaluate(() => [...document.querySelectorAll('main :is(h1,h2,h3,p,td,th,li,dt,dd,button)')].filter(e => e.getClientRects().length && !e.closest('.fm-status,thead')).filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.querySelector('svg,canvas'); }).map(e => e.tagName + ' ' + e.textContent.trim().slice(0, 30))); ok(!cut.length, w + ': words that do not fit: ' + cut);
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'front-' + w + '.png'), fullPage: true }); await p.context().close();
  } };
  // a phone: arrows both ways round, the list, the zoom and the way back, states, a second group
  const phone = async () => {
    const p = await open(393, { hasTouch: true, isMobile: true }); await up(p); ok((await at(p)).near, 'a phone opens close to the lanes');
    await p.tap('.fm-zoom'); ok(!(await at(p)).near && await p.textContent('.fm-zoom') === 'Zoom in', 'the whole country is one tap away'); await p.tap('.fm-zoom'); ok((await at(p)).near, 'and back');
    const seen = new Set(); for (let i = 0; i < 27; i++) { await p.tap('.fm-next'); const r = await p.evaluate(() => ({ at: EFGFrontMap.at(), say: document.querySelector('.fm-say').textContent, tr: document.querySelector('.fm-trailer').textContent, href: document.querySelector('.fm-link').getAttribute('href'), lab: document.querySelector('.fm-label').textContent, rows: [...document.querySelectorAll('.fm-rows .n')].map(e => e.textContent), on: document.querySelectorAll('.fm-rows [aria-pressed=true]').length })), I = F.industries.find(x => page(x) === r.at.industry);
      seen.add(r.at.industry); ok(r.say === M.SAY[r.at.industry][1] && r.href === I.page && r.tr === M.trailers(I.trailers) && r.lab === E.what(F, I.from[0]).label && r.on === 1 && r.at.lit === 0 && r.rows.join() === M.rows(E, F, I.from[0], 'long').map(l => l.name).join(), r.at.industry + ' redraws in words'); ok(await over(p) <= 0, r.at.industry + ': no sideways scroll'); }
    ok(seen.size === 27 && (await at(p)).industry === M.ORDER[0], 'the arrow goes through all 27 and comes round'); await p.tap('.fm-prev'); ok((await at(p)).industry === M.ORDER[26], 'and back past the first');
    await p.selectOption('.fm-sel select', '1'); await p.tap('.fm-tabs [value=states]'); const s = await at(p); ok(s.industry === M.ORDER[1] && s.list === 'states', 'the list and the states'); await p.tap('.fm-also button:last-of-type'); ok((await at(p)).group !== s.group, 'another group counted for the same freight');
    await p.tap('.fm-rows li:nth-child(4) button'); ok((await at(p)).lit === 3 && await p.locator('.fm-rows [aria-pressed=true]').count() === 1, 'one lane lit at a time, with its row'); await p.context().close();
  };
  // a computer: the grid by click and by keyboard, pointing at a row, and with motion everything comes to rest by itself
  const desk = async () => {
    const p = await open(1440, { reducedMotion: 'no-preference' }); await up(p); ok(await p.locator('.fm-all button').count() === 27, '27 in the grid');
    await p.click('.fm-all li:nth-child(9) button'); ok((await at(p)).industry === M.ORDER[8], 'the grid by click'); await p.focus('.fm-all li:nth-child(3) button'); await p.keyboard.press('Enter'); ok((await at(p)).industry === M.ORDER[2] && await p.inputValue('.fm-sel select') === '2', 'the grid by keyboard, and the list follows');
    await p.hover('.fm-rows li:nth-child(5) button'); ok((await at(p)).lit === 4, 'pointing at a row lights it'); await p.waitForFunction(() => !EFGFrontMap.at().moving); ok(true, 'the map comes to rest');
    const plain = await p.evaluate(() => { const c = document.querySelector('.fm-map canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let hot = 0, pale = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 225 && d[i + 1] > 85 && d[i + 1] < 145 && d[i + 2] < 90) hot++; else if (d[i] > 90 && Math.abs(d[i] - d[i + 2]) < 30) pale++; } return [hot, pale]; }); ok(plain[0] > 200 && plain[1] > 3000, 'orange lanes on a pale network ' + plain);
    ok(await p.evaluate(() => document.querySelector('.vt').classList.contains('vt-wait')), 'the record waits until it is seen'); await p.locator('.vt').scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector('.vt').className === 'vt', null, { timeout: 12000 });
    const e = await p.evaluate(() => ({ open: document.querySelector('.vt-open b').textContent, gone: [...document.querySelectorAll('.vt *')].filter(x => !x.closest('svg') && x.textContent.trim() && (!x.getClientRects().length || getComputedStyle(x).opacity !== '1')).length })); ok(e.open === '0' && !e.gone, 'the record finishes by itself, with every word in it ' + JSON.stringify(e)); await p.context().close();
  };
  // no script, a script that never comes, data that never comes: the page still reads
  const bare = async () => {
    let p = await open(393, { javaScriptEnabled: false }); ok(await p.locator('.fm-rows li').count() === 6 && await p.isVisible('.fm-nos') && await p.isVisible('.tv') && await p.isVisible('#home-equipment') && !await p.isVisible('.fm-map') && !await p.isVisible('.fd-lead'), 'no script: lanes, 27 links and the trailers in words, no empty boxes'); ok(await p.textContent('.vt-open b') === '0', 'no script: the record is complete'); await p.context().close();
    p = await open(393, {}, /freight\/first\.json/); await p.waitForSelector('.fm-off'); ok(!await p.isVisible('.fm-map') && await p.isVisible('.fm-name') && await p.isVisible('.fm-rows'), 'no data: words and no hole'); await p.context().close();
  };
  await Promise.all([widths([360, 768, 1920]), widths([393, 1024, 3440]), widths([1440, 2560]), phone(), desk(), bare()].map(j => j.catch(e => ok(false, 'stopped: ' + e.message.split('\n')[0]))));
  ok(!errs.length, 'no errors: ' + errs); await b.close(); server.close(); console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
