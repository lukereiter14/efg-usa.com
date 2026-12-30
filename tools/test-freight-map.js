// node tools/test-freight-map.js            re-adds every total of assets/freight/ from the lanes in it, and checks words, places and sizes
// node tools/test-freight-map.js <folder>   the same, and adds the source file up again a second way: whole file, one plain loop, no shared code
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), zlib = require('zlib'), { spawn } = require('child_process'), rl = require('readline');
const root = path.join(__dirname, '..'), D = path.join(root, 'assets', 'freight'), read = n => JSON.parse(fs.readFileSync(path.join(D, n + '.json'))), E = require('../assets/freight-data.js'), W = require('./freight-map-groups.js'), AREAS = require('./freight-areas.json'), SOURCES = require('./freight-sources.json');
let n = 0; const ok = (c, m) => { n++; assert(c, m); }, near = (a, b, by, m) => ok(Math.abs(a - b) <= by, m + ': ' + a + ' and ' + b), add = a => a.reduce((x, y) => x + y, 0);
const F = read('first'), B = read('border'), G = F.groups.map(g => g.id), core = F.groups.filter(g => g.core).map(g => g.id), size = f => zlib.gzipSync(fs.readFileSync(path.join(D, f))).length;

// words and places
ok(JSON.stringify(F.industries) === JSON.stringify(W.INDUSTRIES) && JSON.stringify(F.groups.map(g => g.holds)) === JSON.stringify(W.GROUPS.map(g => g.holds)), 'words are the ones in freight-map-groups.js');
const pages = fs.readdirSync(root).filter(f => /-freight\.html$/.test(f) && !/^(flatbed|step-deck|conestoga|rgn|hotshot|double-drop|stretch|for-your|project)-/.test(f)).sort();
ok(JSON.stringify(F.industries.map(i => i.page).sort()) === JSON.stringify(pages), 'every industry page has its place: ' + pages.filter(p => !F.industries.some(i => i.page === p)));
F.industries.forEach(i => ok(i.from.length && i.from.every(g => G.includes(g)) && i.part && i.trailers.length, i.name));
ok(new Set(F.industries.flatMap(i => i.from)).size === G.length, 'every group has an industry');
// the first view on Home: groups the industries use, each once, and none of the four that are mostly something else and heavier than all the rest put side by side
const open = F.open.groups; ok(JSON.stringify(F.open) === JSON.stringify(W.OPEN) && new Set(open).size === open.length && open.every(g => F.industries.some(i => i.from.includes(g))) && !['concrete', 'nursery', 'poles', 'plastics', 'vehicles', 'electrical', 'buildings'].some(g => open.includes(g)), 'the first view counts each of its groups once');
ok(/each counted once/.test(F.open.holds) && ['ready-mix', 'computers', 'cars', 'saw logs', 'farm produce', 'closed trailers'].every(w => F.open.holds.includes(w)), 'and says what is left out and why');
ok(F.states.length === 51 && F.areas.length === AREAS.length && new Set(AREAS.flatMap(a => a.zones)).size === 134 && AREAS.reduce((s, a) => s + a.zones.length, 0) === 134, 'every zone is in one area');
ok(!/broker|partner|\u2014/i.test(fs.readFileSync(path.join(D, 'first.json'), 'utf8')), 'words we do not use');
AREAS.filter(a => a.kind === 'rest').forEach(a => ok(/^Remainder of /.test(a.name), a.name));
const shapes = read('shapes').areas; ok(AREAS.every(a => a.kind === 'state' ? !shapes[a.id] : /^M[-\d Mlz]+z$/.test(shapes[a.id])), 'outlines');

