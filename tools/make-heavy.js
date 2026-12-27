// Writes the still drawings into heavy-haul.html, between <!--d:name--> and <!--/d-->. The page has no script of its own for them.
// Run after a change to a shape:  node tools/make-heavy.js            node tools/make-heavy.js --check  (exits 1 if the page is behind)
// Everything is drawn to scale in feet: x to the right, the road at y 0, up is negative.
'use strict';
const fs = require('fs'), path = require('path'), file = path.join(__dirname, '..', 'heavy-haul.html'), check = process.argv.includes('--check');
const r = n => Math.round(n * 100) / 100;
const P = (d, c, x) => `<path class="${c}" d="${d}"${x || ''}/>`, C = (x, y, q, c) => `<circle class="${c}" cx="${r(x)}" cy="${r(y)}" r="${r(q)}"/>`;
const B = (x, y, w, h, c, q) => `<rect class="${c}" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${q ? ` rx="${q}"` : ''}/>`;
const G = (s, x) => `<g${x || ''}>${s}</g>`;
const wheel = x => C(x, -1.7, 1.68, 'ty') + C(x, -1.7, 1.02, 'ri') + C(x, -1.7, .36, 'ri') + [0, 1, 2, 3, 4, 5].map(i => C(x + .69 * Math.cos(i * 1.047), -1.7 + .69 * Math.sin(i * 1.047), .09, 'dt')).join('');

// US conventional sleeper, day at the wheel: fifth wheel at 0, nose at 22.1
const tractor = P('M-4.6 -3.4H19.8V-4.2H7.5', 'de') + P('M22.1 -2.2V-4Q22.1 -4.4 21.7 -4.4L21.5 -7.8Q21.4 -8.3 20.7 -8.4L14.7 -9.1L14.5 -3H16.1Q16.3 -4.9 18.5 -4.9Q20.6 -4.9 20.9 -2.6V-2.2Z', 'bd') + P('M21.3 -4.7L21.55 -5M21.3 -5.4L21.6 -5.7M21.25 -6.1L21.5 -6.4M21.2 -6.8L21.5 -7.1M15.2 -8.6V-3.4M16.4 -8.4H20.3', 'th')
  + P('M14.7 -9.1L13.2 -12.4Q13 -12.8 12.5 -12.8H10.3V-2.6H14.5Z', 'bd') + P('M13.9 -9.2L12.8 -11.8Q12.7 -12 12.4 -12H11.2V-8.8H13.7Z', 'gl') + P('M14.1 -8.4V-3H10.7V-8.4ZM11 -7.8H11.8', 'th')
  + P('M10.3 -2.6V-13.1Q10.1 -13.4 9.5 -13.4H5.9V-2.6Z', 'bd') + B(7.8, -11.6, 1.6, 1.2, 'gl', .2) + P('M6.3 -6H9.9M6.3 -12.4H9.9M8.1 -6V-2.9', 'th') + B(6.5, -2.6, 3.6, 1.4, 'tk', .7) + B(10.5, -2.4, 3.6, 1.2, 'tk', .6) + P('M7.4 -2.6V-1.2M9.2 -2.6V-1.2M11.4 -2.4V-1.2M13.2 -2.4V-1.2', 'th')
  + B(5.1, -13.4, .5, 10.6, 'tk', .2) + P('M5.1 -10.4H5.6M14.5 -10.4V-11.8', 'h2') + B(14.3, -11.3, .5, 1.8, 'tk', .1) + B(21.6, -3.3, .8, 1.1, 'tk', .2) + C(20.4, -6.3, .42, 'dt') + P('M-1.7 -4.2L-1.1 -4.7H1.3L1.9 -4.2', 'h2') + P('M-4.4 -4.1Q-2.2 -5 0 -4.1M0 -4.1Q2.2 -5 4.5 -4.1', 'th') + wheel(-2.2) + wheel(2.2) + wheel(18.5);
// a lowboy: W the well's length, 2' off the road, back how far the frame runs behind the well
const well = (W, back) => `M${-back} -3.9L-1.4 -3.9L0 -2H${W}L${W + 1.8} -5.05H${W + 10.5}V-4.3H${W + 2.9}L${r(W + .7)} -1.05H-.5L-2.1 -3.05H${-back}Z`;
const ribs = (a, z, y) => { let t = ''; for (let i = a; i < z; i += 2.4) t += `M${r(i)} ${y}v.95`; return P(t, 'th'); };

