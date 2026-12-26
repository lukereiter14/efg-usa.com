// Makes tools/freight-areas.json (every area of the freight map: its zones, name, state and dot) and assets/freight/shapes.json (their outlines).
// Source: the FAF6 zone outlines, https://faf.ornl.gov/faf6/data/FAF6.zip (2022 Commodity Flow Survey geography, US Census Bureau). Listed on https://www.bts.gov/faf. Only needed again if the zones change.
//   mkdir /tmp/atlas && cd /tmp/atlas && npm init -y && npm i --ignore-scripts d3-geo@3 mapshaper@0.6
//   mkdir /tmp/zones && unzip FAF6.zip -d /tmp/zones
//   NODE_PATH=/tmp/atlas/node_modules node tools/make-freight-areas.js FAF6.zip /tmp/zones
// The picture is the one assets/us-states.json uses: 975 by 610, Albers, Alaska and Hawaii in insets. The two files lie on each other.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { geoAlbersUsa } = require('d3-geo'), mapshaper = require('mapshaper');
const { METROS } = require('./freight-map-groups.js'), FIPS = require('./us-state-codes.js'), SOURCES = require('./freight-sources.json');
const root = path.join(__dirname, '..'), US = JSON.parse(fs.readFileSync(path.join(root, 'assets/us-states.json')));
const proj = geoAlbersUsa().scale(1300).translate([487.5, 305]), r1 = n => Math.round(n * 10) / 10;
const area = r => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (rings, x, y) => { let on = false; rings.forEach(r => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) on = !on; })); return on; };
const gap = (rings, x, y) => { let m = 1e9; rings.forEach(r => r.forEach((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(p[0] + t * dx - x, p[1] + t * dy - y)); })); return m; };
// the roomiest spot of a shape: the point farthest from any edge, so the dot is always on its own ground
function roomiest(polys) {
  const P = polys.slice().sort((a, b) => Math.abs(area(b[0])) - Math.abs(area(a[0])))[0], xs = P[0].map(p => p[0]), ys = P[0].map(p => p[1]); let best = [0, 0, -1];
  const scan = (x0, x1, y0, y1) => { for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = x0 + (x1 - x0) * i / 40, y = y0 + (y1 - y0) * j / 40; if (inside(P, x, y)) { const g = gap(P, x, y); if (g > best[2]) best = [x, y, g]; } } };
  scan(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)); const s = 3, [bx, by] = best; scan(bx - s, bx + s, by - s, by + s); return best;
}
(async () => {
  const [zip, dir] = process.argv.slice(2), sum = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
  if (sum !== SOURCES.zones.sha256) throw new Error('the zone file is not the one this was made from: ' + sum);
  const got = await mapshaper.applyCommands('-i ' + path.join(dir, 'FAF6.shp') + ' -simplify 1.2% keep-shapes -clean -o out.json format=geojson precision=0.0001', {});
  const features = JSON.parse(got['out.json']).features, zone = {}; features.forEach(f => { zone[f.properties.FAF6.trim()] = f; });
  const codes = Object.keys(zone).sort(); if (codes.length !== 134) throw new Error('expected 134 zones, got ' + codes.length);
  const used = {}, areas = [], st = z => FIPS[z.slice(0, 2)][0];
  for (const id in METROS) {
    const [name, zones, lat, lon] = METROS[id], z = zones.split(' '); z.forEach(c => { if (!zone[c] || used[c]) throw new Error('zone ' + c + ' of ' + id + ' is unknown or used twice'); used[c] = 1; });
    const said = zone[z[0]].properties.FAF6_SHORT.trim(); if (!said.startsWith(name)) throw new Error(id + ': the source calls it ' + said);
    const p = proj([lon, lat]); if (!z.some(c => shape(zone[c]).polys.some(q => inside(q, p[0], p[1])))) throw new Error(id + ': the dot is outside its own zones');
    areas.push({ id, name, st: z.map(st).join('-'), kind: 'metro', zones: z, official: zone[z[0]].properties.FAF6_NAME.trim().replace(/\s+/g, ' ').replace(/ \(\w\w Part\)$/, ''), x: r1(p[0]), y: r1(p[1]), lat, lon });
  }
  // the rest: "Remainder of" a state, or a whole state the source does not split
  codes.filter(c => !used[c]).forEach(c => {
    const s = st(c), full = zone[c].properties.FAF6_NAME.trim(), rest = /^Remainder of/.test(full), S = US[s];
    if (!rest && full !== S[0]) throw new Error('zone ' + c + ' is ' + full + ', not a whole state');
    const polys = shape(zone[c]).polys, m = rest ? roomiest(polys) : [S[1], S[2]], ll = proj.invert([m[0], m[1]]);
    areas.push({ id: (rest ? 'rest-' : 'all-') + s.toLowerCase(), name: full, st: s, kind: rest ? 'rest' : 'state', zones: [c], official: full, x: r1(m[0]), y: r1(m[1]), lat: Math.round(ll[1] * 100) / 100, lon: Math.round(ll[0] * 100) / 100 });
  });
  areas.sort((a, b) => a.id < b.id ? -1 : 1);
  function shape(f) {
    const src = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return { polys: src.map(p => p.map(r => r.map(q => proj(q)).filter(Boolean)).filter(r => r.length > 3)).filter(p => p.length) };
  }
  const out = {};
  areas.filter(a => a.kind !== 'state').forEach(a => {
    out[a.id] = a.zones.map(z => shape(zone[z]).polys.filter((p, i, all) => all.length === 1 || Math.abs(area(p[0])) > 2).map(p => p.map(r => {
      let x = 0, y = 0, t = ''; r.slice(0, -1).forEach((q, i) => { const nx = Math.round(q[0] * 10), ny = Math.round(q[1] * 10); if (!i) t = 'M' + nx + ' ' + ny + 'l'; else if (nx !== x || ny !== y) t += (nx - x) + ' ' + (ny - y) + ' '; x = nx; y = ny; }); return t.trim() + 'z';
    }).join('')).join('')).join('');
  });
  fs.writeFileSync(path.join(__dirname, 'freight-areas.json'), '[\n' + areas.map(a => JSON.stringify(a)).join(',\n') + '\n]\n');
  fs.writeFileSync(path.join(root, 'assets/freight/shapes.json'), '{"scale":10,"areas":{\n' + Object.keys(out).map(k => JSON.stringify(k) + ':' + JSON.stringify(out[k])).join(',\n') + '\n}}\n');
  console.log(areas.length + ' areas, ' + areas.filter(a => a.kind === 'metro').length + ' metro areas');
})().catch(e => { console.error(e.message); process.exit(1); });
