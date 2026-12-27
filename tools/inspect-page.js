// Page inspector. Plain rules, no AI, no network.
// node tools/inspect-page.js page.html [more.html ...]   prints every fault with its line, exits 1 if there is one
// node tools/inspect-page.js --all                       every page in this folder, with a count per kind
// Kinds:
//   source  a rule or a legal limit with a number and no official link to back it
//   word    a word the site never uses
//   price   anything that reads as a price
//   photo   a picture that is missing, over 200 KB, wider than 1600, without a smaller copy for phones, without its size, or not lazy below the top
//   label   a box to type or pick in with no label
//   link    a link to a page, a file or a place on a page that isn't there
//   contact a phone number, email address or vendor setup link in the body of the page
// It reads what is written. It can't tell whether a linked source really says it. A person still opens the source.
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./page-parse.js');
const KB = 200 * 1024;
const WORDS = [
  [/\bbrok(?:er|ers|ered|ering|erage|erages)\b/i, 'broker'], [/\bpartner(?:s|ed|ing|ship|ships)?\b/i, 'partner'], [/\b(?:help|freight|service|front|quote|our|the)[ -]desk\b|\bdesks\b/i, 'desk'], [/\bfounder\b/i, 'Founder'], [/\bhard ones?\b/i, 'hard one'],
  [/\u2014/, 'an em dash'], [/\bautomatic(?:ally)? (?:\w+ )?updates?\b|\bupdates? automatically\b/i, 'automatic updates'], [/\bcall(?:s|ed)?[ -]?backs?\b/i, 'call back'], [/\bsame business day\b/i, 'same business day'],
  [/\b(?:testimonials?|trusted by|years in business|years of experience|happy customers)\b/i, 'made-up proof'], [/\bfreight we(?:'ve| have)? moved\b|\bloads we(?:'ve| have) moved\b/i, 'freight we moved'],
  [/\b(?:world[- ]class|cutting[- ]edge|best[- ]in[- ]class|seamless(?:ly)?|game[- ]chang(?:er|ing)|unmatched|unparalleled|industry[- ]leading)\b/i, 'hype'],
  [/\b(?:dry vans?|reefers?) (?:freight|loads?|capacity|shipping)\b/i, 'dry van or reefer freight'], [/\b(?:Truckstop|Trucker Tools|MacroPoint|Salesforce|HubSpot|ZoomInfo)\b/i, 'a tool name we do not use']
];
const PRICES = [
  [/[$\u20ac\u00a3]\s?\d/, 'a money sign'], [/\b\d[\d,.]*\s?(?:dollars?|bucks|USD|cents)\b/i, 'an amount of money'], [/\bUSD\s?\d/i, 'an amount of money'],
  [/\b\d[\d,.]*\s?(?:\/|per |a )\s?(?:loaded )?mile\b/i, 'a rate per mile'], [/\b(?:rates?|prices?|quotes?|cost(?:s|ing)?|fees?) (?:start(?:s|ing)?|as low as|from|of|is|are) (?:about |around |at |from |just |only )*\d/i, 'a price'],
  [/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand) (?:hundred |thousand )?dollars\b/i, 'an amount of money']
];
// A number with a unit, next to a word that makes it a rule.
const NUM = /\d[\d,.]*\s?(?:'|"|\u2032|\u2033|ft\b|feet\b|foot\b|in\b|inch(?:es)?\b|lbs?\b|pounds?\b|tons?\b|percent\b|%|axles?\b|tiedowns?\b|hours?\b|days?\b|mph\b)/i;
const RULE = /\b(?:legal(?:ly)?|limits?|law|laws|statute|regulations?|federal|permits?|maximum|minimum|must|required?|requires|may not|not allowed|illegal|prohibited|at least|CFR|MCL|rules?)\b/i;
const CITE = /\b(\d{2}) CFR (?:part )?(\d{2,4}(?:\.\d+)?)/g;
const OFFICIAL = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:gov|mil|us|law\.cornell\.edu|ecfr\.gov|dot\.state\.[a-z]{2}\.us|legislature\.mi\.gov)(?:[:\/]|$)/i;
// Example loads and "typical" figures are not rules. The page already says what they are. Unless the sentence also speaks of the law: then "usually" is no excuse.
const EXEMPT = /\b(?:typical(?:ly)?|about|sample|example|not a real load|usually)\b/i, FIRM = /\b(?:laws?|(?:il)?legal(?:ly)?|CFR|must|limits?)\b/i;

const CONTACT_OK = new Set(['luke.html', 'privacy.html', 'credit.html']);  // his contact card, a legal contact, and the credit page, which leads to the vendor form

function jpegWidth(b) {
  for (let i = 2; i + 9 < b.length && b[i] === 0xff;) { const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(i + 7); i += 2 + b.readUInt16BE(i + 2); }
  return 0;
}
const cut = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length > 90 ? s.slice(0, 87) + '...' : s; };

