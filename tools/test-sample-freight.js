// The sample portal in the visitor's own freight, the heavy haul page and the first visit.  node tools/test-sample-freight.js   (needs Playwright and Chromium)
// First the made-up facts themselves, without a browser: towns that are on the map, weights a trailer carries, axles that add up, escorts that agree with assets/permit-lines.json.
// Then the pages. Every request that leaves this folder is caught here: the sample makes none. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL ' + msg); } };

// ---- the facts
const F = require('../assets/sample-freight.js'), LINES = JSON.parse(read('assets/permit-lines.json')).states;
const box = { window: {} }; vm.runInNewContext(read('assets/load-page.js') + '\n' + read('assets/load-map-data.js') + '\n' + read('assets/load-track.js') + '\n' + read('assets/heavy-map-data.js'), box);
const MAP = box.window.EFGMapData, SHAPES = box.window.EFGHeavyMap, T = box.window.EFGTrack;
const town = t => { const m = /^(.+), ([A-Z]{2})$/.exec(t); return !!m && !!T.point(MAP, { city: m[1], state: m[2] }); };
const inches = v => { const m = /^(\d+) ft(?: (\d+) in)?$/.exec(v); return m ? m[1] * 12 + +(m[2] || 0) : NaN; };
const MOST = { Flatbed: 48000, 'Step deck': 48000, Conestoga: 45000, Hotshot: 16500, RGN: 150000, 'Stretch flatbed': 90000 };
ok(Object.keys(F.all).join() === 'steel,building,lumber,machinery,equipment,precast,pipe,containers,tanks,power,mixed', 'the kinds of freight: ' + Object.keys(F.all));
const said = [];
for (const k of Object.keys(F.all)) {
  const x = F.all[k], at = (c, m) => ok(c, k + ': ' + m), L = [1, 2, 3, 4, 6].map(i => x.loads[i]);
  at(/^Sample /.test(x.co), 'the company is marked as a sample: ' + x.co);
  at(L.every(Boolean) && x.heavy[10], 'every load the sample needs is there');
  for (const l of [...L, ...Object.values(x.heavy)]) {
    at(town(l[0]) && town(l[1]) && [l[6], l[7]].every(p => !p || town(p)), 'a town that the map does not have: ' + [l[0], l[1], l[6], l[7]]);
    at(MOST[l[2]] && l[5] > 0 && l[5] <= MOST[l[2]], l[5] + ' lb on a ' + l[2]);
    at(Number.isInteger(l[4]) && l[4] > 0, 'pieces of ' + l[3]);
  }
  at([3, 4].every(i => x.loads[i][7]), 'the two on the road say where they are');
  at(x.stops.length === 4 && x.stops.concat(x.six || []).every(s => town(s[0]) && s[2] > 0) && town(x.multi[3]), 'the towns of the stops');
  for (const i of Object.keys(x.heavy)) {
    const l = x.heavy[i], h = l[8], w = 'SAMPLE-' + i + ', ', size = { width: inches(h.size.width), length: inches(h.loaded[0]), height: inches(h.loaded[1]) };
    at(Object.values(size).every(v => v > 0) && size.height > inches(h.size.height) && size.length >= inches(h.size.length), w + 'the sizes read as feet and inches, and the loaded ones are the larger');
    at(h.loaded[2] > l[5], w + 'the gross weight is more than the piece');
    if (h.axles) at(h.axles.reduce((s, a) => s + a[1], 0) === h.loaded[2], w + 'the axles add up to the gross weight');
    at(h.by[0][0] === l[0].slice(-2) && h.by[h.by.length - 1 - (/^Chattanooga/.test(l[1]) && h.by[h.by.length - 1][0] === 'GA' ? 1 : 0)][0] === l[1].slice(-2), w + 'the states start at the pickup and end at the delivery');
    at(i === '8' ? h.by.every(r => r[3] === 'in_hand') && !h.needs : h.by.some(r => r[3] === 'needed') && h.needs.length > 0, w + 'on the road only with every permit in hand');
    if (h.by.some(r => r[0] === 'TN' && /I-24/.test(r[1])) && [l[0], l[1]].some(p => /^Chattanooga|, GA$/.test(p))) at(h.by.some(r => r[0] === 'GA' && /I-24/.test(r[1])), w + 'I-24 runs through Georgia just west of Chattanooga');
    for (const r of h.by) {
      const s = LINES[r[0]]; at(!!SHAPES[r[0]], w + r[0] + ' is on the map'); if (!s) { at(false, w + r[0] + ' has no sourced escort line, so nothing can be said there'); continue; }
      const hits = Object.keys(size).flatMap(d => (s[d] || []).filter(q => q.over != null ? size[d] > q.over : size[d] >= q.from));
      at(r[2] === 'None' ? !hits.some(q => !q.where) : hits.length > 0, w + r[0] + ' says "' + r[2] + '", the sourced lines say ' + JSON.stringify(hits));
    }
  }
  for (const i of Object.keys(x.heavy)) { const by = x.heavy[i][8].by; at(by.every(r => r[4]) || !by.some(r => r[4]), 'travel times stand in every state of a trip, or in none'); at(x.heavy[i][8].needs ? by.filter(r => r[3] === 'needed').length === 1 || !JSON.stringify(x.heavy[i][8].needs).includes('last permit') : true, 'one last permit waits'); }
  if (k === 'mixed') at(!x.quotes && !x.words, 'keeps its own quotes'); else {
    at(x.quotes.length === 4 && x.quotes.every(q => town(q[0]) && town(q[1]) && q[6] <= MOST[q[2]] && (!q[3] || MOST[q[3]])) && x.quotes[0][3] && x.quotes[1][3], 'the quotes, the first two with another trailer'); at(x.words.length === 2, 'two messages'); }
  said.push(JSON.stringify(x));
}
ok(!/\u2014|partner|broker|\bdesk\b|we pull|guarantee|[A-Z]{2,}U ?\d{6}/i.test(said.join(' ')), 'no word that does not belong here');
const texts = ['assets/heavy-load.js', 'assets/sample-freight.js', 'assets/portal-sample.js', 'portal-sample.html'].map(read).join('\n');
ok(!/No word from the truck since|\bmiles\b/i.test(texts), 'no miles, and nothing about a quiet truck');
ok(!/heavy-load|sample-freight/.test(read('portal.html').match(/<script[^>]*sample[^>]*>/g) || ''), 'the real portal has no sample file');
ok(/assets\/heavy-load\.js/.test(read('portal.html')) && /assets\/heavy-load\.css/.test(read('portal.html')), 'the real portal has the heavy haul page');