// the sample load: a steel tank 14' through and 26' long, on saddles 5" high in a 2' well. 16'5" in all, 2'11" past the line
const W = 29, D = 14, L = 26, BACK = 13.3, LINE = -13.5, REAR = -BACK, NOSE = W + 8 + 22.4;
function rig(id) {
  const b = -2.4, t = b - D, x0 = (W - L) / 2, x1 = x0 + L, e = 2.9, q = D / 2, at = i => r(x0 + L * i);
  const tank = `M${r(x0 + e)} ${t}H${r(x1 - e)}C${r(x1 + .25)} ${t} ${r(x1 + .25)} ${b} ${r(x1 - e)} ${b}H${r(x0 + e)}C${r(x0 - .25)} ${b} ${r(x0 - .25)} ${t} ${r(x0 + e)} ${t}Z`;
  const seam = [0, 1, 2, 3, 4].map(i => `M${r(x0 + e + (L - 2 * e) * i / 4)} ${t}V${b}`).join('');
  const chain = [.14, .38, .62, .86].map(i => `M${r(at(i) - 1.7)} -2L${at(i)} ${r(b - q * .75)}L${r(at(i) + 1.7)} -2`).join(''), sad = [.2, .5, .8].map(i => `M${r(at(i) - .8)} -2V${r(b - 1.1)}H${r(at(i) + .8)}V-2Z`).join('');
  return `<defs><clipPath id="${id}"><rect x="-20" y="${LINE}" width="100" height="14"/></clipPath></defs>` + P('M-400 0H500', 'gr') + P(tank, 'ov') + P(tank, 'fi', ` clip-path="url(#${id})"`) + P(seam, 'th') + C(x0 + L / 2, t + q, 1.1, 'th') + C(x0 + L / 2, t + q, .75, 'th') + P(tank, 'h1') + P(sad, 'sad')
    + P(chain, 'cn') + P(well(W, BACK), 'de') + ribs(2.4, W - 1, -2) + wheel(-3) + wheel(-7.3) + wheel(-11.6) + G(tractor, ` transform="translate(${W + 8} 0)"`) + P(`M${REAR} ${LINE}H${NOSE}`, 'box');
}
function big(cls, id, w, side, f, low, end) {
  const s = (w - 2 * side) / (NOSE - REAR), y = r(16.4 * s + f * 1.75), h = Math.round(y + low);
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g transform="translate(${r(side - REAR * s)} ${y}) scale(${r(s)})">${rig(id)}</g><g font-size="${f}"><text class="mi" x="${r(side + (W / 2 - REAR) * s)}" y="${r(y - 16.4 * s - f * .55)}">16'5" tall</text><text class="en" x="${w - end}" y="${r(y + LINE * s - f * .55)}">13'6" in most states</text></g></svg>`;
}

// three decks under 13'6"
const legs = x => P(`M${x} -4.2V-.5M${x + 2} -4.2V-.5M${r(x - .7)} -.4H${r(x + .7)}M${r(x + 1.3)} -.4H${r(x + 2.7)}`, 'h2'), small = x => G(wheel(x), ` transform="translate(${r(x * .16)} -.3) scale(.84)"`);
const deck = (up, say, body, d, x, wheels) => '<svg viewBox="0 -14 52 14.8" aria-hidden="true">' + P('M0 0H52', 'gr') + B(x, -d - up, 26, up, 'blk') + `<text class="blt" x="${x + 13}" y="${r(-d - up / 2 + 1.9)}" font-size="5.4">${say}</text>` + body + wheels + P('M0 -13.5H52', 'box') + '</svg>';
const out = {
  rig: big('dw', 'hv-w', 1240, 0, 26, 3, 0) + big('dp', 'hv-t', 393, 6, 16, 3, 17.5),
  flat: deck(8.5, "8'6\"", P('M2 -5H50V-4.1H46L44 -3.4H14L12 -4.1H2Z', 'de') + ribs(4, 50, -5) + legs(37), 5, 13, wheel(6) + wheel(10.3)),
  step: deck(10, "10'", P('M2 -3.5H38.6V-5H50V-4.1H40V-2.6H2Z', 'de') + ribs(4, 38, -3.5) + legs(43), 3.5, 11, small(6) + small(10.4)),
  rgn: deck(11.5, "11'6\"", G(P(well(29, 9), 'de'), ' transform="translate(11.2 0)"') + ribs(13, 40, -2), 2, 12.7, wheel(8.2) + wheel(3.9))
};
const old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', 'heavy-haul.html', now.length); if (!check) fs.writeFileSync(file, now); }
process.exit(check && now !== old ? 1 : 0);
