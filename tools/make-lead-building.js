// Writes the finished site plan and the map into building-materials-freight.html, between <!--d:name--> and <!--/d-->. The page itself needs no script: nothing in the drawing moves.
// Run after a change to a shape or a lane:  node tools/make-lead-building.js        node tools/make-lead-building.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r3 = n => Math.round(n * 100) / 100;
// the map: the lanes and the four states Home already uses for this page, so the two agree
const map = () => {
  const U = read('assets/us-states.json'), G = read('assets/front-guide.json')['building-materials'], F = read('assets/freight/first.json'), lanes = G.lanes.concrete.states, into = new Set(G.into.st), code = i => F.states[i][0];
  for (const [a, b] of lanes) if (F.jumps.concrete.states.some(j => j[0] === a && j[1] === b)) throw Error('a marked lane: ' + code(a) + ' ' + code(b));
  // where a lane starts and ends inside its state, and where its name stands: x, y, side
  const AT = { VA: [806, 306, 846, 296, ''], NC: [800, 356, 868, 352, ''], SC: [776, 396, 822, 404, ''], GA: [732, 432, 774, 446, ''], AL: [676, 432, 676, 414, 'm'], FL: [790, 506, 762, 540, 'e'], OK: [478, 372, 478, 356, 'm'], TX: [456, 450, 470, 480, 'm'], CA: [92, 306, 78, 336, 'm'] };
  const bend = { 'VA-NC': 22, 'SC-NC': -20, 'OK-TX': 26, 'AL-FL': 22, 'GA-FL': -20, 'TX-CA': 60 };
  let s = '<svg viewBox="8 0 959 596" aria-hidden="true">'; const st = (k, c) => `<path class="${c}" d="${U[k][3]}"/>`, ks = Object.keys(U).filter(k => k !== 'AK' && k !== 'HI');
  s += ks.filter(k => !into.has(k)).map(k => st(k, 's0')).join('') + ks.filter(k => into.has(k)).map(k => st(k, 's1')).join('');
  lanes.forEach(([a, b], i) => { const A = AT[code(a)], B = AT[code(b)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), n = bend[code(a) + '-' + code(b)], q = [((A[0] + B[0]) / 2 - dy / l * n).toFixed(1), ((A[1] + B[1]) / 2 + dx / l * n).toFixed(1)]; s += `<path class="arc" d="M${A[0]} ${A[1]}Q${q[0]} ${q[1]} ${B[0]} ${B[1]}"/><circle class="en" cx="${A[0]}" cy="${A[1]}" r="5"/>`; });
  lanes.forEach(([, b], i) => { const B = AT[code(b)]; if (lanes.findIndex(l => l[1] === b) === i) s += `<rect class="hd1" x="${B[0] - 7}" y="${B[1] - 7}" width="14" height="14"/>`; });
  for (const k in AT) s += `<text class="nm1 ${AT[k][4]}" x="${AT[k][2]}" y="${AT[k][3] + 6}">${U[k][0]}</text>`.replace('nm1 "', 'nm1"');
  const list = lanes.map(([a, b, t]) => `<li>${F.states[a][1]} to ${F.states[b][1]}<span>${(t / 1000).toFixed(1)} million tons</span></li>`).join('');
  return { map: s + '</svg>', lanes: `<ul class="lns">${list}</ul>` };
};