function inspect(src, opt) {
  opt = opt || {};
  const root = opt.root || path.join(__dirname, '..'), doc = H.parse(src), out = [], main = H.all(doc, 'main')[0] || doc, file = opt.file || '';
  const add = (kind, n, msg) => { if (!out.some(f => f.kind === kind && f.line === n.line && f.msg === msg)) out.push({ kind, line: n.line, msg }); };
  const inMain = n => n === main || !!H.above(n, k => k === main);

  // words and prices: everything a reader or a search engine sees, wherever it stands
  const seen = [];
  H.walk(doc, n => {
    if (['script', 'style', 'svg'].includes(n.tag)) { if (n.tag === 'script' && /ld\+json/.test(n.attrs.type || '')) { try { (function go(o) { if (typeof o === 'string') seen.push([n, o]); else if (o && typeof o === 'object') Object.values(o).forEach(go); })(JSON.parse(n.kids[0].text)); } catch (e) { add('source', n, 'search data does not read as JSON'); } } return false; }
    for (const a of ['alt', 'title', 'aria-label', 'placeholder']) if (n.attrs[a]) seen.push([n, n.attrs[a]]);
    if (n.tag === 'meta' && n.attrs.content && /description|title|alt/.test(n.attrs.name || n.attrs.property || '')) seen.push([n, n.attrs.content]);
    if (n.tag === 'input' && /^(?:button|submit)$/i.test(n.attrs.type || '') && n.attrs.value) seen.push([n, n.attrs.value]);
    if (n.tag === 'title' || H.BLOCK.has(n.tag) && !n.kids.some(k => k.tag && H.BLOCK.has(k.tag) && k.tag !== 'br')) seen.push([n, n.tag === 'title' ? H.decode(n.kids[0].text) : H.text(n)]);
    else if (H.BLOCK.has(n.tag)) { // loose words beside other blocks, inline tags included
      let run = '', first = null; const flush = () => { if (run.trim()) seen.push([first, run]); run = ''; first = null; };
      for (const k of n.kids) { if (k.tag && (H.BLOCK.has(k.tag) || ['script', 'style', 'svg', 'noscript', 'main', 'form'].includes(k.tag))) flush(); else { run += k.text !== undefined ? H.decode(k.text) : H.text(k); first = first || (k.text !== undefined ? { line: k.line } : k); } }
      flush();
    }
  });
  for (const [n, t] of seen) {
    for (const [re, name] of WORDS) if (re.test(t)) add('word', n, name + ': "' + cut(t) + '"');
    for (const [re, name] of PRICES) if (re.test(t)) add('price', n, name + ': "' + cut(t) + '"');
  }

  // sources
  const official = n => H.all(n, a => a.tag === 'a' && OFFICIAL.test(a.attrs.href || '')).map(a => a.attrs.href);
  const everywhere = official(main), table = H.all(main, n => n.tag === 'table' && /\b(?:gsrc|src)\b/.test(n.attrs.class || '')).some(t => official(t).length);
  const guide = H.all(main, a => a.tag === 'a' && /^(?:securement-guide|oversize-permits-guide|size-weight-limits-[a-z-]+)\.html/.test(a.attrs.href || '')).length > 0;
  H.walk(main, n => {
    if (['script', 'style', 'svg', 'form'].includes(n.tag)) return false;
    if (!['p', 'li', 'td', 'dd', 'figcaption', 'caption', 'h1', 'h2', 'h3'].includes(n.tag) || n.tag === 'li' && n.kids.some(k => k.tag === 'ul')) return;
    const t = H.text(n); let m;
    CITE.lastIndex = 0;
    while ((m = CITE.exec(t))) { const part = m[2], whole = new RegExp('part-' + part.split('.')[0] + '(?:$|[?#])'); if (!everywhere.some(h => h.includes(part) || whole.test(h))) add('source', n, m[0] + ' is named and never linked: "' + cut(t) + '"'); }
    if (!NUM.test(t) || !RULE.test(t) || EXEMPT.test(t) && !FIRM.test(t)) return;
    const row = n.tag === 'td' ? H.above(n, k => k.tag === 'tr') : null, sec = H.above(n, k => k.tag === 'section' || k.tag === 'article') || main;
    // near it: its own block, its row, its section. Or a sources table on the page that holds an official link.
    if (official(n).length || row && official(row).length || official(sec).length || table) return;
    if (guide && everywhere.length) return;                 // a page that links the rule elsewhere and points to the guide that quotes it
    add('source', n, 'a rule with a number and no official link near it: "' + cut(t) + '"');
  });

  // pictures
  const sections = H.all(main, 'section');
  for (const img of H.all(doc, 'img')) {
    const s = img.attrs.src || ''; if (!s || /^(?:https?:|data:)/.test(s)) { if (/^https?:/.test(s)) add('photo', img, 'comes from another site: ' + s); continue; }
    if (!('alt' in img.attrs)) add('photo', img, 'no alt text: ' + s);
    if (!(+img.attrs.width > 0 && +img.attrs.height > 0)) add('photo', img, 'no width and height: ' + s);
    const files = [s].concat((img.attrs.srcset || '').split(',').map(x => x.trim().split(/\s+/)[0]).filter(Boolean));
    let small = false;
    for (const f of new Set(files.map(x => decodeURI(x.split(/[?#]/)[0]).replace(/^\//, '')))) {
      const p = path.join(root, f); let b;
      try { b = fs.readFileSync(p); } catch (e) { add('photo', img, 'file is missing: ' + f); continue; }
      if (b.length > KB) add('photo', img, Math.round(b.length / 1024) + ' KB, the limit is 200: ' + f);
      const w = /\.jpe?g$/i.test(f) ? jpegWidth(b) : /\.webp$/i.test(f) && b.toString('latin1', 12, 16) === 'VP8 ' ? b.readUInt16LE(26) & 0x3fff : 0; if (w && w <= 1000) small = true;
      const edge = img.attrs.sizes === '100vw';                // a photo that runs edge to edge needs more for a big screen
      if (w > (edge ? 2400 : 1600)) add('photo', img, w + ' wide, ' + (edge ? 2400 : 1500) + ' is plenty: ' + f);
    }
    if (+img.attrs.width >= 1400 && !small) add('photo', img, 'no smaller copy for phones: ' + s);
    const sec = H.above(img, k => k.tag === 'section'); if (inMain(img) && sec && sections.indexOf(sec) > 0 && img.attrs.loading !== 'lazy') add('photo', img, 'below the top and not lazy: ' + s);
  }

  // boxes
  const labels = H.all(doc, 'label'), byId = {}; H.walk(doc, n => { if (n.attrs.id) { if (byId[n.attrs.id]) add('link', n, 'the id "' + n.attrs.id + '" is used twice'); else byId[n.attrs.id] = n; } });
  for (const b of H.all(doc, n => ['input', 'select', 'textarea'].includes(n.tag))) {
    if (b.tag === 'input' && /^(?:hidden|submit|button|reset|image)$/i.test(b.attrs.type || '')) continue;
    if (H.above(b, k => 'aria-hidden' in k.attrs && k.attrs['aria-hidden'] === 'true')) continue;
    const wrap = H.above(b, k => k.tag === 'label'), named = (b.attrs['aria-labelledby'] || '').split(/\s+/).filter(Boolean);
    const says = (b.attrs['aria-label'] || '').trim() || wrap && H.text(wrap) || b.attrs.id && labels.some(l => l.attrs.for === b.attrs.id && H.text(l)) || named.length && named.every(i => byId[i] && H.text(byId[i]));
    if (!says) add('label', b, '<' + b.tag + '> ' + (b.attrs.name || b.attrs.id || '') + ' has no label' + (b.attrs.placeholder ? '. Grey words inside the box are not one' : ''));
  }

  // links and contact details
  for (const a of H.all(doc, n => n.tag === 'a' && 'href' in n.attrs)) {
    const h = a.attrs.href;
    if (inMain(a) && !CONTACT_OK.has(file) && !H.above(a, k => k.tag === 'noscript') && (/^(?:tel|sms|mailto):/i.test(h) || /^approved-vendor\.html/.test(h))) add('contact', a, h.replace(/\?.*/, '') + ' belongs in the header and footer');
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(h)) continue;
    if (/^#\//.test(h)) continue;                          // the portal's own screens
    const [p, id] = h.split('#'), f = decodeURI(p.split('?')[0]).replace(/^\//, '');
    if (f && !fs.existsSync(path.join(root, f))) { add('link', a, 'nothing there: ' + h); continue; }
    if (id && (!f || f === file) && !byId[id]) add('link', a, 'no such place on this page: #' + id);
    else if (id && f && f !== file && /\.html$/.test(f) && !new RegExp('\\sid="' + id.replace(/[^\w-]/g, '\\$&') + '"').test(fs.readFileSync(path.join(root, f), 'utf8'))) add('link', a, 'no such place: ' + h);
  }
  return out.sort((x, y) => x.line - y.line);
}
module.exports = { inspect, WORDS, PRICES };
if (require.main === module) {
  const root = path.join(__dirname, '..'), every = process.argv.includes('--all'); let bad = 0; const kinds = {};
  const files = every ? fs.readdirSync(root).filter(f => /\.html$/.test(f) && !/^google[0-9a-f]+\.html$/.test(f)).map(f => path.join(root, f)) : process.argv.slice(2);
  if (!files.length) { console.error('node tools/inspect-page.js page.html, or --all'); process.exit(2); }
  for (const f of files) {
    let src; try { src = fs.readFileSync(f, 'utf8'); } catch (e) { console.error("can't read " + f); process.exit(2); }
    const got = inspect(src, { root, file: path.basename(f) });
    for (const x of got) { console.log(path.basename(f) + ':' + x.line + '  ' + x.kind + '  ' + x.msg); kinds[x.kind] = (kinds[x.kind] || 0) + 1; }
    if (got.length) bad++; else if (!every) console.log(path.basename(f) + '  clean');
  }
  console.log(files.length + ' pages, ' + bad + ' with faults' + (bad ? ': ' + Object.entries(kinds).map(k => k[1] + ' ' + k[0]).join(', ') : ''));
  process.exit(bad ? 1 : 0);
}
