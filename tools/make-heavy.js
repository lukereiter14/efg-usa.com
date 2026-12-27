// Writes the finished drawings into heavy-haul.html, between <!--d:name--> and <!--/d-->, from the shapes in assets/heavy.js, and the still tank into tanks-vessels-freight.html.
// Run after a change to a shape:  node tools/make-heavy.js            node tools/make-heavy.js --check  (exits 1 if a page is behind)      needs Playwright, no outside requests
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), root = path.join(__dirname, '..'), check = process.argv.includes('--check');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<main class="hv"></main>'); await p.evaluate(() => { window.__bake = 1; }); await p.addScriptTag({ path: path.join(root, 'assets/heavy.js') });
  const out = await p.evaluate(() => {
    const H = window.HH, { P, B, C, G } = H, NS = 'http://www.w3.org/2000/svg', o = {}, main = document.querySelector('main');
    const svg = (cls, id, w, h) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', cls); s.id = id; s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('aria-hidden', 'true'); main.append(s); return s; };
    const tidy = s => { s.querySelectorAll('[opacity="0"],.fly,.fade').forEach(e => e.remove()); return s.outerHTML.replace(/ opacity="1"/g, '').replace(/(\d\.\d\d)\d+/g, '$1').replace(/ class="[^"]*"/g, m => m.replace(/ +"$/, '"')); };
    o.stage = [['fin w', 'hv-w', 900, 620], ['fin t', 'hv-t', 393, 400]].map(([c, id, w, h]) => { const s = svg(c, id, w, h); new H.stage(s).at(7, w, h, 0); return tidy(s); }).join('');
    // the tanks page: the end view alone, on its own ground
    { const s = svg('end1', 'hv-e', 600, 400); new H.stage(s).at(7, 600, 620, 0); s.querySelector('.side').parentNode.remove(); s.querySelector('.br').remove(); s.querySelector('.hit').remove(); const r = s.querySelector('.rear'); r.setAttribute('transform', 'translate(300 366) scale(19.4)'); r.querySelectorAll('text:not(.sgt)').forEach(t => t.setAttribute('font-size', .85)); r.querySelector('.ln').setAttribute('y', 1.3); r.querySelector('.wl').setAttribute('y', -13.8); r.querySelector('.hl').setAttribute('y', -13.8); r.querySelector('.h2l').setAttribute('y', -12.5); s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Tank from behind, to scale, wider and taller than the dashed legal box.'); o.tank = tidy(s); }
    { const s = svg('rd', 'hv-r', 1, 1); s.setAttribute('viewBox', '-58 0 75 322'); s.innerHTML = H.road(); H.drive(s, 246); o.road = tidy(s); }
    // four states: one direction of an Interstate, the same 12'8" load
    const rig = () => G('', H.trailerTop(30, 3) + H.tankTop(12.667, 28, 30) + H.tractorTop()), turn = (x, y, s, c) => `<g transform="translate(${x} ${y}) rotate(-90)"${c ? ` class="${c}"` : ''}>${s}</g>`;
    [['oh', 0], ['ky', 1], ['tn', 1], ['ga', 2]].forEach(([k, e]) => { o[k] = '<svg viewBox="0 6 124 24" aria-hidden="true">' + B(-2, 1, 128, 30, 'sf') + P('M-2 4H126M-2 28H126', 'e1') + '<path class="ds" stroke-dasharray="10 30" d="M-14 16H126"/>'
      + (e ? G('se4', turn(28, 22, H.carTop(), e === 2 ? 'gh' : '')) : '') + G('sr4', turn(100, 22, rig()) + (e === 2 ? G('lt4', C(108.4, 22, 1.1, 'amb') + P('M108.4 19.4V17.6M108.4 24.6V26.4M105.8 22H104M111 22H112.8M106.5 20.1L105.3 18.9M110.3 20.1L111.5 18.9M106.5 23.9L105.3 25.1M110.3 23.9L111.5 25.1', 'ray')) : '')) + '</svg>'; o[k] = o[k].replace(/\bk\d+\b(?=[")])/g, '$&' + k); });
    // three decks against 13'6"
    const legs = x => P(`M${x} -4.2V-.5M${x + 2} -4.2V-.5M${x - .7} -.4H${x + .7}M${x + 1.3} -.4H${x + 2.7}`, 'h2'), ribs = (a, z, y, d) => { let t = ''; for (let i = a; i < z; i += 2.4) t += `M${i.toFixed(1)} ${y}V${y + d}`; return P(t, 'th'); };
    [['flat', 8.5, "8'6\"", P('M2 -5H50V-4.1H46L44 -3.4H14L12 -4.1H2Z', 'de') + ribs(4, 50, -5, .9) + legs(37), 5, 13, 26],
     ['step', 10, "10'", P('M2 -3.5H38.6V-5H50V-4.1H40V-2.6H2Z', 'de') + ribs(4, 38, -3.5, .9) + legs(43), 3.5, 11, 26],
     ['rgn', 11.5, "11'6\"", P(H.deck(2, 1, 29, 9), 'de', ' transform="translate(11.2 0)"') + ribs(13, 40, -2, .95), 2, 12.7, 26]].forEach(([k, up, say, body, d, x, w]) => {
      o[k] = '<svg viewBox="0 -15.6 52 16.4" aria-hidden="true">' + P('M-2 0H54', 'gr') + G('up', B(x, -d - up, w, up, 'blk')) + `<text class="blt" x="${x + w / 2}" y="${(-d - up / 2 + 1.75).toFixed(2)}" font-size="5">${say}</text>` + body + (k === 'step' ? H.wheel(6).replace(/<g /, '<g transform="translate(6 -.3) scale(.84) translate(-6 0)" ') + H.wheel(10.4).replace(/<g /, '<g transform="translate(10.4 -.3) scale(.84) translate(-10.4 0)" ') : k === 'flat' ? H.wheel(6) + H.wheel(10.3) : H.wheel(8.2) + H.wheel(3.9)) + P('M-2 -13.5H54', 'box') + (k === 'flat' ? '<text class="lim" x="0" y="-14.1" font-size="1.9">13\'6"</text>' : '') + '</svg>'; });
    // axles: the ones that were added are white
    const W = 29; [['a5', 0, 0, 0], ['a6', 1, 0, 0], ['a8', 1, 1, 0], ['a10', 1, 1, 1]].forEach(([k, t3, j, bo]) => {
      const kp = W + 8, fw = kp + (j ? 13 : 0), back = t3 ? 13.3 : 9, dx = 98 - fw - 22.3; const add = (y, s) => y ? G('new', s) : s;
      o[k] = `<svg viewBox="0 -14 98 14.6" aria-hidden="true">${P('M-2 0H100', 'gr')}<g transform="translate(${dx.toFixed(1)} 0)">` + (bo ? `<g transform="translate(${-back} 0)">${add(1, H.booster())}</g>` : '') + P(H.deck(2, 1, W, back), 'de') + H.wheel(-3) + H.wheel(-7.3) + (t3 ? add(k === 'a6', H.wheel(-11.6)) : '') + (j ? `<g transform="translate(${kp} 0)">${add(k === 'a8', H.jeep())}</g>` : '') + `<g transform="translate(${fw} 0)">${H.tractor()}</g></g></svg>`; });
    return o;
  });
  await b.close(); let behind = 0;
  for (const f of ['heavy-haul.html', 'tanks-vessels-freight.html']) { const file = path.join(root, f), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; }); if (now !== old) { behind++; console.log(check ? 'BEHIND' : 'wrote', f, now.length); if (!check) fs.writeFileSync(file, now); } }
  process.exit(check && behind ? 1 : 0);
})();
