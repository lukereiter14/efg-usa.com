// Browser checks for the quote tools.  node tools/test-quote-page.js   (needs Playwright and Chromium)
// Serves the site from this folder. Every other request is stopped, and the form post is caught: nothing is ever sent.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }

(async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.url);
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const errors = [], posts = [];

  async function open(url, width) {
    const ctx = await browser.newContext({ viewport: { width: width || 1366, height: 768 } });
    await ctx.route(u => !u.href.startsWith(base), route => {
      const r = route.request();
      if (r.url().includes('web3forms')) { posts.push(r.postData() || ''); return route.fulfill({ contentType: 'application/json', body: '{"success":true}', headers: { 'access-control-allow-origin': '*' } }); }
      route.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + url, { waitUntil: 'load' });
    return page;
  }
  const field = (body, name) => { const m = new RegExp('name="' + name + '"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--').exec(body); return m ? m[1] : ''; };
  const question = page => page.evaluate(() => { const q = document.querySelector('.qt-ask:not([hidden]) .qt-q'); return q ? q.textContent : ''; });
  async function type(page, values) {
    for (const [name, v] of Object.entries(values)) { await page.fill('[name="' + name + '"]', v); await page.locator('[name="' + name + '"]').dispatchEvent('change'); }
  }
  const openDetails = page => page.evaluate(() => { document.querySelector('details.fx').open = true; });
  const needed = async page => {
    for (const [k, v] of Object.entries({ pickup_city: 'Ada, MI', delivery_city: 'Troy, OH', name: 'Test Person', phone: '555 010 0199' })) if (!await page.inputValue('[name=' + k + ']')) await page.fill('[name=' + k + ']', v);
    if (!await page.inputValue('[name=trailer]')) await page.selectOption('[name=trailer]', 'Not sure');
  };
  const heavy = async page => { await openDetails(page); await page.click('label[for=f-send-heavy]'); };   // size and weight are behind this box now
  async function send(page) {
    await needed(page);
    const before = posts.length;
    await page.click('button[type=submit]');
    await page.waitForSelector('.done:not([hidden])');
    ok(posts.length === before + 1, 'one post caught');
    return posts[posts.length - 1];
  }

  // 1. every follow-up answer moves the question on and ends up in what is sent
  for (const [q, id, line, width] of [['At pickup, what loads it?', 'qt-pu', 'Loading help at pickup: ', ''], ['At delivery, what unloads it?', 'qt-de', 'Unloading help at delivery: ', ''], ['It is wider', 'wide', 'Over 8 ft 6 in wide, can it be taken apart: ', '10']]) {
    let labels = null;
    for (let i = 0; !labels || i < labels.length; i++) {
      const page = await open('send-a-load.html');
      await openDetails(page); await heavy(page);
      await type(page, { length_ft: '30', width_ft: width || '8', height_ft: '6', weight_lb: '30,000' });
      for (let k = 0; k < 4 && !(await question(page)).startsWith(q); k++) await page.click('.qt-ask .qt-skip');
      const buttons = page.locator('.qt-ask button.qt-mini');
      if (!labels) {
        labels = await buttons.allTextContents();
        if (id !== 'wide') ok(JSON.stringify(labels) === JSON.stringify((await page.locator('#' + id + ' option').allTextContents()).slice(1)), id + ': buttons match the list');
      }
      const label = labels[i];
      await buttons.nth(i).click();
      ok(!(await question(page)).startsWith(q), label + ': question moves on');
      if (id !== 'wide') ok(await page.inputValue('#' + id) === label, label + ': kept in the list');
      const body = await send(page);
      ok(field(body, 'description').includes(line + label), label + ': in the message');
      if (id !== 'wide' && label !== 'Neither, need help') ok(field(body, 'load_method').length > 0, label + ': load_method filled, ' + field(body, 'load_method'));
      await page.context().close();
    }
  }

  // 2. only the fields the form always had are sent, and loading is asked in one place
  {
    const page = await open('send-a-load.html');
    await openDetails(page);
    ok(!(await page.isVisible('[name=weight_lb]')) && !(await page.isVisible('[name=length_ft]')), 'size and weight out of sight');
    ok(!(await page.isVisible('.ckg')), 'old loading boxes hidden');
    await page.selectOption('#qt-pu', 'Forklift and crane'); await page.selectOption('#qt-de', 'It drives off');
    const body = await send(page);
    ok(field(body, 'load_method') === 'Forklift, Overhead crane, Drives on', 'load_method ' + field(body, 'load_method'));
    const names = [...body.matchAll(/; name="([^"]+)"/g)].map(m => m[1]);
    const known = ['source', 'access_key', 'from_name', 'name', 'company', 'phone', 'email', 'reply_by', 'pickup_city', 'pickup_date', 'delivery_city', 'delivery_date', 'delivery_flexible', 'dock_hours', 'commodity', 'pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb', 'trailer', 'tarps', 'load_method', 'frequency', 'target', 'description', 'came_from', 'subject'];
    ok(names.every(x => known.includes(x)), 'no new field: ' + names.join());
    await page.context().close();
  }

  // 3. a tool's numbers arrive on the quote form in the address after the #: numbers said back at the top, question under them, nothing in an address
  for (const width of [390, 1366]) {
    const page = await open('send-a-load.html#load=360,126,132,52000', width);
    await page.waitForSelector('.qt-sum:not([hidden])');
    const sum = await page.textContent('.qt-sum span');
    ok(/Your load: 30 ft x 10 ft 6 in x 11 ft, 52,000 lb\./.test(sum) && /permit usually needed/.test(sum), 'summary: ' + sum);
    ok(!(await page.evaluate(() => document.querySelector('details.fx').open)), 'details stay closed');
    ok(await page.evaluate(() => document.querySelector('.qt-sum').nextElementSibling.classList.contains('qt-ask')), 'question under the summary');
    ok(!seen.some(u => /load=|240|126|52000/.test(u)), 'numbers not in any address');
    ok(!/load=/.test(page.url()), 'clean address');
    await page.click('.qt-sum button');
    ok(await page.evaluate(() => document.activeElement.name === 'length_ft' && document.querySelector('details.fx').open), 'Change opens the details at Length');
    await page.reload();
    ok(await page.isVisible('.qt-sum') && await page.inputValue('[name=weight_lb]') === '52,000', 'summary and sizes survive a reload');
    const body = await send(page);
    ok(field(body, 'length_ft') === '30' && field(body, 'width_ft') === "10' 6\"" && field(body, 'height_ft') === '11' && field(body, 'weight_lb') === '52,000', 'carried numbers are sent');
    await page.context().close();
  }

  // 4. a doubtful size stops the first send, and the line says what to check
  {
    const quote = await open('send-a-load.html');
    await openDetails(quote); await heavy(quote);
    await type(quote, { length_ft: '480', width_ft: '96', height_ft: '60', weight_lb: '42000' });
    await needed(quote);
    const before = posts.length;
    await quote.click('button[type=submit]');
    ok(await quote.locator('.qt-errs').count() === 1 && posts.length === before, 'a doubtful size stops the first send');
    const body = await send(quote);
    ok(/Please check: Length typed as 480: may be inches/.test(field(body, 'description')), 'the line says what to check');
    ok(!/Website fit check: (Flatbed|Step|RGN|Stretch|No standard)/.test(field(body, 'description')), 'no fit check on doubtful sizes');
    await quote.context().close();
  }

  // 5. industry pages: table lookups are safe, and an answer that covers loading is not asked again
  for (const bad of ['constructor', '__proto__', 'toString']) {
    const page = await open('send-a-load.html?from=' + bad);
    await page.goto(base + 'send-a-load.html');
    ok(await page.locator('.qt-saved').count() === 1, bad + ': page script runs');
    await page.context().close();
  }
  {
    const page = await open('send-a-load.html?from=machinery');
    await openDetails(page); await heavy(page);
    await page.selectOption('#qt-i0', 'Yes, it drives on');
    await type(page, { length_ft: '20', width_ft: '8', height_ft: '8', weight_lb: '20000' });
    ok(await question(page) === '', 'drive-on machinery: no loading question, got ' + await question(page));
    await page.context().close();
  }

  // 6. the short form: what is needed, what is not, and one tick box for size and weight
  {
    const page = await open('send-a-load.html'), before = posts.length;
    const shown = await page.$$eval('.msgf input:not([type=hidden]),.msgf select,.msgf textarea', a => a.filter(e => !e.closest('.hp') && e.checkVisibility()).map(e => e.name || e.id));
    ok(shown.join() === 'pickup_city,delivery_city,pickup_date,delivery_date,trailer,urgent,name,phone,email', 'on the short screen: ' + shown);
    await page.click('button[type=submit]');
    ok(await page.locator('.qt-errs li').count() === 5 && posts.length === before, 'five things needed, nothing sent');
    await page.selectOption('[name=trailer]', 'Not sure'); await page.fill('[name=email]', 'test@example.com');
    ok(await page.locator('.qt-errs li').count() === 3, 'the list shrinks as boxes are filled');
    await page.fill('[name=email]', '');
    await heavy(page); await type(page, { length_ft: '40', width_ft: '10', height_ft: '9', weight_lb: '60,000' });
    ok(/taken apart/.test(await question(page)), 'heavy: the wide question');
    await heavy(page);
    ok(!(await page.isVisible('[name=weight_lb]')) && await page.inputValue('[name=weight_lb]') === '' && await question(page) === '', 'unticked: gone and not sent');
    await heavy(page);
    ok(await page.inputValue('[name=weight_lb]') === '60,000', 'ticked again: back');
    await page.waitForTimeout(500); await page.reload();
    ok(await page.isChecked('#f-send-heavy') && await page.isVisible('[name=weight_lb]') && await page.inputValue('[name=weight_lb]') === '60,000', 'tick and sizes survive a reload');
    const body = await send(page);
    ok(/Heavy haul, oversize or machinery: Yes/.test(field(body, 'description')) && field(body, 'weight_lb') === '60,000', 'heavy: said and sent');
    await page.context().close();
    const plain = await open('send-a-load.html'), b2 = await send(plain);
    const names = [...b2.matchAll(/; name="([^"]+)"/g)].map(m => m[1]).filter(x => x !== 'came_from');
    ok(names.join() === 'source,access_key,from_name,pickup_city,delivery_city,trailer,name,phone,subject' && field(b2, 'trailer') === 'Not sure' && field(b2, 'subject') === 'Website RFQ: Test Person', 'plain load sends only what was typed: ' + names);
    await plain.context().close();
    const pick = await open('send-a-load.html');
    await openDetails(pick); await pick.selectOption('[name=trailer]', 'Heavy haul');
    ok(await pick.isVisible('[name=weight_lb]'), 'Heavy haul as the trailer shows size and weight');
    // the tick it made is under Add details, so another trailer takes it back; one the visitor made, or typed sizes, stay
    await pick.selectOption('[name=trailer]', 'Flatbed'); ok(!(await pick.isChecked('#f-send-heavy')), 'another trailer: the heavy tick goes');
    await pick.selectOption('[name=trailer]', 'Heavy haul'); await pick.fill('[name=weight_lb]', '90,000'); await pick.selectOption('[name=trailer]', 'RGN');
    ok(await pick.isChecked('#f-send-heavy') && await pick.inputValue('[name=weight_lb]') === '90,000', 'typed sizes are kept');
    // a whole email goes in the first box under Add details, and arrives whole; a longer one is never cut quietly
    const first = await pick.evaluate(() => document.querySelector('.fxb input,.fxb select,.fxb textarea').name), mail = 'Need this moved.\n' + 'Two crates, 12 x 8 x 7, 9000 lb each.\n'.repeat(200) + 'THE END';
    ok(first === 'description', 'the paste box is first: ' + first);
    await pick.fill('#f-send-description', mail); ok(!(await pick.isVisible('[data-f=description] [role=status]')), 'a long email fits');
    const b3 = await send(pick); ok(field(b3, 'description').replace(/\r/g, '').startsWith(mail.trim()), 'the email arrives whole');
    const over = await open('send-a-load.html?from=lumber'); await openDetails(over);
    ok(await over.evaluate(() => document.querySelector('.fxb input,.fxb select,.fxb textarea').name) === 'description', 'also with industry questions');
    await over.fill('#f-send-description', 'x'.repeat(12000)); ok(/box is full/.test(await over.textContent('[data-f=description] [role=status]')), 'a full box says so');
    await over.context().close();
    await pick.context().close();
  }
  ok(!errors.length, 'page errors: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log(n + ' browser checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
