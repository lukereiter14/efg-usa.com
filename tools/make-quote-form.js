/* Writes the one quote form (tools/quote-form.template.html) into the three pages that show it, between the two markers.
 *   node tools/make-quote-form.js           writes the pages
 *   node tools/make-quote-form.js --check   writes nothing, says which page differs. tools/test-one-form.js runs the same check. */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const PAGES = [['send-a-load.html', 'site', 'f-send', '    '], ['portal.html', 'portal', 'q', '      '], ['portal-sample.html', 'sample', 'q', '      ']];
const START = '<!-- quote form: start (made by tools/make-quote-form.js, do not change it here) -->', END = '<!-- quote form: end -->';
function form(kind, id, pad) {
  const out = []; let on = true;
  for (const line of fs.readFileSync(path.join(__dirname, 'quote-form.template.html'), 'utf8').replace(/^<!--[\s\S]*?-->\n/, '').trimEnd().split('\n')) {
    const m = /^@(only (.+)|end)$/.exec(line);
    if (m) on = m[1] === 'end' || m[2].split(' ').includes(kind); else if (on) out.push(pad + line.split('{P}').join(id));
  }
  return out.join('\n');
}
function page(file, kind, id, pad) {
  const s = fs.readFileSync(path.join(root, file), 'utf8'), a = s.indexOf(START), b = s.indexOf(END);
  if (a < 0 || b < a) throw new Error(file + ': the two markers are not there');
  return { was: s, now: s.slice(0, a + START.length) + '\n' + form(kind, id, pad) + '\n' + pad + s.slice(b) };
}
function differ() { return PAGES.filter(p => { const x = page(...p); return x.was !== x.now; }).map(p => p[0]); }
module.exports = { PAGES, form, differ };
if (require.main === module) {
  const d = differ();
  if (process.argv.includes('--check')) { console.log(d.length ? 'Different from the template: ' + d.join(', ') : 'All three pages match the template.'); process.exit(d.length ? 1 : 0); }
  for (const p of PAGES) { const x = page(...p); if (x.was !== x.now) { fs.writeFileSync(path.join(root, p[0]), x.now); console.log('wrote ' + p[0]); } }
}
