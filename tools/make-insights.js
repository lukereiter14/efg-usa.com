// Writes the trend, the cycle and the moves into open-deck-market.html from the official file in tools/data, and the same line for the Market section of the portal into assets/market-trend.json. No libraries.
//   node tools/make-insights.js --get         download the newest official file, then rebuild (needs fred.stlouisfed.org; behind a proxy put NODE_USE_ENV_PROXY=1 in front)
//   node tools/make-insights.js new.csv       take a file you saved from that address, then rebuild
//   node tools/make-insights.js               rebuild from the file already here
//   node tools/make-insights.js --check       say if the page or the portal's file is behind
'use strict';
const fs = require('fs'), path = require('path'), R = require('../assets/insights.js');
const root = path.join(__dirname, '..'), SRC = path.join(__dirname, 'data/insights-source.json'), PAGE = path.join(root, 'open-deck-market.html'), FEED = path.join(root, 'assets/market-trend.json'), MONTHS = 120, SHORT = 60;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function parse(text, id) {
  const lines = text.trim().split(/\r?\n/), head = lines.shift();
  if (!/^(observation_date|DATE),/i.test(head) || head.split(',')[1].trim() !== id) throw new Error('This is not the FRED file for ' + id + '. Its first line is: ' + head.slice(0, 80));
  const rows = lines.map(l => { const m = /^(\d{4}-\d\d)-01,(\d+(?:\.\d+)?)$/.exec(l.trim()); if (!m) throw new Error('A line has no month or no value: ' + l); return [m[1], +m[2]]; }).filter(r => r[0] >= '2014-01');
  rows.forEach((r, i) => { if (!i) return; const [y, m] = rows[i - 1][0].split('-').map(Number), next = m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0'); if (r[0] !== next) throw new Error('A month is missing after ' + rows[i - 1][0]); });
  if (rows.length < MONTHS + 14) throw new Error('Only ' + rows.length + ' months. The chart needs ' + (MONTHS + 14) + '.');
  return rows;
}

function parts(rows, src) {
  const all = R.trend(rows), st = R.now(all), cut = all.length - MONTHS, t = all.slice(cut), n = t.length - 1;
  const hi = Math.max(...t.map(p => p.v), 1) * 1.1, lo = Math.min(...t.map(p => p.v), -1) * 1.6, y = v => +((hi - v) / (hi - lo) * 100).toFixed(2), x = i => +(i / n * 1000).toFixed(1), mid = y(0);
  const line = t.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p.v)).join(''), area = line + `L1000 ${mid}L0 ${mid}Z`;
  const data = t.map((p, i) => [p.m, y(p.v), R.say(all, cut + i)]);
  const years = t.map((p, i) => [p.m, i]).filter(([m]) => m.endsWith('-01')).map(([m, i]) => `<span style="left:${(i / n * 100).toFixed(2)}%">${m.slice(0, 4)}</span>`).join('');
  const grid = t.map((p, i) => p.m.endsWith('-01') ? `M${x(i)} 0V100` : '').join('');
  const top = t.reduce((a, p, i) => p.v > t[a].v ? i : a, 0), low = t.reduce((a, p, i) => p.v < t[a].v ? i : a, 0);
  const mark = (i, w, cls) => `<span class="in-tag ${cls}" style="left:${(i / n * 100).toFixed(2)}%;top:${y(t[i].v)}%">${w}<b>${R.month(t[i].m).replace(/^(\w{3})\w*/, '$1')}</b></span>`;
  const f = st.phase, last = R.month(st.last);
  // the lap, one quarter each: up to the middle, up to the top, down to the middle, down to the bottom
  const Q = ['M0 92C40 92 70 72 100 50', 'M0 50C30 28 60 8 100 8', 'M0 8C40 8 70 28 100 50', 'M0 50C30 72 60 92 100 92'];
  const chart = `
    <p class="in-when">Newest figures: ${last}</p>
    <h2 class="in-head" id="in-h">${f.head}</h2>
    <p class="in-what">The line shows what long-distance specialized trucking charges, flatbed included, against the same months a year before, averaged over three months. Higher usually means trucks are harder to get.</p>
    <p class="in-read" aria-live="off"><span class="mse">Move along the line to read any month.</span><span class="tch">Tap or slide along the line to read any month.</span></p>
    <div class="in-chart">
      <div class="in-ends" aria-hidden="true"><span style="top:0">Tighter</span><span class="same" style="top:${mid}%">Same as the year before</span><span style="top:100%">Looser</span></div>
      <div class="in-plot" role="slider" tabindex="0" aria-label="Trucking against the year before, three month average" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${n}" aria-valuetext="${R.span(st.last)}: ${data[n][2]}">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><clipPath id="in-a"><path d="M0 0H1000V${mid}H0Z"/></clipPath><clipPath id="in-b"><path d="M0 ${mid}H1000V100H0Z"/></clipPath>
          <path class="g" d="${grid}"/><g class="hi" clip-path="url(#in-a)"><path class="f" d="${area}"/><path class="l" d="${line}"/></g><g class="lo" clip-path="url(#in-b)"><path class="f" d="${area}"/><path class="l" d="${line}"/></g><path class="z" d="M0 ${mid}H1000"/></svg>
        ${mark(top, 'Highest ', 'up')}${mark(low, 'Lowest ', 'dn')}
        <i class="in-end" style="top:${data[n][1]}%"></i><i class="in-hair"></i><i class="in-dot"></i>
      </div>
      <div class="in-years" aria-hidden="true">${years}</div>
    </div>
    <p class="in-key"><span class="hi">Above: tighter than the year before</span><span class="lo">Below: looser than the year before</span></p>
    <div class="in-cyc">
      <div class="in-say"><h2 id="cycle">Where we are in the cycle</h2><p class="in-ph">${f.name} since ${R.month(st.since)}</p><p>${f.means}</p></div>
      <ol class="in-track">${R.PHASES.map((p, i) => `<li${p === f ? ' class="on" aria-current="step"' : ''}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="m" d="M0 50H100"/><path class="c" d="${Q[i]}"/></svg>${p === f ? `<em class="in-now${p.over ? ' low' : ''}">Now</em>` : ''}<b>${p.name}</b><span>${p.where}</span></li>`).join('')}</ol>
    </div>
    <script type="application/json" id="in-data">${JSON.stringify(data)}</script>
    `;
  const li = (m, s) => `<li${s ? ` data-season="${s.id}" hidden` : ''}><h3>${m[0]}</h3><p>${m[1]}</p><p class="in-why">${s ? s.name : f.name + ' market'}</p></li>`;
  const moves = '\n      ' + f.moves.map(m => li(m)).concat(...R.SEASONS.map(s => s.moves.map(m => li(m, s)))).join('\n      ') + '\n      ';
  // the chart again, in words: months that say the same thing are put together
  const runs = []; data.forEach(d => { const r = runs[runs.length - 1]; if (r && r[2] === d[2]) r[1] = d[0]; else runs.push([d[0], d[0], d[2]]); });
  const words = `<table><thead><tr><th scope="col">Three months ending</th><th scope="col">Against the year before</th></tr></thead><tbody>${runs.reverse().map(r => `<tr><th scope="row">${R.month(r[0])}${r[0] === r[1] ? '' : ' to ' + R.month(r[1])}</th><td>${r[2][0].toUpperCase() + r[2].slice(1)}</td></tr>`).join('')}</tbody></table>`;
  const [ry, rm, rd] = src.read.split('-'), source = `<a href="${src.page}" rel="noopener">${esc(src.title)}</a>, series ${src.id}, ${src.publisher}. Newest month: ${last}. Read ${R.month(ry + '-' + rm).split(' ')[0]} ${+rd}, ${ry}.`;
  return { chart, moves, words, source };
}

