// Prints the PDF beside each overview/ page from the page itself, so the two never say different things.  node tools/print-overview.js   (needs Playwright and Chromium)
// RUN IT AGAIN after any change to an overview page. It opens the files through its own small server and lets nothing out.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
(async () => {
  const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(done => server.listen(0, '127.0.0.1', done)); const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(), c = await browser.newContext(); await c.route(u => !u.href.startsWith(base) && u.protocol !== 'data:', r => r.abort());
  for (const d of fs.readdirSync(path.join(root, 'overview'))) {
    const dir = path.join(root, 'overview', d), pdf = fs.readdirSync(dir).find(f => f.endsWith('.pdf')); if (!pdf) continue;
    const p = await c.newPage(); await p.goto(base + '/overview/' + d + '/'); await p.addStyleTag({ content: '.page{box-shadow:none!important}' }); await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(dir, pdf), preferCSSPageSize: true, printBackground: true }); await p.close();
  }
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
