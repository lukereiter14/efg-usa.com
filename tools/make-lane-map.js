// Turns the official Freight Analysis Framework state file into assets/lane-map-data.json, and writes the tables on open-deck-lanes.html from it.
//
// 1. Download the state database (CSV, zipped) from the source, https://faf.ornl.gov/faf5/ or https://www.bts.gov/faf.
//    BTS now also lists version 6 (2022 survey) at https://faf.ornl.gov/faf6/data/Download_Files/ZIP/FAF6.0_State.zip. The script takes either; it stops if a column is not where it expects it. Never from a copy on another site.
// 2. node tools/make-lane-map.js <file.csv or file.zip> --year <year> --version <as printed on the source page> --from <the address it was downloaded from>
//      The year has to be one the source calls a survey year or an estimate. The file also holds forecasts, so the script asks and does not guess.
// 3. node tools/test-lane-map.js && node tools/test-lane-map-page.js
//
// node tools/make-lane-map.js          writes the page again from the data file already here
// node tools/make-lane-map.js --check  exits 1 if the page no longer matches the data file
//
// With no data file the page says the figures are not in, stays out of search and out of the sitemap. Making the data file turns all three around.
'use strict';
const fs = require('fs'), path = require('path'), readline = require('readline'), crypto = require('crypto'), { spawn } = require('child_process');
const FIPS = require('./us-state-codes.js'), L = require('../assets/lane-map.js');
const root = path.join(__dirname, '..'), DATA = path.join(root, 'assets', 'lane-map-data.json'), PAGE = path.join(root, 'open-deck-lanes.html'), MAP = path.join(root, 'sitemap.xml');
const STATES = Object.values(FIPS).map(s => s[0]).sort(), CODES = L.FREIGHT.all.codes, TRUCK = '1';
const NAME = Object.fromEntries(Object.values(FIPS)), two = s => s.trim().padStart(2, '0');

function cells(line) {
  if (line.indexOf('"') < 0) return line.split(',');
  const out = []; let s = '', q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { s += '"'; i++; } else q = !q; } else if (c === ',' && !q) { out.push(s); s = ''; } else s += c; }
  out.push(s); return out;
}
// Adds up the truck tons for our goods, by state of origin and destination. The FAF5 user guide: tons are thousands of tons, dms_mode 1 is truck. Imports and exports count for the part of the trip inside the country.
async function read(lines, year) {
  let at = null, rows = 0, kept = 0; const n = STATES.length, sum = Object.fromEntries(CODES.map(c => [c, new Float64Array(n * n)]));
  const seen = { from: new Set(), to: new Set(), codes: new Set(), modes: new Set() };
  for await (const raw of lines) {
    const line = raw.replace(/^\uFEFF/, '').replace(/\r$/, ''); if (!line) continue;
    const r = cells(line);
    if (!at) {
      const head = r.map(h => h.trim().toLowerCase()), want = { from: 'dms_origst', to: 'dms_destst', mode: 'dms_mode', code: 'sctg2', tons: 'tons_' + year };
      at = { width: head.length };
      for (const k in want) { at[k] = head.indexOf(want[k]); if (at[k] < 0) throw new Error('the file has no column ' + want[k] + '. It has: ' + head.join(', ')); }
      continue;
    }
    rows++;
    if (r.length !== at.width) throw new Error('row ' + rows + ' has ' + r.length + ' cells, the heading has ' + at.width);
    const from = FIPS[two(r[at.from])], to = FIPS[two(r[at.to])], code = two(r[at.code]), mode = String(+r[at.mode]);
    if (from) seen.from.add(from[0]); if (to) seen.to.add(to[0]); seen.codes.add(code); seen.modes.add(mode);
    if (mode !== TRUCK || !sum[code]) continue;
    if (!from || !to) throw new Error('row ' + rows + ' has a state number we do not know: ' + r[at.from] + ' to ' + r[at.to]);
    const t = r[at.tons].trim() === '' ? NaN : +r[at.tons]; if (!(t >= 0)) throw new Error('row ' + rows + ' has no usable tons: "' + r[at.tons] + '"');
    sum[code][STATES.indexOf(from[0]) * n + STATES.indexOf(to[0])] += t; kept++;
  }
  if (!at) throw new Error('the file is empty');
  return { sum, rows, kept, seen };
}
// The whole official file or nothing: a cut-off download or a sample must not become a page.
function whole(got) {
  const s = got.seen, bad = [];
  if (s.from.size !== 51 || s.to.size !== 51) bad.push('states: ' + s.from.size + ' sending, ' + s.to.size + ' receiving, expected 51 and 51');
  if (s.codes.size < 40) bad.push('kinds of goods: ' + s.codes.size + ', expected more than 40');
  if (s.modes.size < 5) bad.push('ways of moving: ' + s.modes.size + ', expected at least 5');
  CODES.forEach(c => { if (!got.sum[c].some(v => v > 0)) bad.push('no truck tons for code ' + c); });
  return bad;
}
function pack(got, about) {
  // Kept to a tenth of a ton, so figures are rounded once, when shown. What leaves and arrives is added up here from the unrounded tons.
  const codes = {}, totals = {}, leaves = {}, arrives = {}, n = STATES.length, ton = v => Math.round(v * 1e4) / 1e4;
  CODES.forEach(c => { const g = got.sum[c], out = new Array(n).fill(0), into = new Array(n).fill(0); g.forEach((v, i) => { const a = Math.floor(i / n), b = i % n; if (a !== b) { out[a] += v; into[b] += v; } }); leaves[c] = out.map(ton); arrives[c] = into.map(ton); codes[c] = Array.from(g, ton); totals[c] = Math.round(got.sum[c].reduce((a, b) => a + b, 0)); });
  return Object.assign({ unit: 'thousand tons, truck' }, about, { states: STATES, totals, leaves, arrives, codes });
}
const official = u => { try { const h = new URL(u).hostname; return h === 'faf.ornl.gov' || h === 'bts.gov' || h.endsWith('.bts.gov'); } catch (e) { return false; } };
function save(d) { return JSON.stringify(Object.assign({}, d, { codes: 0 })).replace('"codes":0', '"codes":{\n' + CODES.map(c => '"' + c + '":[' + d.codes[c].join(',') + ']').join(',\n') + '\n}') + '\n'; }

