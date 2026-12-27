// Makes assets/freight/tap-<group>.json: what the map on Home says when somebody taps a state, one small file for each federal group and one for all open deck freight.
//   node tools/make-front-states.js <folder>           the folder with the source files of tools/make-freight-map.js (see there)
//   node tools/make-front-states.js <folder> --check   exits 1 if the files on the site differ
// {id, year, of: {OH: [leaves, arrives, stays, [to, tons, miles, ...], [from, tons, miles, ...], doubt]}}. Tons are thousands by truck, a state is its row in first.json.
// leaves, arrives and stays are the official totals, every lane in them. The lanes are the five busiest each way with the other end in the lower 48, by the rules every named lane on Home follows:
// 1,000 tons or more, not over four times the older edition's figure, and not one the older edition had nothing for. The marks for all open deck freight are worked out on its five groups added together.
// doubt is there only where lanes left out by the last two of those rules are bigger than a lane the panel shows (or none is listed). It counts them: [leaves, arrives] where the panel shows three each way, then the same where it shows five. The panel then says that a busy state is left out.
'use strict';
const fs = require('fs'), path = require('path'), M = require('./make-freight-map.js');
const OUT = path.join(__dirname, '..', 'assets', 'freight'), first = JSON.parse(fs.readFileSync(path.join(OUT, 'first.json'), 'utf8')), S = first.states.map(s => s[0]), n = S.length, TOP = 5, SHOWN = [3, 5], off = i => /^(AK|HI)$/.test(S[i]), t1 = v => Math.round(v * 10) / 10;
function make(f, mi, id) {
  const at = (id === 'open' ? first.open.groups : [id]).map(g => M.G.indexOf(g)), sum = r => at.reduce((s, g) => s + r[g], 0), of = {};
  S.forEach((c, i) => {
    if (off(i)) return; let leaves = 0, arrives = 0; const doubt = [0, 0, 0, 0]; const way = out => {
      const L = [], lost = []; for (let j = 0; j < n; j++) {
        if (j === i) continue; const o = out ? i : j, d = out ? j : i, v = sum(f.S[o * n + d]), t = t1(v), was = mi.was.states(o, d), far = mi.states(o, d); if (out) leaves += v; else arrives += v;
        if (off(j) || t < 1) continue; if (!was || !(sum(was) > 0) || Math.max(v, t) > 4 * sum(was)) { lost.push(t); continue; } if (far) L.push([j, t, far]);
      }
      L.sort((a, b) => b[1] - a[1] || a[0] - b[0]); SHOWN.forEach((k, w) => { const least = L.length ? L[Math.min(k, L.length) - 1][1] : 0; doubt[w * 2 + (out ? 0 : 1)] = lost.filter(t => t > least).length; }); return L.slice(0, TOP).flat();
    }, to = way(true), from = way(false);
    of[c] = [t1(leaves), t1(arrives), t1(sum(f.S[i * n + i])), to, from].concat(doubt.some(x => x) ? [doubt] : []);
  });
  return JSON.stringify({ id, year: M.YEAR, of }) + '\n';
}
async function main(args) {
  const dir = args.find(a => !a.startsWith('--')), check = args.includes('--check'); if (!dir) throw new Error('say which folder holds the source files');
  const f = await M.flows(await M.source(dir, 'flows')), mi = await M.miles(await M.source(dir, 'miles')); let size = 0;
  ['open'].concat(M.G).forEach(id => { const p = path.join(OUT, 'tap-' + id + '.json'), t = make(f, mi, id); size += t.length; if (!check) fs.writeFileSync(p, t); else if (t !== fs.readFileSync(p, 'utf8')) throw new Error(path.basename(p) + ' is not what the source gives'); });
  console.log(check ? 'matches' : M.G.length + 1 + ' files, ' + size + ' bytes');
}
main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
