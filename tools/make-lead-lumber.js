// Lumber: writes the US map with its six lanes into lumber-freight.html, between <!--d:map--> and <!--/d-->. Nothing else on the page is drawn.
// Run after a change:  node tools/make-lead-lumber.js            node tools/make-lead-lumber.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), rows = F.lanes.wood.long, nc = new Set(F.notCompared), jump = new Set(F.jumps.wood.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of rows) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['GA', 'AL', 'PA'], at = i => [F.areas[i][4], F.areas[i][5]], r = n => Math.round(n * 10) / 10;
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
// a second lane into the same place bends the other way when the first would lie under it
  lanes.forEach(([a, b], i) => { const [x, y] = at(a), [u, v] = at(b), d = Math.hypot(u - x, v - y), up = u < x ? -1 : 1, k = .2 * up, X = (x + u) / 2 + (v - y) * k, Y = (y + v) / 2 - (u - x) * k; s += `<path class="arc" d="M${x} ${y}Q${r(X)} ${r(Y)} ${u} ${v}"/>`; });
  const side = { 'Jacksonville': [-10, 3, 'e'], 'Miami': [-11, 6, 'e'], 'San Francisco': [-11, 5, 'e'], 'Los Angeles': [-10, 8, 'e'], 'San Diego': [-6, 20, 'e'], 'Portland': [-11, 5, 'e'], 'St. Louis': [12, 6, ''] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r(x - 4)}" y="${r(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r(x + p[0])}" y="${r(y + p[1])}">${n}</text>`; });
  return `<svg viewBox="-80 0 1055 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}

const check = process.argv.includes('--check'), file = path.join(root, 'lumber-freight.html'), old = fs.readFileSync(file, 'utf8'), re = /<!--d:map-->[^]*?<!--\/d-->/;
if (!re.test(old)) throw Error('no place for the map in lumber-freight.html');
const now = old.replace(re, () => '<!--d:map-->' + map() + '<!--/d-->');
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); }
process.exit(check && now !== old ? 1 : 0);
