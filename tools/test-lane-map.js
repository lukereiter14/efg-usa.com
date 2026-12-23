// node tools/test-lane-map.js   Checks the lane map script, its totals and the page. No browser.
// The rows below are arithmetic (1, 2, 4, 8...), built in memory to prove the adding up. They are not freight and are never written to the site.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), os = require('os'), { spawnSync } = require('child_process');
const T = require('./make-lane-map.js'), L = require('../assets/lane-map.js'), FIPS = require('./us-state-codes.js');
let n = 0; const ok = (c, m) => { n++; assert(c, m); }, no = async (p, re, m) => { n++; await assert.rejects(p, re, m); };
const HEAD = 'fr_orig,dms_origst,dms_destst,fr_dest,fr_inmode,dms_mode,fr_outmode,sctg2,trade_type,tons_2017,tons_2018,tons_2050';
const row = (a, b, mode, code, t) => [,a, b, ,, mode, , code, 1, t, t * 2, 9e9].join(',');
const at = (g, a, b) => g[T.STATES.indexOf(a) * 51 + T.STATES.indexOf(b)];
(async () => {
  const lines = [HEAD, row(18, 26, 1, 32, 1), row('18', '26', 1, 33, 2), row(26, 18, 1, 32, 4), row(26, 26, 1, 32, 8), row(1, 48, 1, 26, 16), row(1, 48, 2, 26, 1000), row(1, 48, 1, 25, 1000), '"","01","48","","","1","","26","2","32","64","1"'];
  let g = await T.read(lines, 2017);
  ok(at(g.sum[32], 'IN', 'MI') === 1 && at(g.sum[33], 'IN', 'MI') === 2, 'codes stay apart');
  ok(at(g.sum[32], 'MI', 'IN') === 4 && at(g.sum[32], 'MI', 'MI') === 8, 'direction and in-state');
  ok(at(g.sum[26], 'AL', 'TX') === 48, 'trade types add up, rail and other goods stay out, quotes and leading zeros read');
  ok(g.rows === 8 && g.kept === 6, 'rows');
  ok(at((await T.read(lines, 2018)).sum[26], 'AL', 'TX') === 96, 'the year asked for');
  await no(T.read(lines, 2031), /no column tons_2031/); await no(T.read([HEAD, row(72, 1, 1, 32, 1)], 2017), /do not know/);
  await no(T.read([HEAD, row(1, 1, 1, 32, 'x')], 2017), /no usable tons/); await no(T.read([HEAD, '1,2'], 2017), /cells/); await no(T.read([], 2017), /empty/);
  ok(T.whole(g).length > 2, 'a few rows are not the whole file');
  ok(T.official('https://faf.ornl.gov/a') && T.official('https://www.bts.gov/a') && !T.official('https://bts.gov.example.com/a') && !T.official('https://github.com/a') && !T.official(''), 'official hosts only');
  // the command line refuses the same rows and writes nothing
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lanes-')), csv = path.join(dir, 'a.csv'), had = fs.existsSync(T.DATA) && fs.readFileSync(T.DATA, 'utf8'); fs.writeFileSync(csv, lines.join('\n'));
  const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'make-lane-map.js'), csv, ...a], { encoding: 'utf8' });
  let r = run('--year', '2017', '--version', '5.0', '--from', 'https://faf.ornl.gov/x'); ok(r.status === 1 && /not the whole state file/.test(r.stderr), r.stderr);
  r = run('--version', '5.0', '--from', 'https://faf.ornl.gov/x'); ok(r.status === 1 && /--year/.test(r.stderr));
  r = run('--year', '2017', '--version', '5.0', '--from', 'https://example.com/x'); ok(r.status === 1 && /--from/.test(r.stderr));
  fs.rmSync(dir, { recursive: true }); ok((fs.existsSync(T.DATA) && fs.readFileSync(T.DATA, 'utf8')) === had, 'nothing written');

  const d = T.pack(g, { year: 2017, version: 'TEST', source: 'TEST' }), M = L.model(d);
  ok(JSON.stringify(JSON.parse(T.save(d))) === JSON.stringify(d), 'saves and reads back');
  ok(M.top('steel', 9).map(l => l.from + l.to + l.k).join() === 'MIIN4,INMI3', 'steel is two codes, in-state is not a lane');
  ok(M.top('pipe', 9).map(l => l.from + l.to + l.k).join() === 'INMI2', 'pipe'); ok(M.top('all', 1)[0].k === 48, 'all');
  const s = M.state('all', 'MI'); ok(s.leaves === 4 && s.arrives === 3 && s.stays === 8, 'one state');
  // 0.4 + 0.4 thousand tons in two codes is 1,000 tons, never nothing: rounded once, when shown
  const h = L.model(T.pack(await T.read([HEAD, row(2, 48, 1, 32, .4), row(2, 48, 1, 33, .4), row(2, 53, 1, 33, .3)], 2017), {})); ok(h.state('steel', 'AK').leaves.toFixed(3) === '1.100' && h.top('steel', 9).length === 1 && h.top('pipe', 9).length === 0, 'rounded once');
  ok(L.tons(.49) === 'under 1,000 tons' && L.tons(.5) === '1,000 tons' && L.tons(999.6) === '1.0 million tons', 'words at the edges');
  ok(L.tons(0) === 'under 1,000 tons' && L.tons(7) === '7,000 tons' && L.tons(999) === '999,000 tons' && L.tons(1000) === '1.0 million tons' && L.tons(12345) === '12.3 million tons', 'words for tons');
  ok(L.survey({ year: 2017, version: '5.7' }) && !L.survey({ year: 2022, version: '5.7' }) && L.survey({ year: 2022, version: '6.0' }), 'survey or estimate');
  const p = fs.readFileSync(T.PAGE, 'utf8'), full = T.page(p, d);
  ok(!/noindex/.test(full) && /Alabama to Texas<\/th><td>48,000 tons/.test(full) && T.page(full, null) === T.page(p, null), 'page turns on and off');
  ok(/noindex/.test(T.page(p, null)), 'no figures, no search');
  const m = fs.readFileSync(T.MAP, 'utf8'), on = T.sitemap(m, Object.assign({ made: '2026-01-01' }, d)); ok((on.match(/open-deck-lanes/g) || []).length === 1 && T.sitemap(on, null) === T.sitemap(m, null), 'sitemap');

  // the pieces the page leans on
  const US = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/us-states.json'))); ok(Object.keys(US).sort().join() === T.STATES.join() && Object.values(FIPS).every(f => US[f[0]][0] === f[1]), '51 outlines');
  for (const k of L.ORDER) ok(fs.existsSync(path.join(__dirname, '..', L.FREIGHT[k].page)), L.FREIGHT[k].page);
  for (const c of L.LIMITS) ok(fs.existsSync(path.join(__dirname, '..', 'size-weight-limits-' + US[c][0].toLowerCase().replace(/ /g, '-') + '.html')), c);
  r = spawnSync(process.execPath, [path.join(__dirname, 'make-lane-map.js'), '--check'], { encoding: 'utf8' }); ok(r.status === 0, r.stderr);

  if (had) { // the real figures
    const D = JSON.parse(had); ok(T.official(D.from) && /^[0-9a-f]{64}$/.test(D.sha256) && /^[56]\./.test(D.version) && D.year >= 2017, 'where it came from'); ok(D.states.join() === T.STATES.join(), 'states');
    for (const c of T.CODES) { ok(D.codes[c].length === 2601 && D.codes[c].every(v => v >= 0 && Math.abs(v * 1e4 - Math.round(v * 1e4)) < 1e-6), c); ok(Math.abs(D.codes[c].reduce((a, b) => a + b, 0) - D.totals[c]) <= 2, 'code ' + c + ' adds up to the total in the source file'); }
    const R = L.model(D); for (const k of L.ORDER) { let o = 0, i = 0; T.STATES.forEach(x => { const v = R.state(k, x); o += v.leaves; i += v.arrives; }); ok(Math.abs(o - i) < 1 && o > 0, k + ': what leaves equals what arrives'); }
    // read off the source file by hand: Alaska sends 2,262 tons and gets 13,654. Rounding each lane first gave 1,000 and 12,000
    if (D.version === '5.7.1' && D.year === 2024) { const a = R.state('all', 'AK'); ok(L.tons(a.leaves) === '2,000 tons' && L.tons(a.arrives) === '14,000 tons', 'Alaska ' + a.leaves + ' ' + a.arrives); ok(L.tons(R.state('all', 'WY').leaves) === '901,000 tons' && L.tons(R.state('all', 'RI').leaves) === '2.9 million tons', 'Wyoming and Rhode Island'); }
    // longer lanes: pairs well clear of the 500 mile line on both sides, and OH+IN, whose letters hide an HI
    const U = US, far = L.longer(U); for (const [a, b, y] of [['OH', 'IN', 0], ['OH', 'IL', 0], ['PA', 'NJ', 0], ['TX', 'LA', 0], ['TX', 'CA', 1], ['WA', 'CA', 1], ['IL', 'TX', 1], ['AK', 'WA', 1], ['HI', 'CA', 1], ['MI', 'MI', 0]]) ok(far(a, b) === !!y && far(b, a) === !!y, a + ' ' + b);
    for (const k of L.ORDER) for (const f of [null, far]) {
      const count = f ? L.DRAWN_LONG : L.DRAWN, a = R.drawn(k, count, f), top = R.top(k, count, f), all = R.top(k, 2550, f), key = l => l.from + l.to + l.k;
      ok(top.every((l, i) => key(l) === key(a[i])), k + ': the busiest are drawn first');
      ok(a.every(l => l.k > 0 && l.k === L.FREIGHT[k].codes.reduce((t, c) => t + D.codes[c][D.states.indexOf(l.from) * 51 + D.states.indexOf(l.to)], 0) && (!f || f(l.from, l.to))), k + ': every line is a figure in the file');
      ok(T.STATES.every(s => { const b = all.find(l => l.from === s); return !b || a.some(l => key(l) === key(b)); }) && a.slice(count).every(l => key(all.find(x => x.from === l.from)) === key(l)), k + ': the rest are each state\'s busiest lane out');
      ok(new Set(a.map(l => l.from + l.to)).size === a.length, k + ': no lane twice');
    }
    console.log('real data: version ' + D.version + ', ' + D.year);
  } else console.log('NO DATA FILE YET: assets/lane-map-data.json is missing, the real figures were not checked');
  console.log(n + ' checks passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
