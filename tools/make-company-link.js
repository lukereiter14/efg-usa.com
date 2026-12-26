#!/usr/bin/env node
// Writes the links that fill in for-your-freight.html, one for each company in a CSV.
//   node tools/make-company-link.js companies.csv --hold hold-list.txt --key efg-link-key.pem [--out links.csv] [--checked "Name"]
// Once, before the first link:  node tools/make-company-link.js --new-key ~/efg-link-key.pem
//   That writes the private key to the file you name (outside this folder) and the public half to assets/company-key.js, which has to be
//   published. Keep the private file backed up and never send it. A new key (--replace-key) stops every link already sent.
// companies.csv has a header row. company and products are required, the rest can be blank:
//   company, products, trailers, city, state, lanes, lane source, sent by, sent by said yes
//   products and trailers are keys from assets/company-link.js, separated by ; (1 or 2 products, up to 3 trailers)
//   lanes are state codes, IN-TX; OH-MI (up to 4). lane source is public (a public source) or shipper (they said so): one for all, or one for each lane, separated by ;
//   sent by is the company that passed the page on. Its name goes in only when "sent by said yes" is yes.
// --hold is a must: the companies that get no page. One name to a line, or a .csv with a company or name column. The tool will not run without it.
// A name that only shares a distinctive word of a held name is refused too, as "check this one". If it is another company, name it with --checked.
// A held name made only of common words does the same for its first two words, or its first word if that is two letters (AK Steel).
// Initials and trade names are not recognised: put each one a held company goes by on the hold list as its own line.
// THIS REPOSITORY IS PUBLIC. Never save a company list, a hold list, the links or the private key in it.
// From another program: const { readHold, readKey, makeLink } = require('./make-company-link.js'); makeLink(row, readHold(a), readKey(b)) gives { ok, link, note } or { ok: false, reason }.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const C = require('../assets/company-link.js');
const PAGE = 'https://efg-usa.com/for-your-freight.html';
const ROOT = path.join(__dirname, '..'), KEY_FILE = path.join(ROOT, 'assets', 'company-key.js');

// ---- names, made comparable: case, accents, punctuation, legal endings and common short forms no longer matter
const LEGAL = new Set('inc incorporated llc llp lp ltd limited corp corporation co company companies cos plc gmbh sa ag nv bv ulc pllc the and of dba aka fka'.split(' '));
const SAME = { mfg: 'manufacturing', mfrs: 'manufacturers', intl: 'international', int: 'international', bros: 'brothers', ind: 'industries', inds: 'industries', industry: 'industries', industrial: 'industries',
  svc: 'services', svcs: 'services', service: 'services', prod: 'products', prods: 'products', product: 'products', fab: 'fabricating', fabrication: 'fabricating', fabricator: 'fabricating', fabricators: 'fabricating', forging: 'forge', forgings: 'forge', equip: 'equipment', natl: 'national', amer: 'american', assoc: 'associates', tech: 'technologies', technology: 'technologies', sys: 'systems', st: 'saint', mt: 'mount', ft: 'fort', grp: 'group',
  bldg: 'building', bldgs: 'building', metal: 'metals', mtl: 'metals', mtls: 'metals', stl: 'steel', mnfg: 'manufacturing', const: 'construction', constr: 'construction', hldg: 'holdings', hldgs: 'holdings' };
