// Draws the market from tools/data/market.json: assets/market-data.json (what the portal, its sample and the Monday reports read) and the parts of open-deck-market.html between the mr: marks.
//   node tools/get-market-data.mjs           first: fetch the newest figures
//   node tools/make-insights.js              then: draw
//   node tools/make-insights.js --check      say if the page or the file is behind
// No libraries, no AI. The words come from the rules in assets/market-report.js. What trucking charges is in the file as steps with no figure (tools/price-shape.js).
'use strict';
const fs = require('fs'), path = require('path'), R = require('../assets/market-report.js');
const root = path.join(__dirname, '..'), at = f => path.join(root, f), SRC = at('tools/data/market.json'), PAGE = at('open-deck-market.html'), FEED = at('assets/market-data.json'), PORTAL = at('assets/portal-market.js');

function feed(src) {
  const out = { _how: 'Written by tools/make-insights.js from tools/data/market.json. Do not edit. price holds steps on a picture, not figures.', read: src.read, series: {}, price: (({ source, page, from, steps }) => ({ name: 'Long-distance specialized trucking', source, page, from, steps }))(src.series.price) };
  for (const k in src.series) if (k !== 'price') { const { name, source, page, every, from, preliminary, starts, hi, lo, v } = src.series[k], cut = every === 'week' ? 0 : Math.max(0, v.length - 252); out.series[k] = { name, source, page, every, from: cut ? R.add(from, cut) : from, starts, hi, lo, ...(preliminary ? { preliminary } : {}), v: v.slice(cut) }; }
  return out;
}

/* Open deck tons by state, 2022: the newest survey year. Made from the freight file and the outlines the site already carries */
const PLAIN = { steel: 'Steel and other metals', fabricated: 'Pipe, tanks and structures', wood: 'Lumber and panels', machinery: 'Machinery', boats: 'Boats and rail equipment' };
function map() {
  const d = JSON.parse(fs.readFileSync(at('assets/freight/first.json'), 'utf8')), land = JSON.parse(fs.readFileSync(at('assets/front-land.json'), 'utf8')).states, g = d.open.groups, sum = (k, i) => g.reduce((t, x) => t + d.sums.states[k][x][i], 0);
  const S = d.states.map((s, i) => ({ code: s[0], name: s[1], out: sum('leaves', i), in: sum('arrives', i) })).filter(s => land[s.code] && !/^(AK|HI|DC)$/.test(s.code)), by = k => S.slice().sort((a, b) => b[k] - a[k]), out = by('out'), max = out[0].out, mil = v => (v / 1000).toFixed(1) + 'M';
  /* outlines at a tenth of their size: every point is worked out in full first, so neighbours still meet */
  const small = p => { let x = 0, y = 0, X = 0, Y = 0, mode = '', out = '', sx = 0, sy = 0; for (const m of p.matchAll(/([MmLlHhVvZz])|(-?\d+(?:\.\d+)?)[ ,]*(-?\d+(?:\.\d+)?)/g)) { if (m[1]) { mode = m[1]; if (/z/i.test(mode)) { out += 'z'; x = sx; y = sy; X = Math.round(x / 10); Y = Math.round(y / 10); } else if (/[hv]/i.test(mode)) throw new Error('An outline has a turn this does not know: ' + mode); continue; } const a = /[ML]/.test(mode); x = a ? +m[2] : x + +m[2]; y = a ? +m[3] : y + +m[3]; const nx = Math.round(x / 10), ny = Math.round(y / 10); if (/m/i.test(mode)) { out += 'M' + nx + ' ' + ny; sx = x; sy = y; mode = a ? 'L' : 'l'; } else if (nx !== X || ny !== Y) out += 'l' + (nx - X) + ' ' + (ny - Y); X = nx; Y = ny; } return out.replace(/ -/g, '-').replace(/l-/g, 'l-'); }, at5 = v => Math.min(5, 1 + Math.floor(v / max * 5));
  const paths = S.map(s => { const p = land[s.code].find(x => typeof x === 'string' && /^M-?\d/.test(x)); return `<path class="s${at5(s.out)}" d="${small(p)}"/>`; }).join(''), list = (k, L) => L.slice(0, 6).map(s => `<li><span>${s.name}</span><b>${mil(s[k])}</b><i><u style="width:${(s[k] / L[0][k] * 100).toFixed(1)}%"></u></i></li>`).join('');
  const lim = [1e9, 1e9, -1e9, -1e9]; for (const d2 of paths.matchAll(/ d="([^"]*)"/g)) { let x = 0, y = 0; for (const m of d2[1].matchAll(/([Ml])(-?\d+) ?(-?\d+)|z/g)) { if (!m[1]) continue; if (m[1] === 'M') { x = +m[2]; y = +m[3]; } else { x += +m[2]; y += +m[3]; } lim[0] = Math.min(lim[0], x); lim[1] = Math.min(lim[1], y); lim[2] = Math.max(lim[2], x); lim[3] = Math.max(lim[3], y); } }
  const box = [lim[0] - 2, lim[1] - 2, lim[2] - lim[0] + 4, lim[3] - lim[1] + 4].join(' ');
  const tons = g.map(x => [PLAIN[x], d.totals[x]]).sort((a, b) => b[1] - a[1]), all = tons.reduce((t, x) => t + x[1], 0), arr = by('in');
  return `<h3 class="mr-big">${out[0].name} ships more open deck freight to other states than anyone. ${arr[0].name} takes in the most.</h3>
      <div class="mr-map"><svg viewBox="${box}" role="img" aria-label="Map of the states by open deck tons shipped to other states by truck. Highest: ${out.slice(0, 5).map(s => s.name).join(', ')}.">${paths}</svg>
      <div><h4>Ships to other states, tons a year</h4><ol>${list('out', out)}</ol></div><div><h4>Takes in from other states</h4><ol>${list('in', arr)}</ol></div></div>
      <div><div class="mr-mixbar" aria-hidden="true">${tons.map((t, i) => `<i class="mr-c${i + 1}" style="width:${(t[1] / all * 100).toFixed(2)}%"></i>`).join('')}</div>
      <ul class="mr-mix" aria-label="What it is">${tons.map((t, i) => `<li class="mr-c${i + 1}"><i></i><b>${Math.round(t[1] / all * 100) || '1'}%</b><span>${t[0]}</span></li>`).join('')}</ul></div>
      <p class="mr-by">Metals, metal goods, wood products, machinery, boats and rail equipment moved by truck. Federal freight survey, 2022, the newest there is. <a href="open-deck-lanes.html">See the freight lane map</a></p>`;
}

