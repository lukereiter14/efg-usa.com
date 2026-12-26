// Carrier vetting and Technology: the owner's wording, and the drawings that follow the scroll.  node tools/test-tech-pages.js   (Playwright, no outside requests)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright'), root = path.join(__dirname, '..');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const type = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', woff2: 'font/woff2' };
for (const f of ['carrier-vetting.html', 'technology.html']) {
  const s = fs.readFileSync(path.join(root, f), 'utf8'), main = s.slice(s.indexOf('<main'), s.indexOf('</main>')), said = main.replace(/<svg[^]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ') + (s.match(/application\/ld\+json[^]*?<\/script>/g) || []).join(' ');
  ok(!/\b(I(?!-\d)|I'm|me|my)\b/.test(said), f + ': speaks as one person'); ok(!/receipt/i.test(said), f + ': says receipt'); ok(!/call (me|us)|calls you/i.test(said), f + ': asks for a call'); ok(!/luke/i.test(main), f + ': the portrait or the name'); ok(/sample/i.test(said), f + ': the example is not called a sample');
  if (/POD/.test(said)) ok(/proof of delivery \(POD\)/i.test(said) && said.search(/POD/) > said.search(/proof of delivery \(/i), f + ': POD before it is spelled out');
}
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  const open = async (page, w, o) => { const c = await b.newContext(Object.assign({ viewport: { width: w, height: 850 } }, o)), g = await c.newPage(); g.on('pageerror', e => ok(false, page + ' ' + w + ': ' + e.message)); await g.route(u => u.origin !== base, r => r.abort()); await g.goto(base + '/' + page + '.html'); return g; };
  const to = async (g, sel, part) => { await g.evaluate(([s, p]) => { const r = document.querySelector(s).getBoundingClientRect(); document.querySelector('main')._n = -4; scrollTo(0, scrollY + r.top + r.height * p - innerHeight * .66); }, [sel, part]); await g.waitForFunction(() => { const e = document.querySelector('main'), k = [...document.querySelectorAll('[data-q],.mp')].map(x => x.style.getPropertyValue('--q')).join(); const same = e._k === k; e._n = same ? (e._n || 0) + 1 : 0; e._k = k; return e._n > 12; }); };
  await Promise.all([
    (async () => { const g = await open('carrier-vetting', 1440); await to(g, '.zc', .3);
      ok(await g.evaluate(() => { const v = [...document.querySelectorAll('.zc tbody .v')], on = v.filter(x => x.classList.contains('on')).length; return on > 4 && on < v.length - 4; }), 'vetting: part way down, only some readings are in'); ok(!await g.$('.st.on'), 'vetting: sample B is stopped too soon');
      await to(g, '.zf', 1.1); ok(await g.evaluate(() => !!document.querySelector('.st.on') && document.querySelectorAll('.zc .v:not(.on)').length === 0 && +document.querySelector('.zf').style.getPropertyValue('--left') === 0 && document.querySelector('.ft1').classList.contains('on')), 'vetting: past both drawings, everything is in and nothing is open'); })(),
    (async () => { const g = await open('technology', 1440); await to(g, '.mp', .5); const a = await g.evaluate(() => [document.querySelector('[data-r=mi]').textContent, document.querySelector('[data-r=road]').textContent, document.querySelector('.tg g').getAttribute('transform')]);
      await to(g, '.mp', .7); const c = await g.evaluate(() => [document.querySelector('[data-r=mi]').textContent, document.querySelector('[data-r=road]').textContent, document.querySelector('.tg g').getAttribute('transform')]); const num = x => +x.replace(/,/g, '');
      ok(num(a[0]) > 300 && num(a[0]) < num(c[0]) && num(c[0]) < 1125 && a[2] !== c[2] && c[1] !== a[1], 'technology: the truck goes on along the road: ' + a + ' / ' + c);
      await to(g, '.mp', .5); ok(Math.abs(num(await g.evaluate(() => document.querySelector('[data-r=mi]').textContent)) - num(a[0])) < 3, 'technology: scrolling back takes the truck back'); await to(g, '.mp', 1.05); ok(await g.evaluate(() => document.querySelector('[data-r=road]').textContent === 'Delivered' && document.querySelectorAll('.lg1 li:not(.on)').length === 0), 'technology: past the map it is delivered'); })(),
    ...['carrier-vetting', 'technology'].flatMap(p => [[393, {}], [360, {}], [768, {}], [1440, { reducedMotion: 'reduce' }], [393, { javaScriptEnabled: false }]].map(async ([w, o]) => { const g = await open(p, w, o);
      const shut = await g.evaluate(() => { const W = document.documentElement.clientWidth, out = []; if (document.documentElement.scrollWidth > W) out.push('side to side'); if (document.querySelector('main').classList.contains('mo')) return out; document.querySelectorAll('main .v>span,main dt,main dd:not([aria-hidden]),main h3,main li b,.vd p').forEach(e => { const c = getComputedStyle(e); if (c.visibility !== 'visible' || +c.opacity < 1 || (c.clipPath !== 'none') || !e.getBoundingClientRect().height && !e.closest('.sr')) out.push(e.textContent.slice(0, 30)); }); return out; });
      ok(!shut.length, p + ' ' + w + ' ' + JSON.stringify(o) + ': ' + shut.slice(0, 5)); }))
  ]);
  await b.close(); srv.close(); console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