// the last five years of the same line, the same reading and the season, for assets/portal-market.js. Heights on a picture, never a figure
function feed(rows, src) {
  const all = R.trend(rows), st = R.now(all), p = parts(rows, src).chart, data = JSON.parse(/id="in-data">(.*?)<\/script>/.exec(p)[1]).slice(-SHORT);
  return JSON.stringify({
    _how: 'Written by tools/make-insights.js. Do not edit: change the words in assets/insights.js, then run it. points: month and height on the picture, 0 is the top.',
    last: st.last, phase: st.phase.id, head: st.phase.plain, line: st.phase.line, mid: +/class="same" style="top:([\d.]+)%/.exec(p)[1], points: data.map(d => [d[0], d[1]]),
    seasons: R.SEASONS.map(s => ({ from: s.from, when: s.when, now: s.now })),
    source: { name: 'US Bureau of Labor Statistics, producer prices for long-distance specialized trucking', when: R.month(st.last), url: src.page }
  }, null, 1).replace(/\[\s+("[\d-]+"),\s+([\d.]+)\s+\]/g, '[$1, $2]') + '\n';
}

function fill(html, p) {
  for (const k in p) { const a = `<!--in:${k}-->`, b = `<!--/in:${k}-->`, i = html.indexOf(a), j = html.indexOf(b); if (i < 0 || j < i) throw new Error('The page lost its mark ' + a); html = html.slice(0, i + a.length) + p[k] + html.slice(j); }
  return html;
}
module.exports = { parse, parts, fill, feed, MONTHS };

