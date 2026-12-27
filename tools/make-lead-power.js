// Writes the US lane map and its six lanes into the five of the eight power and plant pages that have a fair federal figure, between <!--d:map--> or <!--d:lanes--> and <!--/d-->,
// from assets/us-states.json, assets/freight/first.json and assets/front-guide.json, the lanes Home shows for the same industry.
// No map on transformers (counted with computers and wiring), poles (wood ones are counted with logs) or truck bodies (counted with cars): the figure would mostly be other freight.
// node tools/make-lead-power.js     node tools/make-lead-power.js --check  (exits 1 if a page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r1 = n => Math.round(n * 10) / 10, S = json('assets/us-states.json'), F = json('assets/freight/first.json'), G = json('assets/front-guide.json');
// where a state's name stands beside its mark: right, down, m middle or e end. phone: the same for a narrow screen, larger.
const PAGES = [
  { key: 'hvac-rooftop-units', group: 'machinery',
    side: { California: [0, -12, 'm'], Florida: [12, 7, ''], Georgia: [12, -7, ''], Michigan: [-12, -7, 'e'], 'New Jersey': [14, 50, 'm'], 'New York': [0, -12, 'm'], Pennsylvania: [-14, 28, 'm'], Texas: [-12, 7, 'e'] },
    phone: { California: [19, -11, ''], Florida: [19, 11, ''], Georgia: [19, -11, ''], Michigan: [-16, -8, 'e'], 'New Jersey': [4, 82, 'm'], 'New York': [0, -19, 'm'], Pennsylvania: [-10, 46, 'm'], Texas: [0, 48, 'm'] } },
  { key: 'wind-energy', group: 'fabricated',
    side: { California: [0, 29, 'm'], Iowa: [-12, 7, 'e'], Illinois: [-12, 20, 'e'], Indiana: [12, 20, ''], Kansas: [12, 7, ''], Ohio: [-12, -7, 'e'], Oklahoma: [-12, -7, 'e'], Pennsylvania: [12, 7, ''], Texas: [12, 7, ''] },
    phone: { California: [19, 32, ''], Iowa: [-19, 11, 'e'], Illinois: [-19, 11, 'e'], Indiana: [19, 32, ''], Kansas: [-19, 32, 'e'], Ohio: [-19, -11, 'e'], Oklahoma: [-19, 11, 'e'], Pennsylvania: [30, -19, 'm'], Texas: [19, 11, ''] } },
  { key: 'solar-racking', group: 'fabricated',
    side: { Arizona: [12, 7, ''], California: [0, -12, 'm'], Illinois: [-12, 7, 'e'], Indiana: [12, 20, ''], Michigan: [12, 7, ''], Ohio: [12, 7, ''], Texas: [12, 7, ''] },
    phone: { Arizona: [-19, 11, 'e'], California: [19, -11, ''], Illinois: [-19, 11, 'e'], Indiana: [19, 32, ''], Michigan: [0, -19, 'm'], Ohio: [19, -11, ''], Texas: [19, 11, ''] } },
  { key: 'conveyors-material-handling', group: 'machinery',
    side: { California: [0, 29, 'm'], Georgia: [12, 7, ''], Kansas: [0, 29, 'm'], Kentucky: [12, 7, ''], Michigan: [12, 7, ''], Ohio: [12, 7, ''], Texas: [-12, 7, 'e'] },
    phone: { California: [75, -47, 'm'], Georgia: [19, 11, ''], Kansas: [-19, 32, 'e'], Kentucky: [19, 11, ''], Michigan: [19, 11, ''], Ohio: [19, 11, ''], Texas: [0, 48, 'm'] } },
  { key: 'aggregates-crushing-equipment', group: 'machinery',
    side: { California: [0, -12, 'm'], Florida: [12, 7, ''], Georgia: [-12, 7, 'e'], Michigan: [-12, -7, 'e'], Missouri: [-17, -10, 'e'], 'New Jersey': [0, 29, 'm'], Ohio: [12, 7, ''], Pennsylvania: [0, -12, 'm'], Texas: [12, 7, ''] },
    phone: { California: [19, -11, ''], Florida: [19, 11, ''], Georgia: [-19, 11, 'e'], Michigan: [-19, -11, 'e'], Missouri: [-19, -11, 'e'], 'New Jersey': [0, 48, 'm'], Ohio: [0, 76, 'm'], Pennsylvania: [42, -26, 'm'], Texas: [19, 11, ''] } }];
function draw(p) {
  const E = G[p.key], jump = new Set(F.jumps[p.group].states.map(String)), on = E.into.st, code = i => F.states[i][0], lanes = E.lanes[p.group].states.filter(([, b]) => on.includes(code(b))).filter(([a, b]) => !jump.has(String([a, b])));
  if (lanes.length !== 6) throw Error(p.key + ': six lanes');
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), at = i => [F.states[i][2], F.states[i][3]];
  let s = `<path class="us" d="${out.filter(k => !on.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${on.map(k => S[k][3]).join('')}"/>`;
  for (const [a, b] of lanes) { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.2 : .2; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; }
  for (const i of new Set(lanes.flatMap(l => l.slice(0, 2)))) { const [x, y] = at(i), n = F.states[i][1], q = p.side[n], w = p.phone[n]; if (!q || !w) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="wd ${q[2]}" x="${r1(x + q[0])}" y="${r1(y + q[1])}">${n}</text><text class="nw ${w[2]}" x="${r1(x + w[0])}" y="${r1(y + w[1])}">${n}</text>`; }
  const name = ([a, b]) => F.states[a][1] + ' to ' + F.states[b][1];
  return { map: `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(name).join(', ')}">${s}</svg>`, lanes: lanes.map(l => `<tr><th scope="row">${name(l)}</th><td>${Math.round(l[2]).toLocaleString('en-US')}</td></tr>`).join('') };
}
let behind = 0;
for (const p of PAGES) { const out = draw(p), file = path.join(root, p.key + '-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
  if (now !== old) { behind++; console.log(check ? 'BEHIND' : 'wrote', p.key); if (!check) fs.writeFileSync(file, now); } }
process.exit(check && behind ? 1 : 0);
