// Draws the opening of the pages that open on a drawing or a map, not a photograph.
// node tools/make-top-art.js          writes the trailer drawings into their pages, between <!--art--> marks
// node tools/make-top-art.js --check  exits 1 if one is behind
// tools/make-state-pages.js calls state() and country() for the state pages.
// To scale. The side views are the ones on equipment.html. The end views use the deck heights and sizes printed on each page.
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* ---- maps: Census outlines, assets/front-land.json, ten times the 975 by 610 picture ---- */
let land; const states = () => (land = land || JSON.parse(read('assets/front-land.json')).states);
function rings(d) {                                              // "M6480 4924l38-9 1-5z..." to lists of points
  return d.split('M').filter(Boolean).map(r => {
    const n = r.match(/-?\d+/g).map(Number), out = [[n[0], n[1]]];
    for (let i = 2; i + 1 < n.length; i += 2) { const p = out[out.length - 1]; out.push([p[0] + n[i], p[1] + n[i + 1]]); }
    return out;
  });
}
const box = rs => { const p = rs.flat(), x = p.map(q => q[0]), y = p.map(q => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const draw = (r, k, ox, oy, least) => { let x, y, t = ''; for (const p of r) { const a = Math.round((p[0] - ox) * k), b = Math.round((p[1] - oy) * k); if (!t) t = `M${a} ${b}l`; else if (least ? Math.hypot(a - x, b - y) < least : a === x && b === y) continue; else t += `${/l$/.test(t) ? '' : ' '}${a - x} ${b - y}`; x = a; y = b; } return / .* /.test(t.replace(/-/g, ' -').split('l')[1] || '') ? t.replace(/ -/g, '-') + 'z' : ''; };  // a rock too small to have an outline is left out: an empty one stops the browser drawing the rest
// one state, large, its neighbours in outline running off the edges of the band
function state(c) {
  const S = states(), rs = rings(S[c][5]), b = box(rs), w = b[2] - b[0], h = b[3] - b[1], k = 1000 / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k);
  const far = 1.25 * Math.max(w, h), near = [];
  for (const o in S) {
    if (o === c) continue;
    const r = rings(S[o][5]).filter(q => { const z = box([q]); return z[2] > b[0] - far && z[0] < b[2] + far && z[3] > b[1] - far * .8 && z[1] < b[3] + far * .8; });
    near.push(...r.map(q => draw(q, k, b[0], b[1], 12)));
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Outline of ${S[c][0]}"><path class="nb" d="${near.join('')}"/><path class="st" d="${rs.map(q => draw(q, k, b[0], b[1])).join('')}"/></svg>`;
}
// the country, each state shaded by its legal height. of(code) gives the class
function country(of, label) {
  const S = states(), by = {};
  for (const c in S) (by[of(c)] = by[of(c)] || []).push(...rings(S[c][5]).filter(r => { const z = box([r]); return (z[2] - z[0]) * (z[3] - z[1]) > 900; }).map(r => draw(r, .2, 0, 0)));
  const rest = JSON.parse(read('assets/us-states.json'));          // Alaska and Hawaii are only in the smaller file
  for (const c of ['AK', 'HI']) (by[of(c)] = by[of(c)] || []).push(...rings(rest[c][3]).map(r => draw(r, 2, 0, 0)));
  return `<svg viewBox="8 6 1900 1186" role="img" aria-label="${label}">${Object.keys(by).sort().map(k => `<path class="${k}" d="${by[k].join('')}"/>`).join('')}</svg>`;
}

/* ---- trailers ---- */
const EQ = read('equipment.html');
function side(name, more, place) {                                      // the drawing beside this name on equipment.html, in the colours of the band
  const i = EQ.search(new RegExp('<th[^>]*>\\s*(?:<a[^>]*>)?' + name)), s = EQ.slice(i).match(/<svg class="tr"[^>]*>([\s\S]*?)<\/svg>/);
  if (i < 0 || !s) throw Error('equipment.html no longer draws ' + name);
  const C = { '#FFFFFF': '#16191C', '#1F2328': '#FFFFFF', '#9AA3AA': '#8A949B', '#EEF1F2': '#262C31', '#C5CBCF': '#59636B' };
  let t = s[1].replace(/#[0-9A-F]{6}/g, h => C[h] || h);
  if (more) t = t.replace(/<rect [^>]*stroke="#F2641B"[^>]*\/>/, '').replace(/(<path d="M4 66\.5H244)/, more + '$1');
  return `<g transform="${place || 'translate(-6.3 -44) scale(2.8)'}">${t}</g>`;
}
const K = 2.3, CX = 292, ROAD = 590;                             // the end view: dots to the inch, its middle, the road
const X = n => +(CX + n * K).toFixed(1), Y = n => +(ROAD - n * K).toFixed(1);
const rect = (x0, y0, x1, y1, a) => `<rect x="${X(x0)}" y="${Y(y1)}" width="${+((x1 - x0) * K).toFixed(1)}" height="${+((y1 - y0) * K).toFixed(1)}" ${a}/>`;
const line = (d, a) => `<path d="${d}" ${a || 'class="w"'}/>`;
const text = (x, y, t, a) => `<text x="${x}" y="${y}"${a ? ` ${a}` : ''}>${t}</text>`;
function tail(deck) {                                            // the trailer from behind: road, tyres, axle, frame, deck
  const d = deck > 50 ? 40 : 31, m = d / 2;
  return line(`M${X(-105)} ${ROAD}H${X(105)}`, 'class="r"') + [[-48, -38], [-36.5, -26.5], [26.5, 36.5], [38, 48]].map(t => rect(t[0], 0, t[1], d, 'rx="7" class="t"')).join('')
    + rect(-26.5, m - 3, 26.5, m + 3, 'class="f"') + [-21, 17].map(x => rect(x, m + 3, x + 4, deck - 7, 'class="f"')).join('') + rect(-47, deck - 7, 47, deck - 4, 'class="f"') + rect(-51, deck - 4, 51, deck, 'fill="#fff"');
}
const up = (x, a, b, t, u) => line(`M${x - 9} ${Y(a)}H${x + 9}M${x - 9} ${Y(b)}H${x + 9}M${x} ${Y(a)}V${Y(b)}`, 'class="m"') + text(x + 18, Y((a + b) / 2) + (u ? -4 : 9), t) + (u ? text(x + 18, Y((a + b) / 2) + 24, u, 'class="s"') : '');
const across = (y, a, b, t) => line(`M${X(a)} ${y - 9}V${y + 9}M${X(b)} ${y - 9}V${y + 9}M${X(a)} ${y}H${X(b)}`, 'class="m"') + text(CX, y - 14, t, 'text-anchor="middle"');
const svg = (label, inner) => `<svg viewBox="0 0 680 604" role="img" aria-label="${label}">${inner}</svg>`;
const O = 'class="o"';
// a crate from the side: boards, rails and skids
const crate = (x0, y0, x1, y1, n) => { const w = (x1 - x0) / n; let d = ''; for (let i = 1; i < n; i++) d += `M${+(x0 + i * w).toFixed(1)} ${y0}V${y1 - 2}`; return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${+(y1 - 2 - y0).toFixed(1)}" fill="#262C31" stroke="#fff" stroke-width="1"/><path d="${d}M${x0} ${y0 + 5}H${x1}M${x0} ${y1 - 7}H${x1}" fill="none" stroke="#59636B" stroke-width=".7"/><path d="M${x0 + 3} ${y1 - 1}H${x1 - 3}" stroke="#fff" stroke-width="2" stroke-dasharray="6 ${+((x1 - x0 - 6 - 6 * 5) / 4).toFixed(1)}"/>`; };
const ART = {
  'conestoga-freight.html': () => svg('A conestoga from the side and from behind, to scale: about 8 feet by 8 feet of room under the cover, on a deck about 5 feet high', side('Conestoga')
    + tail(60) + line(`M${X(-51)} ${Y(60)}V${Y(154)}q0-18 18-18H${X(51) - 18}q18 0 18 18V${Y(60)}`, 'class="c"') + rect(-48, 60, 48, 156, O)
    + across(Y(108) + 4, -48, 48, "About 8' wide") + up(452, 60, 156, "About 8' tall", 'under the cover') + up(452, 0, 60, "About 5'", 'deck height')),
  'hotshot-freight.html': () => svg('A hotshot from the side and from behind, to scale: a pickup and a 40 foot gooseneck, with room for freight about 10 feet tall on a deck about 3 feet 6 inches high', side('Hotshot')
    + tail(42) + rect(-51, 42, 51, 162, O) + across(Y(102) + 4, -51, 51, "8'6\" wide") + up(452, 42, 162, "About 10' tall", 'freight') + up(452, 0, 42, "About 3'6\"", 'deck height')),
  'forwarders.html': () => svg('An oversize crate in the well of an RGN, from the side and from behind, to scale: 12 feet wide on a trailer that is legal at 8 feet 6 inches, 13 feet tall on the road', side('RGN',
    crate(65, 20.3, 151, 58, 7) + '<path d="M72 20.3V60M94 20.3V60M122 20.3V60M144 20.3V60" fill="none" stroke="#F2641B" stroke-width="1.3"/>')
    + [-66, 66].map(x => rect(x - 6, 24, x + 6, 30, 'fill="#fff"')).join('') + rect(-72, 30, 72, 156, 'class="c"') + line(`M${X(-72)} ${Y(138)}H${X(72)}M${X(-72)} ${Y(48)}H${X(72)}M${X(-54)} ${Y(156)}V${Y(30)}M${X(54)} ${Y(156)}V${Y(30)}`, 'class="n"')
    + tail(42) + line(`M${X(-50)} ${Y(30)}L${X(-73.5)} ${Y(52)}V${Y(157.5)}H${X(73.5)}V${Y(52)}L${X(50)} ${Y(30)}`, 'class="h"')
    + line(`M${X(-51)} ${Y(168)}V${Y(-2)}M${X(51)} ${Y(168)}V${Y(-2)}`, O) + text(CX, Y(172) - 6, '8\'6" legal width', 'text-anchor="middle" class="g"')
    + across(Y(92), -72, 72, "12'0\" wide") + up(500, 0, 156, "13'0\" tall", 'on the road')),
  // the three things the guides are about, on one load. No figures: each guide gives its own
  'resources.html': () => { const g = (x, y) => `translate(${x} ${y}) scale(3.55)`; return `<svg viewBox="0 0 680 250" role="img" aria-label="A load on a step deck with its three questions marked: the legal height over it, the tiedowns across it and the trailer under it">${side('Step deck',
    crate(70, 25, 166, 54, 8) + '<path d="M78 25V56M104 25V56M132 25V56M158 25V56" fill="none" stroke="#F2641B" stroke-width="1.3"/>', g(-36, -22))}`
    + text(0, 26, 'Legal height', 'class="g"') + text(0, 82, 'Tiedowns') + line('M124 73H236', 'class="m"') + '<circle cx="241" cy="73" r="5" fill="#fff"/>' + text(0, 242, 'Trailer') + '</svg>'; },
  'tank-shipping-guide.html': () => svg('A 10 foot tank on 6 inch saddles on a step deck, from the side and from behind, to scale: 14 feet tall on the road, 6 inches over a 13 foot 6 inch limit', side('Step deck',
    '<rect x="62" y="16.2" width="108" height="36" rx="5" fill="#262C31" stroke="#fff" stroke-width="1"/><path d="M67 16.2V52.2M165 16.2V52.2" fill="none" stroke="#8A949B" stroke-width=".7"/><path d="M78 54v-4h10v4zM144 54v-4h10v4z" fill="#fff"/><path d="M83 16.2V54M101 16.2V54M131 16.2V54M149 16.2V54" fill="none" stroke="#F2641B" stroke-width="1"/>')
    + tail(42) + line(`M${X(-46)} ${Y(42)}V${Y(64)}A${60 * K} ${60 * K} 0 0 0 ${X(46)} ${Y(64)}V${Y(42)}z`, 'class="d"') + `<circle cx="${CX}" cy="${Y(108)}" r="${60 * K}" class="c"/><circle cx="${CX}" cy="${Y(108)}" r="${50 * K}" class="n"/>`
    + line(`M${X(-51)} ${Y(42)}L${X(-60)} ${Y(108)}A${60 * K} ${60 * K} 0 0 1 ${X(60)} ${Y(108)}L${X(51)} ${Y(42)}`, 'class="h"')
    + line(`M${X(-105)} ${Y(162)}H440`, O) + across(Y(108) + 4, -60, 60, "10'0\" across") + up(462, 0, 168, "14'0\" tall", 'on the road') + text(X(-105), Y(162) - 12, '13\'6" limit', 'class="g"')),
  'securement-guide.html': () => svg('One article on a flatbed with four chains over the top, from the side and from behind, to scale', side('Flatbed',
    '<rect x="57" y="27.5" width="86.4" height="21" fill="#262C31" stroke="#fff" stroke-width="1"/><path d="M64 27.5V50M88 27.5V50M112 27.5V50M136 27.5V50" fill="none" stroke="#F2641B" stroke-width="1.3"/>')
    + tail(60) + rect(-36, 60, 36, 130, 'class="c"') + line(`M${X(-50)} ${Y(56)}L${X(-37)} ${Y(131.5)}H${X(37)}L${X(50)} ${Y(56)}`, 'class="h"')
    + [[-1, -37], [1, 37]].map(([s, x]) => line(`M${X(x)} ${Y(117)}V${Y(131.5)}H${X(x - s * 14)}`, 'class="e"')).join('')
    + text(CX, Y(94), '36,000 lb', 'text-anchor="middle"') + text(CX, Y(94) + 30, "24' long", 'text-anchor="middle" class="s"')
    + line(`M${X(39)} ${Y(126)}H440`, 'class="m"') + text(452, Y(126) - 4, 'Edge protection') + text(452, Y(126) + 24, 'where a chain bends', 'class="s"')
    + line(`M${X(46)} ${Y(80)}H440`, 'class="m"') + text(452, Y(80) - 4, 'Chain') + text(452, Y(80) + 24, 'side to side', 'class="s"'))
};
if (require.main === module) {
  let bad = 0;
  for (const f in ART) {
    if (f === 'tank-shipping-guide.html') continue;                // tools/make-knowledge.js writes that page, drawing and all
    const old = read(f), now = old.replace(/<!--art-->[\s\S]*?<!--\/art-->/, () => `<!--art-->${ART[f]()}<!--/art-->`);
    if (!/<!--art-->/.test(old)) throw Error(f + ' has no place for its drawing');
    if (now !== old) { if (process.argv.includes('--check')) { bad++; console.log('BEHIND ' + f); } else { fs.writeFileSync(path.join(root, f), now); console.log('wrote ' + f); } }
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { state, country, ART };