/* ---- the site plan: one sample drop from above, in feet. A 48' flatbed at the curb, the forklift it brought, ten pallets: five down, one on the forks, four on the deck ---- */
var P = function (d, c, x) { return '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>'; }, C = function (x, y, r, c) { return '<circle class="' + c + '" cx="' + r3(x) + '" cy="' + r3(y) + '" r="' + r3(r) + '"/>'; };
var B = function (x, y, w, h, c, r) { return '<rect class="' + c + '" x="' + r3(x) + '" y="' + r3(y) + '" width="' + r3(w) + '" height="' + r3(h) + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; }, T = function (t, c) { return '<text class="' + c + '">' + t + '</text>'; }, G = function (id, s, x) { return '<g' + (id ? ' class="' + id + '"' : '') + (x || '') + '>' + s + '</g>'; };
var ty = function (x, y) { return B(x, y - 1.6, .9, 3.2, 'ty', .2); }, duals = function (y) { return [-4.5, -3.45, 2.55, 3.6].map(function (x) { return ty(x, y); }).join(''); };
function tractorTop() { // origin at the fifth wheel, nose at +22.1
  return B(-1.7, -4.8, 3.4, 21, 'de') + duals(-2.2) + duals(2.2) + ty(-4.5, 18.5) + ty(3.6, 18.5) + P('M-3.9 21.3Q-3.9 22.1 -3 22.1H3Q3.9 22.1 3.9 21.3L3.7 14H-3.7Z', 'bd') + P('M-2.1 21.7L-2.5 14.4M2.1 21.7L2.5 14.4', 'th') + B(-4.1, 5.9, 8.2, 8.5, 'bd', .4) + P('M-3.4 14.2H3.4L2.9 12.5H-2.9Z', 'gl') + P('M-4.1 10.3H4.1', 'th') + B(-2.5, 6.8, 5, 2.6, 'th', .2) + B(-5.2, 12.8, 1, .5, 'tk') + B(4.2, 12.8, 1, .5, 'tk') + C(-4.5, 5.3, .35, 'tk') + C(4.5, 5.3, .35, 'tk') + C(0, 0, 1.5, 'tk');
}
function deckTop() { // a plain 48' flatbed, origin at the kingpin: 3' ahead of it, 45' behind
  var s = duals(-37) + duals(-41.2) + B(-4.25, -45, 8.5, 48, 'de'), i, d = '', w = ''; for (i = -43; i < 2.5; i += 2) d += 'M-3.9 ' + i + 'H3.9'; for (i = -42; i < 2; i += 4) w += 'M-4.25 ' + i + 'H-3.9M3.9 ' + i + 'H4.25';
  return s + P(d, 'tf') + P('M-3.9 -45V3M3.9 -45V3', 'th') + P(w, 'h2') + B(-4.25, 2.5, 8.5, .5, 'bd') + P('M-3.6 -44.7H-2.4M2.4 -44.7H3.6', 'h1');
}
// the forklift: forks point to +x, origin in the middle of the front axle. 100" wide and 68" from axle to axle are the maker's; its length is drawn and never printed
function lift() {
  return G('fk', P('M1.3 -1.1L2.1 -.5M1.3 1.1L2.1 .5', 'h2 arm') + B(1.75, -1.75, .35, 3.5, 'bd') + B(2.05, -1.3, 3.9, .42, 'fo') + B(2.05, .88, 3.9, .42, 'fo'))
    + B(-1.25, -4.17, 2.5, 1.05, 'ty', .2) + B(-1.25, 3.12, 2.5, 1.05, 'ty', .2) + P('M-.6 -4.17V-3.12M0 -4.17V-3.12M.6 -4.17V-3.12M-.6 3.12V4.17M0 3.12V4.17M.6 3.12V4.17', 'th')
    + P('M.7 -3.05V-2.3H-3.9V2.3H.7V3.05H-4.6L-5.6 2.6H-6.5Q-7.2 2.6 -7.2 1.9V-1.9Q-7.2 -2.6 -6.5 -2.6H-5.6L-4.6 -3.05Z', 'bd') + B(-3.95, -3.05, 3.1, 2.6, 'bd', .15) + B(-3.95, .15, 3.1, 2.9, 'bd', .15)
    + B(-3.5, -2.5, 1.15, 1.5, 'gl', .3) + C(-1.6, -1.75, .42, 'h2') + P('M-3.95 -3.05L-.85 -.45M-3.95 -.45L-.85 -3.05', 'th') + P('M-3.4 .8H-1.4M-3.4 1.35H-1.4M-3.4 1.9H-1.4M-3.4 2.45H-1.4', 'th') + B(-6.7, -.48, 2.1, .96, 'ty', .2) + P('M-7.2 -1.9H-5.1M-7.2 1.9H-5.1', 'th')
    + B(.75, -1.75, .85, .5, 'gl') + B(.75, 1.25, .85, .5, 'gl') + P('M1.15 -1.25V1.25', 'h1');
}
var pallet = function (c) { return G(c, B(-2, -1.667, 4, 3.333, 'pb') + P('M-2 -.55H2M-2 .55H2M-.7 -1.66V-.55M.7 -.55V.55M-.7 .55V1.66', 'pi')); };

