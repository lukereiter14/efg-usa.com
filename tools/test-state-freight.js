// node tools/test-state-freight.js [folder for screenshots]   Flatbed freight in Michigan, Ohio and Indiana: figures, limits, rules. Needs Playwright and Chromium.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const H = require('./page-parse.js'), L = require('../assets/lane-map.js'), D = require('../assets/lane-map-data.json'), T = require('../assets/state-limits.json'), root = path.join(__dirname, '..'), shots = process.argv[2], M = L.model(D);
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), PG = { MI: 'flatbed-freight-michigan.html', OH: 'flatbed-freight-ohio.html', IN: 'flatbed-freight-indiana.html' };
// which freight and which way each of the two maps shows
const MAPS = { MI: [['all', 'out'], ['all', 'into']], OH: [['steel', 'into'], ['steel', 'out']], IN: [['steel', 'out'], ['lumber', 'into']] }, KIND = { 'steel-metals-freight.html': 'steel', 'lumber-freight.html': 'lumber', 'machinery-freight.html': 'machinery', 'precast-freight.html': 'concrete' };
const lims = c => T.states[c].limits, ft = i => Math.floor(i / 12) + "'" + (i % 12 ? i % 12 + '"' : '');
const bodies = {};
for (const c in PG) {
  const f = PG[c], doc = H.parse(read(f)), m = H.all(doc, 'main')[0], t = bodies[c] = H.text(m).replace(/’/g, "'").replace(/\s+/g, ' '), links = H.all(m, 'a').map(a => a.attrs.href);
  // both lists under the maps are the lane map's own figures
  H.all(m, 'ol').slice(0, 2).forEach((o, i) => { const [k, way] = MAPS[c][i], want = M.state(k, c)[way].slice(0, 5).map(l => L.tons(l.k)); ok(H.all(o, 'b').map(H.text).join() === want.join(), f + ' map ' + (i + 1)); });
  for (const r of H.all(H.all(m, x => x.tag === 'table' && /led/.test(x.attrs.class))[0], 'tr').slice(1)) { const k = KIND[H.all(r, 'a')[0].attrs.href], s = M.state(k, c), td = H.all(r, 'td').map(H.text); ok(td[0] + ' million tons' === L.tons(s.leaves) && td[1] + ' million tons' === L.tons(s.arrives), f + ' ' + k); }
  // the state's own limits, its permit office, and a source for the tons
  for (const k of ['width', 'height', 'trailer']) ok(t.includes(ft(lims(c)[k].max)), f + ' ' + k); 
  ok(links.includes(T.states[c].office.url), f + ' permit office'); ok(links.some(h => h === T.sources[lims(c).width.src].url), f + ' limit source'); ok(links.includes('https://www.bts.gov/faf') && t.includes(String(D.year)) && t.includes('not our loads'), f + ' source of the tons');
  ok(links.some(h => h === 'size-weight-limits-' + T.states[c].name.toLowerCase() + '.html' || h === 'size-weight-limits-by-state.html#s-' + c), f + ' leads to all its limits');
  for (const h of links.filter(h => !/^https?:/.test(h))) { const [p, id] = h.split('#'); ok(fs.existsSync(path.join(root, p)) && (!id || read(p).includes(`id="${id}"`)), f + ' dead link ' + h); }
  ok(!/permit in each state|over any of these/i.test(t), f + ' asks for a permit in a state whose limit the load meets');
  // the owner's rules
  ok(!/[\u2013\u2014]|broker|partner|\bdesk\b|founder|pull permits|run escorts/i.test(t), f + ' has a word the owner does not use');
  ok(!/\b(we (?:run|haul|serve|cover|move)|our (?:lanes|office|trucks|customers|drivers)|located in|based in|near you|near me)\b/i.test(t), f + ' claims a lane, an office or a customer'); ok(/[Ww]e line (?:it|permits|up permits)/.test(t), f + ' says who lines up the permit');
  ok(!links.some(h => /^(tel|mailto|sms):|^(portal|send-a-load|approved-vendor|credit)/.test(h)) && !/Request a quote/i.test(t), f + ' second quote, contact or portal link');
  const img = H.all(m, 'img'); ok(c === 'IN' ? !img.length : img.length === 1 && img[0].attrs.alt && img[0].attrs.width && img[0].attrs.height && read('assets/img/PHOTO-SOURCES.md').includes('- ' + path.basename(img[0].attrs.src).replace(/-\d+\.jpg$/, '') + ':'), f + ' one photo, logged (Indiana: none, no natural one was found)');
}
// read side by side they are three pages, not one with the names swapped
{ const sen = c => new Set(bodies[c].replace(/Michigan|Ohio|Indiana/g, 'X').replace(/[\d.,]+/g, '#').split(/(?<=[a-z][.])\s/).filter(s => s.length > 60)), q = Object.keys(PG);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = sen(q[i]), same = [...a].filter(s => sen(q[j]).has(s)); ok(same.length <= 2, q[i] + ' and ' + q[j] + ' share ' + same.length + ' sentences: ' + same.join(' | ').slice(0, 300)); }
  const heads = q.map(c => H.all(H.all(H.parse(read(PG[c])), 'main')[0], 'h2').map(H.text)).flat(); ok(new Set(heads).size === heads.length, 'a heading is used twice'); }
(async () => {
  const TY = { html: 'text/html', css: 'text/css', js: 'text/javascript', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TY[f.split('.').pop()] || 'application/octet-stream'); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch(), errs = [];
  for (const w of [360, 393, 768, 1440, 2560, 3440]) for (const c in PG) {
    const p = await b.newPage({ viewport: { width: w, height: w < 700 ? 852 : 900 } }); p.on('pageerror', e => errs.push(e.message)); await p.route(x => !x.href.startsWith(base), r => r.abort()); await p.goto(base + PG[c], { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    const g = await p.evaluate(() => { const B = [...document.querySelectorAll('.two svg')].map(s => [s.getBoundingClientRect(), [...s.querySelectorAll('text')].map(e => e.getBoundingClientRect())]); return { over: document.documentElement.scrollWidth - innerWidth, out: B.some(([s, t]) => t.some(r => r.left < s.left - 1 || r.right > s.right + 1 || r.bottom > s.bottom + 1)), laps: B.some(([, t]) => t.some((a, i) => t.some((d, j) => j > i && a.left < d.right && d.left < a.right && a.top < d.bottom - 2 && d.top < a.bottom - 2))), small: Math.min(...B.flatMap(([, t]) => t.map(r => r.height))), pic: (document.querySelector('main img') || { naturalWidth: 999 }).naturalWidth, h: document.querySelector('main').offsetHeight / 852 }; });
    ok(g.over <= 0 && !g.out && !g.laps && g.small > 11 && g.pic > 300, PG[c] + ' at ' + w + ' ' + JSON.stringify(g)); if (w === 393) ok(g.h < 5, PG[c] + ' is ' + g.h.toFixed(2) + ' phone screens');
    if (shots) await p.screenshot({ path: shots + '/' + c + '-' + w + '.png', fullPage: true }); await p.close();
  }
  ok(!errs.length, errs.join('; ')); await b.close(); srv.close(); console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
})();
