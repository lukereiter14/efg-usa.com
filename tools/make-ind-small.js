// Writes the US lane map and its six lanes into the two smaller industry pages that have one, between <!--d:map--> or <!--d:lanes--> and <!--/d-->,
// from assets/us-states.json, assets/freight/first.json and assets/front-guide.json: the lanes Home shows for the same industry.
// The other six smaller pages have no map, because the federal group they sit in is mostly other freight (rail cars and aircraft, toys, ready-mix, vegetables), or the source does not name them.
// node tools/make-ind-small.js     node tools/make-ind-small.js --check  (exits 1 if a page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r1 = n => Math.round(n * 10) / 10, S = json('assets/us-states.json'), F = json('assets/freight/first.json'), G = json('assets/front-guide.json');
// where a state's name stands beside its mark: right, down, m middle or e end. phone: the same for a narrow screen, larger; bend: how far a lane bows, and to which side
const PAGES = [
  { file: 'crane-mats-timber-freight.html', key: 'crane-mats-timber', group: 'wood',
    side: { Oregon: [14, 6, ''], California: [14, 8, ''], Arkansas: [2, -14, 'm'], Texas: [-6, 30, 'm'], Georgia: [12, -6, ''], Florida: [-12, 14, 'e'], Michigan: [12, 2, ''], Indiana: [2, 28, 'm'], Louisiana: [2, 30, 'm'], Mississippi: [8, -12, 'm'] },
    phone: { Oregon: [18, 10, ''], California: [18, 12, ''], Arkansas: [0, -20, 'm'], Texas: [-10, 46, 'm'], Georgia: [16, -8, ''], Florida: [-16, 18, 'e'], Michigan: [-14, -16, 'e'], Indiana: [2, 42, 'm'], Louisiana: [10, 46, 'm'], Mississippi: [18, -11, 'm'] }, bend: {} },
  { file: 'guardrail-highway-products-freight.html', key: 'guardrail-highway-products', group: 'fabricated',
    side: { 'New Jersey': [44, 38, 'e'], 'New York': [-6, -14, 'm'], Ohio: [-10, -8, 'e'], Texas: [-6, 30, 'm'], Pennsylvania: [-6, -12, 'e'], California: [4, 30, 'm'], Alabama: [12, -6, ''], Florida: [-12, 14, 'e'] },
    phone: { 'New Jersey': [4, 48, 'm'], 'New York': [-10, -22, 'm'], Ohio: [-6, 38, 'm'], Texas: [-6, 46, 'm'], Pennsylvania: [-6, -18, 'e'], California: [10, 46, 'm'], Alabama: [16, -8, ''], Florida: [-16, 18, 'e'] }, bend: { 'PA-TX': .24, 'OH-TX': -.24 } }];
function draw(p) {
  const E = G[p.key], jump = new Set(F.jumps[p.group].states.map(String)), on = E.into.st, code = i => F.states[i][0], lanes = E.lanes[p.group].states.filter(([a, b]) => on.includes(code(E.into.out ? a : b)) && !jump.has(String([a, b])));
  if (lanes.length !== 6) throw Error(p.key + ': six lanes');
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), at = i => [F.states[i][2], F.states[i][3]];
  let s = `<path class="us" d="${out.filter(k => !on.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${on.map(k => S[k][3]).join('')}"/>`;
  for (const [a, b] of lanes) { const [x, y] = at(a), [u, v] = at(b), k = p.bend[code(a) + '-' + code(b)] || (u < x ? -.2 : .2); s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; }
  for (const i of new Set(lanes.flatMap(l => l.slice(0, 2)))) { const [x, y] = at(i), n = F.states[i][1], q = p.side[n], w = p.phone[n]; if (!q || !w) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="wd ${q[2]}" x="${r1(x + q[0])}" y="${r1(y + q[1])}">${n}</text><text class="nw ${w[2]}" x="${r1(x + w[0])}" y="${r1(y + w[1])}">${n}</text>`; }
  const name = ([a, b]) => F.states[a][1] + ' to ' + F.states[b][1];
  return { map: `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(name).join(', ')}">${s}</svg>`, lanes: lanes.map(l => `<tr><th scope="row">${name(l)}</th><td>${Math.round(l[2]).toLocaleString('en-US')}</td></tr>`).join('') };
}
let behind = 0;
for (const p of PAGES) { const out = draw(p), file = path.join(root, p.file), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
  if (now !== old) { behind++; console.log(check ? 'BEHIND' : 'wrote', p.file); if (!check) fs.writeFileSync(file, now); } }
process.exit(check && behind ? 1 : 0);
