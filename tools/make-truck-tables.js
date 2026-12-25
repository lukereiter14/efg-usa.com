// That page left the public site on December 24, 2026 (tools/make-forwards.js), so this stops at the missing markers until the tables have a new home. Its rows are still checked by test-truck-full.js.
// Writes the ready tables on how-many-per-truck.html, between the two markers, from the same code the tool on the page runs.
// node tools/make-truck-tables.js           writes the page
// node tools/make-truck-tables.js --check   exits 1 if the page no longer matches
'use strict';
const fs = require('fs'), path = require('path');
const t = require('../assets/truck-full.js'), q = require('../assets/quote-tools.js');
// the same tables stand in the portal's tool, portal-tool-how-many.html
const PAGE = path.join(__dirname, '..', 'how-many-per-truck.html'), PAGES = [PAGE, path.join(__dirname, '..', 'portal-tool-how-many.html')], A = '<!-- truck tables: written by tools/make-truck-tables.js -->', B = '<!-- end truck tables -->';
function rows(tab) {
  return tab.rows.map(([name, raw, small]) => {
    const r = t.piece(tab.kind, raw), f = r.p && t.fit(r.p);
    if (!f || f.no || r.note) throw new Error(tab.id + ' ' + name + ' does not count: ' + JSON.stringify(f || r));
    return { name, small, raw, p: r.p, f };
  });
}
function table(tab) {
  return '      <table class="tf-tab" id="' + tab.id + '"><caption>' + tab.title + '</caption>\n' +
    '        <thead><tr><th scope="col">Size</th><th scope="col" class="n">Weight each</th><th scope="col" class="n">Pieces per truck</th><th scope="col" class="n">Total weight</th><th scope="col">Runs out first</th></tr></thead>\n        <tbody>\n' +
    rows(tab).map(r => '          <tr><th scope="row">' + r.name + (r.small ? '<span>' + r.small + '</span>' : '') + '</th><td class="n">' + q.commas(r.p.wt) + ' lb</td><td class="n k">' + q.commas(r.f.n) + '</td><td class="n">' + q.commas(r.f.total) + ' lb</td><td>' + r.f.first + '</td></tr>').join('\n') +
    '\n        </tbody></table>';
}
const html = () => A + '\n' + t.TABLES.map(table).join('\n') + '\n      ' + B;
function put(page) {
  const a = page.indexOf(A), b = page.indexOf(B);
  if (a < 0 || b < a) throw new Error('the page has lost its two markers');
  return page.slice(0, a) + html() + page.slice(b + B.length);
}
module.exports = { rows, html, put, PAGE, PAGES };
if (require.main === module) {
  let bad = 0;
  // the portal's tool has to have the markers; the public page may be gone, or only a forward
  for (const p of PAGES.filter(p => p !== PAGE || (fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes(A)))) {
    const was = fs.readFileSync(p, 'utf8'), now = put(was);
    if (process.argv.includes('--check')) { if (was !== now) bad++; console.log(path.basename(p) + (was === now ? ': tables match' : ': tables are out of date')); }
    else { fs.writeFileSync(p, now); console.log(path.basename(p) + ': ' + t.TABLES.length + ' tables written'); }
  }
  process.exit(bad ? 1 : 0);
}
