// Makes assets/us-states.json, the state outlines the lane map draws, from the npm package us-atlas.
// The outlines are US Census Bureau shapes (public domain), already projected for a 975 by 610 picture.
//   mkdir /tmp/atlas && cd /tmp/atlas && npm init -y && npm i --ignore-scripts us-atlas@3 topojson-client@3 topojson-simplify@3
//   NODE_PATH=/tmp/atlas/node_modules node tools/make-us-states.js
'use strict';
const fs = require('fs'), path = require('path');
const topo = require('topojson-client'), simple = require('topojson-simplify');
const STATES = require('./us-state-codes.js');
let us = JSON.parse(fs.readFileSync(require.resolve('us-atlas/states-albers-10m.json')));
us = simple.simplify(simple.presimplify(us), 1.1);
const area = r => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const mid = r => { let a = 0, x = 0, y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }); return [x / a / 3, y / a / 3]; };
// a mark in the middle of these lands in water or a panhandle, so it is moved by hand onto the land
const MOVE = { MI: [22, 28], FL: [22, 4], LA: [-14, -2], HI: [14, 12], ID: [0, 24], MD: [2, -6], AK: [0, -6] };
const out = {};
for (const f of topo.feature(us, us.objects.states).features) {
  const s = STATES[f.id]; if (!s) continue; // territories are not in the freight table
  let rings = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
  rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const c = mid(rings[0]).map((n, i) => Math.round(n + ((MOVE[s[0]] || [])[i] || 0)));
  const d = rings.filter((r, i) => !i || Math.abs(area(r)) > 6).map(r => {
    let x = 0, y = 0, t = '';
    r.slice(0, -1).forEach((p, i) => { const nx = Math.round(p[0]), ny = Math.round(p[1]); if (!i) t = 'M' + nx + ' ' + ny; else if (nx !== x || ny !== y) t += 'l' + (nx - x) + ' ' + (ny - y); x = nx; y = ny; });
    return t + 'z';
  }).join('');
  out[s[0]] = [s[1], c[0], c[1], d];
}
const codes = Object.keys(out).sort();
if (codes.length !== 51) throw new Error('expected 50 states and DC, got ' + codes.length);
const file = path.join(__dirname, '..', 'assets', 'us-states.json');
fs.writeFileSync(file, '{\n' + codes.map(k => JSON.stringify(k) + ':' + JSON.stringify(out[k])).join(',\n') + '\n}\n');
console.log('wrote', file, fs.statSync(file).size, 'bytes');