/* ---- the site. x runs from the far edge of the street toward the house, y down the street. The truck stands at the near curb, nose up ---- */
var R = 6.75, TX = 18, FW = -13.9, TAIL = FW + 45, NOSE = FW - 22.1, HUNG = TAIL - 2.5, MID = 7, SX = 28.6, EX = SX + 2 * R, SLAB = 47, REACH = 4.1; // 81" turn, sheet
// the street side of the deck first, then the row next to the curb, where the forklift stands; on the slab the far row first, and each row from the bottom up, so nothing swings over a pallet that is down
var DECK = [], DOWN = []; (function () { for (var i = 0; i < 10; i++) { var k = i % 5, late = i > 4; DECK.push([TX + (late ? 2.05 : -2.05), MID + (2 - k) * 3.5, !late]); DOWN.push([late ? 50 : 54.6, MID + (2 - k) * 4.1]); } })();
function site() {
  var j, d = ''; for (j = -15; j < 25; j += 10) d += 'M' + (SLAB + .6) + ' ' + j + 'H' + (SLAB + 39.4);
  return B(0, -400, 24, 800, 'sf') + P('M0 -400V400M-.6 -400V400', 'h2') + P('M24 -400V-15M24.6 -400V-14.4M24 29V400M24.6 28.4V400', 'h2') + P('M24 -15V29', 'ext') + '<path class="ds" stroke-dasharray="6 9" d="M12 -400V400"/>'
    + P('M24.6 -14.4Q26 -14 26 -12.6V-11H' + SLAB + 'M24.6 28.4Q26 28 26 26.6V25H' + SLAB, 'h2') + P('M36.5 -11V25', 'tf')
    + B(SLAB, -25, 40, 50, 'sl') + B(SLAB + .6, -24.4, 38.8, 48.8, 'th') + P(d + 'M' + (SLAB + 20) + ' -24.4V24.4', 'tf') + P('M' + (SLAB + 21) + ' -9.5h7v7h-7zM' + (SLAB + 21) + ' 9h9', 'th', ' stroke-dasharray="4 3"') + C(SLAB + 23, -7, .45, 'th') + C(SLAB + 26, -7, .3, 'th') + C(SLAB + 26, -4.6, .45, 'th');
}