// ---- the page
const US = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'us-states.json')));
const lane = l => '<tr><th scope="row">' + NAME[l.from] + ' to ' + NAME[l.to] + '</th><td>' + L.tons(l.k) + '</td></tr>';
function tables(d) {
  const M = L.model(d), when = d.year + (L.survey(d) ? ' survey' : ' estimate');
  return L.ORDER.map((k, i) => { const F = L.FREIGHT[k]; return '      <details' + (i ? '' : ' open') + '><summary>' + F.name + ': busiest lanes between states</summary>' + (F.note ? '<p>' + F.note + '</p>' : '') + '<table class="ln"><thead><tr><th scope="col">Lane</th><th scope="col">By truck, ' + when + '</th></tr></thead><tbody>' + M.top(k, 10).map(lane).join('') + '</tbody></table></details>'; }).join('\n') +
    '\n      <details><summary>' + L.FREIGHT.all.name + ': busiest longer lanes</summary><p>Lanes of ' + L.LONG + ' miles or more, straight between the dots on the map.</p><table class="ln"><thead><tr><th scope="col">Lane</th><th scope="col">By truck, ' + when + '</th></tr></thead><tbody>' + M.top('all', 10, L.longer(US)).map(lane).join('') + '</tbody></table></details>' +
    '\n      <details><summary>Every state: what leaves and what arrives</summary><p>All the goods above together.</p><table class="st"><thead><tr><th scope="col">State</th><th scope="col">Leaves for other states</th><th scope="col">Most goes to</th><th scope="col">Arrives from other states</th><th scope="col">Most comes from</th></tr></thead><tbody>' +
    STATES.slice().sort((a, b) => NAME[a] < NAME[b] ? -1 : 1).map(s => { const v = M.state('all', s), c = (k, t) => '<td data-k="' + k + '">' + t + '</td>'; return '<tr><th scope="row">' + NAME[s] + '</th>' + c('Leaves for other states', L.tons(v.leaves)) + c('Most goes to', v.out[0] ? NAME[v.out[0].to] : 'None of 1,000 tons') + c('Arrives from other states', L.tons(v.arrives)) + c('Most comes from', v.into[0] ? NAME[v.into[0].from] : 'None of 1,000 tons') + '</tr>'; }).join('') + '</tbody></table></details>';
}
const between = (t, tag, body) => { const a = '<!--' + tag + '-->', b = '<!--/' + tag + '-->', i = t.indexOf(a), j = t.indexOf(b); if (i < 0 || j < i) throw new Error('the page lost its ' + tag + ' marks'); return t.slice(0, i + a.length) + body + t.slice(j); };
function page(t, d) {
  t = between(t, 'robots', d ? '' : '<meta name="robots" content="noindex">');
  t = between(t, 'tables', d ? '\n' + tables(d) + '\n      ' : '\n      <p>The federal figures are not in yet, so there is nothing to show here.</p>\n      ');
  return between(t, 'edition', d ? ' This page uses version ' + d.version + ', ' + (L.survey(d) ? 'the ' + d.year + ' survey year' : 'the estimate for ' + d.year) + '.' : '');
}
function sitemap(t, d) {
  const line = / *<url><loc>https:\/\/efg-usa\.com\/open-deck-lanes\.html<\/loc>.*<\/url>\n/;
  t = t.replace(line, '');
  return d ? t.replace('</urlset>', '  <url><loc>https://efg-usa.com/open-deck-lanes.html</loc><lastmod>' + d.made + '</lastmod></url>\n</urlset>') : t;
}
module.exports = { read, whole, pack, save, page, sitemap, tables, official, cells, STATES, CODES, DATA, PAGE, MAP };

