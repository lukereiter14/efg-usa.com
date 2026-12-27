// Writes the US lane map into steel-metals-freight.html, between <!--d:map--> and <!--/d-->, from assets/us-states.json and assets/freight/first.json. No other drawing belongs on the page (Luke, Dec 27).
// node tools/make-lead-steel.js     node tools/make-lead-steel.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r1 = n => Math.round(n * 10) / 10;
// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), nc = new Set(F.notCompared), jump = new Set(F.jumps.steel.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of F.lanes.steel.long) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['IN', 'OH', 'PA'], at = i => [F.areas[i][4], F.areas[i][5]];
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  // a second lane into the same place bends the other way when the first would lie under it
  lanes.forEach(([a, b]) => { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.2 : .2; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; });
  const side = { 'Chicago': [-9, 5, 'e'], 'Minneapolis-St. Paul': [0, -13, 'm'], 'Cleveland': [11, 15, ''], 'San Francisco': [12, 5, ''], 'Los Angeles': [12, 6, ''], 'Cincinnati': [10, 17, ''], 'Buffalo': [-2, -14, 'm'], 'New York': [12, 14, ''], 'New Orleans': [12, 6, ''] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r1(x + p[0])}" y="${r1(y + p[1])}">${n}</text>`; });
  return `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}
const out = { map: map() };
const file = path.join(root, 'steel-metals-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
