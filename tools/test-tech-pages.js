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
// one quote button, and the log in, vendor and contact links stay in the header and the footer; old #anchors still land; the FAQ said to search engines is the one on the page; every tool shows its own logo
// The one portal link in a page is the sample on Technology: the owner asked for it on December 26 (tools/test-portal-load.js holds it).
for (const [f, ids, logos] of [['carrier-vetting.html', ['vet-gate', 'vet-checks', 'vet-where', 'vet-dock', 'vet-questions'], ['carrier411', 'highway', 'genlogs', 'carriercheck']], ['technology.html', ['tech-load', 'tech-stack', 'tech-portal', 'tech-paper', 'tech-questions'], ['capacitynow', 'dat', 'carrier411', 'highway', 'genlogs', 'carriercheck']]]) {
  const s = fs.readFileSync(path.join(root, f), 'utf8'), main = s.slice(s.indexOf('<main'), s.indexOf('</main>')), plain = x => x.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/\s+/g, ' '), text = plain(main.replace(/<svg[^]*?<\/svg>/g, ''));
  ok(!/href="(send-a-load|portal\.|approved-vendor|credit|tel:|mailto:)/.test(main), f + ': a quote, log in, vendor or contact link in the page'); ok(!/broker|—|&mdash;/i.test(main), f + ': a word or a dash we do not use');
  for (const i of ids) ok(new RegExp('id="?' + i + '["> ]').test(main), f + ': #' + i + ' is gone'); for (const l of logos) ok(main.includes('assets/tools/' + l + '.'), f + ': no ' + l + ' logo');
  const faq = JSON.parse(s.match(/\{"@context": ?"https:\/\/schema.org", ?"@type": ?"FAQPage"[^]*?(?=<\/script>)/)[0]); for (const q of faq.mainEntity) ok(text.includes(q.name) && text.includes(q.acceptedAnswer.text), f + ': the FAQ and the page differ: ' + q.name);
}
{ const v = fs.readFileSync(path.join(root, 'carrier-vetting.html'), 'utf8'); ok((v.match(/<li class="ck"/g) || []).length === 6, 'vetting: six checks'); ok(/section-390\.21T/.test(v), 'vetting: the marking rule has its source'); ok((v.match(/class="v st"/g) || []).length === 1, 'vetting: one stop'); }
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  const open = async (page, w, o) => { const c = await b.newContext(Object.assign({ viewport: { width: w, height: 850 } }, o)), g = await c.newPage(); g.on('pageerror', e => ok(false, page + ' ' + w + ': ' + e.message)); await g.route(u => u.origin !== base, r => r.abort()); await g.goto(base + '/' + page + '.html'); return g; };
  const to = async (g, sel, part) => { await g.evaluate(([s, p]) => { const r = document.querySelector(s).getBoundingClientRect(); document.querySelector('main')._n = -4; scrollTo({ top: scrollY + r.top + r.height * p - innerHeight * .66, behavior: 'instant' }); }, [sel, part]); await g.waitForTimeout(250); await g.waitForFunction(() => { const e = document.querySelector('main'), k = [...document.querySelectorAll('[data-q],.mp')].map(x => x.style.getPropertyValue('--q')).join(); const same = e._k === k; e._n = same ? (e._n || 0) + 1 : 0; e._k = k; return e._n > 12; }); };
  await Promise.all([
    (async () => { const g = await open('carrier-vetting', 1440); await to(g, '.vk', .4);
      ok(await g.evaluate(() => { const v = [...document.querySelectorAll('.vk tbody .v')], on = v.filter(x => x.classList.contains('on')).length; return on > 4 && on < v.length - 4; }), 'vetting: part way down, only some readings are in'); ok(!await g.$('.st.on'), 'vetting: sample B is stopped too soon');
      await to(g, '.vk', 1.3); ok(await g.evaluate(() => !!document.querySelector('.st.on') && document.querySelectorAll('.vk .v:not(.on)').length === 0 && +document.querySelector('.vk .yes').style.getPropertyValue('--left') === 0 && !document.querySelector('.ans>:not(.on)')), 'vetting: past both drawings, everything is in and nothing is open'); })(),
    (async () => { const g = await open('technology', 1440), read = () => g.evaluate(() => ['status', 'place', 'eta'].map(k => document.querySelector('[data-r=' + k + ']').textContent).concat(document.querySelector('.tg g').getAttribute('transform')));
      await to(g, '.mp', .5); const a = await read(); await to(g, '.mp', .7); const c = await read();
      ok(a[0] === 'In transit' && /^I-\d+, /.test(a[1]) && a[1] !== c[1] && /^ETA /.test(a[2]) && a[3] !== c[3], 'technology: the truck goes on along the road: ' + a + ' / ' + c);
      const at = t => t.match(/[\d.]+/g).slice(0, 2).map(Number); await to(g, '.mp', .5); const d = await read(); ok(at(d[3]).every((v, i) => Math.abs(v - at(a[3])[i]) < 4), 'technology: scrolling back takes the truck back');
      await to(g, '.mp', 1.05); ok((await read())[0] === 'Delivered' && await g.evaluate(() => document.querySelectorAll('.lg1 li:not(.on)').length === 0), 'technology: past the map it is delivered');
      ok(!await g.evaluate(() => /\bmiles\b/i.test(document.querySelector('.zr').innerText)), 'technology: no miles on the sample load'); })(),
    ...['carrier-vetting', 'technology'].flatMap(p => [[393, {}], [360, {}], [768, {}], [1440, { reducedMotion: 'reduce' }], [393, { javaScriptEnabled: false }]].map(async ([w, o]) => { const g = await open(p, w, o);
      const shut = await g.evaluate(() => { const W = document.documentElement.clientWidth, out = []; if (document.documentElement.scrollWidth > W) out.push('side to side'); if (document.querySelector('main').classList.contains('mo')) return out; document.querySelectorAll('main .v>span,main dt,main dd:not([aria-hidden]),main h3,main li b,.ans p,.why li').forEach(e => { const c = getComputedStyle(e); if (c.visibility !== 'visible' || +c.opacity < 1 || (c.clipPath !== 'none') || !e.getBoundingClientRect().height && !e.closest('.sr')) out.push(e.textContent.slice(0, 30)); }); return out; });
      ok(!shut.length, p + ' ' + w + ' ' + JSON.stringify(o) + ': ' + shut.slice(0, 5)); }))
    , ...['carrier-vetting', 'technology'].map(async p => { const g = await open(p, 393, { viewport: { width: 393, height: 852 } }); const n = await g.evaluate(() => document.querySelector('main').offsetHeight / innerHeight); ok(n <= 5, p + ': ' + n.toFixed(2) + ' phone screens, the limit is 5');
      // nothing holds the scroll: a turn of the wheel anywhere moves the page by that much
      await g.mouse.move(200, 500); for (const y of [900, 1800, 2700]) { await g.evaluate(y => scrollTo(0, y), y); await g.mouse.wheel(0, 300); await g.waitForFunction(y => Math.abs(scrollY - y) < 2, y + 300, { timeout: 4000 }).catch(() => ok(false, p + ': the scroll is held at ' + y)); }
      ok(await g.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('.vk .v>span,.lg1 li span,.src img')].every(e => { const r = e.getBoundingClientRect(), c = e.closest('td,li').getBoundingClientRect(); return r.right <= W && r.right <= c.right + 1; }); }), p + ': a reading runs out of its place'); })
  ]);
  await b.close(); srv.close(); console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
