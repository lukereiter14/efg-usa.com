// The words the machine move form sends, its must-haves, and the seller's link.  node tools/test-machine-moves.js
'use strict';
const M = require('../assets/machine-moves.js'), Q = require('../assets/quote-tools.js');
let n = 0, fail = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const TODAY = '2027-01-05';
const base = { machine: '2018 Bobcat S650', from: 'Holland, MI', to: 'Toledo, OH', by: '2027-01-14', release: 'Pat, 555 010 0142', pu: 'Forklift', de: 'It drives off' };

// five practice cases: each carries the machine, both sites, the release, the lift at each end and the deadline, plus its own answers
const PRACTICE = {
  branch: ['Branch transfer', { units: '4417 Genie S-65\r\n4418 light tower,\n\n 4420 ', back: 'Yes' }, ['Unit numbers, and anything else going along: 4417 Genie S-65; 4418 light tower; 4420', 'Is anything coming back: Yes'], 'Needed there by'],
  dealer: ['Dealer sale', { stock: 'S-118', trade: 'No', pays: 'The customer' }, ['Stock number: S-118', 'Is a trade-in coming back: No', 'Who pays for the haul: The customer'], 'Needed there by'],
  auction: ['Auction pickup', { lot: '207', paid: 'Not paid yet', hours: '8 to 3' }, ['Lot number: 207', 'Is it paid and released: Not paid yet', 'Pickup hours at the yard: 8 to 3', 'Please check: no truck until the yard releases it'], 'Last day to pick it up'],
  private: ['Private sale', { paid: 'Paid at pickup', room: 'No' }, ['Is it paid for: Paid at pickup', "Can a long trailer get in and out at the seller's: No"], 'Needed there by'],
  seller: ['Seller to buyer', { pays: 'The buyer', room: 'Yes' }, ['Who pays for the haul: The buyer', "Can a long trailer get in and out at the buyer's: Yes"], 'Needed there by']
};
ok(Object.keys(M.CASES).join() === Object.keys(PRACTICE).join(), 'five kinds: ' + Object.keys(M.CASES));
for (const k in PRACTICE) {
  const [name, answers, lines, by] = PRACTICE[k], d = Object.assign({}, base, { kind: k, answers }), L = M.block(d, Q).split('\n');
  ok(!M.problems(d, TODAY).length, k + ' has nothing to fix');
  for (const x of ['Kind of move: ' + name, 'Machine: 2018 Bobcat S650', 'From: Holland, MI', 'To: Toledo, OH', 'Who releases it: Pat, 555 010 0142', 'Loading help at pickup: Forklift', 'Unloading help at delivery: It drives off', by + ': 2027-01-14', ...lines]) ok(L.includes(x), k + ' carries "' + x + '": ' + L.join(' | '));
  ok(L[0] === '--- Machine move ---' && !/\$|price|cost|rate/i.test(L.join(' ')), k + ' starts with its heading and says no price');
  ok(M.caseOf(k).ask.every(q => new Set(M.CASES[k].ask.map(x => x[0])).size === M.CASES[k].ask.length), k + ' question keys differ');
}
// what was not answered is said, never dropped
const bare = M.block({ kind: '', machine: 'Lathe', from: 'A', to: 'B', flexible: true, answers: { lot: '9' } }, Q);
for (const x of ['Kind of move: not answered', 'Who releases it: not answered', 'Loading help at pickup: not answered', 'Unloading help at delivery: not answered', 'Needed there by: no fixed date']) ok(bare.includes(x), 'says "' + x + '": ' + bare);
ok(!bare.includes('Lot'), 'an answer from another kind is not sent');
ok(M.block(Object.assign({}, base, { kind: 'seller', linked: true }), Q).includes("Seller to buyer (the buyer opened the seller's link)"), 'a linked request says so');
ok(M.block(Object.assign({}, base, { machine: 'Lathe\nKind of move: Fake' }), Q).split('\n').filter(x => /^Kind of move/.test(x)).length === 1, 'a line break typed in a box cannot make a line of its own');
ok(M.block(Object.assign({}, base, { runs: 'Does not roll' }), Q).includes('Please check: loading says it drives'), 'drives off, but does not roll');
ok(!M.block(Object.assign({}, base, { runs: 'Runs and drives' }), Q).includes('Please check'), 'no false alarm');

