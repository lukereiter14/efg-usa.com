// Live deck in Chromium: node tools/test-live-deck-page.js   (SHOTS=/folder saves pictures). Nothing leaves this machine.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
(async () => {
  const server = http.createServer((req, res) => fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (e, b) => {
    if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(b);
  }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port + '/tools/live-deck-test.html', b = await chromium.launch(), errs = [];
  const open = async (width, motion, js) => {
    const c = await b.newContext({ viewport: { width, height: 1400 }, reducedMotion: motion ? 'no-preference' : 'reduce', javaScriptEnabled: js !== false });
    await c.addInitScript(() => { window.cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return p;
  };
  const read = p => p.evaluate(() => {
    const q = s => document.querySelector(s), box = q('.ldk');
    return { t: box.dataset.trailer, name: q('.ldk-name').textContent, ties: q('.ldk-nums>div:last-child b').textContent, drawn: document.querySelectorAll('[data-g=xp] .tie').length, seen: [...document.querySelectorAll('[data-g=xp] .tie')].filter(e => getComputedStyle(e).opacity === '1').length,
      after: Math.round(q('#after').getBoundingClientRect().top + scrollY), side: document.documentElement.scrollWidth - innerWidth, ready: box.dataset.ready, href: q('.ldk-go').getAttribute('href'), permit: document.querySelectorAll('.ldk-nums .is-permit').length };
  });
  const WANT = { coils: 'flatbed', beams: 'flatbed', lumber: 'flatbed', precast: 'step_deck', pipe: 'flatbed', machine: 'conestoga', tall: 'rgn', oversize: 'rgn' };
  for (const w of [360, 390, 768, 1024, 1366, 1920, 2560, 3440]) {
    const p = await open(w); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(80);
    const first = (await read(p)).after;
    for (const k in WANT) {
      await p.locator('input[value=' + k + ']').check({ force: true }); const r = await read(p), m = w + ' ' + k + ' ' + JSON.stringify(r);
      ok(r.t === WANT[k], 'trailer ' + m); ok(r.drawn === parseInt(r.ties) && r.seen === r.drawn, 'drawn ties equal the count ' + m);
      ok(r.after === first, 'nothing below moves ' + m); ok(r.side <= 0, 'no sideways scroll ' + m); ok(r.ready === '1', 'complete at once with reduced motion ' + m); ok(r.permit === (k === 'oversize' ? 2 : 0), 'permit marks ' + m);
      const small = await p.evaluate(() => { const box = document.querySelector('.ldk-fig svg').getBoundingClientRect(); return [...document.querySelectorAll('.ldk-fig text')].filter(t => { const r = t.getBoundingClientRect(); return Math.min(r.width, r.height) < 11 || r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1; }).map(t => t.textContent); });
      ok(!small.length, 'drawing labels whole and readable ' + w + ' ' + k + ' ' + small);
      const cut = await p.evaluate(() => [...document.querySelectorAll('.ldk-o span,.ldk-nums b,.ldk-name,.ldk-s')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
      ok(!cut.length, 'words fit ' + w + ' ' + k + ' ' + cut);
      if (process.env.SHOTS) await p.locator('.ldk').screenshot({ path: path.join(process.env.SHOTS, w + '-' + k + '.png') });
    }
    ok(await p.evaluate(() => window.cls) < 0.02, 'layout shift ' + w + ' ' + await p.evaluate(() => window.cls));
    await p.context().close();
  }
  // keyboard: arrows walk the freight, sliders make an own size and change the trailer, space covers it
  let p = await open(1366);
  await p.keyboard.press('Tab'); await p.keyboard.press('ArrowDown'); ok((await read(p)).href.includes('steel') && await p.evaluate(() => document.activeElement.value) === 'beams', 'arrow picks the next freight');
  const h = p.getByRole('slider', { name: 'Height' }); await h.focus(); await h.press('End');
  let r = await read(p); ok(r.t === 'rgn' || r.t === 'none', 'tallest piece leaves the flatbed ' + r.t); ok(await p.evaluate(() => document.querySelector('.ldk-o input:checked').value) === 'own', 'a slider makes it your own size');
  await h.press('Home'); r = await read(p); ok(r.t === 'flatbed' && /^\.\.\/send-a-load\.html#load=480,88,12,43200$/.test(r.href), 'own size goes to the quote page ' + r.href);
  await p.getByRole('checkbox').focus(); await p.keyboard.press('Space'); ok((await read(p)).t === 'conestoga', 'covered goes to a conestoga');
  for (const k of ['Length', 'Width', 'Height', 'Weight']) for (const e of ['Home', 'End']) { await p.getByRole('slider', { name: k }).press(e); r = await read(p); ok(r.side <= 0 && r.ready === '1' && r.drawn === parseInt(r.ties), 'slider ' + k + ' ' + e + JSON.stringify(r)); }
  if (process.env.SHOTS) await p.locator('.ldk').screenshot({ path: path.join(process.env.SHOTS, 'own-max.png') });
  await p.context().close();
  // the quote page reads what the link carries (nothing is sent)
  p = await open(1366); await p.context().route(u => u.hostname !== '127.0.0.1', x => x.abort());
  await p.goto(url.replace('tools/live-deck-test.html', 'send-a-load.html#load=480,88,36,43200')); await p.waitForTimeout(300);
  ok(await p.evaluate(() => [...document.querySelectorAll('input,textarea')].some(e => /43,?200/.test(e.value))), 'the quote page takes the numbers'); await p.context().close();
  // motion: quick changes still end complete
  p = await open(1366, true);
  for (const k of ['tall', 'coils', 'machine', 'oversize']) { await p.locator('input[value=' + k + ']').check({ force: true }); await p.waitForTimeout(150); }
  if (process.env.SHOTS) for (let i = 0; i < 6; i++) { await p.locator('.ldk-stage').screenshot({ path: path.join(process.env.SHOTS, 'move-' + i + '.png') }); }
  await p.waitForSelector('.ldk[data-ready]', { timeout: 5000 }); r = await read(p); ok(r.t === 'rgn' && r.seen === 4, 'motion ends complete');
  await p.context().close();
  ok(!errs.length, 'page errors ' + errs);
  await b.close(); server.close(); console.log(n - fail + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
