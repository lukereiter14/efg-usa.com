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
const TOOLS = /live-deck|load-plan\.js|steel-calc\.js|guides\.js|load-prep\.js|project-freight\.js|crane-day\.js|metric\.js|permit-(?:center|check|route)/;

const PUSH = /Tell us (?:what you ship|about the)|Send us a load|What to send us<\/a>|Send the load list|Send it anyway\.<\/b>/i;

for (const f of live) {
  const src = read(f), main = src.includes('<main') ? src.slice(src.indexOf('<main'), src.indexOf('<footer')) : src, doc = H.parse(src);
  for (const a of H.all(doc, 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);
  // The live deck moved from Home to Equipment, at Luke's request of December 27, 2026. It is the one tool there, it types nothing in, keeps nothing and sends nothing
  ok(!TOOLS.test(f === 'equipment.html' ? src.replace(/assets\/live-deck\.(?:js|css)|data-live-deck|\[data-live-deck\]|live-deck\.js/g, '') : src), f + ': loads a tool');
  if (FORM.includes(f)) continue;
  // Carrier vetting and Technology each have a row of choices that only changes which sample is shown. Radio buttons with these ids, in no form: nothing is typed, kept or sent
  const VIEW = { 'carrier-vetting.html': /^(gt[0-6]|dm[1-3])$/, 'technology.html': /^tp[1-6]$/ }[f], shows = x => VIEW && x.tag === 'input' && x.attrs.type === 'radio' && VIEW.test(x.attrs.id || '');
  const boxes = H.all(doc, x => ['form', 'input', 'select', 'textarea'].includes(x.tag) && !shows(x)).map(x => x.tag + '#' + (x.attrs.id || ''));
  // lane-check.html is the one public tool page, asked for by Luke on December 27, 2026 (6:01 AM ET): it sends nothing itself and ends in one quote button. Its own checks: tools/test-lane-check.js and test-lane-check-page.js
  if (f === 'lane-check.html') { ok((main.match(/href="send-a-load\.html/g) || []).length === 1 && boxes.join() === 'form#,input#lc-from,input#lc-to,select#lc-trailer,select#lc-freight,textarea#lc-list-in' && !PUSH.test(main), f + ': more to fill in than its own five boxes, or more than one quote button: ' + boxes); continue; }
  // resources.html keeps its search: it looks through our own pages, asks nothing about the reader and sends nothing
  // the load sheets and the vendor file are filled in to be printed: in no form, nothing is kept or sent. Their own checks: tools/test-dock-sheets.js
  if (f === 'dock-load-sheets.html' || f === 'vendor-file.html') { ok(!H.all(doc, x => x.tag === 'form').length, f + ': a form'); } else ok(boxes.join() === ({ 'resources.html': 'form#kn-form,input#kn-q', 'size-weight-limits-by-state.html': 'select#st' }[f] || ''), f + ': something to fill in: ' + boxes);
  const asks = (main.match(/href="send-a-load\.html/g) || []).length; ok(asks <= 0, f + ': ' + asks + ' quote links in the page, the one button is in the header');
  ok(!/class="btn[^"]*" href="send-a-load/.test(f === 'index.html' ? main.replace(/<section class="ft-open"[\s\S]*?<\/section>/, '') : main), f + ': the quote link in the page is a button');
  ok(!PUSH.test(main), f + ': a push');
}
for (const f of INSIDE) for (const a of H.all(H.parse(read(f)), 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);
for (const f of live) if (!/^portal/.test(f)) for (const a of H.all(H.parse(read(f)), 'a')) ok(!/^portal-tool|^portal\.html#\/tools/.test(a.attrs.href || ''), f + ': sends a visitor to a tool behind the log in: ' + a.attrs.href);
// overview/ pages and the PDF beside each: plain statements, no button, nothing to fill in. After a change to one: node tools/print-overview.js
const OVER = /Tell us|Send us|Send (?:the|it|dimensions)|Load%20to%20quote|call(?:ed)? back|callback/i; ok(over.length === 20, 'the 20 overview pages are read, got ' + over.length);
for (const f of over) {
  const src = read(f), words = src.slice(src.lastIndexOf('</style>')), doc = H.parse(src), dir = path.dirname(f), m = OVER.exec(words); ok(!m, f + ': a push: ' + m);
  ok(!H.all(doc, x => ['form', 'input', 'select', 'textarea', 'button'].includes(x.tag)).length && !H.all(doc, 'a').some(a => /\bbtn\b/.test(a.attrs.class || '') || /^mailto:|send-a-load/.test(a.attrs.href || '')), f + ': a button, a form or a quote link');
  for (const p of fs.readdirSync(path.join(root, dir)).filter(x => /\.pdf$/.test(x))) {
    let t; try { t = require('child_process').execFileSync('pdftotext', [path.join(root, dir, p), '-'], { encoding: 'utf8' }).replace(/\s+/g, ' '); } catch (e) { console.log('pdftotext is missing, ' + p + ' not read'); continue; }
    const h1 = H.text(H.all(doc, 'h1')[0]).replace(/\s+/g, ' ').trim(); ok(!OVER.test(t), dir + '/' + p + ': a push: ' + OVER.exec(t)); ok(t.replace(/[ -]/g, '').includes(h1.replace(/[ -]/g, '')), dir + '/' + p + ' is older than its page, run node tools/print-overview.js');
  }
}
for (const f of over) for (const a of H.all(H.parse(read(f)), 'a')) ok(!left(a.attrs.href), f + ': links to a page that left: ' + a.attrs.href);

// the old addresses
const map = read('sitemap.xml'), index = read('assets/knowledge-index.json');
for (const f in MOVED) {
  const to = MOVED[f][0], s = read(f);
  ok(s === page(f), f + ': run node tools/make-forwards.js'); ok(live.includes(to) && !FORM.includes(to), f + ' forwards to a public page that is there: ' + to);
  ok(s.includes('<meta name="robots" content="noindex">') && s.includes('<link rel="canonical" href="https://efg-usa.com/' + to + '">') && s.includes('http-equiv="refresh" content="0; url=' + to + '"') && s.includes('<a href="' + to + '">'), f + ': forward parts');
  ok(!map.includes('/' + f), f + ' is in the sitemap'); ok(!index.includes('"' + f), f + ' is in the search');
}
// Set up credit: first in the footer of every page, one way to Resolve's own form, and no form here
for (const f of live) { const s = read(f); if (s.includes('<footer class="ft"')) ok(/<a href="(\/?)credit\.html">Set up credit<\/a><br><a href="(?:\1approved-vendor\.html|#vendor-form-send)">Add EFG to your vendor list<\/a>/.test(s), f + ': credit, then the vendor form, in the footer'); }
// Luke, December 27, 2026: credit is the ONE setup step. Vendor setup is our work: never a step for the customer, and credit is never an extra
{ const EXTRA = /\b(?:other|second|next|last|another|extra|additional|both|two|three|2|3) (?:set ?up )?steps?\b[^.]{0,60}\b(?:credit|vendor)|\b(?:credit|vendor)\b[^.]{0,60}\b(?:other|second|next|another|extra|additional|both|two|three) (?:set ?up )?steps?\b|\bother set ?up step|set(?:ting)? up credit,? too|\bvendor (?:set ?up|form|paperwork)[^.]{0,20} is (?:a|the|one|your) (?:\w+ )?step|also (?:set up credit|need credit)|\b(?:optional|extra)\b[^.]{0,30}\bcredit\b|nothing else (?:is )?(?:ever|needed)/i;
  for (const x of ['The other setup step Add us to your vendor list.', 'Setting up credit too?', 'Two steps: credit and your vendor form']) ok(EXTRA.test(x), 'the check misses: ' + x);
  const text = f => /\.js$/.test(f) ? read(f) : H.text(H.parse(read(f))).replace(/\s+/g, ' ');
  for (const f of live.concat(INSIDE, over, 'assets/portal-app.js', 'assets/portal-sample.js', 'assets/portal.js', 'assets/send-request.js', 'assets/knowledge-index.json')) { const m = EXTRA.exec(/\.json$/.test(f) ? read(f) : text(f)); ok(!m, f + ': vendor setup as a step, or credit as an extra: ' + (m && m[0])); }
  const main = f => { const s = read(f); return H.text(H.parse(s.slice(s.indexOf('<main'), s.indexOf('<footer')))).replace(/\s+/g, ' '); }, c = main('credit.html'), v = main('approved-vendor.html');
  ok(/One step to get set up: credit/.test(c) && /only thing we need from you to get set up/.test(c) && /vendor paperwork is our part/.test(c) && !/<ol|<h3>\d/.test(read('credit.html').split('<main')[1].split('<footer')[0]), 'credit.html: reads as one step');
  ok(/We fill it out and send it back/.test(v) && /Your one setup step\s*Set up credit/.test(v), 'approved-vendor.html: our work, and credit is the one step');
  ok(/The one setup step\. Your first load moves after it is approved\./.test(read('assets/portal-app.js')) && /one step from you, the credit application/.test(main('how-we-work.html')), 'the portal and How we work say one step'); }
{ const c = read('credit.html'); ok((c.match(/<a class="btn dark" href="https:\/\/shiprelo\.com\/credit" target="_blank" rel="noopener"/g) || []).length === 1 && (c.match(/shiprelo\.com\/credit/g) || []).length === 1, 'credit.html: one button to the form at Resolve'); ok(map.includes('/credit.html<') && index.includes('"credit.html"'), 'credit.html: in the sitemap and the search'); }
// Industries, in the order of December 27, 2026: 27, each once, no photo twice
{ const list = H.all(H.parse(read('industries.html')), a => a.tag === 'a' && /\bpic\b/.test(a.attrs.class || '')), pics = list.flatMap(a => H.all(a, 'img')).map(i => i.attrs.src);
  ok(list.map(a => a.attrs.href.replace('-freight.html', '')).join(' ') === 'steel-metals building-materials lumber machinery precast pipe-tube brick-block-pavers tanks-vessels conveyors-material-handling equipment-rental agricultural-equipment truck-bodies-trailers aggregates-crushing-equipment boats-marine modular-buildings hvac-rooftop-units containers-storage-units guardrail-highway-products crane-mats-timber formwork-scaffold nursery-landscape playground-site-furnishings utility-poles-towers transformers-electrical solar-racking wind-energy data-center', 'industries.html: the order');
  ok(list.length === 27 && new Set(pics).size === pics.length && pics.length === 26 && list.every(a => fs.existsSync(path.join(root, a.attrs.href))), 'industries.html: 27, each with its page, no photo twice'); }
console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