async function main(args) {
  const flag = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1]; }, file = args[0] && !args[0].startsWith('--') ? args[0] : null;
  if (file) {
    const year = +flag('year'), version = flag('version'), from = flag('from');
    if (!(year >= 2017 && year < new Date().getFullYear())) throw new Error('--year: the year to show, 2017 or later and already over');
    if (!/^[56](\.\d+)+$/.test(version || '')) throw new Error('--version: as printed on the source page, for example 5.x.x or 6.x');
    if (!official(from || '')) throw new Error('--from: the address it was downloaded from, on faf.ornl.gov or bts.gov');
    const hash = crypto.createHash('sha256'); await new Promise((ok, no) => fs.createReadStream(file).on('data', b => hash.update(b)).on('end', ok).on('error', no));
    let input = fs.createReadStream(file), done = Promise.resolve();
    if (/\.zip$/i.test(file)) { const p = spawn('unzip', ['-p', file, '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] }); input = p.stdout; done = new Promise((ok, no) => p.on('close', c => c ? no(new Error('unzip stopped with ' + c)) : ok())); }
    const got = await read(readline.createInterface({ input, crlfDelay: Infinity }), year); await done;
    const bad = whole(got); if (bad.length) throw new Error('this is not the whole state file, nothing written.\n  ' + bad.join('\n  '));
    const d = pack(got, { source: 'Freight Analysis Framework, Bureau of Transportation Statistics and Federal Highway Administration', version, year, from, sha256: hash.digest('hex'), made: new Date().toISOString().slice(0, 10) });
    fs.writeFileSync(DATA, save(d)); console.log(got.rows + ' rows read, ' + got.kept + ' used. Thousand tons by truck, by code, to compare with the source\'s own table:', d.totals);
  }
  const d = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA)) : null, now = fs.readFileSync(PAGE, 'utf8'), map = fs.readFileSync(MAP, 'utf8'), next = page(now, d), nextMap = sitemap(map, d);
  if (args.includes('--check')) { if (next !== now || nextMap !== map) throw new Error('open-deck-lanes.html or sitemap.xml does not match the data file. Run node tools/make-lane-map.js'); return console.log('page matches' + (d ? '' : ', no data file yet')); }
  fs.writeFileSync(PAGE, next); fs.writeFileSync(MAP, nextMap); console.log(d ? 'page written' : 'no data file: page written without figures');
}
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