// the totals, added up again from the lanes. Each printed figure is rounded to a tenth, so a sum of k figures may be off by k twentieths
['all', 'open'].concat(G).forEach(id => {
  const g = read('group-' + id), of = id === 'all' ? core : id === 'open' ? open : [id];
  if (id === 'all') near(add(core.map(c => F.totals[c])), F.totals.all, .3, 'the core groups make up all');
  if (id === 'open') near(add(open.map(c => F.totals[c])), F.totals.open, .3, 'its groups make up the first view');
  ok(g.total === F.totals[id], id + ' total');
  (id === 'open' ? [['states', 100], ['areas', 40]] : [['states', .5], ['areas', 1]]).forEach(([layer, min]) => {
    const L = E.all(g, layer), P = F.sums[layer], N = F[layer].length;
    near(add(L.map(l => l.tons)) + g[layer].small.tons + g[layer].stays, g.total, L.length * .05 + .2, id + ' ' + layer + ' lanes, small lanes and what stays');
    near(add(of.flatMap(c => P.leaves[c])) + add(of.flatMap(c => P.stays[c])), g.total, N * of.length * .1, id + ' ' + layer + ' leaves and stays');
    near(add(of.flatMap(c => P.leaves[c])), add(of.flatMap(c => P.arrives[c])), N * of.length * .1, id + ' ' + layer + ' what leaves arrives');
    ok(L.every(l => l.from !== l.to && l.tons >= min - .05 && l.from < N && l.to < N && (l.miles === null || l.miles > 0)), id + ' ' + layer + ' lanes');
    // the lists of the first view are the top of the full list
    const T = F.lanes[id][layer]; ok(T.length >= 20 && T.every((r, i) => r[2] === L[i].tons && (!i || r[2] <= T[i - 1][2])), id + ' ' + layer + ' order');
    const by = new Map(L.map(l => [l.from + '>' + l.to, l])); T.forEach(r => { const l = by.get(r[0] + '>' + r[1]); ok(l && l.tons === r[2] && l.miles === r[3], 'same lane, same figure'); if (r[4]) near(add(r[4]), r[2], .3, 'parts of a lane'); });
  });
  ['metros', 'long'].forEach(k => ok(F.lanes[id][k].every(r => F.areas[r[0]][3] === 'metro' && F.areas[r[1]][3] === 'metro'), id + ' ' + k));
});
['all', 'open'].concat(G).forEach(id => { const J = F.jumps[id], L = F.lanes[id], has = (rows, j) => rows.some(r => r[0] === j[0] && r[1] === j[1]); J.states.forEach(j => ok(has(L.states, j), 'a marked lane is in the list')); J.areas.forEach(j => ok(has(L.areas.concat(L.metros, L.long), j), 'a marked lane is in the list')); });
// a place's marks are the marks of the first file, both ways, and lanes of redrawn areas carry no miles and no mark
const redrawn = F.notCompared.map(i => F.areas[i][0]).sort(); ok(redrawn.join() === 'allentown,des-moines,rest-ia,rest-oh,toledo', 'areas that cannot be compared: ' + redrawn);
const gone = i => F.notCompared.includes(i), miss = (l, m) => { if (gone(l.from) || gone(l.to)) ok(l.miles === null, m + ' has no miles'); };
['all'].concat(G).forEach(id => { E.all(read('group-' + id), 'areas').forEach(l => miss(l, id)); ok(F.jumps[id].areas.every(j => !gone(j[0]) && !gone(j[1])), id + ' marks');
  ['states', 'areas', 'metros', 'long'].forEach(list => { const layer = list === 'states' ? 'states' : 'areas', pid = i => F[layer][i][0].toLowerCase(); E.lanes(F, id, list).slice(0, 5).forEach(l => [['to', l.from, l.to], ['from', l.to, l.from]].forEach(([w, a, b]) => { const r = E.of(read('place-' + pid(a)), w, id, F).find(x => x.place === b); if (r) ok(r.jump === l.jump && (layer === 'states' || (r.jump === null) === (gone(a) || gone(b))), id + ' ' + l.name + ' carries the same mark in the place file'); })); }); });
