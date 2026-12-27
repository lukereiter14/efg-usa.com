// Writes the map and its list of lanes into pipe-tube-freight.html, between <!--d:name--> and <!--/d-->. The page itself needs no script.
// Run after a change to a lane:  node tools/make-lead-pipe.js        node tools/make-lead-pipe.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
// the map: the lanes Home already uses for this page, so the two agree; the states where they end are lighter
const map = () => {
  const U = read('assets/us-states.json'), G = read('assets/front-guide.json')['pipe-tube'], F = read('assets/freight/first.json'), lanes = G.lanes.fabricated.states, code = i => F.states[i][0], into = new Set(lanes.map(l => code(l[1])));
  for (const [a, b] of lanes) if (F.jumps.fabricated.states.some(j => j[0] === a && j[1] === b)) throw Error('a marked lane: ' + code(a) + ' ' + code(b));
  // where a lane starts and ends inside its state, and where its name stands: x, y, side
  const AT = { SC: [776, 396, 822, 404, ''], NC: [800, 356, 868, 352, ''], OH: [724, 253, 724, 234, 'm'], PA: [806, 226, 812, 208, 'm'], TX: [456, 450, 470, 480, 'm'], CA: [92, 306, 78, 336, 'm'], AL: [676, 432, 650, 452, 'm'], GA: [736, 422, 776, 446, ''], FL: [790, 506, 762, 540, 'e'] };
  const bend = { 'SC-NC': -20, 'OH-TX': 40, 'PA-TX': -46, 'TX-CA': 60, 'AL-FL': 22, 'AL-GA': -14 };
  let s = '<svg viewBox="8 0 959 596" aria-hidden="true">'; const st = (k, c) => `<path class="${c}" d="${U[k][3]}"/>`, ks = Object.keys(U).filter(k => k !== 'AK' && k !== 'HI');
  s += ks.filter(k => !into.has(k)).map(k => st(k, 's0')).join('') + ks.filter(k => into.has(k)).map(k => st(k, 's1')).join('');
  lanes.forEach(([a, b], i) => { const A = AT[code(a)], B = AT[code(b)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), n = bend[code(a) + '-' + code(b)], q = [((A[0] + B[0]) / 2 - dy / l * n).toFixed(1), ((A[1] + B[1]) / 2 + dx / l * n).toFixed(1)]; s += `<path class="arc" d="M${A[0]} ${A[1]}Q${q[0]} ${q[1]} ${B[0]} ${B[1]}"/><circle class="en" cx="${A[0]}" cy="${A[1]}" r="5"/>`; });
  lanes.forEach(([, b], i) => { const B = AT[code(b)]; if (lanes.findIndex(l => l[1] === b) === i) s += `<rect class="hd1" x="${B[0] - 7}" y="${B[1] - 7}" width="14" height="14"/>`; });
  for (const k in AT) s += `<text class="nm1 ${AT[k][4]}" x="${AT[k][2]}" y="${AT[k][3] + 6}">${U[k][0]}</text>`.replace('nm1 "', 'nm1"');
  const list = lanes.map(([a, b, t]) => `<li>${F.states[a][1]} to ${F.states[b][1]}<span>${Math.round(t)},000 tons</span></li>`).join('');
  return { map: s + '</svg>', lanes: `<ul class="lns">${list}</ul>` };
};

if (require.main === module) {
  const f = 'pipe-tube-freight.html', file = path.join(root, f), out = map(), old = fs.readFileSync(file, 'utf8');
  const now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('nothing to write called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
  if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', f, now.length); if (check) process.exit(1); fs.writeFileSync(file, now); }
}
