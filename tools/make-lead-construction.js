// Writes the drawings into equipment-rental-freight.html, between <!--d:name--> and <!--/d-->: one 320-size excavator folded on an RGN, with its boom at work in a dashed line; the same machine from behind; and the map from assets/us-states.json and assets/freight/first.json.
// The page has no script of its own: every drawing stands there finished.   node tools/make-lead-construction.js     node tools/make-lead-construction.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r = n => Math.round(n * 1000) / 1000, r1 = n => Math.round(n * 10) / 10;
/* the pieces, as strings: coordinates in feet, then a class */
const P = (d, c) => `<path class="${c}" d="${d}"/>`, C = (x, y, q, c) => `<circle class="${c}" cx="${r(x)}" cy="${r(y)}" r="${r(q)}"/>`, B = (x, y, w, h, c, q) => `<rect class="${c}" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${q ? ` rx="${q}"` : ''}/>`;
const G = (s, x) => `<g${x || ''}>${s}</g>`, put = (x, y, s) => ` transform="translate(${r(x)} ${r(y)})${s ? ` scale(${r(s)})` : ''}"`;
const wheel = x => { let s = C(x, -1.7, 1.68, 'ty') + C(x, -1.7, 1.02, 'ri') + C(x, -1.7, .36, 'ri'); for (let i = 0; i < 6; i++) s += C(x + .69 * Math.cos(i * 1.047), -1.7 + .69 * Math.sin(i * 1.047), .09, 'dt'); return s; };
// US conventional from the side, the same one as on Heavy haul: fifth wheel at 0, nose at 22.1
const tractor = () => P('M-4.6 -3.4H19.8V-4.2H7.5', 'de') + P('M22.1 -2.2V-4Q22.1 -4.4 21.7 -4.4L21.5 -7.8Q21.4 -8.3 20.7 -8.4L14.7 -9.1L14.5 -3H16.1Q16.3 -4.9 18.5 -4.9Q20.6 -4.9 20.9 -2.6V-2.2Z', 'bd') + P('M21.3 -4.7L21.55 -5M21.3 -5.4L21.6 -5.7M21.25 -6.1L21.5 -6.4M21.2 -6.8L21.5 -7.1M15.2 -8.6V-3.4M16.4 -8.4H20.3', 'th')
  + P('M14.7 -9.1L13.2 -12.4Q13 -12.8 12.5 -12.8H10.3V-2.6H14.5Z', 'bd') + P('M13.9 -9.2L12.8 -11.8Q12.7 -12 12.4 -12H11.2V-8.8H13.7Z', 'gl') + P('M14.1 -8.4V-3H10.7V-8.4ZM11 -7.8H11.8', 'th')
  + P('M10.3 -2.6V-13.1Q10.1 -13.4 9.5 -13.4H5.9V-2.6Z', 'bd') + B(7.8, -11.6, 1.6, 1.2, 'gl', .2) + P('M6.3 -6H9.9M6.3 -12.4H9.9M8.1 -6V-2.9', 'th') + B(6.5, -2.6, 3.6, 1.4, 'tk', .7) + B(10.5, -2.4, 3.6, 1.2, 'tk', .6) + P('M7.4 -2.6V-1.2M9.2 -2.6V-1.2M11.4 -2.4V-1.2M13.2 -2.4V-1.2', 'th')
  + B(5.1, -13.4, .5, 10.6, 'tk', .2) + P('M5.1 -10.4H5.6M14.5 -10.4V-11.8', 'h2') + B(14.3, -11.3, .5, 1.8, 'tk', .1) + B(21.6, -3.3, .8, 1.1, 'tk', .2) + C(20.4, -6.3, .42, 'dt') + P('M-1.7 -4.2L-1.1 -4.7H1.3L1.9 -4.2', 'h2') + P('M-4.4 -4.1Q-2.2 -5 0 -4.1M0 -4.1Q2.2 -5 4.5 -4.1', 'th') + wheel(-2.2) + wheel(2.2) + wheel(18.5);
