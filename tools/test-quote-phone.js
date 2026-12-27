// The quote form in one hand: keyboard only, at 360 and 390 wide.  node tools/test-quote-phone.js   (needs Playwright and Chromium)
// Twelve load requests are typed in. The ones here are made up. To use real ones, point LOADS at a JSON file kept
// OUTSIDE this public repo: [{originCity, originState, destinationCity, destinationState, commodity, weight, equipment}].
// The form post is caught: nothing is ever sent. SHOTS=folder saves pictures at five widths.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const q = require('../assets/quote-tools.js');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const made = (commodity, weight, o, d) => ({ originCity: o, originState: 'MI', destinationCity: d, destinationState: 'OH', commodity, weight, equipment: 'Flatbed' });
const LOADS = process.env.LOADS ? JSON.parse(fs.readFileSync(process.env.LOADS)) : [
  made('Bagged stone', 45000, 'Holland', 'Toledo'), made('Pavers on pallets', 44000, 'Zeeland', 'Akron'), made('Lumber', 42000, 'Cadillac', 'Lima'),
  made('Steel coils', 40000, 'Wyoming', 'Canton'), made('Steel beams', 38000, 'Kentwood', 'Dayton'), made('Skid steer', 9000, 'Ionia', 'Findlay'),
  made('Excavator', 36000, 'Lowell', 'Mentor'), made('Precast panels', 41000, 'Portland', 'Sandusky'), made('Rooftop units', 14000, 'Walker', 'Elyria'),
  made('Pipe', 30000, 'Sparta', 'Lorain'), made('Block', null, 'Alto', 'Marion'), made('Crated parts', 6000, 'Ada', 'Troy')];
// every name the form may send: the same list it had before this change
const NAMES = ['attached', 'source', 'access_key', 'from_name', 'commodity', 'pickup_city', 'delivery_city', 'name', 'phone', 'email', 'company', 'reply_by', 'pickup_date', 'delivery_date', 'delivery_flexible',
  'dock_hours', 'pieces', 'weight_lb', 'length_ft', 'width_ft', 'height_ft', 'trailer', 'tarps', 'load_method', 'frequency', 'target', 'description', 'subject', 'came_from', 'botcheck'];
