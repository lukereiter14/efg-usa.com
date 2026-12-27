// The company's voice. Plain rules, no browser, no network, about a second.
// node tools/test-voice.js                 every page, script, data file and generated text on the site; exits 1 on a fault
// node tools/test-voice.js --list FILE ..  prints every hit in these files, the allowed ones too
// The owner's rules (Dec 26):
//   first    "we" everywhere. "I", "me", "my" only on who-we-are.html, and where a visitor is the one speaking
//   call     the site says "contact". "Call" stays where a carrier, a dock or a crew makes a call of its own
//   receipt  the signed paper from delivery is a POD
//   pod      a page that says POD writes "Proof of delivery (POD)" once, or says it in the same breath
// Looks at: the words on the page, titles, descriptions, alt text, labels, data attributes, structured data, strings in scripts, and the search index.
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./page-parse.js');
const ROOT = path.join(__dirname, '..');
const FIRST_PERSON_PAGE = 'who-we-are.html';

const RULES = [
  // "ME" is Maine, "I-75" is a road, "Section I" a part of a state's rule
  ['first', /(?<![A-Za-z0-9_$./#-]|\b(?:Section|Table|Division|Class|Type|Part) )(?:I(?:['’](?:m|ll|ve|d))?(?![A-Za-z0-9_$./=-])(?!['’])|[Mm]e|[Mm]y|[Mm]yself|[Mm]ine)(?![A-Za-z0-9_$=-])/g],
  ['call', /(?<![A-Za-z0-9_$.-])(?:(?:phone|re)?call(?:s|ed|ing|er|ers|back|backs)?|phone us|ring us|give us a ring)(?![A-Za-z0-9_$=(-])/gi],
  ['receipt', /(?<![A-Za-z0-9_$.-])receipts?(?![A-Za-z0-9_$=(-])/gi]
];

// "Call" that nobody dials: a name, a judgment, a need
const NOT_A_PHONE = [/\b(?:often|service|is|are) called\b/i, /\bcall(?:s|ed)? for\b/i, /\bcalled out\b/i, /\b(?:judgment|final|securement) call\b/i, /\b(?:some|they|people|you) call (?:it|this|them)\b/i, /\b(?:rule|Georgia) calls [\d.]+/];

// [rule, file (or part of its name), a piece of the sentence, why it stands]. Short on purpose. A line nobody needs any more fails the test.
const ALLOW = [
  ['first', 'assets/quote-more.js', 'Get my quote', 'the button of the quote form, in the words Luke picked'],
  ['first', 'assets/load-page.js', 'Get my quote', 'the button of the quote form, in the words Luke picked'],
  ['first', 'assets/quote-read.js', '(?:get|hear) back', 'a pattern that reads the words a customer pasted'],
  ['first', 'send-a-load.html', 'Get my quote', 'the button of the quote form, in the words Luke picked'],
  ['first', 'portal.html', 'Get my quote', 'the button of the quote form, in the words Luke picked'],
  ['first', 'portal-sample.html', 'Get my quote', 'the button of the quote form, in the words Luke picked'],
  ['first', 'assets/link-page.js', 'Email me a code', 'the button is what the customer says'],
  ['first', 'assets/link-page.js', 'Send me a new code', 'the button is what the customer says'],
  ['first', 'assets/portal-app.js', 'Contact me about this', 'the customer asks us to contact them'],
  ['first', 'assets/load-page.js', 'Please contact me', 'the customer asks us to contact them'],
  ['first', 'assets/load-page.js', 'Contact me at', 'the customer says when we should contact them'],
  ['first', 'assets/portal-front.js', 'Please contact me about this load', 'the customer asks us to contact them'],
  ['first', 'portal-sample.html', 'Get my own portal', 'the button is what the visitor says'],
  ['first', 'assets/knowledge.js', 'does for from how i if in into is it my of', 'small words the search skips when a visitor types them'],
  ['first', 'assets/knowledge-index.json', 'louisiana me maine', 'state codes, in small letters for the search'],
  ['first', 'size-weight-limits-west-virginia.html', 'A mine conveyor frame', 'a coal mine'],
  ['call', 'how-to-check-its-us.html', 'Call or text', 'the exact words the owner approved, Dec 27'],
  ['call', 'how-to-check-its-us.html', 'never call or email', 'the exact words the owner approved, Dec 27']
];

// ---------- what a reader, a search engine or a screen reader gets ----------
const ATTRS = /^(?:alt|title|placeholder|summary|label|aria-label|aria-description|aria-roledescription|aria-valuetext|content|data-(?!nav$|pb$|index$|src$|id$|href$).+)$/;
function strings(js) {                                    // every string and every fixed part of a template in a script
  const out = []; let i = 0, line = 1, last = '';
  const n = js.length, open = [];
  const take = q => {                                     // reads to the closing quote, stops at ${ in a template
    const from = line; let s = '';
    while (i < n && js[i] !== q) {
      if (js[i] === '\\') { const c = js[i + 1]; const u = /^u([0-9a-f]{4})/i.exec(js.slice(i + 1, i + 6)); if (u) { s += String.fromCharCode(parseInt(u[1], 16)); i += 6; } else { s += c === 'n' || c === 't' ? ' ' : c === '\n' ? '' : c; if (c === '\n') line++; i += 2; } continue; }
      if (q === '`' && js[i] === '$' && js[i + 1] === '{') { i += 2; open.push(0); out.push([s, from]); return; }
      if (js[i] === '\n') line++;
      s += js[i++];
    }
    i++; out.push([s, from]);
  };
  while (i < n) {
    const c = js[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && js[i + 1] === '/') { while (i < n && js[i] !== '\n') i++; continue; }
    if (c === '/' && js[i + 1] === '*') { const e = js.indexOf('*/', i + 2), t = e < 0 ? n : e + 2; line += js.slice(i, t).split('\n').length - 1; i = t; continue; }
    if (c === '"' || c === "'" || c === '`') { i++; take(c); last = 'x'; continue; }
    if (c === '/' && !/[\w$)\]]/.test(last) || c === '/' && /^(?:return|typeof|case)$/.test(last)) {   // a pattern, not a division
      let set = false; i++;
      while (i < n && js[i] !== '\n' && (set || js[i] !== '/')) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; i++; }
      i++; last = 'x'; continue;
    }
    if (open.length) {
      if (c === '{') open[open.length - 1]++;
      if (c === '}') { if (!open[open.length - 1]) { open.pop(); i++; take('`'); last = 'x'; continue; } open[open.length - 1]--; }
    }
    const w = /^[A-Za-z_$][\w$]*/.exec(js.slice(i, i + 60));
    if (w) { last = w[0]; i += w[0].length; } else { last = c; i++; }
  }
  return out;
}
const plain = s => H.decode(String(s).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
function leaves(o, f) { if (typeof o === 'string') f(o); else if (o && typeof o === 'object') for (const k in o) leaves(o[k], f); }
function pieces(file) {                                   // [where, text, line]
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), out = [];
  if (/\.js$/.test(file)) return strings(src).map(([s, l]) => ['script', plain(s), l]).filter(p => p[1]);
  if (/\.json$/.test(file)) { leaves(JSON.parse(src), s => out.push(['data', plain(s), 1])); return out; }
  let run = '', at = 1;
  const flush = () => { const t = plain(run.replace(/</g, '&lt;')); if (t) out.push(['words', t, at]); run = ''; };
  (function go(k) {
    if (k.text !== undefined) { if (!run.trim()) at = k.line + (/^\s*/.exec(k.text)[0].match(/\n/g) || []).length; run += H.decode(k.text); return; }
    for (const a in k.attrs || {}) if (ATTRS.test(a) || a === 'value' && !/^(?:hidden|radio|checkbox)$/.test(k.attrs.type || '') && k.tag !== 'option') out.push([k.tag + ' ' + a, plain(k.attrs[a]), k.line]);
    if (k.tag === 'style') return;
    if (k.tag === 'script') {
      const body = k.kids.map(x => x.text).join('');
      if (/json/.test(k.attrs.type || '')) leaves(JSON.parse(body), s => out.push(['structured data', plain(s), k.line]));
      else strings(body).forEach(([s, l]) => out.push(['script', plain(s), k.line + l - 1]));
      return;
    }
    const b = H.BLOCK.has(k.tag) || ['title', 'text', 'svg', 'body', 'head', 'h5', 'h6', 'legend', 'form', 'pre'].includes(k.tag);
    if (b) flush(); else run += ' ';                      // two links side by side are two phrases, not one word
    (k.kids || []).forEach(go);
    if (b) flush(); else run += ' ';
  })(H.parse(src));
  flush();
  return out.filter(p => p[1]);
}
function hits(file) {
  const out = [];
  for (const [where, text, line] of pieces(file)) for (const [rule, re] of RULES) for (const m of text.matchAll(re)) {
    if (rule === 'first' && /^(?:script|data)$/.test(where) && text === m[0].toLowerCase()) continue;       // a key in the code, such as 'mine'
    const near = text.slice(Math.max(0, m.index - 160), m.index + m[0].length + 160);
    const from = m.index - Math.max(0, m.index - 160);
    if (rule === 'call' && NOT_A_PHONE.some(p => [...near.matchAll(new RegExp(p.source, p.flags.replace('g', '') + 'g'))].some(x => x.index <= from && x.index + x[0].length >= from + m[0].length))) continue;
    out.push({ file, line, where, rule, word: m[0], near });
  }
  // a visitor who sees POD can find out on the same page what it stands for
  if (/\.html$/.test(file)) {
    const p = pieces(file).filter(x => x[0] === 'words').map(x => x[1]), said = p.findIndex(x => /\bPODs?\b/.test(x)), told = p.findIndex(x => /proof of delivery/i.test(x));
    if (said >= 0 && told < 0) out.push({ file, line: pieces(file).find(x => x[0] === 'words' && /\bPODs?\b/.test(x[1]))[2], where: 'words', rule: 'pod', word: 'POD', near: p[said] });
    p.forEach(x => { if (/proof of delivery/i.test(x) && !p.some(y => /\bPOD\b/.test(y))) out.push({ file, line: 1, where: 'words', rule: 'pod', word: 'proof of delivery', near: x }); });
  }
  return out;
}
function files() {
  const out = [];
  (function go(d) {
    for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      if (f.name === 'city-list.js') continue;      // a list of towns, not words
      const p = d ? d + '/' + f.name : f.name;
      if (f.name[0] === '.' || p === 'tools' || p === 'node_modules' || /^google[0-9a-f]+\.html$/.test(p) || /supabase-|city-list\.js$|load-track-data\.js$/.test(p)) continue;   // city-list.js is names of towns, load-track-data.js packed roads
      if (f.isDirectory()) go(p); else if (/\.(?:html|js|json)$/.test(f.name)) out.push(p);
    }
  })('');
  return out.sort();
}
module.exports = { RULES, ALLOW, strings, pieces, hits, files };

const allowed = h => ALLOW.find(a => a[0] === h.rule && h.file.includes(a[1]) && h.near.includes(a[2]));

// The scanner itself, on lines with a known answer
function selftest() {
  const bad = [], fs_ = fs.readFileSync, one = (name, body, want) => {
    fs.readFileSync = () => body; let got; try { got = hits(name).map(h => h.rule + ':' + h.word).join(' '); } finally { fs.readFileSync = fs_; }
    if (got !== want) bad.push(`${body}  gave "${got}", not "${want}"`);
  };
  one('a.html', '<p>I quote it. Tell <b>me</b> first.</p>', 'first:I first:me');
  one('a.html', '<p>I&rsquo;ll check my list</p>', "first:I'll first:my");
  one('a.html', '<p>Take I-75 to ME. Section I, item A.</p>', '');
  one('a.html', '<span>In writing</span><span>Calls answered</span>', 'call:Calls');
  one('a.html', '<p>Your spec calls for chains, often called binders.</p>', '');
  one('a.html', '<p>If the load calls for tarps, call us.</p>', 'call:call');
  one('a.html', '<img alt="Call us"><p>We call you back</p>', 'call:Call call:call');
  one('a.html', '<script type="application/ld+json">{"text":"I answer. Signed receipt."}</script>', 'first:I receipt:receipt');
  one('a.html', "<script>var call = 1; el.textContent = 'Call us'; /* I call */</script>", 'call:Call');
  one('a.js', "var a = /['\"]/g, b = 'Ask me'; // my note", 'first:me');
  one('a.js', 'x = `<p>${n ? "I ask" : \'\'} for my list</p>`;', 'first:I first:my');
  one('a.html', '<p>The POD is on file.</p>', 'pod:POD');
  one('a.html', '<p>Signed proof of delivery (POD) on file.</p>', '');
  return bad;
}
module.exports = { RULES, ALLOW, strings, pieces, hits, files };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--list') {
    for (const f of args.slice(1).length ? args.slice(1) : files()) for (const h of hits(f)) console.log(`${h.file}:${h.line} [${h.rule}] ${h.where}: ${h.near}`);
    process.exit(0);
  }
  let bad = 0; const used = new Set(), list = args.length ? args : files();
  for (const s of selftest()) { console.log('SCANNER ' + s); bad++; }
  for (const f of list) for (const h of hits(f)) {
    if (h.rule === 'first' && f === FIRST_PERSON_PAGE) continue;
    const a = allowed(h); if (a) { used.add(a); continue; }
    console.log(`${h.file}:${h.line} [${h.rule}] "${h.word}" in ${h.where}: ${h.near}`); bad++;
  }
  if (!args.length) for (const a of ALLOW) if (!used.has(a)) { console.log('ALLOW LINE NOT NEEDED ' + a.join(' | ')); bad++; }
  console.log(bad ? bad + ' to fix' : list.length + ' files: one company voice, contact and POD throughout');
  process.exit(bad ? 1 : 0);
}
