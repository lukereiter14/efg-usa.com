#!/usr/bin/env node
// Writes the links that fill in for-your-freight.html, one for each company in a CSV.
//   node tools/make-company-link.js companies.csv --hold hold-list.txt [--out links.csv]
// companies.csv has a header row. company and products are required, the rest can be blank:
//   company, products, trailers, city, state, lanes, lane source, sent by, sent by said yes
//   products and trailers are keys from assets/company-link.js, separated by ; (1 or 2 products, up to 3 trailers)
//   lanes are state codes, IN-TX; OH-MI (up to 4). lane source is public (a public source) or shipper (they said so): one for all, or one for each lane, separated by ;
//   sent by is the company that passed the page on. Its name goes in only when "sent by said yes" is yes.
// --hold is a must: the companies that get no page. One name to a line, or a .csv with a company or name column. The tool will not run without it.
// THIS REPOSITORY IS PUBLIC. Never save a company list, a hold list or the links in it.
// From another program: const { readHold, holdList, makeLink } = require('./make-company-link.js'); makeLink(row, hold) gives { ok, link, note } or { ok: false, reason }.
'use strict';
const fs = require('fs'), path = require('path');
const C = require('../assets/company-link.js');
const PAGE = 'https://efg-usa.com/for-your-freight.html';

// ---- names, made comparable: case, accents, punctuation, legal endings and common short forms no longer matter
const LEGAL = new Set('inc incorporated llc llp lp ltd limited corp corporation co company companies cos plc gmbh sa ag nv bv ulc pllc the and of dba aka fka'.split(' '));
const SAME = { mfg: 'manufacturing', mfrs: 'manufacturers', intl: 'international', int: 'international', bros: 'brothers', ind: 'industries', inds: 'industries', industry: 'industries', industrial: 'industries',
  svc: 'services', svcs: 'services', service: 'services', prod: 'products', prods: 'products', product: 'products', fab: 'fabricating', fabrication: 'fabricating', equip: 'equipment', natl: 'national', amer: 'american', assoc: 'associates', tech: 'technologies', technology: 'technologies', sys: 'systems', st: 'saint', mt: 'mount', ft: 'fort', grp: 'group' };
