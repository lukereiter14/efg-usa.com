// Makes assets/front-guide.json, the 27 sections under the map on Home: the words of tools/front-guide-words.js, and the lanes of the industries that have places of their own.
// It also writes the lanes of the first view, all open deck freight, into index.html, between <!--lanes--> and <!--/lanes-->, so the page reads without a script. That view has no section of its own.
//   node tools/make-front-guide.js <folder>           the folder with the source files of tools/make-freight-map.js (see there)
//   node tools/make-front-guide.js <folder> --check   exits 1 if the files on the site differ
//   node tools/make-front-guide.js --words            after a change of words only: keeps the lanes
// Every state lane the "Busiest states" line leaves out goes to tools/front-guide-left-out.json, so tools/test-front-page.js can add the line up again from assets/freight/group-*.json. The site never loads it.
// Lanes of an industry with places: the busiest one into each place first (or out of it), then the next busiest, until there are six. Out are the same lanes Home leaves out everywhere:
// Alaska and Hawaii, lanes over four times the older edition's figure or with nothing to compare, and lanes under 1,000 tons. Two named places are listed once, in their busier direction.
'use strict';
const fs = require('fs'), path = require('path'), M = require('./make-freight-map.js'), W = require('./front-guide-words.js'), H = require('../assets/front-map.js'), E = require('../assets/freight-data.js');
const root = path.join(__dirname, '..'), OUT = path.join(root, 'assets', 'front-guide.json'), PAGE = path.join(root, 'index.html'), LEFT = path.join(__dirname, 'front-guide-left-out.json'), read = f => JSON.parse(fs.readFileSync(path.join(root, 'assets/freight', f)));
const first = read('first.json'), SIX = 6, NG = M.G.length, off = c => /^(AK|HI)$/.test(c), S = first.states.map(s => s[0]);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