F.areas.forEach((a, i) => { const p = read('place-' + a[0]); ['to', 'from'].forEach(w => { p[w].forEach(r => miss({ from: i, to: r[0], miles: r[1] }, a[0])); const has = new Set(p[w].map(r => r[0])); Object.values(p.jumps[w]).forEach(m => ok(m.every(x => has.has(x) && !gone(x)) && !gone(i), a[0] + ' marks are on its own lanes')); E.of(p, w, 'steel', F).concat(E.of(p, w, 'all', F)).forEach(l => ok(l.tons >= .5 && (l.tons < 1) === (E.tons(l.tons) === 'under 1,000 tons'), a[0] + ' small lanes are worded')); }); });
// a lane of the first view is the same lane in each of its groups, added up. A group leaves out its smallest lanes, so a little may be missing
{ const T = {}; open.forEach(g => E.all(read('group-' + g), 'areas').forEach(l => { const k = l.from + '>' + l.to; T[k] = (T[k] || 0) + l.tons; })); E.all(read('group-open'), 'areas').forEach(l => { const v = T[l.from + '>' + l.to]; ok(l.tons >= v - .3 && l.tons <= v + open.length + .3, 'a lane of the first view: ' + l.tons + ' and ' + v); }); }
// titles: every figure has one, and none is narrower than its code
['all', 'open'].concat(G).forEach(id => { const w = E.what(F, id); ok(w && w.name && w.label && w.holds, id + ' has a title'); }); ok(JSON.stringify(F.all) === JSON.stringify(W.ALL) && /ready-mix/.test(F.all.holds) && /not a figure for open deck/.test(F.all.holds), 'all says what it counts'); ok(JSON.stringify(F.groups.map(g => [g.name, g.label])) === JSON.stringify(W.GROUPS.map(g => [g.name, g.label])), 'titles are the ones in freight-map-groups.js');
const at = s => F.states.findIndex(x => x[0] === s); ok(F.jumps.machinery.states.some(j => j[0] === at('WV') && j[1] === at('KY')), 'West Virginia to Kentucky machinery is marked'); ok(!F.jumps.steel.states.some(j => j[0] === at('IN') && j[1] === at('IL')), 'Indiana to Illinois steel is not');
// every place file against the first file and the group files
const all = { states: {}, areas: {} }; G.forEach(id => { const g = read('group-' + id); ['states', 'areas'].forEach(y => { all[y][id] = new Map(E.all(g, y).map(l => [l.from + '>' + l.to, l.tons])); }); });
[['states', F.states.map(s => s[0])], ['areas', F.areas.map(a => a[0])]].forEach(([layer, ids]) => ids.forEach((id, i) => {
  const p = read('place-' + id.toLowerCase()); ok(p.layer === layer && JSON.stringify(p.groups) === JSON.stringify(G), id);
  G.forEach((g, k) => { ['leaves', 'arrives', 'stays'].forEach(w => near(p[w][k], F.sums[layer][w][g][i], .11, id + ' ' + g + ' ' + w));
    ['to', 'from'].forEach(w => { p[w].forEach(r => { const v = all[layer][g].get(w === 'to' ? i + '>' + r[0] : r[0] + '>' + i); if (v !== undefined) near(v, r[k + 2], .001, id + ' ' + g + ' lane'); else ok(r[k + 2] <= 1, id + ' small lane'); }); ok(add(p[w].map(r => r[k + 2])) <= p[w === 'to' ? 'leaves' : 'arrives'][k] + p[w].length * .05 + .1, id + ' lanes fit in the total'); }); });
}));
// Canada, Mexico and the ports
['canada', 'mexico'].forEach(c => ['in', 'out'].forEach(w => { const x = B[c][w]; G.forEach((g, k) => { ['sides', 'states'].forEach(t => near(add(x[t].map(r => r[k + 1])), x.total[k], x[t].length * .05 + 1.5, c + ' ' + w + ' ' + t)); }); const ends = c === 'canada' ? /^(WA|ID|MT|ND|MN|MI|NY|VT|NH|ME|AK|OH|PA|WI)$/ : /^(CA|AZ|NM|TX)$/; ok(x.sides.every(r => ends.test(AREAS.find(a => a.id === r[0]).st)), c + ' crosses on its own border: ' + x.sides.map(r => r[0])); }));
// miles hold against a straight line between the two dots
const rad = Math.PI / 180, line = (a, b) => 7917.6 * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2));
const metro = i => AREAS[i].kind === 'metro'; let far = 0; E.all(read('group-all'), 'areas').forEach(l => { if (l.miles && metro(l.from) && metro(l.to)) { const s = line(AREAS[l.from], AREAS[l.to]); if (s > 250) { far++; ok(l.miles > s * .85 && l.miles < s * 1.9, AREAS[l.from].id + ' to ' + AREAS[l.to].id + ': ' + l.miles + ' by road, ' + Math.round(s) + ' straight'); } } }); ok(far > 1000, 'miles checked');
['.4', '.5', '.6', '.9', '.99'].forEach(k => ok(E.tons(+k) === 'under 1,000 tons', k + ' thousand tons reads under 1,000 tons')); ok(E.tons(0) === 'none, or less than 50 tons' && E.tons(.1) === 'under 1,000 tons', 'a zero does not read as a small amount'); ok(!/every kind/.test(JSON.stringify([F.groups, F.all])), 'no title claims every kind'); ok(E.tons(1) === '1,000 tons' && E.tons(7) === '7,000 tons' && E.tons(1300) === '1.3 million tons' && E.band(99) === 'Under 100 miles' && E.band(250) === '250 to 499 miles' && E.band(null) === '' && E.miles(308) === 'about 310 miles by road on average', 'words for figures');
ok(size('first.json') < 60000, 'the first file is ' + size('first.json') + ' bytes gzipped'); fs.readdirSync(D).forEach(f => ok(size(f) < 70000 && (!f.startsWith('place-') || size(f) < 4000), f + ' is ' + size(f)));

(async () => {
  const dir = process.argv[2]; if (dir) {
    const p = spawn('unzip', ['-p', path.join(dir, SOURCES.flows.file), '*.csv']), code = {}, st = {}, pit = {}; F.groups.forEach(g => g.codes.forEach(c => { code[c] = g.id; })); let first = true, lar = 0;
    for await (const s of rl.createInterface({ input: p.stdout })) { if (first) { first = false; continue; } const [fo, o, d, , im, m, , c, , t] = s.split(','); if (m !== '1' || !code[c]) continue; st[code[c]] = (st[code[c]] || 0) + +t; if (o === '422' && (d === '421' || d === '342' || d === '101')) pit[code[c]] = (pit[code[c]] || 0) + +t; if (fo === '802' && im === '1' && o === '487' && c === '34') lar += +t; }
    G.forEach(g => near(st[g], F.totals[g], .06, g + ' in the source file'));
    const row = read('place-pittsburgh').to.find(r => F.areas[r[0]][0] === 'philadelphia'); G.forEach((g, k) => near(pit[g] || 0, row[k + 2], .06, 'Pittsburgh to Philadelphia, ' + g));
    near(lar, B.mexico.in.sides.find(r => r[0] === 'laredo')[G.indexOf('machinery') + 1], .06, 'machinery from Mexico through Laredo');
  }
  console.log(n + ' checks passed' + (dir ? ', with the source file added up again' : ''));
})().catch(e => { console.error(e.message); process.exit(1); });
