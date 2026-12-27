// What trucking charges, as a shape with no figure in it. tools/get-market-data.mjs runs this before anything is written, so the index itself is never kept in this repository, which is public.
// For each of the last ten years of months: the three month average against the same months a year before. Within half a percent of level is 0. The rest are put in order of size, whichever way they went,
// and the order is cut into twelve equal groups: 1 for the smallest twelfth, 12 for the largest. Above the year before is plus, below is minus.
// Only the order is left. A series that moved three times as much gives the same steps, so no percent can be worked back from them (tools/test-insights.js proves it).
'use strict';
const NEAR = 0.5, STEPS = 12, KEEP = 120;
function shape(v) {
  const y = v.map((x, i) => i > 11 ? (x / v[i - 12] - 1) * 100 : null), t = []; for (let i = 14; i < y.length; i++) t.push((y[i] + y[i - 1] + y[i - 2]) / 3);
  const w = t.slice(-KEEP), size = w.map(Math.abs).filter(x => x >= NEAR).sort((a, b) => a - b);
  return w.map(x => Math.abs(x) < NEAR ? 0 : Math.sign(x) * (1 + Math.floor(size.indexOf(Math.abs(x)) / size.length * STEPS)));
}
module.exports = { shape, STEPS };
