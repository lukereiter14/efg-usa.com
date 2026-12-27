// Checks assets/market-note.json: the facts from the trade and the list of what comes out next.  node tools/test-market-note.js   (no browser)
'use strict';
const fs = require('fs'), path = require('path'), R = require('../assets/market-report.js'), N = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/market-note.json'), 'utf8'));
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const W = N.wire, RATE = /\brates?\b|\bspot\b|line ?haul|\bpay\b|\bpric(?:e|es|ing)\b|\bcosts?\b|\bcharges?\b/i, NEVER = /\u2014|\bbroker|\bpartner|\bfounder|\bdesk\b|\bloose|\bcall us\b|what to do|per mile|a mile\b/i;
ok(!!R.dayName(W.until) && W.facts.length > 0 && W.facts.length <= 4 && W.title && /20\d\d/.test(W.by), 'wire: one to four facts, a title, a dated line under it, and a last day');
W.facts.forEach(f => { ok(!NEVER.test(f.big + f.text), 'a word the site does not use: ' + f.text); ok(!/[$\u20ac\u00a3]/.test(f.big + f.text) && !(RATE.test(f.text) && /\d/.test(f.big + f.text)), 'a figure for what trucking charges: ' + f.big + ' ' + f.text); });
ok(W.src.length && W.src.every(k => N.sources[k] && /^https:\/\//.test(N.sources[k].url) && /20\d\d/.test(N.sources[k].when)), 'every source has a name, a date and an https link');
N.next.forEach((x, i) => { ok(!!R.dayName(x.date) && x.name && x.text, 'next ' + i + ' has a day, a name and a line'); ok(!i || N.next[i - 1].date <= x.date, 'next: in order'); ok(!NEVER.test(x.name + x.text) && !/[$%]/.test(x.text), 'next: plain words: ' + x.text); });
ok(R.wire(N, W.until) && !R.wire(N, '2099-01-01') && !R.wire(null, W.until), 'the facts leave after their last day');
ok(R.nextUp(N, N.next[0].date).includes(N.next[0].name) && !R.nextUp(N, '2099-01-01'), 'a day that has passed leaves');
console.log(fail ? fail + ' of ' + n + ' failed' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0);