const LOOKS = { '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0445': 'x', '\u0443': 'y', '\u0456': 'i', '\u0455': 's', '\u0412': 'b', '\u0432': 'b', '\u043c': 'm', '\u043d': 'h', '\u0442': 't', '\u043a': 'k', '\u0501': 'd', '\u03bf': 'o', '\u03b1': 'a', '\u03bd': 'v' };
// United States, however it is written, is the one word "us", unless asSpelled is set
function words(name, asSpelled) {
  const plain = String(name).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/[^\x00-\x7f]/g, c => LOOKS[c] || c)
    .replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss').replace(/\u00e6/g, 'ae').replace(/['\u2018\u2019`.]/g, '');
  let all = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!asSpelled) all = all.join(' ').replace(/(^| )(united states( of america)?|u s a|u s|usa)(?= |$)/g, '$1us').split(' ').filter(Boolean);
  const some = all.filter(w => !LEGAL.has(w));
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
// compared with United States as one word, and again as spelled, so that a name run together or mistyped still counts
function sameName(name, held) {
  return sameWords(words(name), words(held)) || sameWords(words(name, true), words(held, true));
}
function sameWords(a, b) {
  if (!a.length || !b.length) return false;
  const x = a.join(''), y = b.join('');
  return inside(a, b) || inside(b, a, true) || (b.length > 1 && b.every(w => a.includes(w))) || (a.length > 1 && a.every(w => b.includes(w))) ||
    (y.length >= 6 && digits(x).includes(digits(y))) || (y.length >= 8 && oneOff(digits(x), digits(y)));
}

// words that many companies share: they do not tell one company from another
const COMMON = new Set(('steel metals forge forging tube tubing pipe piping products manufacturing manufacturers industries services supply supplies building materials construction works ' +
  'fabricating welding machine machinery tool tools equipment systems technologies international national american america united general group holdings enterprises associates brothers sons ' +
  'standard premier quality precision advanced global first new great lakes states mid north south east west northern southern eastern western central midwest atlantic pacific coast valley river city county state ' +
  'usa saint mount fort lumber timber wood concrete precast brick block stone iron wire glass plastics electric electrical power energy solutions transport logistics freight truck trailer trailers ' +
  'farm marine boats tank tanks plant mill mills castings foundry structural structures roofing door doors window windows sales tri bay plus ' +
  Object.values(C.STATES).join(' ').toLowerCase()).split(' '));
const bare = w => digits(w.length > 3 ? w.replace(/s$/, '') : w);
// What the row shares with a held name, or ''. Any distinctive word of the held name counts (one letter off counts in a word of five or more).
// A held name with none: its first two words, or its first word when that is two letters and the row starts with it.
function nearName(name, held) {
  const h = words(held), a = words(name), keys = h.filter(w => w.length >= 3 && !COMMON.has(w));
  if (keys.length) {
    const has = a.concat(a.slice(1).map((w, i) => a[i] + w)).map(bare);
    return keys.find(k => { const want = bare(k); return has.some(w => w === want || (want.length >= 5 && oneOff(w, want))); }) || '';
  }
  const two = h.slice(0, 2);
  if (inside(a, two, true)) return two.join(' ');
  return h[0].length === 2 && (a[0] === h[0] || a[0] + a[1] === h[0]) ? h[0] : '';
}

// ---- the hold list
const HOLDS = new WeakSet();
function holdList(names) {
  const list = (Array.isArray(names) ? names : []).map(n => String(n).trim()).filter(n => words(n).length);
  if (!list.length) throw new Error('The hold list has no names in it. Nothing was made.');
  const hold = { names: list, match: name => list.find(h => sameName(name, h)) || '', near: name => list.find(h => nearName(name, h)) || '' };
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

// ---- the signing key
const KEYS = new WeakSet();
const publicOf = key => crypto.createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');
const inFolder = file => {   // is this file, or would it be, inside the website folder
  const dir = path.dirname(path.resolve(file));
  return fs.existsSync(dir) && (fs.realpathSync(dir) + path.sep).startsWith(fs.realpathSync(ROOT) + path.sep);
};
function keyFrom(pem, publicKey) {
  if (!publicKey) throw new Error('The page has no key yet. Make one first: node tools/make-company-link.js --new-key <file outside this folder>. Nothing was made.');
  let key;
  try { key = crypto.createPrivateKey(pem); } catch (e) { throw new Error('That is not a private key file. Nothing was made.'); }
  if (publicOf(key) !== publicKey) throw new Error('That is not the key the page checks against (assets/company-key.js), so its links would go to the Industries page. Nothing was made.');
  const signer = Object.freeze({ sign: t => crypto.sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url') });
  KEYS.add(signer);
  return signer;
}
function readKey(file) {
  if (inFolder(file)) throw new Error('The private key is in the website folder: that repository is public. Move it out. Nothing was made.');
  return keyFrom(text(file, 'the private key'), require(KEY_FILE));
}
function newKey(file, replace) {
  if (inFolder(file)) throw new Error('The private key cannot be saved in the website folder: that repository is public. Pick another folder.');
  if (require(KEY_FILE) && !replace) throw new Error('The page already has a key. Use that private file. --replace-key makes a new one and stops every link already sent.');
  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  try { fs.writeFileSync(file, pair.privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 }); }
  catch (e) { throw new Error(e.code === 'EEXIST' ? 'There is already a file there, so nothing was written: ' + file : 'Could not write ' + file); }
  const src = fs.readFileSync(KEY_FILE, 'utf8').replace(/\}\)\(this, '[^']*'\);/, "})(this, '" + publicOf(pair.privateKey) + "');");
  fs.writeFileSync(KEY_FILE, src);
  const page = path.join(ROOT, 'for-your-freight.html');
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/company-key\.js\?v=(\d+)/, (m, v) => 'company-key.js?v=' + (+v + 1)));
  console.error('Private key written to ' + file + '. Keep a backup and never send it.\nNow publish assets/company-key.js and for-your-freight.html. Links work once they are live.');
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
function makeLink(row, hold, key, opt) {
  if (!hold || !HOLDS.has(hold)) throw new Error('makeLink needs the hold list from readHold() or holdList(). Nothing was made.');
  if (!key || !KEYS.has(key)) throw new Error('makeLink needs the signing key from readKey(). Nothing was made.');
  const r = {}, notes = [];
  for (const k of Object.keys(row || {})) r[field(k)] = row[k];
  const company = C.clean(r.company), by = C.clean(r['sent by']), checked = ((opt && opt.checked) || []).map(n => C.clean(n).toLowerCase());
  for (const [name, what] of [[r.company, 'the company'], [r['sent by'], 'the company that sent it on']]) {
    if (!name) continue;
    const hit = hold.match(name);
    if (hit) return no('on the hold list: ' + what + ' matches "' + hit + '"');
    const close = !checked.includes(C.clean(name).toLowerCase()) && hold.near(name);
    if (close) return no('check this one: ' + what + ' shares a word with "' + close + '" on the hold list. If it is a different company, run again with --checked "' + C.clean(name) + '"');
  }
  // a name that cannot go on the page is refused; one that only looks odd is made, with a line to check it
  const check = (t, kind, who) => {
    const bad = C.badText(t, kind), odd = bad ? '' : C.oddText(t, kind);
    if (odd && /does not belong/.test(odd)) return who + odd;
    if (odd) notes.push('check this one: ' + who + odd + '. It goes on the page as typed');
    return bad && who + bad;
  };
  let bad = check(company, 'company', '');
  if (bad) return no(bad);
  const p = pick(r.products, C.PRODUCTS, C.MAX.products, 'product'), t = pick(r.trailers, C.TRAILERS, C.MAX.trailers, 'trailer');
  if (p.bad || t.bad) return no(p.bad || t.bad);
  if (!p.got.length) return no('no product. Use one or two of: ' + Object.keys(C.PRODUCTS).join(', '));
  const city = C.clean(r.city), state = String(r.state || '').trim().toUpperCase();
  if (city || state) {
    if (!C.has(C.STATES, state)) return no(state ? 'unknown state "' + state.slice(0, 20) + '". Use the two-letter code' : 'a city with no state');
    bad = check(city, 'city', '');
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
  if (by && yes) { bad = check(by, 'company', 'sent by: '); if (bad) return no(bad); }
  const picks = { company, products: p.got, trailers: t.got, city, state, lanes, sentBy: by && yes ? by : '', sentByOk: !!(by && yes) };
  const hash = '#k=' + key.sign(C.signedText(picks)) + '&' + C.write(picks).slice(1), back = C.read(hash);
  // the page has to read back exactly what went in, or the link is not handed out
  if (!back || C.signedText(back) !== C.signedText(picks) || back.company !== company || back.city !== city || back.sentBy !== picks.sentBy || back.products.join() !== p.got.join() || back.trailers.join() !== t.got.join() || back.lanes.length !== lanes.length) return no('the page could not read this link back');
  if (by && !yes) notes.push('name of the company that sent it on left out: "sent by said yes" is not yes');
  return { ok: true, link: PAGE + hash, note: notes.join('; ') };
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
  let file = '', hold = '', to = '', keyFile = '', make = '', replace = false;
  const checked = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--hold') hold = argv[++i] || '';
    else if (argv[i] === '--out') to = argv[++i] || '';
    else if (argv[i] === '--key') keyFile = argv[++i] || '';
    else if (argv[i] === '--checked') checked.push(argv[++i] || '');
    else if (argv[i] === '--new-key') make = argv[++i] || '';
    else if (argv[i] === '--replace-key') replace = true;
    else if (argv[i][0] === '-' || file) throw new Error('Did not understand: ' + argv[i]);
    else file = argv[i];
  }
  if (make) { newKey(make, replace); return 0; }
  if (!hold || hold[0] === '-') throw new Error('No hold list. Add --hold and the file with the companies that get no page. Nothing was made.');
  if (!file) throw new Error('No CSV. Use: node tools/make-company-link.js companies.csv --hold hold-list.txt --key efg-link-key.pem [--out links.csv]');
  if (to) {
    if (!fs.existsSync(path.dirname(path.resolve(to)))) throw new Error('No such folder: ' + path.dirname(path.resolve(to)));
    if (inFolder(to)) throw new Error('The links cannot be saved in the website folder: that repository is public. Pick another folder.');
  }
  for (const f of [file, hold]) if (inFolder(f)) throw new Error('The company list or the hold list is in the website folder: that repository is public. Move it out. Nothing was made.');
  const held = readHold(hold);
  if (!keyFile) throw new Error('No key. Add --key and the private key file. Nothing was made.');
  const signer = readKey(keyFile), rows = csv(text(file, 'the CSV'));
  let head = (rows.shift() || []).map(field);
  // spreadsheets often save empty columns after the last one
  const keep = head.map((h, j) => h !== '' || rows.some(r => (r[j] || '').trim()));
  const unnamed = head.findIndex((h, j) => h === '' && keep[j]);
  if (unnamed >= 0) throw new Error('Column ' + (unnamed + 1) + ' of the CSV has text in it and no name in the header row.');
  const table = rows.map(r => r.filter((x, j) => j < head.length ? keep[j] : x.trim()));
  head = head.filter((h, j) => keep[j]);
  const known = ['company', 'products', 'trailers', 'city', 'state', 'lanes', 'lane source', 'sent by', 'sent by said yes'];
  for (const n of ['company', 'products']) if (!head.includes(n)) throw new Error('The CSV has no column named ' + n + '.');
  const odd = head.filter(h => !known.includes(h));
  if (odd.length) throw new Error('The CSV has a column this tool does not know: ' + odd.join(', ') + '. Use: ' + known.join(', '));
  const lines = ['company,link'], seen = new Map(); let refused = 0;
  table.forEach((cells, i) => {
    const row = {}; head.forEach((h, j) => { row[h] = cells[j] || ''; });
    const got = cells.length > head.length ? no('more cells than columns. Put quote marks around a cell with a comma in it') : makeLink(row, held, signer, { checked });
    const name = 'Company ' + (i + 1) + ' (' + (C.clean(row.company) || 'no name') + ')';
    if (got.ok) { lines.push(out(C.clean(row.company)) + ',' + out(got.link)); if (got.note) console.error(name + ': ' + got.note);
      const who = words(row.company).join(' ');
      if (seen.has(who)) console.error(name + ': same company as Company ' + seen.get(who) + ', which also has a link. Check you meant two.'); else seen.set(who, i + 1);
    } else { refused++; console.error('REFUSED ' + name + ': ' + got.reason); }
  });
  if (to) fs.writeFileSync(to, lines.join('\n') + '\n'); else console.log(lines.join('\n'));
  console.error((lines.length - 1) + ' links made, ' + refused + ' refused, ' + held.names.length + ' names on the hold list.');
  return refused ? 1 : 0;
}

module.exports = { readHold, holdList, sameName, nearName, keyFrom, readKey, makeLink, PAGE };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