/* the machine: assets/machine-sizes.json, cat-320, folded for the road. Feet, turning center at x 0, tracks on y 0, boom toward +x. The tail is TAIL behind the center, the nose of the stick LONG - TAIL ahead of it */
const M = json('assets/machine-sizes.json').machines.find(m => m.id === 'cat-320'), LONG = M.length_in / 12, WIDE = M.width_in / 12, TALL = M.height_in / 12, TAIL = 9.27, WELL = 2, LEGAL = 8.5;
const feet = v => { const n = v * 12, h = Math.abs(n % 1 - .5) < .02 ? Math.floor(n) + .5 : Math.round(n), f = Math.floor(h / 12), i = h - f * 12; return f + "'" + Math.floor(i) + (i % 1 ? ' 1/2' : '') + '"'; };
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], RAD = Math.PI / 180;
const BOOM = 'M-.6 .2Q-.75 -.7 .3 -1.05L5 -3.65Q7.3 -4.6 9.6 -3.65L18.55 -.8Q19.3 -.5 19.3 .05Q19.2 .7 18.5 .65L10.2 -1.35Q8 -1.95 6.2 -.95L.55 .65Q-.35 .85 -.6 .2Z', STICK = 'M-2.15 -.35Q-2.1 -.75 -1.6 -.8L.2 -1.15L9.5 -.45Q9.95 0 9.5 .42L.6 .8L-1.9 .35Q-2.2 0 -2.15 -.35Z', BUCKET = 'M.5 -.2L.35 .5L-.8 1.75Q-1.15 2 -1.6 2Q-3.2 1.7 -3.2 -.6Q-3.1 -2.6 -1.75 -3.75L-1.25 -4.3L-1.3 -3.2Z';
const FOOT = [1.2, -5.4], NOSE = [18.65, 0], REACH = 9.48, FRAME = [3.7, -4], FOLDED = { boom: 0, stick: 159 * RAD, bucket: 0 }, WORK = { boom: -57 * RAD, stick: 34 * RAD, bucket: -146 * RAD };
function arm(p, ghost) {
  const at = (o, q, a) => { const [x, y] = rot(q[0], q[1], a); return [o[0] + x, o[1] + y]; }, nose = at(FOOT, NOSE, p.boom), pin = at(nose, [REACH, 0], p.stick), g = (d, o, a, c) => `<path class="${c}" transform="translate(${r(o[0])} ${r(o[1])}) rotate(${r(a / RAD)})" d="${d}"/>`, k = c => ghost ? 'gh' : c;
  const rod = (a, b, part) => { const m = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * .27, (b[0] - a[0]) / L * .27]; return P(`M${r(m[0])} ${r(m[1])}L${r(b[0])} ${r(b[1])}`, ghost ? 'gh' : 'rd') + P(`M${r(a[0] + n[0])} ${r(a[1] + n[1])}L${r(m[0] + n[0])} ${r(m[1] + n[1])}L${r(m[0] - n[0])} ${r(m[1] - n[1])}L${r(a[0] - n[0])} ${r(a[1] - n[1])}Z`, k('tk')); };
  const link = at(nose, [7.5, -1.05], p.stick), ear = at(pin, [-.6, 1.05], p.bucket), up = at(nose, [1.1, -1.4], p.stick);
  let s = g(BUCKET, pin, p.bucket, k('de')) + (ghost ? '' : g('M-2.85 -.6Q-2.75 -2.3 -1.6 -3.35M-.6 -.9L-1.35 -3.1', pin, p.bucket, 'th'));
  s += rod(up, link, .62) + P(`M${r(link[0])} ${r(link[1])}L${r(ear[0])} ${r(ear[1])}`, k('h2')) + g(STICK, nose, p.stick, k('bd')) + rod(at(FOOT, [9.7, -3.72], p.boom), at(nose, [-1.75, -.45], p.stick), .55) + g(BOOM, FOOT, p.boom, k('bd'));
  if (!ghost) s += g('M1 -.6L5.4 -2.95Q7.4 -3.8 9.4 -2.9L17.8 -.35', FOOT, p.boom, 'th') + g('M.6 -.75L8.8 -.2', nose, p.stick, 'th') + [nose, pin, link, ear].map(q => C(q[0], q[1], .22, 'pvt')).join('');
  return s + rod(FRAME, at(FOOT, [7.7, -2.75], p.boom), .55);
}
function tracks() {
  let t = '', w = ''; for (let x = -5.6; x <= 5.6; x += .62) t += `M${r(x)} -3V-3.16M${r(x)} 0V-.2`; for (let i = 0; i < 8; i++) w += C(-4.55 + i * 1.3, -.62, .4, 'ri');
  return P('M-5.75 -3H5.75Q7.3 -2.95 7.3 -1.5Q7.3 0 5.75 0H-5.75Q-7.3 0 -7.3 -1.5Q-7.3 -2.95 -5.75 -3Z', 'ty') + P('M-5.7 -2.6H5.7Q6.9 -2.5 6.9 -1.5Q6.9 -.45 5.7 -.36H-5.7Q-6.9 -.45 -6.9 -1.5Q-6.9 -2.5 -5.7 -2.6Z', 'th') + P(t, 'th') + P('M-4.7 -2.1H4.7L4.1 -1.1H-4.1Z', 'bd') + C(-5.7, -1.5, .95, 'ri') + C(5.7, -1.5, .95, 'ri') + C(-5.7, -1.5, .3, 'dt') + C(5.7, -1.5, .3, 'dt') + w + B(-2.2, -3.55, 4.4, .55, 'de');
}
function house() {
  return P(`M${-TAIL} -4.6Q${-TAIL} -3.55 -8.4 -3.55H4.2V-4.5H1.8V-7H-.4V-7.5H-5.2L-6 -7.4Q-8.9 -7.3 -9.15 -6.2Z`, 'bd') + P('M-6 -7.4V-3.55M-6 -4.4H-.4M-8.9 -4.4H-6.3', 'th') + P('M-5.3 -5L-2.7 -5V-6.9H-5.3ZM-5 -5.4H-3M-5 -5.8H-3M-5 -6.2H-3M-5 -6.6H-3', 'th') + B(-4.7, -8.3, .45, .8, 'tk', .1) + P('M-2.2 -7.5V-8.6H-.6', 'h2');
}
const cab = () => P(`M-.5 -3.75V${r(-TALL + .5)}Q-.5 ${r(-TALL)} 0 ${r(-TALL)}H3Q3.55 ${r(-TALL)} 3.7 -9.2L4.35 -6V-3.75Z`, 'bd') + P('M2 -9.2H3.15L3.85 -5.9V-5.2H2Z', 'gl') + P('M0 -9.2H1.6V-6.6H0Z', 'gl') + P('M1.8 -9.4V-3.9M-.1 -6.2H1.5M.2 -5.7H.8', 'th');
const machine = () => tracks() + arm(FOLDED) + house() + cab() + P('M6.7 -.95L9.7 .1M-6.7 -.95L-9.7 .1M12.2 -2.55L12.6 .1', 'cn');
/* the trailer: rear at x 0, three axles, a 26' well about 2' off the road, kingpin at KP. The machine stands at CX and looks back over the axles */
const KP = 48.7, CX = 28, WA = 15.2, WB = 41.2;
function rgn() {
  let d = ''; for (let x = WA + 1.2; x < WB - .5; x += 1.6) d += `M${r(x)} -1.7V-1.05`;
  return P(`M0 -3.75H14L${WA} -${WELL}H${WB}L42.3 -5.5H50.6V-4.75H44.9L43.4 -1H${WA - .5}L13.9 -2.6V-3.35H0Z`, 'de') + P(d, 'tf') + P(`M${WA + .4} -1.7H${WB}M.2 -3.35V-2.6H.9M42.6 -5L43 -1.4`, 'th') + [3.2, 7.7, 12.2].map(wheel).join('');
}
const put2 = (x, y) => ` transform="translate(${r(x)} ${r(y)}) scale(-1 1)"`, TOP = r(WELL + TALL);
// a measured line with a bar at each end
const dim = (x, y, u, v, e = .45) => P(x === u ? `M${x} ${y}V${v}M${r(x - e)} ${y}H${r(x + e)}M${r(x - e)} ${v}H${r(x + e)}` : `M${x} ${y}H${u}M${x} ${r(y - e)}V${r(y + e)}M${u} ${r(y - e)}V${r(y + e)}`, 'h1');
function fold(w, ph) {
  const x0 = ph ? -3 : -9.2, x1 = ph ? 43.9 : 71.4, s = w / (x1 - x0), road = 26.6 * s, big = ph ? 25 : 62, tx = x => r((x - x0) * s), ty = y => r(road + y * s), h = r(road + (ph ? 43 : 82)), nose = r(CX - LONG + TAIL), tail = CX + TAIL, hx = -1.6;
  return `<svg class="${ph ? 'fin t' : 'fin w'}" viewBox="0 0 ${w} ${h}" aria-hidden="true">` + G(P('M-200 0H300', 'gr') + G(arm(WORK, 1), put2(CX, -WELL)) + G(tractor(), put(KP, 0)) + rgn() + G(machine(), put2(CX, -WELL)) + P(`M${hx + .6} ${-TOP}H${r(CX - 9.3)}`, 'hid') + G(dim(hx, 0, hx, -TOP) + dim(nose, ph ? 2.1 : 1.6, tail, ph ? 2.1 : 1.6), ' class="dm"'), ` class="${ph ? 'tiny' : 'mid'}"` + put(-x0 * s, road, s))
    + `<text class="big" x="${tx(ph ? -2.6 : -8.6)}" y="${ty(-TOP - (ph ? .9 : 1))}" font-size="${big}">11'9"</text><text class="big m" x="${tx((nose + tail) / 2)}" y="${r(h - 3)}" font-size="${big}">${feet(LONG)}</text><text class="nt" x="${tx(25.4)}" y="${ty(-19)}" font-size="${ph ? 18 : 20}">Boom up, at work</text></svg>`;
}
/* from behind, cut through the well. The tracks reach past the legal width on both sides: that part is orange */
function behind() {
  const s = 32, x0 = -8.2, w = 16.4 * s, h = 15.6 * s, L = LEGAL / 2, W = WIDE / 2, D = -WELL, sh = 31 / 12; let g = '';
  const shoe = k => { let l = ''; for (let i = 1; i < 8; i++) l += `M${r(k * (W - sh))} ${r(D - i * .375)}H${r(k * W)}`; const a = k < 0 ? -W : W - sh; return B(a, D - 3, sh, 3, 'ty', .12) + B(k < 0 ? -W : L, D - 3, W - L, 3, 'over') + P(l, 'th'); };
  g += P('M-60 0H7.6', 'gr') + P('M7.6 0H60', 'gr rx') + [-4.1, -3.1, 2.2, 3.2].map(x => B(x, -3.36, .9, 3.36, 'ty', .2)).join('') + B(-L, D, LEGAL, .4, 'de') + B(-2.2, D + .4, .5, .7, 'de') + B(1.7, D + .4, .5, .7, 'de') + B(-2.4, D - 1.9, 4.8, 1.1, 'bd') + shoe(-1) + shoe(1) + B(-1.9, D - 3.55, 3.8, 1.3, 'de')
    + P(`M-4.2 ${D - 3.55}V${D - 6.6}Q-4.2 ${D - 7.4} -3.4 ${D - 7.4}H1V${D - 3.55}Z`, 'bd') + P(`M-3.8 ${D - 4.4}H-1.5M-3.7 ${D - 5}V${D - 6.8}H-1.6`, 'th') + P(`M1.2 ${D - 3.55}V${r(D - TALL + .4)}Q1.2 ${r(D - TALL)} 1.6 ${r(D - TALL)}H3.8Q4.2 ${r(D - TALL)} 4.2 ${r(D - TALL + .4)}V${D - 3.55}Z`, 'bd') + B(1.55, D - 9.3, 2.3, 3.5, 'gl', .15) + P(`M1.6 ${D - 4.6}H3.8M2.6 ${D - 9.2}L3.3 ${D - 6}`, 'th')
    + P(`M-.95 ${D - 4.6}V${D - 9.2}Q-.95 ${D - 9.6} -.6 ${D - 9.6}H.6Q.95 ${D - 9.6} .95 ${D - 9.2}V${D - 4.6}Z`, 'bd') + P(`M-.95 ${D - 8.7}H.95`, 'th') + P(`M-1.75 ${D - .1}V${D - 5}L-1.4 ${D - 5.6}L-1.1 ${D - 5}H-.8L-.45 ${D - 5.6}L-.15 ${D - 5}H.15L.45 ${D - 5.6}L.8 ${D - 5}H1.1L1.4 ${D - 5.6}L1.75 ${D - 5}V${D - .1}Z`, 'de') + P(`M-.62 ${D - .7}V${D - 6.1}Q-.62 ${D - 6.6} 0 ${D - 6.6}Q.62 ${D - 6.6} .62 ${D - 6.1}V${D - .7}Z`, 'bd') + P(`M-.95 ${D - 5.4}H.95`, 'rd') + C(0, D - 3.2, .3, 'pvt');
  g += [-1, 1].map(k => P(`M${k * L} .1V${-TOP - 1.2}`, 'law')).join('') + G(dim(-L, -TOP - 1.2, L, -TOP - 1.2, .3) + dim(-W, .9, W, .9, .3), ' class="dm"');
  const m = r(-x0 * s), y = v => r((13.9 + v) * s);
  return `<svg viewBox="0 -14 ${r(w)} ${r(h + 44)}" aria-hidden="true">` + G(g, ' class="mid"' + put(m, 13.9 * s, s)) + `<text class="nt m" x="${m}" y="${y(-TOP - 1.85)}" font-size="21">Legal width ${feet(LEGAL)}</text><text class="big m" x="${m}" y="${y(2.55)}" font-size="50">${feet(WIDE)}</text></svg>`;
}
// the map: the five states assets/front-guide.json names for this page are lighter, and the six busiest state lanes into them the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), E = json('assets/front-guide.json')['equipment-rental'], jump = new Set(F.jumps.machinery.states.map(String)), far = E.into.st, lanes = E.lanes.machinery.states.filter(([a, b]) => far.includes(F.states[b][0]) && !jump.has(String([a, b])));
  if (lanes.length !== 6) throw Error('six lanes');
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), at = i => [F.states[i][2], F.states[i][3]], names = [];
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  lanes.forEach(([a, b]) => { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.2 : .2; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; });
  const side = { 'New Jersey': [6, 27, 'm'], 'Pennsylvania': [-6, 22, 'e'], 'Georgia': [-12, 6, 'e'], 'North Carolina': [2, -14, 'm'], 'Michigan': [4, -14, 'm'], 'Texas': [0, 28, 'm'], 'South Carolina': [12, 15, ''], 'Florida': [-12, 14, 'e'], 'California': [2, 28, 'm'] };
  [...new Set(lanes.flatMap(l => l.slice(0, 2)))].forEach(i => { const [x, y] = at(i), n = F.states[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r1(x + p[0])}" y="${r1(y + p[1])}">${n}</text>`; });
  return [`<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.states[a][1] + ' to ' + F.states[b][1]).join(', ')}">${s}</svg>`,
    lanes.map(([a, b, t]) => `<tr><th scope="row">${F.states[a][1]} to ${F.states[b][1]}</th><td>${Math.round(t)}</td></tr>`).join('')];
}
const [MAP, LANES] = map(), out = { fold: fold(1240) + fold(361, 1), behind: behind(), map: MAP, lanes: LANES };
const file = path.join(root, 'equipment-rental-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