// sizes go through the site's load checker
const size = (l, w, h, wt) => M.block(Object.assign({}, base, { length_ft: l, width_ft: w, height_ft: h, weight_lb: wt }), Q);
ok(size('12', '6', '7', '9,000').includes('Website fit check: flatbed (not confirmed)'), 'small: ' + size('12', '6', '7', '9,000'));
ok(size('24', '8', '9 6', '28000').includes('Website fit check: step deck (not confirmed)'), 'tall: ' + size('24', '8', '9 6', '28000'));
ok(/fit check: .*RGN.*permit usually needed/.test(size('25', '10', '11', '34000')), 'wide: ' + size('25', '10', '11', '34000'));
ok(!/fit check/.test(size('24', '8', '', '28000')), 'three sizes give no trailer');
ok(/Please check: Width typed as 102: unit unclear/.test(size('24', '102', '9', '28000')) && !/fit check/.test(size('24', '102', '9', '28000')), 'a width of 102 is asked about, not used');

ok(M.sized({ width_ft: '102' }, Q).tips[0] === 'Width typed as 102. If it is inches, type 8.5 (that is 8 ft 6 in).' && M.sized({ weight_lb: '42' }, Q).tips[0] === 'Weight typed as 42. Type the whole number of pounds, like 42000.' && /cannot|pounds/.test(M.sized({ weight_lb: '48,0' }, Q).tips[0]), 'the page says what to type: ' + M.sized({ width_ft: '102', weight_lb: '42' }, Q).tips);
ok(!M.sized({ width_ft: '102 in', weight_lb: '42,000' }, Q).tips.length, 'and typing that settles it');

// must-haves
const bad = (x, t) => M.problems(Object.assign({}, base, x), t || TODAY).map(b => b[0]).join();
ok(M.problems({}, TODAY).map(b => b[0]).join() === 'commodity,pickup_city,delivery_city,delivery_date', 'an empty form lists all four in order');
ok(bad({ by: '', flexible: true }) === '' && bad({ by: '' }) === 'delivery_date', 'a date, or the tick');
ok(bad({ by: '2027-01-04' }) === 'delivery_date' && bad({ by: TODAY }) === '', 'yesterday is refused, today is not');
ok(bad({ ready: '2027-01-15' }) === 'delivery_date' && bad({ ready: '2027-01-14' }) === '', 'a date before it is ready is refused');
ok(/last pickup day/.test(M.problems(Object.assign({}, base, { kind: 'auction', ready: '2027-01-15' }), TODAY)[0][1]), 'the words fit an auction');
ok(bad({ machine: '   ' }) === 'commodity', 'spaces are not a machine');

// the "How it loads" field: the quote form's own values, once each
ok(M.method('Forklift and crane', 'Forklift') === 'Forklift, Overhead crane' && M.method('It drives on', 'It drives off') === 'Drives on' && M.method('Neither, need help', '') === '', 'loading values');
const page = require('fs').readFileSync(__dirname + '/../send-a-load.html', 'utf8'), known = [...page.matchAll(/name="load_method" type="checkbox" value="([^"]+)"/g)].map(m => m[1]);
for (const a of M.PICKUP) for (const b of M.DELIVERY) ok(M.method(a, b).split(', ').every(x => !x || known.includes(x)), 'known loading value: ' + a + ' / ' + b);

// the seller's link
const sale = { machine: 'Case 580 & "forks" (2019) #4 = 100%', from: 'Zeeland, MI', runs: 'Runs and drives', pu: 'It drives on', ready: '2027-02-01', length_ft: "23' 6\"", width_ft: '7.5', height_ft: '9', weight_lb: '15,000' };
const back = M.unpack(M.pack(sale));
ok(JSON.stringify(back) === JSON.stringify(sale), 'the link brings back what was typed: ' + JSON.stringify(back));
ok(/^#sale:[\w=&%.~-]+$/.test(M.pack(sale)), 'nothing in it breaks when pasted into a mail: ' + M.pack(sale));
const more = M.pack(Object.assign({ name: 'Dana', phone: '5550100199', email: 'a@b.co', amount: '40000', release: 'Pat', to: 'X' }, sale));
ok(more === M.pack(sale), 'a name, number, amount or buyer never gets in');
ok(!M.unpack('#message') && !M.unpack('') && !M.unpack('#sale:v=1') && !M.unpack('#sale:v=2&machine=x') && !M.unpack('#sale:v=1&machine=' + 'x'.repeat(5000)), 'other addresses are not a sale');
ok(JSON.stringify(M.unpack('#sale:v=1&machine=Lift&name=Eve&__proto__=1&constructor=2&pu=Teleport&ready=2027-02-30&runs=%E0%A4%A')) === '{"machine":"Lift"}', 'unknown, made up and broken parts are dropped');
ok(M.unpack('#sale:v=1&machine=' + 'y'.repeat(400)).machine.length === 160 && M.unpack('#sale:v=1&machine=a%0Ab').machine === 'a b', 'cut to length, one line');
const words = M.note(sale, 'https://efg-usa.com/');
ok(words.includes('https://efg-usa.com/machine-moves.html?move=seller#sale:v=1&machine=Case') && !/price|\$|cost/i.test(words), 'the words to paste');
console.log((n - fail) + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