if (require.main === module) (async () => {
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8')), file = path.join(root, src.file), arg = process.argv[2], old = fs.readFileSync(file, 'utf8');
  let text = old;
  if (arg === '--get') { const r = await fetch(src.download).catch(e => { throw new Error('Could not reach ' + src.download + ' (' + ((e.cause && (e.cause.code || e.cause.message)) || e.message) + ').\nBehind a proxy: NODE_USE_ENV_PROXY=1 node tools/make-insights.js --get\nOr save that address as a file in your browser, then: node tools/make-insights.js path/to/file.csv'); }); if (!r.ok) throw new Error(src.download + ' answered ' + r.status); text = await r.text(); }
  else if (arg && arg !== '--check') text = fs.readFileSync(arg, 'utf8');
  const rows = parse(text, src.id);
  if (text !== old) {
    const was = parse(old, src.id).pop()[0], is = rows[rows.length - 1][0];
    if (is < was) throw new Error('The new file ends in ' + is + ', older than the one here (' + was + ').');
    const d = new Date(); src.read = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); delete src.readNote;
  }
  const html = fs.readFileSync(PAGE, 'utf8'), out = fill(html, parts(rows, src)), trend = feed(rows, src);
  if (arg === '--check') { const late = [out === html ? '' : 'open-deck-market.html', fs.existsSync(FEED) && fs.readFileSync(FEED, 'utf8') === trend ? '' : 'assets/market-trend.json'].filter(Boolean); console.log(late.length ? 'OUT OF DATE ' + late.join(' and ') + ': run node tools/make-insights.js' : 'the page and the portal match the file'); process.exit(late.length ? 1 : 0); }
  if (text !== old) { fs.writeFileSync(file, 'observation_date,' + src.id + '\n' + rows.map(r => r[0] + '-01,' + r[1].toFixed(3)).join('\n') + '\n'); fs.writeFileSync(SRC, JSON.stringify(src, null, 2) + '\n'); }
  fs.writeFileSync(PAGE, out); fs.writeFileSync(FEED, trend); const s = R.now(R.trend(rows)); console.log('Newest month ' + s.last + '. ' + s.phase.name + ' since ' + s.since + '.');
})().catch(e => { console.error(e.message); process.exit(1); });