function cut(f, mi, into, g) {
  const gi = M.G.indexOf(g), t1 = v => Math.round(v * 10) / 10, out = {};
  const make = (layer, K, n, places, at, keep) => {
    const v = (o, d) => t1(K[o * n + d][gi]), all = [], on = i => places.filter(p => at(i, p));
    for (let o = 0; o < n; o++) for (let d = 0; d < n; d++) {
      if (o === d || !keep(o, d)) continue; const here = on(into.out ? o : d); if (!here.length) continue;
      // both ends among the places: the busier direction, once
      const t = v(o, d), back = v(d, o); if (t < 1 || on(into.out ? d : o).length && (back > t || back === t && d < o)) continue;
      const was = mi.was[layer](o, d), far = mi[layer](o, d); if (!was || !(was[gi] > 0) || t > 4 * was[gi] || !far) continue;
      all.push({ o, d, t, mi: far, here });
    }
    all.sort((a, b) => b.t - a.t || a.o - b.o || a.d - b.d); const got = [];
    places.forEach(p => { const l = all.find(l => l.here.includes(p) && !got.includes(l)); if (l) got.push(l); });
    all.forEach(l => { if (got.length < SIX && !got.includes(l)) got.push(l); });
    return got.slice(0, SIX).sort((a, b) => b.t - a.t).map(l => [l.o, l.d, l.t, l.mi]);
  };
  const ns = S.length, na = M.AREAS.length, st = i => first.areas[i][2].split('-');
  out.states = make('states', f.S, ns, into.st, (i, p) => S[i] === p, (o, d) => !off(S[o]) && !off(S[d]));
  const metro = i => M.AREAS[i].kind === 'metro' && !off(first.areas[i][2]), far = (o, d) => metro(o) && metro(d) && M.straight(M.AREAS[o], M.AREAS[d]) >= 250;
  out.long = make('areas', f.A, na, into.cities || into.st, into.cities ? (i, p) => first.areas[i][0] === p : (i, p) => st(i).includes(p), far);
  return out;
}
// the three states that send (or take) the most of it across a state line, the named places counted like any other; for a whole group the three it leaves and the three it arrives in most. The doubtful lanes are left out here too
function ends(f, mi, g, into) {
  const gi = M.G.indexOf(g), n = S.length, L = S.map(() => 0), A = S.map(() => 0), has = i => into && into.st.includes(S[i]), doubt = LEFT_OUT[g] = [];
  for (let o = 0; o < n; o++) for (let d = 0; d < n; d++) {
    if (o === d || off(S[o]) || off(S[d])) continue; const t = f.S[o * n + d][gi], was = mi.was.states(o, d)[gi]; if (!(was > 0) || t > 4 * was) { if (t >= .5) doubt.push([o, d]); continue; }
    if (!into) { L[o] += t; A[d] += t; } else if (has(into.out ? o : d)) L[into.out ? d : o] += t;
  }
  const top = a => a.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).slice(0, 3).map(r => first.states[r[1]][1]); return into ? [top(L)] : [top(L), top(A)];
}
const LEFT_OUT = {}, name = c => first.states[S.indexOf(c)][1];
function busy(k, I, e) {
  const g = I.from[0], G = E.what(first, g).name;
  if (W[k].into) return G + (W[k].into.out ? ' trucked out of ' : ' trucked into ') + list(W[k].into.st.map(name)) + (W[k].into.out ? ' to another state: the most goes to ' : ' from another state: the most comes from ') + list(e[0]) + '.';
  return G + ': the most leaves ' + list(e[0]) + '. The most arrives in ' + list(e[1]) + '.';
}
function build(lanes) {
  const by = {}; H.ORDER.filter(k => k !== H.ALL).forEach(k => {
    const w = W[k], I = first.industries.find(i => i.page === k + '-freight.html'), [c, e] = lanes(k, I), o = { rows: w.rows, parts: [w.change, w.load, w.secure, w.cover, w.permit, w.send] };
    o.parts.push(busy(k, I, e)); o.ends = e; if (w.into) { const i = w.into; o.into = { st: i.st, who: i.who, by: i.by, url: i.url }; if (i.out) o.into.out = 1; if (i.cities) { o.into.whoCities = i.whoCities; o.into.cities = i.cities.length; } o.lanes = c; }
    by[k] = o;
  });
  return by;
}
function opening() {
  const l = H.opens('open'), L = H.rows(E, first, 'open', l);
  return L.map((r, i) => '\n        <li><button type="button"><span class="n">' + H.ends(first, l, r).join(' to ') + '</span><span class="t">' + H.tons(r.tons) + ' tons</span><i style="--w:' + (r.tons / L[0].tons).toFixed(3) + '"></i></button></li>').join('') + '\n      ';
}
async function main(args) {
  const check = args.includes('--check'), dir = args.find(a => !a.startsWith('--')); let lanes;
  if (args.includes('--words')) { const old = JSON.parse(fs.readFileSync(OUT)); lanes = k => { if (!W[k].into) return [null, old[k].ends]; if (!old[k].lanes || old[k].into.st.join() !== W[k].into.st.join()) throw new Error(k + ': the places changed, the lanes have to be made again'); return [old[k].lanes, old[k].ends]; }; }
  else {
    if (!dir) throw new Error('say which folder holds the source files'); const flows = await M.source(dir, 'flows'), older = await M.source(dir, 'miles'), f = await M.flows(flows), mi = await M.miles(older);
    lanes = (k, I) => { const w = W[k].into, e = ends(f, mi, I.from[0], w); if (!w) return [null, e]; const o = {}; I.from.filter(g => !w.groups || w.groups.includes(g)).forEach(g => { o[g] = cut(f, mi, w, g); }); return [o, e]; };
  }
  const by = build(lanes), left = args.includes('--words') ? null : '{\n' + Object.keys(LEFT_OUT).sort().map(g => JSON.stringify(g) + ':' + JSON.stringify(LEFT_OUT[g])).join(',\n') + '\n}\n', text = JSON.stringify(by) + '\n', src = fs.readFileSync(PAGE, 'utf8'), a = src.indexOf('<!--lanes-->'), z = src.indexOf('<!--/lanes-->'); if (a < 0 || z < a) throw new Error('index.html has no place for the lanes');
  const page = src.slice(0, a) + '<!--lanes-->' + opening() + src.slice(z);
  if (check) { if (text !== fs.readFileSync(OUT, 'utf8') || page !== src || left && left !== fs.readFileSync(LEFT, 'utf8')) throw new Error('front-guide.json, front-guide-left-out.json or index.html is not what the source and the words give'); return console.log('matches'); }
  fs.writeFileSync(OUT, text); fs.writeFileSync(PAGE, page); if (left) fs.writeFileSync(LEFT, left); console.log(H.ORDER.length - 1 + ' sections, ' + text.length + ' bytes, ' + require('zlib').gzipSync(text).length + ' gzipped');
}
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
module.exports = { busy };
