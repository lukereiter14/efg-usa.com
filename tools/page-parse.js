// A small HTML reader for the tools in this folder. No packages. It reads our own hand-written pages, not the whole web.
'use strict';
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '(c)', middot: '·', mdash: '\u2014', ndash: '\u2013', times: 'x', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', hellip: '...', dollar: '$', frac12: '½', eacute: 'é' };
const decode = s => String(s).replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => {
  if (e[0] !== '#') return Object.prototype.hasOwnProperty.call(NAMED, e.toLowerCase()) ? NAMED[e.toLowerCase()] : m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
});

function parse(src) {
  const root = { tag: '#root', attrs: {}, kids: [], up: null, line: 1 };
  let at = root, i = 0, line = 1;
  const add = n => { n.up = at; at.kids.push(n); return n; };
  const move = to => { for (let k = i; k < to; k++) if (src.charCodeAt(k) === 10) line++; i = to; };
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][a-z0-9-]*)\s*>|<([a-z][a-z0-9-]*)((?:\s+|"[^"]*"|'[^']*'|[^>"'])*)>/gi;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src), end = m ? m.index : src.length;
    if (end > i) { add({ text: src.slice(i, end), line }); move(end); }
    if (!m) break;
    const here = line; move(m.index + m[0].length);
    if (m[1]) {                                           // an end tag closes the nearest open one of that name
      const t = m[1].toLowerCase(); let n = at;
      while (n && n.tag !== t) n = n.up;
      if (n && n.up) at = n.up;
    } else if (m[2]) {
      const t = m[2].toLowerCase(), attrs = {};
      for (const a of m[3].matchAll(/([^\s=\/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
        const k = a[1].toLowerCase(); if (!(k in attrs)) attrs[k] = decode(a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] || '');
      }
      const n = add({ tag: t, attrs, kids: [], line: here });
      if (RAW.has(t)) {
        const close = new RegExp('</' + t + '\\s*>', 'i').exec(src.slice(i)), stop = close ? i + close.index : src.length;
        n.kids.push({ text: src.slice(i, stop), line, up: n }); move(close ? stop + close[0].length : stop);
      } else if (!VOID.has(t) && !/\/\s*$/.test(m[3])) at = n;
    }
  }
  return root;
}
function walk(n, f) { for (const k of n.kids || []) { if (k.tag) { if (f(k) !== false) walk(k, f); } } }
function all(n, test) { const out = []; walk(n, k => { if (typeof test === 'string' ? k.tag === test : test(k)) out.push(k); }); return out; }
const BLOCK = new Set(['p', 'li', 'td', 'th', 'tr', 'div', 'section', 'h1', 'h2', 'h3', 'h4', 'dt', 'dd', 'dl', 'ul', 'ol', 'table', 'figure', 'figcaption', 'caption', 'label', 'option', 'select', 'button', 'br', 'summary', 'details', 'nav', 'header', 'footer', 'main', 'article']);
// The words a reader sees. Scripts, styles and drawings are left out.
function text(n) {
  let s = '';
  (function go(k) {
    if (k.text !== undefined) { s += k.text; return; }
    if (['script', 'style', 'svg', 'noscript', 'template'].includes(k.tag)) return;
    const b = BLOCK.has(k.tag); if (b) s += '\n';
    (k.kids || []).forEach(go); if (b) s += '\n';
  })(n);
  return decode(s).replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n[\s]*/g, '\n').trim();
}
const above = (n, test) => { for (let k = n.up; k; k = k.up) if (k.tag && test(k)) return k; return null; };
module.exports = { parse, walk, all, text, decode, above, BLOCK };
