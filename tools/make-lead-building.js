// Writes the finished drawing and the map into building-materials-freight.html, between <!--d:name--> and <!--/d-->: the drawing from the shapes in assets/lead-building.js, the map from assets/us-states.json.
// Run after a change to a shape or a lane:  node tools/make-lead-building.js        node tools/make-lead-building.js --check  (exits 1 if the page is behind)      needs Playwright, no outside requests
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
// the map: the lanes and the four states Home already uses for this page, so the two agree
const map = () => {
  const U = read('assets/us-states.json'), G = read('assets/front-guide.json')['building-materials'], F = read('assets/freight/first.json'), lanes = G.lanes.concrete.states, into = new Set(G.into.st), code = i => F.states[i][0];
  for (const [a, b] of lanes) if (F.jumps.concrete.states.some(j => j[0] === a && j[1] === b)) throw Error('a marked lane: ' + code(a) + ' ' + code(b));
  // where a lane starts and ends inside its state, and where its name stands: x, y, side
  const AT = { VA: [806, 306, 846, 296, ''], NC: [800, 356, 868, 352, ''], SC: [776, 396, 822, 404, ''], GA: [732, 432, 774, 446, ''], AL: [676, 432, 640, 468, 'e'], FL: [790, 506, 762, 540, 'e'], OK: [478, 372, 478, 356, 'm'], TX: [456, 450, 470, 480, 'm'], CA: [92, 306, 78, 336, 'm'] };
  const bend = { 'VA-NC': 22, 'SC-NC': -20, 'OK-TX': 26, 'AL-FL': 22, 'GA-FL': -20, 'TX-CA': 60 };
  let s = '<svg viewBox="8 0 959 596" aria-hidden="true">'; const st = (k, c) => `<path class="${c}" d="${U[k][3]}"/>`, ks = Object.keys(U).filter(k => k !== 'AK' && k !== 'HI');
  s += ks.filter(k => !into.has(k)).map(k => st(k, 's0')).join('') + ks.filter(k => into.has(k)).map(k => st(k, 's1')).join('');
  lanes.forEach(([a, b], i) => { const A = AT[code(a)], B = AT[code(b)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), n = bend[code(a) + '-' + code(b)], q = [((A[0] + B[0]) / 2 - dy / l * n).toFixed(1), ((A[1] + B[1]) / 2 + dx / l * n).toFixed(1)]; s += `<path class="arc" pathLength="1" style="--i:${i}" d="M${A[0]} ${A[1]}Q${q[0]} ${q[1]} ${B[0]} ${B[1]}"/><circle class="en" cx="${A[0]}" cy="${A[1]}" r="5"/>`; });
  lanes.forEach(([, b], i) => { const B = AT[code(b)]; if (lanes.findIndex(l => l[1] === b) === i) s += `<rect class="hd1" style="--i:${i}" x="${B[0] - 7}" y="${B[1] - 7}" width="14" height="14"/>`; });
  for (const k in AT) s += `<text class="nm1 ${AT[k][4]}" x="${AT[k][2]}" y="${AT[k][3] + 6}">${U[k][0]}</text>`.replace('nm1 "', 'nm1"');
  const list = lanes.map(([a, b, t]) => `<li>${F.states[a][1]} to ${F.states[b][1]}<span>${(t / 1000).toFixed(1)} million tons</span></li>`).join('');
  return { map: s + '</svg>', lanes: `<ul class="lns">${list}</ul>` };
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<main class="ld"></main>'); await p.evaluate(() => { window.__bake = 1; }); await p.addScriptTag({ path: path.join(root, 'assets/lead-building.js') });
  const out = Object.assign(map(), await p.evaluate(() => {
    const NS = 'http://www.w3.org/2000/svg', main = document.querySelector('main');
    const tidy = s => { s.querySelectorAll('[opacity="0"],.fade').forEach(e => e.remove()); return s.outerHTML.replace(/ opacity="1"/g, '').replace(/(\d\.\d\d)\d+/g, '$1').replace(/ class="[^"]*"/g, m => m.replace(/ +"$/, '"')); };
    return { stage: [['fin w', 'ld-w', 1180, 600], ['fin t', 'ld-t', 393, 470]].map(([c, id, w, h]) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', c); s.id = id; s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('aria-hidden', 'true'); main.append(s); new window.LD.stage(s).at(6, w, h, 0, true); return tidy(s); }).join('') };
  }));
  await b.close(); let behind = 0;
  { const f = 'building-materials-freight.html', file = path.join(root, f), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; }); if (now !== old) { behind++; console.log(check ? 'BEHIND' : 'wrote', f, now.length); if (!check) fs.writeFileSync(file, now); } }
  process.exit(check && behind ? 1 : 0);
})();
