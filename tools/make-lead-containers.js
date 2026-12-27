// Writes the US lane map and its six lanes into containers-storage-units-freight.html and tanks-vessels-freight.html, between <!--d:map--> or <!--d:lanes--> and <!--/d-->,
// from assets/us-states.json, assets/freight/first.json and assets/front-guide.json, the lanes Home shows for the same industry. No other drawing belongs on either page (Luke, Dec 27).
// node tools/make-lead-containers.js     node tools/make-lead-containers.js --check  (exits 1 if a page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r1 = n => Math.round(n * 10) / 10, S = json('assets/us-states.json'), F = json('assets/freight/first.json'), G = json('assets/front-guide.json');
// where a state's name stands beside its mark: right, down, m middle or e end. phone: the same for a narrow screen, larger; bend: how far a lane bows, and to which side
const PAGES = [
  { file: 'containers-storage-units-freight.html', key: 'containers-storage-units', group: 'boats',
    side: { Georgia: [12, -6, ''], Florida: [-12, 14, 'e'], Texas: [0, 30, 'm'], California: [14, -10, ''], 'New York': [-10, -8, 'e'], 'New Jersey': [6, 28, 'm'], Illinois: [-6, -14, 'm'], Pennsylvania: [-10, 16, 'e'], Alabama: [6, -14, 'm'] },
    phone: { Georgia: [16, -8, ''], Florida: [-16, 18, 'e'], Texas: [0, 46, 'm'], California: [18, -14, ''], 'New York': [-6, -34, 'e'], 'New Jersey': [-6, 56, 'm'], Illinois: [-12, -10, 'e'], Pennsylvania: [-6, -20, 'e'], Alabama: [-12, -20, 'm'] }, bend: { 'CA-AL': -.16, 'TX-CA': -.2 } },
  { file: 'tanks-vessels-freight.html', key: 'tanks-vessels', group: 'fabricated',
    side: { Ohio: [10, -8, ''], Texas: [-6, 30, 'm'], Pennsylvania: [10, -8, ''], California: [4, 30, 'm'], Indiana: [2, 28, 'm'], Illinois: [-10, -8, 'e'], Louisiana: [6, 28, 'm'], Washington: [14, 7, ''] },
    phone: { Ohio: [-4, -26, 'e'], Texas: [-6, 46, 'm'], Pennsylvania: [22, -20, 'm'], California: [10, 46, 'm'], Indiana: [2, 42, 'm'], Illinois: [-14, -12, 'e'], Louisiana: [6, 44, 'm'], Washington: [18, 10, ''] }, bend: { 'PA-TX': .24, 'OH-TX': -.24 } }];
function draw(p) {
  const E = G[p.key], jump = new Set(F.jumps[p.group].states.map(String)), on = E.into.st, code = i => F.states[i][0], lanes = E.lanes[p.group].states.filter(([a, b]) => on.includes(code(E.into.out ? a : b)) && !jump.has(String([a, b])));
  if (lanes.length !== 6) throw Error(p.key + ': six lanes');
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), at = i => [F.states[i][2], F.states[i][3]];
  let s = `<path class="us" d="${out.filter(k => !on.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${on.map(k => S[k][3]).join('')}"/>`;
  for (const [a, b] of lanes) { const [x, y] = at(a), [u, v] = at(b), k = p.bend[code(a) + '-' + code(b)] || (u < x ? -.2 : .2); s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; }
  for (const i of new Set(lanes.flatMap(l => l.slice(0, 2)))) { const [x, y] = at(i), n = F.states[i][1], q = p.side[n], w = p.phone[n]; if (!q || !w) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="wd ${q[2]}" x="${r1(x + q[0])}" y="${r1(y + q[1])}">${n}</text><text class="nw ${w[2]}" x="${r1(x + w[0])}" y="${r1(y + w[1])}">${n}</text>`; }
  const name = ([a, b]) => F.states[a][1] + ' to ' + F.states[b][1];
  return { map: `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(name).join(', ')}">${s}</svg>`, lanes: lanes.map(l => `<tr><th scope="row">${name(l)}</th><td>${Math.round(l[2])}</td></tr>`).join('') };
}
let behind = 0;
for (const p of PAGES) { const out = draw(p), file = path.join(root, p.file), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
  if (now !== old) { behind++; console.log(check ? 'BEHIND' : 'wrote', p.file); if (!check) fs.writeFileSync(file, now); } }
process.exit(check && behind ? 1 : 0);
