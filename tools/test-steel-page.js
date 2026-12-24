// Browser checks for the steel calculator, the list it sends to the quote form, the checklists and the precast page.
// node tools/test-steel-page.js   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch(), errors = [];
  async function open(url, width) {
    const ctx = await browser.newContext({ viewport: { width: width || 1366, height: 800 } });
    await ctx.route(u => !u.href.startsWith(base), route => route.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + url, { waitUntil: 'load' });
    return page;
  }
  const calc = 'steel-weight-calculator.html';
  async function enter(page, shape, values, count) {
    await page.selectOption('#sc-shape', shape);
    for (const [k, v] of Object.entries(values)) await page.fill('#sc-' + k, v);
    await page.fill('#sc-count', count || '');
    await page.press('#sc-count', 'Tab');
    await page.waitForTimeout(550);
  }
  const out = page => page.textContent('#sc-out');

  // every size field opens a keyboard that can type 1/2, 20' 6" and W12x26
  let page = await open(calc, 390);
  for (const shape of ['beam', 'plate', 'coil', 'pipe', 'tube', 'round', 'square', 'flat']) {
    await page.selectOption('#sc-shape', shape);
    ok(await page.$$eval('#sc-fields input', a => a.every(i => i.inputMode === 'text')), 'text keyboard for ' + shape);
  }
  // a wrong field points to the reason, and lets go of it once fixed
  await enter(page, 'plate', { t: 'abc', w: '96', l: '20' });
  ok(await page.getAttribute('#sc-t', 'aria-describedby') === 'sc-out', 'error tied to field');
  await enter(page, 'plate', { t: '1/2', w: '96', l: '20' });
  ok(await page.getAttribute('#sc-t', 'aria-describedby') === null, 'tie removed');
  // a bare 480 is asked about, and nothing is added until it is answered
  await enter(page, 'beam', { name: 'W14x30', l: '480' });
  ok(/Is the length of 480 in inches/.test(await out(page)) && !/14,400/.test(await out(page)), 'asks about 480');
  await page.click('#sc-add');
  ok(await page.locator('#sl-rows li').count() === 0, 'not added while unanswered');
  await page.click('#sc-out button:has-text("No, it is feet")');
  ok(/14,400 lb/.test(await out(page)), 'kept as feet');
  await enter(page, 'beam', { name: 'W14x30', l: '481' });
  await page.click('#sc-out button:has-text("Yes, change it")');
  ok(/1,203 lb/.test(await out(page)), 'changed to inches: ' + await out(page));
  await enter(page, 'beam', { name: 'W12x27', l: '40' });
  ok(/1,080 lb/.test(await out(page)) && /Not a size in the shape table/.test(await out(page)), 'unlisted name cautioned');

  // the list goes to the quote form, which then asks only what the list did not answer
  async function sent(lines) {
    const p = await open(calc);
    for (const [shape, values, count] of lines) { await enter(p, shape, values, count); await p.click('#sc-add'); }
    await p.click('#sl-send a');
    await p.waitForSelector('.qt-ind');
    return p;
  }
  const form = p => p.$$eval('.qt-ind .fld', a => a.map(w => [w.hidden, w.lastChild.value]));
  const beam = ['beam', { name: 'W12x26', l: '40' }, '10'], coil = ['coil', { od: '60', id: '24', w: '48' }], plate = ['plate', { t: '1', w: '96', l: '20' }];
  let f = await form(await sent([beam]));
  ok(f[0][1] === 'Beam' && f[1][0] && !f[2][0] && f[2][1] === '40 ft long', 'beam list: ' + JSON.stringify(f));
  page = await sent([beam]);
  ok(await page.isVisible('[name=weight_lb]') && await page.inputValue('[name=weight_lb]') === '10,400' && await page.inputValue('[name=length_ft]') === '40' && await page.inputValue('[name=pieces]') === '10' && !(await page.isChecked('#f-send-heavy')), 'the list is shown in the size and weight boxes');
  // the heading in the message is true for every tool that sends steel here, and one saved under the older heading is replaced, not kept twice
  const HEAD = 'From the steel weight figures on this site (estimate):', msg = p => p.inputValue('textarea[name=description]');
  ok((await msg(page)).startsWith(HEAD + '\n'), 'heading: ' + await msg(page));
  await page.evaluate(() => { const d = document.querySelector('textarea[name=description]'); d.value = 'Gate 4\n\nFrom the steel weight calculator (estimate):\nold line'; d.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(600); await page.goto(base + calc, { waitUntil: 'load' }); await enter(page, ...beam); await page.click('#sc-add'); await page.click('#sl-send a'); await page.waitForSelector('.qt-ind');
  ok((await msg(page)).startsWith('Gate 4\n\n' + HEAD + '\n') && !/old line|calculator/.test(await msg(page)), 'older heading replaced: ' + await msg(page));
  f = await form(await sent([coil]));
  ok(f[0][1] === 'Coil' && !f[1][0] && /60 in outside/.test(f[2][1]), 'coil list: ' + JSON.stringify(f));
  page = await sent([beam, plate]);
  f = await form(page);
  ok(f[0][1] === '' && f[1][0], 'mixed, no coil: ' + JSON.stringify(f));
  await page.waitForTimeout(500); await page.reload();
  ok((await form(page))[1][0], 'still no coil question after a reload');
  f = await form(await sent([beam, coil]));
  ok(f[0][1] === '' && !f[1][0], 'mixed with coil: ' + JSON.stringify(f));

  // load notes read as a list, and the list lines up with the calculator
  for (const width of [1366, 2560]) {
    page = await open(calc, width);
    await enter(page, 'beam', { name: 'W12x26', l: '40' }); await page.click('#sc-add');
    ok(await page.$eval('.sl-notes', e => getComputedStyle(e).listStyleType) === 'disc', 'bullets');
    const top = s => page.$eval(s, e => e.getBoundingClientRect().top);
    const gap = Math.abs(await top('.sl h3') - await top('label[for=sc-shape]'));
    ok(gap <= 8, 'My load lines up at ' + width + ': ' + gap);
  }

  // checklists: room to write on paper, one sheet each, and the link clear of the button
  page = await open('shipper-checklists.html', 390);
  const gaps = await page.$$eval('.chk article', a => a.map(x => x.querySelector('.chk-intro a').getBoundingClientRect().top - x.querySelector('.btn').getBoundingClientRect().bottom));
  ok(gaps.every(g => g >= 12), 'link clear of the button: ' + gaps);
  await page.emulateMedia({ media: 'print' });
  ok(await page.$$eval('.chk li', a => a.every(li => parseFloat(getComputedStyle(li, '::after').borderBottomWidth) > 0)), 'write-in lines');
  for (const which of ['steel', 'precast']) {
    await page.evaluate(c => { document.body.className = document.body.className.replace(/ print-\w+/g, '') + ' print-' + c; }, which);
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    const sheets = (pdf.match(/\/Type\s*\/Page\b/g) || []).length;
    ok(sheets === 1, which + ' list prints on ' + sheets + ' sheets');
  }

  // precast: the jobsite is asked about once
  page = await open('precast-freight.html');
  const text = await page.textContent('main');
  ok(!(await page.$('#precast-freight-sequence')) && !/turn in and get out|ground firm/.test(text), 'no second round of jobsite questions');
  ok(await page.$('#precast-freight-what-we-ask a[href="send-a-load.html#message"]') && await page.$('a[href$="section-393.106"]'), 'form link and 393.106 link');

  ok(!errors.length, 'page errors: ' + errors.join('; '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