// a thumb typist on a phone: about 3 characters a second, plus time to read each label
const PER_KEY = 0.33, PER_FIELD = 2;

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, body) => { if (err) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(body); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const errors = [], posts = [];
  async function open(width, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height: width < 700 ? 740 : 900 }, reducedMotion: 'reduce' }, opts));
    await ctx.route(u => !u.href.startsWith(base), route => {
      const r = route.request();
      if (r.url().includes('web3forms')) { posts.push(r.postData() || ''); return route.fulfill({ contentType: 'application/json', body: '{"success":true}', headers: { 'access-control-allow-origin': '*' } }); }
      route.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + 'send-a-load.html', { waitUntil: 'load' });
    return page;
  }
  const active = page => page.evaluate(() => document.activeElement.name || document.activeElement.id || document.activeElement.textContent.trim().slice(0, 30));
  async function tabTo(page, name) { for (let i = 0; i < 80; i++) { if (await active(page) === name) return true; await page.keyboard.press('Tab'); } return false; }
  const question = page => page.evaluate(() => { const e = document.querySelector('.qt-ask .qt-q'); return e ? e.textContent : ''; });
  async function questions(page) {
    const seen = [];
    for (let i = 0; i < 12; i++) {
      const t = await question(page);
      if (!t) break;
      seen.push(t);
      await page.focus('.qt-ask .qt-skip, .qt-ask button:last-of-type'); await page.keyboard.press('Enter');
    }
    return seen;
  }

  let slowest = 0, asked = {};
  for (const width of [360, 390]) for (const [i, load] of LOADS.entries()) {
    const id = width + ' load ' + (i + 1), page = await open(width);
    const typed = { pickup_city: load.originCity + ', ' + load.originState, delivery_city: load.destinationCity + ', ' + load.destinationState, trailer: 'Flatbed', name: 'Test Person', phone: '555 010 0199' };
    let keys = 0, stops = 0;
    ok(await tabTo(page, 'pickup_city'), id + ': the first box is reached by Tab');
    for (const [name, v] of Object.entries(typed)) {
      if (name === 'trailer') { ok(await active(page) === 'Add a stop', id + ': one quiet button stands between To and Trailer, got ' + await active(page)); await page.keyboard.press('Tab');
        ok(await active(page) === 'pickup_date' && await tabTo(page, 'delivery_date') && await tabTo(page, 'trailer'), id + ': the two days, then the trailer'); }
      if (name === 'name') { ok(await active(page) === 'urgent', id + ': one Urgent button stands between Trailer and the name, got ' + await active(page)); await page.keyboard.press('Tab'); }
      ok(await active(page) === name, id + ': focus order, expected ' + name + ' got ' + await active(page));
      await page.keyboard.type(v); keys += v.length + 1; stops++;
      await page.keyboard.press('Tab');
    }
    const secs = keys * PER_KEY + (stops + 1) * PER_FIELD;
    slowest = Math.max(slowest, secs);
    ok(secs < 60, id + ': required parts take ' + secs.toFixed(0) + ' s');
    // optional, under Add details: what it is, and the weight behind the heavy haul box
    await page.focus('details.fx > summary'); await page.keyboard.press('Enter');
    ok(await tabTo(page, 'description') && await tabTo(page, 'commodity'), id + ': the paste box, then what it is');
    typed.commodity = load.commodity.trim(); await page.keyboard.type(typed.commodity); await page.keyboard.press('Tab');
    if (load.weight) {
      await page.focus('#f-send-heavy'); await page.keyboard.press('Space');
      ok(await tabTo(page, 'weight_lb'), id + ': weight reached by Tab');
      await page.keyboard.type(String(load.weight)); await page.keyboard.press('Tab');
    }
    ok(await page.locator('.qt-fix').count() === 0, id + ': no false alarm, ' + (await page.locator('.qt-fix').allTextContents()).join());
    // reload keeps it all, and so does a send that is refused
    await page.reload();
    for (const [name, v] of Object.entries(typed)) ok(await page.inputValue('[name=' + name + ']') === v, id + ': ' + name + ' survives a reload');
    if (load.weight) ok(await page.inputValue('[name=weight_lb]') === String(load.weight), id + ': weight survives a reload');
    await page.fill('[name=name]', ''); await page.focus('[name=phone]'); await page.keyboard.press('Enter');
    ok(await page.evaluate(() => document.activeElement.className === 'qt-errs'), id + ': focus on the error list');
    ok(await page.inputValue('[name=commodity]') === typed.commodity, id + ': nothing lost on error');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    ok(await active(page) === 'name', id + ': the error link goes to the box, got ' + await active(page));
    await page.keyboard.type('Test Person');
    ok(await page.locator('.qt-errs').count() === 0, id + ': error list clears once fixed');
    // the accessibility tree: every control has a name
    const tree = await page.locator('.msgf').ariaSnapshot();
    const bare = tree.split('\n').filter(l => /^\s*- (textbox|combobox|checkbox|button|group|region)(:| \[|$)/.test(l) && !/group:|group$/.test(l));
    ok(!bare.length, id + ': unnamed in the accessibility tree: ' + bare.join(' / '));
    ok(/textbox "From"/.test(tree) && /combobox "Trailer"/.test(tree) && /textbox "Paste your email, or tell us about the load"/.test(tree), id + ': boxes named');
    // only questions that fit the load
    const seen = await questions(page);
    asked[load.commodity.trim()] = seen;
    const kind = q.loadKind(load.commodity), all = seen.join(' | ');
    ok(!/how (long|wide|tall)|weigh|how many/i.test(all), id + ': size and weight are never asked twice: ' + all);
    if (!load.weight) ok(!all, id + ': a plain load is asked nothing: ' + all);
    if (kind === 'pallet') ok(!/pickup|drive/i.test(all), id + ': pallets are not asked about pickup: ' + all);
    if (kind !== 'drive') ok(!/drive on and off/.test(all), id + ': drive question only for machines that move: ' + all);
    ok(!/\$|price|rate|cost/i.test(all), id + ': nothing about money');
    const before = posts.length;
    await page.focus('button[type=submit]'); await page.keyboard.press('Enter');
    await page.waitForSelector('.done:not([hidden])');
    ok(posts.length === before + 1, id + ': one post caught');
    const names = [...posts[posts.length - 1].matchAll(/; name="([^"]+)"/g)].map(m => m[1]);
    ok(names.every(x => NAMES.includes(x) && x !== 'botcheck') && ['commodity', 'pickup_city', 'delivery_city', 'trailer', 'name', 'phone', 'subject'].every(x => names.includes(x)), id + ': field names ' + names);
    ok(await page.evaluate(() => localStorage.getItem('efg-quote-draft') === null), id + ': the saved copy is gone once sent');
    await page.context().close();
  }
  console.log('required parts, modelled at ' + PER_KEY + ' s a key and ' + PER_FIELD + ' s a box: slowest ' + slowest.toFixed(0) + ' s');
  if (process.env.SHOW) console.log(asked);

  // one typed for real at that pace, so the model is checked against the clock
  {
    const page = await open(390), t0 = Date.now();
    await tabTo(page, 'pickup_city');
    for (const v of ['South Haven, MI', 'Grand Haven, MI', 'Flatbed', 'Test Person', '555 010 0199']) { await page.keyboard.type(v, { delay: PER_KEY * 1000 }); await page.waitForTimeout(PER_FIELD * 1000); await page.keyboard.press('Tab'); if (v === 'Grand Haven, MI') await tabTo(page, 'trailer'); if (v === 'Flatbed') await page.keyboard.press('Tab'); }      // past "Add a stop", the two days and Urgent
    await page.focus('button[type=submit]'); await page.keyboard.press('Enter');
    await page.waitForSelector('.done:not([hidden])');
    const secs = (Date.now() - t0) / 1000;
    ok(secs < 60, 'typed for real in ' + secs.toFixed(0) + ' s'); console.log('typed for real: ' + secs.toFixed(0) + ' s');
    await page.context().close();
  }

  // thumbs: every control 44px or more, boxes 16px type or more (no zoom on focus), no sideways scroll, nothing stuck
  for (const width of [360, 390]) {
    const page = await open(width);
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.fill('[name=commodity]', 'Excavator'); await page.fill('[name=length_ft]', '480'); await page.press('[name=length_ft]', 'Tab');
    await page.click('button[type=submit]');
    const bad = await page.evaluate(() => [...document.querySelectorAll('.msg input,.msg select,.msg textarea,.msg button,.msg summary,.qt-errs a')].filter(e => {
      if (e.type === 'hidden' || e.closest('.hp') || !e.offsetParent) return false;
      const box = e.type === 'checkbox' ? e.closest('.ck, .ug') : e, r = box.getBoundingClientRect();
      return r.height < 44 || r.width < 44 || (/INPUT|SELECT|TEXTAREA/.test(e.tagName) && e.type !== 'checkbox' && parseFloat(getComputedStyle(e).fontSize) < 16);
    }).map(e => (e.name || e.id || e.textContent) + ' ' + Math.round(e.getBoundingClientRect().height)));
    ok(!bad.length, width + ': small targets ' + bad.join(', '));
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ': sideways scroll');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.hd')).position) === 'relative', width + ': header not stuck');
    const kb = await page.evaluate(() => Object.fromEntries(['length_ft', 'width_ft', 'height_ft', 'weight_lb', 'pieces', 'phone', 'email', 'name'].map(n => { const e = document.querySelector('[name=' + n + ']'); return [n, (e.inputMode || e.type) + ' ' + e.autocomplete]; })));
    ok(/^decimal/.test(kb.length_ft) && /^decimal/.test(kb.weight_lb) && /^numeric/.test(kb.pieces) && kb.phone === 'tel tel' && kb.email === 'email email' && / name$/.test(kb.name), 'keyboards ' + JSON.stringify(kb));
    ok(/480 in inches/.test(await page.textContent('#qt-e-length_ft')) && /type 40/.test(await page.textContent('#qt-e-length_ft')), width + ': the slip says how to fix it');
    ok(await page.inputValue('[name=length_ft]') === '480', width + ': the slip keeps what was typed');
    ok(await page.getAttribute('[name=length_ft]', 'aria-describedby') === 'qt-e-length_ft', width + ': the box points at its error');
    await page.fill('[name=length_ft]', '40'); await page.press('[name=length_ft]', 'Tab');
    ok(await page.locator('#qt-e-length_ft').count() === 0, width + ': fixed, so the words go');
    await page.context().close();
  }

  // a machine: does it drive on, then nothing about cranes
  {
    const page = await open(390);
    await page.evaluate(() => { document.querySelector('details.fx').open = true; });
    await page.fill('[name=commodity]', 'Skid steer'); await page.click('label[for=f-send-heavy]');
    for (let i = 0; i < 6 && !/drive on and off/.test(await question(page)); i++) await page.click('.qt-ask .qt-skip');
    ok(/drive on and off/.test(await question(page)), 'machine: drive question, got ' + await question(page));
    await page.focus('.qt-ask button.qt-mini'); await page.keyboard.press('Enter');
    ok(await question(page) === '', 'drives on: nothing more, got ' + await question(page));
    ok(await page.inputValue('#qt-pu') === 'It drives on' && await page.inputValue('#qt-de') === 'It drives off', 'drives on: both ends filled');
    await page.context().close();
  }

  const field = (body, name) => { const m = new RegExp('; name="' + name + '"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n-').exec(body || ''); return m ? m[1] : ''; };
  async function filled(commodity, width, tick) {
    const page = await open(width || 390);
    await page.evaluate(() => { document.querySelector('details.fx').open = true; });
    await page.selectOption('[name=trailer]', 'Not sure');
    for (const [name, v] of [['commodity', commodity], ['pickup_city', 'Ada, MI'], ['delivery_city', 'Troy, OH'], ['pickup_date', '2027-01-05'], ['name', 'Test Person'], ['phone', '555 010 0199']]) await page.fill('[name=' + name + ']', v);
    if (tick) await page.click('label[for=f-send-heavy]');
    await page.press('[name=phone]', 'Tab');
    return page;
  }
  const submit = async page => { await page.click('.msgf button[type=submit]'); await page.waitForTimeout(400); };

  // a slip typed just before Submit: listed once, linked, then sent with a plain line; or kept
  for (const [name, v, line] of [['weight_lb', '42', 'Weight typed as 42: unit unclear'], ['length_ft', '480', 'Length typed as 480: may be inches']]) {
    let page = await filled('Pipe'), before = posts.length;
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.fill('[name=' + name + ']', v); await page.press('[name=' + name + ']', 'Enter'); await page.waitForTimeout(400);
    ok(posts.length === before, name + ' slip: first Submit stops');
    ok(await page.evaluate(() => document.activeElement.className) === 'qt-errs' && /to check before it sends/.test(await page.textContent('.qt-errs')), name + ' slip: focus on the list');
    await page.focus('.qt-errs a'); await page.keyboard.press('Enter');
    ok(await active(page) === name, name + ' slip: link goes to the box');
    await submit(page);
    ok(posts.length === before + 1 && field(posts[posts.length - 1], name) === v && field(posts[posts.length - 1], 'description').includes(line), name + ' slip: second Submit sends it with the line');
    await page.context().close();

    page = await filled('Pipe'); before = posts.length;
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.fill('[name=' + name + ']', v); await page.press('[name=' + name + ']', 'Enter'); await page.waitForTimeout(400);
    await page.click('.qt-ask button:text-matches("^No, ")');
    ok(await page.locator('.qt-errs').count() === 0, name + ' slip: kept, the list goes');
    await submit(page);
    ok(posts.length === before + 1 && !/Please check/.test(field(posts[posts.length - 1], 'description')), name + ' slip: kept, sent without the line');
    await page.context().close();
  }
  // drive answer goes when the load stops being a machine
  for (const answer of ['Yes', 'Not sure']) {
    const page = await filled('Skid steer', 390, true), before = posts.length;
    for (let i = 0; i < 6 && !/drive on and off/.test(await question(page)); i++) await page.click('.qt-ask .qt-skip');
    await page.click('.qt-ask button:text-is("' + answer + '")');
    await page.fill('[name=commodity]', 'Steel coils'); await page.press('[name=commodity]', 'Tab');
    ok(await page.inputValue('#qt-pu') === '' && await page.inputValue('#qt-de') === '', answer + ': loading answers taken back');
    await submit(page);
    const body = posts[posts.length - 1];
    ok(posts.length === before + 1 && !field(body, 'load_method') && !/drive|Loading help/i.test(field(body, 'description')), answer + ': coils are not sent as driving on');
    await page.context().close();
  }
  // parts are not asked if they drive; crated machines are asked what loads them
  for (const c of ['Tractor parts', 'Forklift attachments', 'Loader tires']) {
    const page = await filled(c, 390, true), all = (await questions(page)).join(' | ');
    ok(!/drive on and off/.test(all), c + ': ' + all);
    await page.context().close();
  }
  for (const c of ['Crated transformer', 'Crated machine', 'Precast boxes']) {
    const page = await filled(c, 390, true), all = (await questions(page)).join(' | ');
    ok(/loads it/.test(all), c + ': ' + all);
    await page.context().close();
  }
  for (const c of ['Crated machine', 'Bagged stone']) {   // one heavy piece: a crane is offered
    const page = await filled(c);
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.fill('[name=pieces]', '1'); await page.fill('[name=weight_lb]', '30000'); await page.press('[name=weight_lb]', 'Tab');
    for (let i = 0; i < 8 && !/loads it/.test(await question(page)); i++) await page.click('.qt-ask .qt-skip');
    ok(await page.locator('.qt-ask button:text-is("Crane")').count() === 1, c + ': crane offered at ' + await question(page));
    await page.context().close();
  }
  // long is not called oversize
  for (const [size, want] of [[['54', '4', '3'], /^It is longer than a 53 ft deck\./], [['40', '10', '3'], /^It is oversize\./]]) {
    const page = await filled('Machine');
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    for (const [i, name] of ['length_ft', 'width_ft', 'height_ft'].entries()) await page.fill('[name=' + name + ']', size[i]);
    await page.fill('[name=weight_lb]', '9000'); await page.press('[name=weight_lb]', 'Tab');
    for (let i = 0; i < 8 && !/long trailer/.test(await question(page)); i++) await page.click('.qt-ask .qt-skip');
    ok(want.test(await question(page)), 'access wording ' + size + ': ' + await question(page));
    await page.context().close();
  }
  // the slip words get the width of the form, not of one narrow box
  for (const width of [360, 390]) {
    const page = await filled('Excavator', width);
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    for (const name of ['length_ft', 'weight_lb']) {
      await page.fill('[name=' + name + ']', name === 'weight_lb' ? '42' : '480'); await page.press('[name=' + name + ']', 'Tab');
      const w = await page.evaluate(n => document.getElementById('qt-e-' + n).getBoundingClientRect().width, name);
      ok(w > width * 0.6, width + ': ' + name + ' message is ' + Math.round(w) + ' px wide');
    }
    if (process.env.SHOTS) await page.locator('.dims').screenshot({ path: path.join(process.env.SHOTS, width + '-slip.png') });
    await page.context().close();
  }
  // Start over goes back to the first box, Hide these to what it is; the saved line says device
  {
    const page = await filled('Lumber');
    ok(/saved on this device only/.test(await page.textContent('.qt-saved')), 'saved on this device');
    await page.click('.qt-saved button');
    ok(await active(page) === 'pickup_city', 'Start over focus: ' + await active(page));
    await page.goto(base + 'send-a-load.html?from=lumber');
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.click('.qt-ind .qt-mini');
    ok(await active(page) === 'commodity', 'Hide these focus: ' + await active(page));
    await page.context().close();
  }
  // one reply promise, word for word, everywhere the page says when; and no contact block in the body
  {
    const html = fs.readFileSync(path.join(root, 'send-a-load.html'), 'utf8'), text = html.replace(/<[^>]+>/g, ''), P = 'Quotes by 7:30 AM Central the next business day';
    ok(!/within the hour|call back|callback|Eastern/i.test(html), 'no older reply promise');
    ok(text.split('7:30').length === text.split(P).length && text.split(P).length === 4 && [...html.matchAll(/content="([^"]*7:30[^"]*)"/g)].every(m => m[1].includes(P)), 'the reply promise is worded one way');
    ok(!/before we quote|When we email you back|cannot take files|can.t take files/i.test(html) && /data-efg-file/.test(html), 'no condition before a quote, and the form takes the drawing itself');
    const body = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<p class="fail"[\s\S]*?<\/p>/, '');
    ok(!/tel:|mailto:|approved-vendor/.test(body), 'no phone, email or vendor link in the body');
  }

  // without script the plain form still sends, with the same names
  {
    const page = await open(390, { javaScriptEnabled: false });
    ok(await page.isVisible('button[type=submit]'), 'no script: a Submit button');
    ok(await page.isVisible('form noscript .help'), 'no script: the page asks for a phone or an email');
    ok(!(await page.isVisible('[name=commodity]')), 'no script: the details start closed');
    await page.click('details.fx > summary'); ok(await page.isVisible('#f-send-description') && await page.isVisible('.ckg'), 'no script: they open');
    await page.selectOption('[name=trailer]', 'Not sure');
    for (const [name, v] of [['pickup_city', 'Ada, MI'], ['delivery_city', 'Troy, OH'], ['name', 'Test Person'], ['phone', '555 010 0199']]) await page.fill('[name=' + name + ']', v);
    const before = posts.length;
    await page.press('[name=phone]', 'Enter'); await page.waitForTimeout(800);
    ok(posts.length === before + 1, 'no script: the form posts');
    const names = [...new URLSearchParams(posts[posts.length - 1] || '').keys()];
    ok(names.includes('trailer') && names.includes('access_key') && names.includes('subject') && names.every(x => NAMES.includes(x) && x !== 'botcheck'), 'no script: field names ' + names);
    await page.context().close();
  }

  if (process.env.SHOTS) for (const width of [360, 390, 768, 1366, 1920]) {
    const page = await open(width);
    await page.screenshot({ path: path.join(process.env.SHOTS, width + '-top.png') });
    await page.locator('#message').screenshot({ path: path.join(process.env.SHOTS, width + '-form.png') });
    await page.evaluate(() => { document.querySelector('details.fx').open = true; const h = document.querySelector('[data-heavy]'); if (!h.checked) h.click(); });
    await page.fill('[name=length_ft]', '480'); await page.press('[name=length_ft]', 'Tab'); await page.click('button[type=submit]');
    await page.locator('#message').screenshot({ path: path.join(process.env.SHOTS, width + '-errors.png') });
    await page.context().close();
  }

  ok(!errors.length, 'page errors: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log(n + ' checks, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
