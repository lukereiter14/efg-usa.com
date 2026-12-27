// Writes the US lane map and its list of lanes into precast-freight.html, between <!--d:name--> and <!--/d-->. The page itself needs no script, and no other drawing belongs on it (Luke, Dec 27).
// node tools/make-lead-precast.js        node tools/make-lead-precast.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')), r1 = n => Math.round(n * 10) / 10;
// the lighter states are where the most leaves (front-guide.json), the lanes are the six busiest that the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const U = read('assets/us-states.json'), F = read('assets/freight/first.json'), from = new Set(read('assets/front-guide.json').precast.ends[0]), nc = new Set(F.notCompared), jump = new Set(F.jumps.concrete.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b, t] of F.lanes.concrete.long) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b, t]); }
  // where each name stands: x and y from the place, and the side
  const NAME = { 'Los Angeles': [-30, 30, ''], 'San Francisco': [14, 3, ''], 'Jacksonville': [13, 4, ''], 'Miami': [-12, 6, 'e'], 'Phoenix': [12, 16, ''], 'Dallas-Fort Worth': [0, -14, 'm'], 'San Antonio': [-12, 8, 'e'], 'Seattle': [14, 0, ''], 'Raleigh-Durham': [2, -14, 'm'], 'Atlanta': [-12, 8, 'e'] };
  const at = i => [F.areas[i][4], F.areas[i][5]], ks = Object.keys(U).filter(k => k !== 'AK' && k !== 'HI');
  let s = '<svg viewBox="8 0 959 596" aria-hidden="true">' + [0, 1].map(n => ks.filter(k => from.has(U[k][0]) === !!n).map(k => `<path class="s${n}" d="${U[k][3]}"/>`).join('')).join('');
  for (const [a, b] of lanes) { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.16 : .16; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; }
  const ends = new Set(lanes.map(l => l[1]));
  for (const i of new Set(lanes.flatMap(l => l.slice(0, 2)))) { const [x, y] = at(i), n = F.areas[i][1], p = NAME[n]; if (!p) throw Error('no place for the name ' + n); s += (ends.has(i) ? `<rect class="hd1" x="${r1(x - 6)}" y="${r1(y - 6)}" width="12" height="12"/>` : `<circle class="en" cx="${x}" cy="${y}" r="5"/>`) + `<text class="nm1${p[2] && ' ' + p[2]}" x="${r1(x + p[0])}" y="${r1(y + p[1])}">${n}</text>`; }
  const tons = t => Math.round(t) >= 1000 ? (t / 1000).toFixed(2) + ' million tons' : Math.round(t) + ',000 tons';
  return { map: s + '</svg>', lanes: `<ul class="lns">${lanes.map(([a, b, t]) => `<li>${F.areas[a][1]} to ${F.areas[b][1]}<span>${tons(t)}</span></li>`).join('')}</ul>` };
}
const f = path.join(root, 'precast-freight.html'), out = map(), old = fs.readFileSync(f, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing to write called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(f, now); } process.exit(check && now !== old ? 1 : 0);
