// The search gap list. Reads the Queries.csv from a Search Console export and ranks the searches our pages answer badly.
// In Search Console: Performance, Search results, Export, Download CSV. Unzip it. Then:
//   node tools/search-gaps.js /path/outside/this/folder/Queries.csv            the top 20 on screen
//   node tools/search-gaps.js .../Queries.csv --top 40 --out /path/list.csv    more of them, and a file
// This folder is the website and is public. So a real export, or a list made from one, must stay outside it: the script refuses both.
// tools/fixtures/search-console-sample.csv is made up, in the real column format, for the test.
//
// How it ranks. gap = searches that saw us and did not click, times two weights:
//   fit    3 the words name open deck freight and a job a shipping manager has, 2 one of the two, 1 neither
//   place  how far a better page could move it: 1.0 at places 4 to 20, 0.6 past 20, 0.4 at 1 to 3
// These weights are my choice for sorting. They are not a forecast of clicks.
// Left out: our own name, people looking for work or for a truck to buy, and freight we don't move.
'use strict';
const fs = require('fs'), path = require('path');
const { search } = require('../assets/knowledge.js');
const root = fs.realpathSync(path.join(__dirname, '..')), SAMPLE = path.join(root, 'tools', 'fixtures', 'search-console-sample.csv');

function csv(text) {
  const rows = []; let row = [], cell = '', q = false; text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  if (q) throw new Error('A quote mark is never closed. The file may be cut off.');
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const HEAD = { query: /^(?:top )?quer(?:y|ies)$/i, clicks: /^clicks$/i, impressions: /^impressions$/i, ctr: /^ctr$/i, position: /^(?:average )?position$/i };
function num(s, name, line) { const t = String(s).trim().replace(/[,%\s]/g, ''); if (!/^\d+(?:\.\d+)?$/.test(t)) throw new Error('Line ' + line + ': ' + name + ' is not a number: "' + s + '"'); return +t; }
function read(text) {
  const rows = csv(text); if (!rows.length) throw new Error('The file is empty.');
  const head = rows[0].map(h => h.trim()), at = {};
  for (const k in HEAD) { at[k] = head.findIndex(h => HEAD[k].test(h)); if (at[k] < 0) throw new Error('No "' + k + '" column. This has to be Queries.csv from the export: Top queries, Clicks, Impressions, CTR, Position.'); }
  const seen = new Map();
  rows.slice(1).forEach((r, i) => {
    const n = i + 2; if (r.length < head.length) throw new Error('Line ' + n + ' has ' + r.length + ' columns, not ' + head.length + '.');
    const x = { query: r[at.query].trim().replace(/\s+/g, ' '), clicks: num(r[at.clicks], 'clicks', n), impressions: num(r[at.impressions], 'impressions', n), position: num(r[at.position], 'position', n) };
    if (x.clicks > x.impressions) throw new Error('Line ' + n + ': more clicks than impressions.');
    const k = x.query.toLowerCase(), old = seen.get(k);          // the same search twice, in capitals and not
    if (!old) seen.set(k, x); else { const t = old.impressions + x.impressions; old.position = t ? (old.position * old.impressions + x.position * x.impressions) / t : old.position; old.clicks += x.clicks; old.impressions = t; }
  });
  return [...seen.values()];
}

const NAME = /\befg\b|engineered freight|luke reiter|resolve logistics/i;
const NOT_US = /\b(?:jobs?|salary|salaries|hiring|careers?|cdl (?:school|training|test)|driver pay|owner operators?|dispatch(?:er|ers|ing)?|for sale|used|rentals? near|buy|toy|game|simulator|games)\b/i, NOT_OURS = /\b(?:dry van|reefer|refrigerated|ltl|parcel|household|movers|car shipping|auto transport)\b/i;
const OPEN = /\b(?:flat ?bed|step ?deck|drop ?deck|conestoga|hot ?shot|rgn|lowboy|low boy|double drop|heavy haul|over ?size[d]?|over ?weight|over ?dimensional|open deck|wide load|tarp(?:s|ed|ing)?|coils?|steel|lumber|precast|machinery|machine|excavator|dozer|tank|vessel|beams?|pipe|transformer|modular|crane mats?|tie ?downs?|securement|bridge formula|trailer)\b/i;
const JOB = /\b(?:ship(?:ping|per|pers|ment)?|freight|haul(?:ing|ers?)?|transport(?:ation|ing)?|carriers?|compan(?:y|ies)|quotes?|rates?|cost|permits?|limits?|legal|how (?:to|many|much|wide|tall|long|far)|requirements?|rules?|regulations?|calculator|chart|guide|checklist|dimensions?|weight|what|which|vs|need|near me)\b/i;

function rank(rows, index) {
  const out = [], left = { ours: 0, other: 0, unseen: 0 };
  for (const r of rows) {
    if (NAME.test(r.query)) { left.ours++; continue; }
    if (NOT_US.test(r.query) || NOT_OURS.test(r.query)) { left.other++; continue; }
    if (!r.impressions) { left.unseen++; continue; }
    const open = OPEN.test(r.query), job = JOB.test(r.query), fit = open && job ? 3 : open || job ? 2 : 1;
    const place = r.position < 4 ? 0.4 : r.position <= 20 ? 1 : 0.6, missed = r.impressions - r.clicks;
    const best = search(index, r.query)[0], page = best && best.all ? best : null, close = best && !best.all && best.part >= 0.5 ? best : null;   // one word in three is not a page on it
    // what to do, from two facts: do we have a page on it, and where does it show
    const todo = close ? 'No page has all of it. The nearest is ' + close.u + '. Add the answer there, or write one, if there is a source for it.' : !page ? 'No page answers this. Write one, if there is a source for it.' : r.position > 10 ? 'We have a page and it shows past the first ten. Make it answer this first.' : 'It shows on the first page and few click. Rewrite its title and description.';
    out.push({ query: r.query, clicks: r.clicks, impressions: r.impressions, position: Math.round(r.position * 10) / 10, fit, gap: Math.round(missed * fit * place), page: page ? page.u : '', todo });
  }
  out.sort((a, b) => b.gap - a.gap || b.impressions - a.impressions || (a.query < b.query ? -1 : a.query > b.query ? 1 : 0));
  return { list: out, left };
}
// A search is written by strangers. A cell that starts like a formula gets a quote mark, so a spreadsheet shows it and doesn't run it.
const cell = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const table = l => ['Rank,Search,Clicks,Impressions,Position,Fit,Gap,Our page,What to do'].concat(l.map((r, i) => [i + 1, r.query, r.clicks, r.impressions, r.position, r.fit, r.gap, r.page, r.todo].map(cell).join(','))).join('\n') + '\n';
const inside = p => { let d = path.resolve(p), rest = ''; while (!fs.existsSync(d)) { rest = path.join(path.basename(d), rest); d = path.dirname(d); } const f = path.join(fs.realpathSync(d), rest); return f === root || f.startsWith(root + path.sep) ? f.replace(/[\\/]$/, '') : ''; };
module.exports = { csv, read, rank, table, inside, cell, SAMPLE };

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i < 0 ? '' : a.splice(i, 2)[1] || '?'; }, stop = m => { console.error(m); process.exit(2); };
  const out = opt('--out'), top = opt('--top') || '20', file = a[0];
  if (!file || a.length > 1) stop('node tools/search-gaps.js Queries.csv [--top 20] [--out list.csv]');
  if (!/^[1-9]\d{0,3}$/.test(top)) stop('--top takes a number.');
  if (out === '?') stop('--out takes a file name.');
  if (!fs.existsSync(file)) stop("Can't find " + file);
  if (inside(file) && inside(file) !== SAMPLE) stop('That export is inside the website folder, which is public. Move it out first.');
  if (out && inside(out)) stop('That would put the list inside the website folder, which is public. Pick another place.');
  let got; try { got = rank(read(fs.readFileSync(file, 'utf8')), JSON.parse(fs.readFileSync(path.join(root, 'assets', 'knowledge-index.json'), 'utf8'))); } catch (e) { stop(e.message); }
  const list = got.list.slice(0, +top);
  if (out) fs.writeFileSync(out, table(list));
  list.forEach((r, i) => console.log(String(i + 1).padStart(3) + '. ' + JSON.stringify(r.query).slice(1, -1) + '\n     gap ' + r.gap + ' | seen ' + r.impressions + ' | clicked ' + r.clicks + ' | place ' + r.position + ' | ' + (r.page || 'no page') + '\n     ' + r.todo));
  console.log('\n' + list.length + ' of ' + got.list.length + ' searches. Left out: ' + got.left.ours + ' with our name, ' + got.left.other + ' for jobs, sales or freight we do not move.');
}
