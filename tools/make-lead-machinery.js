// Writes the finished drawings into machinery-freight.html, between <!--d:name--> and <!--/d-->, from the shapes in assets/lead-machinery.js, and the map from assets/us-states.json and assets/freight/first.json.
// Run after a change to a shape:  node tools/make-lead-machinery.js            node tools/make-lead-machinery.js --check  (exits 1 if the page is behind)      needs Playwright, no outside requests
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), rows = F.lanes.machinery.long, nc = new Set(F.notCompared), jump = new Set(F.jumps.machinery.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of rows) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['TX', 'GA', 'CA'], at = i => [F.areas[i][4], F.areas[i][5]], r = n => Math.round(n * 10) / 10;
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  // a second lane into the same place bends the other way when the first would lie under it
  lanes.forEach(([a, b], i) => { const [x, y] = at(a), [u, v] = at(b), d = Math.hypot(u - x, v - y), up = u < x ? -1 : 1, k = .2 * up, X = (x + u) / 2 + (v - y) * k, Y = (y + v) / 2 - (u - x) * k; s += `<path class="arc" pathLength="1" style="--a:${r(i * .13)};--b:.3" d="M${x} ${y}Q${r(X)} ${r(Y)} ${u} ${v}"/>`; });
  const side = { 'Los Angeles': [-12, 16, 'e'], 'San Francisco': [-9, -9, ''], 'Laredo': [-12, 6, 'e'], 'Dallas-Fort Worth': [-12, -6, 'e'], 'Houston': [12, 8, ''], 'New York': [12, 14, ''], 'Chicago': [-10, -10, 'e'], 'Detroit': [0, -13, 'm'] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r(x - 4)}" y="${r(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r(x + p[0])}" y="${r(y + p[1])}">${n === 'New York' ? 'New York' : n}</text>`; });
  return `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<main class="ld"></main>'); await p.evaluate(() => { window.__bake = 1; }); await p.addScriptTag({ path: path.join(root, 'assets/lead-machinery.js') });
  const out = await p.evaluate(() => {
    const L = window.LM, NS = 'http://www.w3.org/2000/svg', o = {}, main = document.querySelector('main');
    const svg = (cls, id, w, h) => { const s = document.createElementNS(NS, 'svg'); if (cls) s.setAttribute('class', cls); s.id = id; s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('aria-hidden', 'true'); main.append(s); return s; };
    const tidy = s => { s.querySelectorAll('[opacity="0"],[style*="none"],path[d=""]').forEach(e => e.remove()); s.querySelectorAll('path:not([d])').forEach(e => e.remove()); s.querySelectorAll('g').forEach(e => { if (!e.children.length) e.remove(); }); s.querySelectorAll('text').forEach(e => { if (!e.textContent) e.remove(); }); return s.outerHTML.replace(/-?\d+\.\d+/g, n => +(+n).toFixed(1)).replace(/ opacity="1"/g, '').replace(/ style=""/g, '').replace(/ class="[^"]*"/g, m => m.replace(/ +"$/, '"')); };
    // standing still: tilted, level, and chained, side by side. On a phone the first two over the third
    const three = (c, id, w, h, parts) => { const s = svg(c, id, w, h); parts.forEach(([v, x, y, pw, ph], i) => { const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', `translate(${x} ${y})`); s.append(g); new L.stage(g, id + i).at(v, pw, ph, 0, true); }); return tidy(s); };
    o.stage = three('fin w', 'ld-w', 1320, 470, [[.95, 0, 0, 380, 470], [1.95, 380, 0, 380, 470], [4.95, 780, 0, 540, 470]]) + three('fin t', 'ld-t', 393, 560, [[.95, 0, 0, 196, 280], [1.95, 186, 0, 206, 280], [4.95, 0, 280, 393, 280]]);
    ['bare', 'wrap', 'crate', 'cones'].forEach(k => { const s = svg('', 'ld-' + k, 400, 300); s.setAttribute('data-k', k); L.skins(s, 400, 300); o[k] = tidy(s); });
    return o;
  });
  await b.close(); out.map = map(); const file = path.join(root, 'machinery-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
  if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
})();
