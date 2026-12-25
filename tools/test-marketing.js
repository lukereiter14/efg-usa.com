// The public site is plain marketing: one quote request, no tools and no forms on the reading pages.  node tools/test-marketing.js   (no browser, no network)
// Luke, December 23, 2026: tools and forms are features of the customer portal. This stops them creeping back.
'use strict';
const fs = require('fs'), path = require('path'), H = require('./page-parse.js'), { MOVED, page } = require('./make-forwards.js');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const all = fs.readdirSync(root).filter(f => /\.html$/.test(f) && !/^google/.test(f)), live = all.filter(f => !(f in MOVED) && !/^portal-tool-/.test(f)), INSIDE = all.filter(f => /^portal-tool-/.test(f));   // portal-tool-*.html open inside the customer portal only: tools/test-portal-tools.js looks after them
const over = fs.readdirSync(path.join(root, 'overview'), { recursive: true }).filter(f => /\.html$/.test(f)).map(f => 'overview/' + f);
const FORM = ['send-a-load.html', 'approved-vendor.html', 'carriers.html', 'carrier-list.html', 'portal.html', 'portal-sample.html'];   // the only pages that may ask for anything
const left = h => { const f = String(h || '').replace('https://efg-usa.com', '').replace(/^\.?\//, '').split(/[?#]/)[0]; return f in MOVED || f + '.html' in MOVED; };
const TOOLS = /live-deck|load-plan\.js|steel-calc\.js|guides\.js|load-prep\.js|project-freight\.js|crane-day\.js|shutdown\.js|metric\.js|state-limits-route/;

for (const f of live) {
  const src = read(f), main = src.includes('<main') ? src.slice(src.indexOf('<main'), src.indexOf('<footer')) : src, doc = H.parse(src);
  for (const a of H.all(doc, 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);
  ok(!TOOLS.test(src), f + ': loads a tool');
  if (FORM.includes(f)) continue;
  const boxes = H.all(doc, x => ['form', 'input', 'select', 'textarea'].includes(x.tag)).map(x => x.tag + '#' + (x.attrs.id || ''));
  // resources.html keeps its search: it looks through our own pages, asks nothing about the reader and sends nothing
  ok(boxes.join() === (f === 'resources.html' ? 'form#kn-form,input#kn-q' : ''), f + ': something to fill in: ' + boxes);
  const asks = (main.match(/href="send-a-load\.html/g) || []).length; ok(asks <= 1, f + ': ' + asks + ' quote links in the page');
  ok(!/class="btn[^"]*" href="send-a-load/.test(main), f + ': the quote link in the page is a button');
  ok(!/Tell us what you ship/i.test(main), f + ': a push');
}
for (const f of INSIDE) for (const a of H.all(H.parse(read(f)), 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);
for (const f of live) if (!/^portal/.test(f)) for (const a of H.all(H.parse(read(f)), 'a')) ok(!/^portal-(?:tool|sample)|^portal\.html#\/tools/.test(a.attrs.href || ''), f + ': sends a visitor to a tool behind the log in: ' + a.attrs.href);
for (const f of over) for (const a of H.all(H.parse(read(f)), 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);

// the old addresses
const map = read('sitemap.xml'), index = read('assets/knowledge-index.json');
for (const f in MOVED) {
  const to = MOVED[f][0], s = read(f);
  ok(s === page(f), f + ': run node tools/make-forwards.js'); ok(live.includes(to) && !FORM.includes(to), f + ' forwards to a public page that is there: ' + to);
  ok(s.includes('<meta name="robots" content="noindex">') && s.includes('<link rel="canonical" href="https://efg-usa.com/' + to + '">') && s.includes('http-equiv="refresh" content="0; url=' + to + '"') && s.includes('<a href="' + to + '">'), f + ': forward parts');
  ok(!map.includes('/' + f), f + ' is in the sitemap'); ok(!index.includes('"' + f), f + ' is in the search');
}
console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
