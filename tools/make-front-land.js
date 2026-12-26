// Makes assets/front-land.json, the land the map on Home is drawn on: states, state lines, coast, Canada, Mexico, lakes.
// States: US Census Bureau shapes from the npm package us-atlas. The rest: Natural Earth. Both are public domain.
// The picture is the 975 by 610 one of assets/us-states.json, at ten times its size and whole numbers, so every dot in assets/freight still fits.
//   mkdir /tmp/atlas && cd /tmp/atlas && npm init -y && npm i --ignore-scripts us-atlas@3 topojson-client@3 topojson-simplify@3 topojson-server@3 d3-geo@3
//   in the same folder, from github.com/nvkelso/natural-earth-vector, geojson/: ne_10m_admin_0_countries, ne_50m_admin_1_states_provinces_lines, ne_10m_lakes (saved as .json)
//   NODE_PATH=/tmp/atlas/node_modules node tools/make-front-land.js /tmp/atlas
'use strict';
const fs = require('fs'), path = require('path'), dir = process.argv[2];
const topo = require('topojson-client'), simple = require('topojson-simplify'), server = require('topojson-server'), geo = require('d3-geo'), STATES = require('./us-state-codes.js');
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f + '.json')));
const BOX = [[-200, -330], [1330, 960]], K = 10;                      // how far past the country the widest screen can see
const area = r => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const line = (r, shut) => { let x, y, t = ''; (shut ? r.slice(0, -1) : r).forEach((p, i) => { const a = Math.round(p[0] * K), b = Math.round(p[1] * K); if (!i) t = 'M' + a + ' ' + b + 'l'; else if (a !== x || b !== y) t += (/l$/.test(t) || a - x < 0 ? '' : ' ') + (a - x) + (b - y < 0 ? '' : ' ') + (b - y); x = a; y = b; }); return /l$/.test(t) ? '' : t + (shut ? 'z' : ''); };
const rings = g => !g ? [] : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
const fill = (g, least) => rings(g).filter(r => Math.abs(area(r)) > least).map(r => line(r, true)).join('');
const draw = g => (g.type === 'LineString' ? [g.coordinates] : g.coordinates).map(r => line(r)).join('');

// the states, thinned together so that two neighbours still share one line
let us = JSON.parse(fs.readFileSync(require.resolve('us-atlas/states-albers-10m.json')));
us = simple.simplify(simple.presimplify(us), .22);
const low = us.objects.states.geometries.filter(g => STATES[g.id] && !/^(AK|HI)$/.test(STATES[g.id][0])), all = { type: 'GeometryCollection', geometries: low };
const at = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/us-states.json'))), states = {};
low.forEach(g => { const c = STATES[g.id][0]; const shape = topo.feature(us, g).geometry, main = rings(shape).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0], x = main.map(p => p[0]), y = main.map(p => p[1]); states[c] = [at[c][0], at[c][1], at[c][2], Math.round(Math.max(...x) - Math.min(...x)), Math.round(Math.max(...y) - Math.min(...y)), fill(shape, .8)]; });
const lines = draw(topo.mesh(us, all, (a, b) => a !== b)), coast = draw({ type: 'MultiLineString', coordinates: topo.mesh(us, all, (a, b) => a === b).coordinates.filter(r => { const q = r[r.length - 1], shut = r[0][0] === q[0] && r[0][1] === q[1]; return !shut || Math.abs(area(r)) > .8; }) });

// the neighbours, in the same projection. The United States is among them, so no gap shows where two sources meet at the border
const flat = geo.geoAlbers().scale(1300).translate([487.5, 305]).clipExtent(BOX);
const project = g => { const out = []; let ring; const s = { polygonStart() {}, polygonEnd() {}, lineStart() { ring = []; }, lineEnd() { out.push(ring); }, point(x, y) { ring.push([x, y]); }, sphere() {} }; geo.geoStream(g, flat.stream(s)); return out; };
const thin = (feats, least, shut) => { const c = { type: 'FeatureCollection', features: feats.map(f => { const r = project(f).filter(r => r.length > 1); return { type: 'Feature', geometry: shut ? { type: 'MultiPolygon', coordinates: r.map(q => { const a = q[0], z = q[q.length - 1]; return [a[0] === z[0] && a[1] === z[1] ? q : q.concat([a])]; }) } : { type: 'MultiLineString', coordinates: r } }; }).filter(f => f.geometry.coordinates.length) }; let t = server.topology({ a: c }, 1e6); t = simple.simplify(simple.presimplify(t), least); return topo.feature(t, t.objects.a).features.map(f => f.geometry); };
const near = read('ne_10m_admin_0_countries').features.filter(f => /^(CAN|MEX|USA|CUB|BHS|GTM|BLZ|SPM)$/.test(f.properties.ADM0_A3));
const land = thin(near, .9, true).map(g => fill(g, 9)).join('');
const prov = thin(read('ne_50m_admin_1_states_provinces_lines').features.filter(f => f.properties.ADM0_A3 === 'CAN'), .7, false).map(draw).join('');
const L = read('ne_10m_lakes').features.filter(f => f.geometry && f.properties.scalerank <= 4), great = /^Lake (Superior|Michigan|Huron|Erie|Ontario)$/, name = f => f.properties.name || '';
const isIn = f => { const p = flat(geo.geoCentroid(f)); return p && p[0] > 0 && p[0] < 970 && p[1] > 0 && p[1] < 610; };
const lakes = thin(L.filter(f => !/^(Great Salt|Lake Okeechobee)/.test(name(f)) ), .5, true).map(g => fill(g, 6)).join('');
const inland = thin(L.filter(f => isIn(f) && /^(Great Salt Lake|Lake Okeechobee|Lake Champlain|Lake Sakakawea|Lake Oahe|Fort Peck Lake|Lake of the Woods|Lower Red Lake|Upper Red Lake|Lake Powell|Lake Mead|Lake Winnebago|Lake Pontchartrain|Salton Sea|Flathead Lake|Yellowstone Lake|Lake Tahoe|Pyramid Lake)$/.test(name(f))), .3, true).map(g => fill(g, 2)).join('');
const out = { about: 'States: US Census Bureau (us-atlas). Neighbours and lakes: Natural Earth. Ten times the 975 by 610 picture. Made by tools/make-front-land.js', states, lines, coast, land, prov, lakes, inland };
if (Object.keys(states).length !== 49) throw new Error('expected 48 states and DC');
const file = path.join(__dirname, '..', 'assets', 'front-land.json'); fs.writeFileSync(file, JSON.stringify(out) + '\n');
console.log(Object.keys(out).map(k => k + ' ' + JSON.stringify(out[k]).length).join(', '), '| gzip', require('zlib').gzipSync(fs.readFileSync(file)).length);
