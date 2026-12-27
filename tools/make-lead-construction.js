// Writes the US lane map and its six lanes into equipment-rental-freight.html, between <!--d:map--> and <!--/d-->, from assets/us-states.json, assets/freight/first.json and assets/front-guide.json. No other drawing belongs on the page (Luke, Dec 27).
// node tools/make-lead-construction.js     node tools/make-lead-construction.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r1 = n => Math.round(n * 10) / 10;
// the map: the five states assets/front-guide.json names for this page are lighter, and the six busiest state lanes into them the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), E = json('assets/front-guide.json')['equipment-rental'], jump = new Set(F.jumps.machinery.states.map(String)), far = E.into.st, lanes = E.lanes.machinery.states.filter(([a, b]) => far.includes(F.states[b][0]) && !jump.has(String([a, b])));
  if (lanes.length !== 6) throw Error('six lanes');
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), at = i => [F.states[i][2], F.states[i][3]], names = [];
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  lanes.forEach(([a, b]) => { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.2 : .2; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; });
  const side = { 'New Jersey': [6, 27, 'm'], 'Pennsylvania': [6, -14, 'm'], 'Georgia': [-12, 6, 'e'], 'North Carolina': [2, -14, 'm'], 'Michigan': [-9, -6, 'e'], 'Texas': [0, 28, 'm'], 'South Carolina': [12, 15, ''], 'Florida': [-12, 14, 'e'], 'California': [2, 28, 'm'] };
  [...new Set(lanes.flatMap(l => l.slice(0, 2)))].forEach(i => { const [x, y] = at(i), n = F.states[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r1(x + p[0])}" y="${r1(y + p[1])}">${n}</text>`; });
  return [`<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.states[a][1] + ' to ' + F.states[b][1]).join(', ')}">${s}</svg>`,
    lanes.map(([a, b, t]) => `<tr><th scope="row">${F.states[a][1]} to ${F.states[b][1]}</th><td>${Math.round(t)}</td></tr>`).join('')];
}
const [MAP, LANES] = map(), out = { map: MAP, lanes: LANES };
const file = path.join(root, 'equipment-rental-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