const LOOKS = { '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0445': 'x', '\u0443': 'y', '\u0456': 'i', '\u0455': 's', '\u0412': 'b', '\u0432': 'b', '\u043c': 'm', '\u043d': 'h', '\u0442': 't', '\u043a': 'k', '\u0501': 'd', '\u03bf': 'o', '\u03b1': 'a', '\u03bd': 'v' };
function words(name) {
  const plain = String(name).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/[^\x00-\x7f]/g, c => LOOKS[c] || c)
    .replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss').replace(/\u00e6/g, 'ae').replace(/['\u2018\u2019`.]/g, '');
  const all = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean), some = all.filter(w => !LEGAL.has(w));
  return (some.length ? some : all).map(w => C.has(SAME, w) ? SAME[w] : w);
}
const digits = s => s.replace(/[013457]/g, d => ({ 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't' }[d]));
function oneOff(a, b) {   // the same but for one letter wrong, missing or extra, or two swapped
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, x = a.length, y = b.length;
  while (i < x && i < y && a[i] === b[i]) i++;
  while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  return Math.max(x - i, y - i) <= 1 || (x - i === 2 && y - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}
// b is found in a as whole words in a row, also when the spaces fall in other places. Unless whole is set, six letters or more also count inside a longer word
function inside(a, b, whole) {
  const want = b.join('');
  for (let i = 0; i < a.length; i++) { let s = ''; for (let j = i; j < a.length && s.length < want.length; j++) { s += a[j]; if (s === want) return true; } }
  return !whole && want.length >= 6 && a.join('').includes(want);
}
function sameName(name, held) {
  const a = words(name), b = words(held);
  if (!a.length || !b.length) return false;
  const x = a.join(''), y = b.join('');
  return inside(a, b) || inside(b, a, true) || (b.length > 1 && b.every(w => a.includes(w))) || (a.length > 1 && a.every(w => b.includes(w))) ||
    (y.length >= 6 && digits(x).includes(digits(y))) || (y.length >= 8 && oneOff(digits(x), digits(y)));
}

// ---- the hold list
const HOLDS = new WeakSet();
function holdList(names) {
  const list = (Array.isArray(names) ? names : []).map(n => String(n).trim()).filter(n => words(n).length);
  if (!list.length) throw new Error('The hold list has no names in it. Nothing was made.');
  const hold = { names: list, match: name => list.find(h => sameName(name, h)) || '' };
  HOLDS.add(hold);
  return Object.freeze(hold);
}
function text(file, what) {
  let b;
  try { b = fs.readFileSync(file); } catch (e) { throw new Error('Could not read ' + what + ': ' + file); }
  const s = b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8');
  if (/[\u0000\ufffd]/.test(s)) throw new Error(what + ' is not plain text (UTF-8). Save it again as CSV UTF-8 or text: ' + file);
  return s.replace(/^\ufeff/, '');
}
function readHold(file) {
  const s = text(file, 'the hold list');
  if (!/\.csv$/i.test(file)) return holdList(s.split(/\r\n|\r|\n/).filter(l => !/^\s*#/.test(l)));
  const rows = csv(s), head = (rows.shift() || []).map(field), at = ['company', 'company name', 'name'].map(n => head.indexOf(n)).find(i => i >= 0);
  if (at === undefined) throw new Error('The hold list has no column named company or name.');
  return holdList(rows.map(r => r[at] || ''));
}

// ---- one row to one link
const field = s => String(s == null ? '' : s).trim().toLowerCase().replace(/[\s_]+/g, ' ');
const list = s => String(s == null ? '' : s).split(/[;|]/).map(x => x.trim()).filter(Boolean);
const no = reason => ({ ok: false, reason });
function pick(cell, table, max, what) {
  const got = [];
  for (const raw of list(cell)) {
    const key = raw.toLowerCase().replace(/[\s-]+/g, '');
    if (!C.has(table, key)) return { bad: 'unknown ' + what + ' "' + raw.slice(0, 40) + '". Use one of: ' + Object.keys(table).join(', ') };
    if (!got.includes(key)) got.push(key);
  }
  return got.length > max ? { bad: 'more than ' + max + ' ' + what + 's' } : { got };
}
function makeLink(row, hold) {
  if (!hold || !HOLDS.has(hold)) throw new Error('makeLink needs the hold list from readHold() or holdList(). Nothing was made.');
  const r = {};
  for (const k of Object.keys(row || {})) r[field(k)] = row[k];
  const company = C.clean(r.company), by = C.clean(r['sent by']);
  for (const [name, what] of [[r.company, 'the company'], [r['sent by'], 'the company that sent it on']]) {
    const hit = name && hold.match(name);
    if (hit) return no('on the hold list: ' + what + ' matches "' + hit + '"');
  }
  let bad = C.badText(company, 'company');
  if (bad) return no(bad);
  const p = pick(r.products, C.PRODUCTS, C.MAX.products, 'product'), t = pick(r.trailers, C.TRAILERS, C.MAX.trailers, 'trailer');
  if (p.bad || t.bad) return no(p.bad || t.bad);
  if (!p.got.length) return no('no product. Use one or two of: ' + Object.keys(C.PRODUCTS).join(', '));
  const city = C.clean(r.city), state = String(r.state || '').trim().toUpperCase();
  if (city || state) {
    if (!C.has(C.STATES, state)) return no(state ? 'unknown state "' + state.slice(0, 20) + '". Use the two-letter code' : 'a city with no state');
    bad = C.badText(city, 'city');
    if (bad) return no(bad);
  }
  const lanes = [], raw = list(r.lanes), src = list(r['lane source']).map(field);
  if (raw.length > C.MAX.lanes) return no('more than ' + C.MAX.lanes + ' lanes');
  if (raw.length && !src.length) return no('a lane with no source. Say public or shipper in lane source');
  if (raw.length && src.length !== 1 && src.length !== raw.length) return no('lane source needs one word for all lanes, or one for each lane');
  for (let i = 0; i < raw.length; i++) {
    const m = /^([a-z]{2})\s*(?:-|>|to)\s*([a-z]{2})$/i.exec(raw[i]), s = { public: 'p', shipper: 's' }[src.length === 1 ? src[0] : src[i]];
    if (!m || !C.has(C.STATES, m[1].toUpperCase()) || !C.has(C.STATES, m[2].toUpperCase())) return no('a lane that is not two state codes: "' + raw[i].slice(0, 40) + '"');
    if (!s) return no('unknown lane source. Say public or shipper');
    lanes.push({ from: m[1].toUpperCase(), to: m[2].toUpperCase(), source: s });
  }
  const yes = field(r['sent by said yes']) === 'yes';
  if (by && yes) { bad = C.badText(by, 'company'); if (bad) return no('sent by: ' + bad); }
  const picks = { company, products: p.got, trailers: t.got, city, state, lanes, sentBy: by && yes ? by : '', sentByOk: !!(by && yes) };
  const hash = C.write(picks), back = C.read(hash);
  // the page has to read back exactly what went in, or the link is not handed out
  if (!back || back.company !== company || back.city !== city || back.sentBy !== picks.sentBy || back.products.join() !== p.got.join() || back.trailers.join() !== t.got.join() || back.lanes.length !== lanes.length) return no('the page could not read this link back');
  return { ok: true, link: PAGE + hash, note: by && !yes ? 'name of the company that sent it on left out: "sent by said yes" is not yes' : '' };
}

// ---- files
function csv(s) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) throw new Error('A quote mark in the CSV is never closed. Nothing was made.');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const out = x => '"' + String(x).replace(/"/g, '""') + '"';

function main(argv) {
  let file = '', hold = '', to = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--hold') hold = argv[++i] || '';
    else if (argv[i] === '--out') to = argv[++i] || '';
    else if (argv[i][0] === '-' || file) throw new Error('Did not understand: ' + argv[i]);
    else file = argv[i];
  }
  if (!hold || hold[0] === '-') throw new Error('No hold list. Add --hold and the file with the companies that get no page. Nothing was made.');
  if (!file) throw new Error('No CSV. Use: node tools/make-company-link.js companies.csv --hold hold-list.txt [--out links.csv]');
  if (to) {
    const repo = fs.realpathSync(path.join(__dirname, '..')), dir = path.dirname(path.resolve(to));
    if (!fs.existsSync(dir)) throw new Error('No such folder: ' + dir);
    if ((fs.realpathSync(dir) + path.sep).startsWith(repo + path.sep)) throw new Error('The links cannot be saved in the website folder: that repository is public. Pick another folder.');
  }
  const held = readHold(hold), rows = csv(text(file, 'the CSV')), head = (rows.shift() || []).map(field);
  const known = ['company', 'products', 'trailers', 'city', 'state', 'lanes', 'lane source', 'sent by', 'sent by said yes'];
  for (const n of ['company', 'products']) if (!head.includes(n)) throw new Error('The CSV has no column named ' + n + '.');
  const odd = head.filter(h => !known.includes(h));
  if (odd.length) throw new Error('The CSV has a column this tool does not know: ' + odd.join(', ') + '. Use: ' + known.join(', '));
  const lines = ['company,link']; let refused = 0;
  rows.forEach((cells, i) => {
    const row = {}; head.forEach((h, j) => { row[h] = cells[j] || ''; });
    const got = cells.length > head.length ? no('more cells than columns. Put quote marks around a cell with a comma in it') : makeLink(row, held);
    const name = 'Company ' + (i + 1) + ' (' + (C.clean(row.company) || 'no name') + ')';
    if (got.ok) { lines.push(out(C.clean(row.company)) + ',' + out(got.link)); if (got.note) console.error(name + ': ' + got.note); } else { refused++; console.error('REFUSED ' + name + ': ' + got.reason); }
  });
  if (to) fs.writeFileSync(to, lines.join('\n') + '\n'); else console.log(lines.join('\n'));
  console.error((lines.length - 1) + ' links made, ' + refused + ' refused, ' + held.names.length + ' names on the hold list.');
  return refused ? 1 : 0;
}

module.exports = { readHold, holdList, sameName, makeLink, PAGE };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