const CHARTS = [['gap'], ['board'], ['steel'], ['orders'], ['building'], ['homes'], ['stock'], ['price'], ['tonnage'], ['trucks'], ['diesel']];
function parts(D, note) {
  const wire = R.wire(note, D.read);
  const f = (id, c) => R.fig(D, id, { today: D.read }, c), chap = (id, name, line, body) => `
    <section class="mr-ch" aria-labelledby="mr-${id}"><div class="mr-chn"><h2 id="mr-${id}">${name}</h2><p>${line}</p></div><div class="mr-chb">${body}</div></section>`;
  return {
    lead: '<div class="mr-open">' + R.leadHtml(D, D.read, 'h1') + R.tilesHtml(D, D.read) + '</div><div id="mr-w">' + wire + '</div><div class="mr-two">' + f('gap', 'big') + f('board') + '</div>',
    chapters: chap('ch1', 'What fills open decks', 'Mills, machine builders and job sites decide how much open deck freight there is.', f('steel', 'wide') + f('orders') + f('building') + f('homes') + f('stock')) +
      chap('ch2', 'Trucks and fuel', 'What trucking charges, how much freight moves, how many trucks fleets buy and what fuel costs.', f('price', 'wide') + f('tonnage') + f('trucks') + f('diesel', 'wide')) +
      chap('ch3', 'Where it moves', 'Where open deck freight is made, and where it is headed.', map()),
    foot: R.foot(D, CHARTS, wire ? note : null, '', D.read)
  };
}
function fill(html, p) {
  for (const k in p) { const a = `<!--mr:${k}-->`, b = `<!--/mr:${k}-->`, i = html.indexOf(a), j = html.indexOf(b); if (i < 0 || j < i) throw new Error('The page lost its mark ' + a); html = html.slice(0, i + a.length) + p[k] + html.slice(j); }
  return html;
}
/* The portal keeps a small copy of the headline and the six figures in its own script, for the day the files do not come. Every line in it carries its month */
function spare(js, D) { const a = js.indexOf('/*spare*/'), b = js.indexOf('/*end*/'); if (a < 0 || b < a) throw new Error('assets/portal-market.js lost its spare mark'); return js.slice(0, a + 9) + JSON.stringify({ through: R.line(D, 'steel').last, html: '<div class="mr-open">' + R.leadHtml(D, D.read, 'h2') + R.tilesHtml(D) + '</div>' }) + js.slice(b); }
module.exports = { feed, parts, fill, spare, CHARTS };

if (require.main === module) {
  const D = feed(JSON.parse(fs.readFileSync(SRC, 'utf8'))), text = JSON.stringify(D, null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (m, a) => '[' + a.replace(/\s+/g, '') + ']') + '\n', html = fs.readFileSync(PAGE, 'utf8');
  if (!R.sound(D)) { console.error('The file is not whole.'); process.exit(1); }
  const out = fill(html, parts(D, JSON.parse(fs.readFileSync(at('assets/market-note.json'), 'utf8')))), js = fs.readFileSync(PORTAL, 'utf8'), kept = spare(js, D);
  if (process.argv[2] === '--check') { const late = [out === html ? '' : 'open-deck-market.html', fs.existsSync(FEED) && fs.readFileSync(FEED, 'utf8') === text ? '' : 'assets/market-data.json', kept === js ? '' : 'assets/portal-market.js'].filter(Boolean); console.log(late.length ? 'OUT OF DATE ' + late.join(' and ') + ': run node tools/make-insights.js' : 'the page and the portal match the file'); process.exit(late.length ? 1 : 0); }
  fs.writeFileSync(PAGE, out); fs.writeFileSync(FEED, text); fs.writeFileSync(PORTAL, kept); console.log(R.lead(D).head + '\n' + R.lead(D).take);
}