(async () => {
  const out = [], srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'text/plain' }); fs.createReadStream(p).pipe(r); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/portal-sample.html', b = await chromium.launch();
  async function open(w, x) { const c = await b.newContext({ viewport: { width: w, height: w < 700 ? 852 : 900 }, reducedMotion: 'reduce', timezoneId: 'America/Chicago', ...x }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'page error: ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console: ' + m.text()); });
    await p.route('**/*', r => { if (r.request().url().startsWith('http://127.0.0.1')) return r.continue(); out.push(r.request().url()); return r.abort(); }); p.go = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); }; p.main = () => p.locator('main').innerText(); return p; }
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  // the pick: asked once, kept on this device, changed any time
  const p = await open(393); await p.goto(base); await p.waitForSelector('.sf-ask');
  ok(await p.locator('.sf-ask [data-freight]').count() === 11 && await p.locator('.em').count() === 3, 'the first screen asks what they ship, and shows the emails');
  ok(/^Sample\. Made-up loads\. Nothing is sent\./.test(await p.locator('.sp-strip').innerText()), 'the bar says made-up');
  await Promise.all([p.waitForNavigation(), p.click('[data-freight=lumber]')]); await p.waitForSelector('main h2');
  ok(await p.locator('.sf-ask').count() === 0 && /Made-up lumber loads\./.test(await p.locator('.sp-strip').innerText()), 'picked: the question is gone and the bar names the freight');
  ok(JSON.stringify(await p.evaluate(() => Object.keys(localStorage).filter(k => k !== 'efg-tools-held'))) === '["efg-sample-freight"]', 'one thing is kept: ' + await p.evaluate(() => Object.keys(localStorage)));
  await p.reload(); await p.go('#/loads'); let t = await p.main(); ok(/Eugene, OR/.test(t) && !/Gary, IN/.test(t), 'a second visit still has their freight');
  await p.go('#/freight'); ok(await p.locator('[aria-pressed=true]').getAttribute('data-freight') === 'lumber', 'the picker marks what is picked');
  await Promise.all([p.waitForNavigation(), p.click('[data-freight=tanks]')]); await p.waitForSelector('#ap-list, .ap-p'); ok(/#\/loads$/.test(p.url()), 'a new pick opens the loads: ' + p.url());

  // each kind of freight: its own loads, quotes, papers and messages, and no steel where there is none
  for (const k of Object.keys(F.all)) {
    const x = F.all[k]; await p.evaluate(([a, v]) => localStorage.setItem(a, v), [F.key, k]); await p.goto('about:blank'); await p.goto(base + '#/loads'); await p.waitForTimeout(300); t = await p.main();
    ok([1, 2, 3, 4, 6].every(i => t.includes(x.loads[i][0]) && t.includes(x.loads[i][1])), k + ': the loads'); ok((t.match(/SAMPLE-8\b/) ? 1 : 0) === (x.heavy[8] ? 1 : 0) && /SAMPLE-10/.test(t), k + ': the heavy loads'); ok(!/undefined|NaN|null/.test(t), k + ': nothing broken in the list');
    for (const h of ['#/quotes', '#/messages', '#/papers', '#/emails', '#/load/SAMPLE-5', '#/load/SAMPLE-4', '#/load/SAMPLE-10/heavy']) {
      await p.go(h); t = await p.main(); ok(!/undefined|NaN|\bnull\b/.test(t), k + ' ' + h + ': nothing broken'); ok(await wide(p) <= 0, k + ' ' + h + ': no sideways scroll');
      if (!/^(steel|mixed|pipe)$/.test(k)) ok(!/steel (coils|plate|beams)/i.test(t), k + ' ' + h + ': no steel');
      if (h === '#/quotes' && x.quotes) ok(t.includes(x.quotes[0][0]) && t.toLowerCase().includes(x.quotes[0][4].toLowerCase()), k + ': the quotes'); if (h === '#/messages' && x.words) ok(x.words.every(w => t.includes(w)), k + ': the messages');
    }
  }

  // the heavy haul page
  await p.evaluate(a => localStorage.setItem(a, 'steel'), F.key); await p.goto('about:blank'); await p.goto(base + '#/load/SAMPLE-10'); await p.waitForSelector('.hv-in');
  ok(/1 of 3 in hand/.test(await p.locator('.hv-in').innerText()), 'the load says how the permits stand'); await p.click('.hv-in a'); await p.waitForSelector('.hv-map svg'); t = await p.main();
  ok(/Loaded, with the truck\s+Length[\s\S]*Width\s+14 ft/.test(t), 'the loaded width: ' + t); ok(/1 of 3 in hand/.test(t) && /1 ordered, 1 needed/.test(t) && /Illinois[\s\S]*Ordered[\s\S]*I-80/.test(t) && /We still need this from you/.test(t) && /Daylight/.test(t) && /14 ft/.test(t), 'permits by state, what we need, travel and size');
  ok(!/Axle weights/.test(t), 'no axle weights given, none shown'); ok(await p.locator('.hv-map [data-k][data-s]').count() === 3, 'three states on the map'); ok(!/we pull|our escorts/i.test(t) && /line up the permits and the escorts with the carrier/.test(t), 'who does what');
  // the paper stands alone: our name, the load, whose it is, and that it is a sample. One page, also from a phone
  ok(await p.locator('.hv-pr').first().isHidden(), 'the print head is not on the screen'); await p.emulateMedia({ media: 'print' }); t = await p.main(); ok(/Load SAMPLE-10/.test(t) && /Sample Steel Supply/.test(t) && /Engineered Freight Group/.test(t) && /Sample\. The load and its permits are made up\./.test(t) && !/Send it to us/.test(t), 'the paper says what it is: ' + t); await p.emulateMedia({ media: null });
  ok(((await p.pdf({ format: 'Letter', margin: { top: '0.4in', bottom: '0.4in', left: '0.4in', right: '0.4in' } })).toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length === 1, 'the print is one page');
  await p.click('.hv-need .btn'); await p.waitForSelector('textarea'); ok(/#\/messages\/SAMPLE-10/.test(p.url()) && await p.locator('main select').first().evaluate(s => /SAMPLE-10/.test(s.selectedOptions[0].textContent)), 'what we need goes in a message about this load: ' + p.url());
  // the first thing we ask for is a drawing: the message says so and takes the file
  t = await p.locator('.ms-need').innerText(); ok(/A drawing with the lifting points/.test(t) && /Who unloads it, and their hours/.test(t), 'the message lists what we asked for: ' + t);
  await p.click('.send'); ok(/attach a file first/.test(await p.locator('#ms-f .err').first().innerText()), 'an empty message does not go');
  await p.setInputFiles('#ms-files', { name: 'lifting-points.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') }); ok(/lifting-points\.pdf/.test(await p.locator('.at-l').innerText()) && await p.locator('#ms-f .err').first().isHidden(), 'the drawing is on the message');
  await p.click('.send'); await p.waitForSelector('.ms-ok'); await p.waitForTimeout(50); ok(/lifting-points\.pdf/.test(await p.locator('#ms-sent li').first().innerText()) && await p.locator('.at-l li').count() === 0 && await p.locator('#ms-sent li').first().locator('q').count() === 0, 'a file alone is a message, and no quote'); ok(await wide(p) <= 0, 'no sideways scroll');
  await p.selectOption('#ms-about', ''); ok(await p.locator('.ms-need').isHidden(), 'about something else: nothing is asked for');
  await p.go('#/load/SAMPLE-1/heavy'); ok(/#\/load\/SAMPLE-1$/.test(p.url()), 'a load that is not heavy haul opens as it is: ' + p.url());
  // only what the office typed is shown, as text
  const odd = await p.evaluate(() => { const H = window.EFGHeavy, l = f => ({ id: 'X-1', refs: [], origin: { city: 'Gary', state: 'IN' }, dest: { city: 'Tulsa', state: 'OK' }, facts: { as_of: new Date().toISOString(), steps: [], heavy: f } });
    const v = document.createElement('main'); document.body.append(v); const show = f => { const r = H.show(l(f), { app: { mount: h => { v.innerHTML = h; } }, view: v, map: '' }); return r === false ? false : v.innerText; };
    const a = show({ route: '<img src=x onerror=alert(1)>I-80', states: [{ state: 'OH', permit: 'maybe' }, { state: '<b>', permit: 'needed' }], needs: [{ what: '<script>1</script>' }] }), bad = v.querySelectorAll('img,script,b b').length; const r = { none: H.of(l(undefined)), junk: ['x', 7, [], {}].map(x => !!H.of(l(x))), a, bad }; v.remove(); return r; });
  ok(!odd.none && !odd.junk.some(Boolean), 'nothing sent, or not readable: no heavy haul page: ' + JSON.stringify(odd.junk)); ok(odd.bad === 0 && /<img src=x/.test(odd.a), 'typed text stays text'); ok(/Not here yet/.test(odd.a) && !/Axle weights|The piece|Loaded, with/.test(odd.a), 'what is not sent is not shown, and an unknown word claims nothing: ' + odd.a);

  // the first visit
  for (const w of [360, 393, 768, 1440, 3440]) {
    const q = await open(w, { colorScheme: w === 768 ? 'dark' : 'light' }); await q.goto(base + '#/welcome'); await q.waitForSelector('.fv'); t = await q.main();
    ok(await q.locator('#pt-view .btn').count() === 1 && /Start with a quote/.test(t) && /Set up credit/.test(t), w + ': one button, and what helps now'); ok(!/\b0\b|no loads|nothing here|usual lane/i.test(t), w + ': no empty box and no guessed lane'); ok(await wide(q) <= 0, w + ': no sideways scroll');
    if (w === 393) ok(await q.evaluate(() => document.querySelector('.fv .btn').getBoundingClientRect().bottom <= innerHeight), 'the button is on the first screen of a phone');
    for (const h of ['#/freight', '#/heavy', '#/load/SAMPLE-8/heavy', '#/emails']) { await q.go(h); ok(await wide(q) <= 0, w + ' ' + h + ': no sideways scroll'); }
    if (process.env.SHOTS) { await q.go('#/welcome'); await q.screenshot({ path: path.join(process.env.SHOTS, 'welcome-' + w + '.png'), fullPage: true }); await q.go('#/load/SAMPLE-8/heavy'); await q.waitForTimeout(300); await q.screenshot({ path: path.join(process.env.SHOTS, 'heavy-' + w + '.png'), fullPage: true }); }
    await q.context().close();
  }
  // a browser that keeps nothing: the pick stands in the address
  const z = await open(393); await z.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('off'); } }); }); await z.goto(base); await z.waitForSelector('.sf-ask'); await Promise.all([z.waitForNavigation(), z.click('[data-freight=pipe]')]); await z.waitForFunction(() => /pipe/.test((document.querySelector('.sp-what') || {}).textContent)).catch(() => {}); ok(/freight=pipe/.test(z.url()) && /Made-up pipe loads/.test(await z.locator('.sp-strip').innerText()), 'nothing can be kept: it stands in the address: ' + z.url());
  // the keyboard reaches the pick
  await z.go('#/freight'); await z.focus('[data-freight=steel]'); await Promise.all([z.waitForNavigation(), z.keyboard.press('Enter')]); ok(/freight=steel/.test(z.url()), 'Enter picks');
  ok(out.length === 0, 'nothing left the page: ' + out);
  await b.close(); srv.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'All ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
