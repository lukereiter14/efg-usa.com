// Fetches every public series behind the market pages into tools/data/market.json. Plain code: no AI, no key, no libraries.
//   node tools/get-market-data.mjs           (behind a proxy put NODE_USE_ENV_PROXY=1 in front)
//   node tools/get-market-data.mjs --from=folder   rebuild from files saved before: get-<series>.csv, get-<series>.json, get-bts.json
// It checks each file and writes all of it or nothing: a wrong file, a missing month, or a newest month older than the one we have stops the run.
// Then run node tools/make-insights.js, which draws the pages from this one file. tools/PORTAL-MARKET.md has the whole routine.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import price from './price-shape.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'data/market.json'), from = (process.argv.find(a => a.startsWith('--from=')) || '').slice(7);
const wait = ms => new Promise(r => setTimeout(r, ms)), MONTHS = 252, WEEKS = 157;
const fred = id => ({ kind: 'fred', id, page: 'https://fred.stlouisfed.org/series/' + id, url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id });
const bls = id => ({ kind: 'bls', id, page: 'https://www.bls.gov/ces/data/', url: 'https://api.bls.gov/publicAPI/v1/timeseries/data/' + id });
const bts = id => ({ kind: 'bts', id, page: 'https://data.bts.gov/d/bw6n-ddqk', url: 'https://data.bts.gov/resource/bw6n-ddqk.json?' + new URLSearchParams({ $select: 'obs_date,tsi_freight,truck_d11', $order: 'obs_date', $limit: '5000' }) });
const via = ', by way of FRED', FED = 'Federal Reserve Board, industrial production (G.17)' + via, CEN = 'US Census Bureau, ';
// key, what it is in words, where it comes from, who made it, scale
const SERIES = [
  ['steel', 'Iron and steel output', fred('IPG3311A2S'), FED],
  ['orders', 'New orders for machinery', fred('A33SNO'), CEN + 'manufacturers\u2019 orders (M3)' + via],
  ['machinery', 'Machinery output', fred('IPG333S'), FED],
  ['heavy', 'Farm, construction and mining machinery output', fred('IPG3331S'), FED],
  ['wood', 'Lumber and wood product output', fred('IPG321S'), FED],
  ['nonres', 'Nonresidential construction spending', fred('TLNRESCONS'), CEN + 'construction spending' + via],
  ['highway', 'Highway and street construction spending', fred('TLHWYCONS'), CEN + 'construction spending' + via],
  ['plants', 'Factory construction spending', fred('TLMFGCONS'), CEN + 'construction spending' + via],
  ['starts', 'Housing starts', fred('HOUST'), 'US Census Bureau and HUD, new residential construction' + via],
  ['stock', 'Business inventories to sales', fred('ISRATIO'), CEN + 'trade inventories and sales' + via],
  ['jobs', 'Specialized freight trucking jobs', bls('CES4348420001'), 'US Bureau of Labor Statistics, employment by industry'],
  ['sales', 'Heavy truck sales', fred('HTRUCKSSAAR'), 'US Bureau of Economic Analysis' + via, 1000],
  ['tonnage', 'Truck tonnage, all trailers', bts('truck_d11'), 'US Bureau of Transportation Statistics, from the American Trucking Associations report'],
  ['diesel', 'Diesel, US average', fred('GASDESW'), 'US Energy Information Administration' + via, 1, 'week'],
  ['price', 'Long-distance specialized trucking, producer prices', fred('PCU484230484230P'), 'US Bureau of Labor Statistics, producer prices' + via]   // DIRECTION ONLY: price-shape.js takes every figure out before it is written
];
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null, seen = new Map(), nextMonth = m => { const [y, n] = m.split('-').map(Number); return n === 12 ? y + 1 + '-01' : y + '-' + String(n + 1).padStart(2, '0'); };
async function text(f, key) {
  if (seen.has(f.url)) return seen.get(f.url); let t;
  if (from) t = fs.readFileSync(path.join(from, 'get-' + (f.kind === 'bts' ? 'bts' : f.id) + (f.kind === 'fred' ? '.csv' : '.json')), 'utf8');
  else { const r = await fetch(f.url).catch(e => { throw new Error('Could not reach ' + f.url + ' (' + ((e.cause && (e.cause.code || e.cause.message)) || e.message) + ')'); }); if (!r.ok) throw new Error(f.url + ' answered ' + r.status); t = await r.text(); await wait(400); }
  seen.set(f.url, t); return t;
}
function rows(f, t) {
  if (f.kind === 'fred') { const l = t.trim().split(/\r?\n/); if (l[0] !== 'observation_date,' + f.id) throw new Error('Not the file for ' + f.id + ': ' + l[0].slice(0, 60)); return l.slice(1).map(x => x.split(',')).filter(x => x[1] && x[1] !== '.').map(x => [x[0], +x[1]]); }
  if (f.kind === 'bts') return JSON.parse(t).filter(x => x[f.id] != null).map(x => [x.obs_date.slice(0, 10), +x[f.id]]);
  const j = JSON.parse(t), list = Array.isArray(j) ? j : j.status === 'REQUEST_SUCCEEDED' ? j.Results.series[0].data : null; if (!list) return null;
  return list.filter(x => /^M(0\d|1[0-2])$/.test(x.period)).map(x => [x.year + '-' + x.period.slice(1) + '-01', +x.value, (x.footnotes || []).some(n => n.code === 'P')]).sort((a, b) => a[0] < b[0] ? -1 : 1);
}
const out = { _how: 'Written by tools/get-market-data.mjs. Do not edit. v holds one figure a month (diesel: a week) from "from" on. hi and lo: the last time it stood this high or this low, over the whole history. price holds steps, not figures: how it stood against the year before, in twelve sizes (tools/price-shape.js). The index itself is never written here.', read: from && old ? old.read : new Date().toISOString().slice(0, 10), series: {} };
for (const [key, name, f, source, scale = 1, every = 'month'] of SERIES) {
  const was = old && old.series[key], cut = s => every === 'week' ? s : s.slice(0, 7);
  let r = rows(f, await text(f, key));
  if (!r) { if (!was) throw new Error(f.id + ': no answer'); console.log('BLS is over its daily limit. ' + key + ' keeps the months it had.'); out.series[key] = was; continue; }      // 25 keyless reads a day from one address
  if (r.some(x => !Number.isFinite(x[1]))) throw new Error('A value is not a number in ' + f.id);
  r = r.map(x => [cut(x[0]), +(x[1] * scale).toFixed(3), x[2]]);
  if (f.kind === 'bls' && was) { const by = new Map(); let m = was.from; was.v.forEach(v => { by.set(m, [m, v]); m = nextMonth(m); }); r.forEach(x => by.set(x[0], x)); r = [...by.values()].sort((a, b) => a[0] < b[0] ? -1 : 1); }      // three years come without a key, laid over the ones kept
  const keep = f.kind === 'bls' ? r.length : every === 'week' ? WEEKS : MONTHS, k = r.slice(-keep), n = r.length - 1, now = r[n][1];
  k.forEach((x, i) => { if (i && !(every === 'week' ? Date.parse(x[0]) - Date.parse(k[i - 1][0]) === 6048e5 : x[0] === nextMonth(k[i - 1][0]))) throw new Error(f.id + ': a gap before ' + x[0]); });
  if (k.length < (every === 'week' ? WEEKS : 120)) throw new Error(f.id + ': only ' + k.length + ' rows');
  if (was && r[n][0] < was.newest) throw new Error(f.id + ' went backwards: ' + was.newest + ' to ' + r[n][0]);
  if (key === 'price') { const steps = price.shape(r.map(x => x[1])); out.series[key] = { name, series: f.id, source, page: f.page, download: f.url, every, from: r[n - steps.length + 1][0], newest: r[n][0], steps }; continue; }
  const hi = r.slice(0, n).filter(x => x[1] >= now).pop(), lo = r.slice(0, n).filter(x => x[1] <= now).pop();
  out.series[key] = { name, series: f.id, source, page: f.page, download: f.url, every, from: k[0][0], newest: r[n][0], ...(r[n][2] ? { preliminary: true } : {}), starts: was && f.kind === 'bls' ? was.starts : r[0][0], hi: hi ? hi[0] : '', lo: lo ? lo[0] : '', v: k.map(x => x[1]) };
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (m, a) => '[' + a.replace(/\s+/g, '') + ']') + '\n');
for (const k in out.series) console.log(k.padEnd(10), out.series[k].newest, k === 'price' ? 'direction only' : 'last as high ' + (out.series[k].hi || 'never') + ', last as low ' + (out.series[k].lo || 'never'));