/* the forklift's way from the deck to the slab. The front wheels cannot slide sideways: the front axle goes the way the forks point, or straight back from it, on a line or an 81" turn */
function drive(x, y, h, list) { // list: [feet, gear] or ['turn', gear], every turn a quarter and to the right
  var p = [[x, y, h, 0]], cuts = [0], s = 0, g0 = 0; list.forEach(function (c) {
    var turn = c[0] === 'turn', g = c[1], len = turn ? R * Math.PI / 2 : c[0], i, n = Math.max(1, Math.ceil(len / .4)); if (len < .001) return; if (g0 && g !== g0) cuts.push(s); g0 = g;
    var x0 = x, y0 = y, h0 = h, k = turn ? g * c[2] / R : 0;
    for (i = 1; i <= n; i++) { var q = len * i / n, H = h0 + (turn ? c[2] * q / R : 0); if (turn) { x = x0 + (Math.sin(H) - Math.sin(h0)) / k; y = y0 - (Math.cos(H) - Math.cos(h0)) / k; } else { x = x0 + g * q * Math.cos(h0); y = y0 + g * q * Math.sin(h0); } p.push([x, y, H, s + q]); } h = p[p.length - 1][2]; s += len; });
  cuts.push(s); return { p: p, len: s, cuts: cuts };
}
var PI = Math.PI, NOW = 5, STAND = 40.2; // the sixth pallet is on the forks; the front axle stands here, short of the slab
var a0 = DECK[NOW], b0 = DOWN[NOW], WAY = drive(23.95, a0[1], PI, [[SX - 23.95, -1], ['turn', -1, 1]]);
var line = WAY.p.filter(p => p[1] < a0[1] + 3).map(function (p, i) { return (i ? 'L' : 'M') + r3(p[0]) + ' ' + r3(p[1]); }).join('');
var put = (x, y, deg, s) => G('', s, ' transform="translate(' + r3(x) + ' ' + r3(y) + ')' + (deg ? ' rotate(' + deg + ')' : '') + '"');
// where it rides: hung on the back of the trailer, dashed because it is off at work
var ghost = P('M-1.95 -2.3H-3.9M-1.95 2.3H-3.9M-3.9 -3.05H-4.6L-5.6 -2.6H-6.5Q-7.2 -2.6 -7.2 -1.9V1.9Q-7.2 2.6 -6.5 2.6H-5.6L-4.6 3.05H-3.9M-3.9 -3.05V-2.3M-3.9 2.3V3.05', 'hid') + B(-3.7, -4.17, 1.2, 1.05, 'hid', .2) + B(-3.7, 3.12, 1.2, 1.05, 'hid', .2);
var END = HUNG + 7.2, SAW = 1.3; // the break line's teeth. cut: the feet where a drawing breaks the slab off
// one drawing at one size. up: the street runs up the sheet (phones); otherwise along the bottom. x0, y0: the feet that stand at the left and top edge
function plan(cls, w, h, o) {
  var s = o.s, f = o.f, X = o.up ? (x, y) => [(x - o.x) * s, (y - o.y) * s] : (x, y) => [(y - o.y) * s, h - (x - o.x) * s];
  var t = (x, y, say, c, dx, dy) => { var a = X(x, y); return '<text class="' + c + '" x="' + r3(a[0] + (dx || 0)) + '" y="' + r3(a[1] + (dy || 0) + f * .35) + '" font-size="' + f + '">' + say + '</text>'; };
  var bx = o.up ? 6 : 6.4, bk = 'M' + bx + ' ' + r3(NOSE) + 'V' + r3(END) + 'M' + (bx - 1.1) + ' ' + r3(NOSE) + 'H' + (bx + 1.1) + 'M' + (bx - 1.1) + ' ' + r3(END) + 'H' + (bx + 1.1), mid = X(bx, (NOSE + END) / 2), F = f + 5;
  var fx = STAND - 3, ten = 10 * s, sy = o.up ? h - 14 : o.sy, sx = w - (o.up ? 16 : 1) - ten;
  return '<svg class="fin ' + cls + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + (o.cut ? '<clipPath id="ld-' + cls + '"><rect x="-2" y="-400" width="' + (o.cut + 2) + '" height="800"/></clipPath>' : '') + '<g class="plan' + (s < 7 ? ' tiny' : '') + '" transform="' + (o.up ? 'translate(' + r3(-o.x * s) + ' ' + r3(-o.y * s) + ')' : 'translate(' + r3(-o.y * s) + ' ' + r3(h + o.x * s) + ') rotate(-90)') + ' scale(' + s + ')">'
    + G('', site(), o.cut ? ' clip-path="url(#ld-' + cls + ')"' : '') + (o.cut ? P('M' + o.cut + ' -27.5V-13.6L' + r3(o.cut + SAW) + ' -12.6L' + r3(o.cut - SAW) + ' -11.4L' + o.cut + ' -10.4V27.5', 'brk') : '') + P(line, 'lp') + G('dn', DOWN.slice(0, NOW).map(p => put(p[0], p[1], 0, pallet('p'))).join('')) + put(TX, HUNG, -90, ghost)
    + put(TX, FW, 0, G('', deckTop() + tractorTop(), ' transform="rotate(180)"') + G('dk', DECK.slice(NOW + 1).map(p => put(p[0] - TX, p[1] - FW, 0, pallet('p'))).join('')))
    + put(STAND, b0[1], 0, G('lit', lift())) + put(STAND + 3.95, b0[1], 0, pallet('ca'))
    + P(bk, 'h2') + P(o.up ? 'M22.6 36H26.4M' + fx + ' 19.6V27.6' : 'M18 36.3V41M' + fx + ' 19.6V27.6', 'le') + '</g>'
    + '<rect class="lbb" x="' + r3(mid[0] - F * 1.5) + '" y="' + r3(mid[1] - F * .8) + '" width="' + r3(F * 3) + '" height="' + r3(F * 1.6) + '"/><text class="tl m" x="' + r3(mid[0]) + '" y="' + r3(mid[1] + F * .36) + '" font-size="' + F + '">' + Math.round(END - NOSE) + "'</text>"
    + (o.up ? t(27.2, 36, 'Rides here', 'tl') + t(fx, 29.4, 'Forklift', 'tl m') + t(1.4, -39.6, 'Street', 'tx') : t(18, 42, 'Rides here', 'tl') + t(fx, 28.6, 'Forklift', 'tl') + t(2.6, NOSE, 'Street', 'tx'))
    + (o.up ? t(49, -22.6, 'Slab', 'tx') + t(49, -22.6, "40' by 50'", 'tx', 0, f * 1.25) : t(51.5, 26.6, "Slab, 40' by 50'", 'tx'))
    + '<path class="sc" d="M' + r3(sx) + ' ' + (sy - 6) + 'v6h' + r3(ten) + 'v-6"/><text class="tx e" x="' + r3(sx - 8) + '" y="' + (sy + 1) + '" font-size="' + f + '">10\'</text></svg>';
}
const tidy = s => s.replace(/(\d\.\d\d)\d+/g, '$1').replace(/<g><\/g>/g, '');
const stage = () => tidy(plan('w', 1240, 600, { s: 9.7, f: 17.5, x: -1.6, y: -72, sy: 40, cut: 59.2 }) + plan('t', 760, 506, { s: 8.2, f: 20, x: -1.6, y: -36.6, sy: 30, cut: 59.2 }) + plan('p', 393, 492, { up: 1, s: 6, f: 15.5, x: -1.6, y: -41.8, cut: 62.2 }));

if (require.main === module) {
  const f = 'building-materials-freight.html', file = path.join(root, f), out = Object.assign(map(), { stage: stage() }), old = fs.readFileSync(file, 'utf8');
  const now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
  if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', f, now.length); if (check) process.exit(1); fs.writeFileSync(file, now); }
}
module.exports = { WAY, NOSE, TAIL, END, DECK, DOWN, NOW, STAND };
