// Writes dock-load-sheets.html (five one-page load sheets) and vendor-file.html (one page for a vendor file), and their PDFs.
// node tools/make-dock-sheets.js           the two pages
// node tools/make-dock-sheets.js --pdf     the two pages and assets/sheets/*.pdf (needs Playwright and Chromium). Run it after any change to the words or to assets/dock-sheets.css
// node tools/make-dock-sheets.js --check   exits 1 if a page is behind. tools/test-dock-sheets.js also reads every PDF against the page
// Deck figures are the ones on equipment.html. Rules are the ones on securement-guide.html. Nothing typed into a sheet is sent or saved.
'use strict';
const fs = require('fs'), path = require('path'), S = require('./page-shell.js');
const V = { css: 'dock-sheets.css?v=2', js: 'dock-sheets.js?v=2' };
const cfr = s => `<a href="https://www.ecfr.gov/current/title-49/section-${s}" rel="noopener">49 CFR ${s}</a>`;
const LOGO = fs.readFileSync(path.join(S.root, 'index.html'), 'utf8').match(/<svg class="lg"[\s\S]*?<\/svg>/)[0].replace(/#FFFFFF/g, '#1F2328');
const head = (title, right) => `<header><div class="lo">${LOGO}</div><div class="ti"><h2>${title}</h2>${right ? `<p>${right}</p>` : ''}</div></header>`;

// ---------- the load sheets ----------
let n = 0;
const line = (label, name, cls) => { const id = 'd' + (++n); return `<div class="ln${cls ? ' ' + cls : ''}"><label for="${id}">${label}</label><input id="${id}" data-n="${name}" type="text" autocomplete="off" maxlength="80"></div>`; };
const cell = (label, name) => `<td><input aria-label="${label}" data-n="${name}" type="text" autocomplete="off" maxlength="40"></td>`;
const box = t => `<li><label><input type="checkbox"> <span>${t}</span></label></li>`;
const COUNT = (to = 50) => `<table class="ct"><caption>Tiedowns, at least, for one piece not blocked in front (${cfr('393.110')})</caption><tbody>${[["5' or shorter, 1,100 lb or less", 1, 5], ["5' or shorter, over 1,100 lb", 2, 5], ["Over 5', up to 10'", 2, 10], ["Over 10', up to 20'", 3, 20], ["Over 20', up to 30'", 4, 30], ["Over 30', up to 40'", 5, 40], ["Over 40', up to 50'", 6, 50]].filter(r => r[2] <= to).map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</tbody></table>`;
const HALF = `Together, the tiedowns are rated for at least half the weight of the freight. One that crosses over it, side to side, counts in full. One hooked to the freight counts for half (${cfr('393.106')}).`;
const EDGE = `Edge protection goes wherever a tiedown would be worn or cut (${cfr('393.104')}).`;
const FLAG = `Freight more than 4' past the rear or 4" past a side is flagged (${cfr('393.87')}).`;
const MACH = `A machine on wheels or crawlers, 10,000 lb or more: at least four tiedowns, as close as practical to its front and rear, or on the points its maker built for them (${cfr('393.130')}).`;
const SHEETS = [
  { id: 'flatbed', name: 'Flatbed', page: 'flatbed-freight.html', deck: [['Deck', "48' or 53' long, 8'6\" wide"], ['Off the road', "about 5'"], ['Freight height', "up to about 8'4\""], ['Freight weight', 'about 48,000 lb']],
    ready: ['A forklift or crane rated for the heaviest piece', 'Room beside the truck to swing the forks', 'Tarps or no tarps, in writing', 'Sharp or finished edges pointed out to the driver', "Pieces wider than 8'6\" or longer than the deck pointed out"], ask: line('Tarps, yes or no', 'tarps') + line('Loads from the side, rear or above', 'side'), rule: [HALF, EDGE, FLAG], count: COUNT() },
  { id: 'step-deck', name: 'Step deck', page: 'step-deck-freight.html', deck: [['Lower deck', "about 37' long, 3'6\" off the road"], ['Upper deck', "about 11' long, 5' off the road"], ['Freight height', "up to about 9'10\" lower, 8'4\" upper"], ['Freight weight', 'up to about 48,000 lb']],
    ready: ['The tallest point measured with a tape, skids included', 'Pieces picked out for the upper deck', 'Ramps asked for, if it rolls or drives on', 'A forklift or crane rated for the heaviest piece', "Pieces wider than 8'6\" pointed out"], ask: line('Tallest point, measured', 'tall') + line('Rides on the upper deck', 'upper'), rule: [HALF, EDGE, MACH], count: COUNT(40) },
  { id: 'rgn', name: 'RGN', page: 'rgn-freight.html', deck: [['Well', "24' to 30' long, about 2' off the road"], ['Freight height', "up to about 11'4\""], ['Freight weight', 'about 35,000 to 44,000 lb on two axles'], ['Loading', 'the gooseneck comes off and the machine drives on over the front']],
    ready: ['The machine runs, steers and stops today', 'Firm, level ground, with room in line with the trailer', 'Someone who can drive the machine', 'Buckets, booms and other attachments all the way down', 'The lock pin in, if the machine bends in the middle', 'Fuel, keys and loose parts settled'], ask: line('Make and model', 'model') + line('Operating weight, lb', 'opw'), rule: [MACH, 'Attachments are fully lowered and tied down. A machine that bends is kept from bending (same rule).', HALF], count: '' },
  { id: 'conestoga', name: 'Conestoga', page: 'conestoga-freight.html', deck: [['Deck', "48' or 53' long, about 5' off the road"], ['Under the cover', "about 8' high and 8' wide"], ['Freight weight', 'about 44,000 lb'], ['Loading', 'from the side or above']],
    ready: ['Widest and tallest points measured to clear the frame', 'Room beside the truck, or a crane with a clear way down', 'Forks or crane rated for the heaviest piece', 'Finished surfaces pointed out, so straps get padding'], ask: line('Widest point', 'wide') + line('Tallest point', 'tall'), rule: [HALF, EDGE, `Metal coils, 5,000 lb or more in all, have their own rule, set by which way the eye faces (${cfr('393.120')}).`], count: COUNT() },
  { id: 'hotshot', name: 'Hotshot', page: 'hotshot-freight.html', deck: [['Deck', "30' to 40' long, most often 40'"], ['Off the road', "about 34\""], ['Freight height', "up to about 9'10\""], ['Freight weight', 'about 8,000 lb on a rig that needs no CDL, more on a CDL rig']],
    ready: ['The freight weighed, not guessed', 'Ramps asked for, if it rolls or drives on', 'A forklift rated for the heaviest piece', 'The deadline at the other end, in writing', 'Whether it can share the deck'], ask: line('Weighed at, lb', 'weighed') + line('Has to deliver by', 'by'), rule: [HALF, EDGE, MACH], count: COUNT(40) }
];
const sheet = s => { const k = s.id; return `<article class="sh" id="${k}" aria-label="${s.name} load sheet">
${head(s.name + ' load sheet')}
<section class="ld1"><h3>This load</h3><div class="lns">${line('Load or PO number', 'po')}${line('Pickup date and time', 'date')}${line('Dock or door', 'door')}${line('USDOT number on the door', 'dot')}${line('Driver', 'driver')}${line('Truck and trailer numbers', 'truck')}${s.ask}${line('Going to', 'to', 'full')}${line('Carrier on the truck door', 'carrier', 'full')}</div></section>
<div class="tw"><section><h3>The trailer</h3><dl>${s.deck.map(d => `<div><dt>${d[0]}</dt><dd>${d[1]}</dd></div>`).join('')}</dl><p class="fn">Typical sizes. Trailers vary.</p></section>
<section><h3>Ready before the truck is</h3><ul class="bx">${s.ready.map(box).join('')}</ul></section></div>
<section><h3>The freight</h3><table class="fr"><thead><tr><th scope="col">Piece</th><th scope="col">Length</th><th scope="col">Width</th><th scope="col">Height</th><th scope="col">Weight, lb</th></tr></thead><tbody>${[1, 2, 3, 4].map(i => `<tr>${[['Piece', 'p'], ['Length', 'l'], ['Width', 'w'], ['Height', 'h'], ['Weight, lb', 'k']].map(c => cell(c[0] + ', line ' + i, c[1] + i)).join('')}</tr>`).join('')}</tbody></table></section>
<section class="td"><h3>Tied down</h3><div class="tdg${s.count ? '' : ' one'}"><ul>${s.rule.map(r => `<li>${r}</li>`).join('')}</ul>${s.count}</div>${line('Tiedown points on the freight', 'points', 'wide')}
<p class="fn">The carrier and its driver decide the final securement. The rules in full: <b>ecfr.gov/current/title-49/part-393</b></p></section>
<section class="out"><h3>Before it leaves</h3><div class="lns">${line('Pieces counted', 'count')}${line('Tiedowns counted', 'ties')}${line('Loaded by', 'by1')}${line('Time out', 'out')}</div></section>
<footer><span>Engineered Freight Group</span><b>efg-usa.com/dock-load-sheets</b></footer>
</article>`; };
const dock = `<section class="dh"><div class="pad"><div class="in"><h1>Load sheets for the dock</h1>
<p class="say1">One page for each trailer. Type in your load, or print it blank and use a pen.</p>
<nav class="pk" aria-label="Pick a trailer">${SHEETS.map(s => `<a href="#${s.id}">${s.name}</a>`).join('')}</nav>
<p class="go"><button class="btn line" type="button" data-print hidden>Print this sheet</button><a data-pdf href="assets/sheets/load-sheet-flatbed.pdf">Blank PDF</a><span class="sm">What you type stays on this screen.</span></p></div></div></section>
<section class="dk"><div class="pad"><div class="in">
${SHEETS.map(sheet).join('\n')}
<p class="lnk aft"><a href="securement-guide.html">The tiedown rules, one by one</a><a href="load-prep-guide.html">How to measure and prepare a load</a></p></div></div></section>`;

// ---------- the vendor file ----------
const kv = r => `<dl>${r.map(d => `<div><dt>${d[0]}</dt><dd>${d[1]}</dd></div>`).join('')}</dl>`;
const vendor = `<section class="dh"><div class="pad"><div class="in"><h1>One page for your vendor file</h1>
<p class="say1">Who we are, how carriers are checked, and the paper you get with every load.</p>
<p class="go"><button class="btn line" type="button" data-print hidden>Print this page</button><a href="assets/sheets/efg-vendor-file.pdf">Open the PDF</a></p></div></div></section>
<section class="dk"><div class="pad"><div class="in">
<article class="sh vf" id="vendor-file" aria-label="Vendor file page">
${head('Vendor file', 'Powered by <b>Resolve Logistics</b>')}
<section><h3>Who we are</h3>${kv([['Company', 'Engineered Freight Group, an independent open deck freight agency in Grand Rapids, Michigan'], ['Authority', 'Operating under Resolve Logistics Inc, <b>MC-486031</b>, <b>USDOT 4448286</b>. Federal record: <a href="https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&amp;query_type=queryCarrierSnapshot&amp;query_param=USDOT&amp;query_string=4448286" rel="noopener">safer.fmcsa.dot.gov</a>'], ['What we do', 'Arrange flatbed, step deck, conestoga, hotshot, RGN and heavy haul freight in the USA and Canada'], ['Trucks owned', 'None. Independent motor carriers haul the loads'], ['NAICS', '488510, freight transportation arrangement'], ['Insurance', 'Certificate on request, in the name of Resolve Logistics Inc, with your company as certificate holder'], ['W-9', 'On request']])}</section>
<section><h3>How a carrier is checked</h3><p>Resolve's back office vets every carrier before it is booked. One that does not clear is not used.</p>
<table class="ck"><thead><tr><th scope="col">Check</th><th scope="col">Turned away for</th></tr></thead><tbody>
<tr><th scope="row">Authority</th><td>Inactive authority, authority that is too new, an out-of-service order</td></tr>
<tr><th scope="row">Insurance</th><td>Insurance that has lapsed, is missing or can't be confirmed</td></tr>
<tr><th scope="row">The truck</th><td>A truck that is not on the insurance certificate</td></tr>
<tr><th scope="row">Safety record</th><td>A Conditional or Unsatisfactory rating, serious violations it can't answer for</td></tr>
<tr><th scope="row">Identity</th><td>A warning about its identity that does not clear</td></tr>
<tr><th scope="row">Track record</th><td>TRACK</td></tr></tbody></table>
<p>The carrier we book may not hand your load to another. Ask us for its name and USDOT number before pickup. Both should match the truck.</p></section>
<section><h3>Setup is one step</h3><p>Fill out the credit application at <b class="nb">efg-usa.com/credit</b>. Resolve Logistics handles credit and billing, and lists 24 to 48 hours for an answer. Your vendor forms are our part: send them and we fill them out.</p></section>
<section><h3>What you get for each load</h3><ol class="pp"><li><b>A rate in writing.</b> Fuel is in it. Permits and escorts are on their own line.</li><li><b>Updates twice a day,</b> and right away when something changes.</li><li><b>The signed proof of delivery (POD).</b></li><li><b>An invoice</b> from Resolve Logistics at the agreed rate.</li></ol></section>
<section class="out"><h3>For your office</h3><div class="lns">${line('Vendor number', 'vn')}${line('Approved by', 'ab')}${line('Date', 'dt')}</div></section>
<footer><span class="po">Luke Reiter, President. (616) 272-5369, luke.reiter@efg-usa.com</span><b>efg-usa.com/vendor-file</b></footer>
</article></div></div></section>`;
// the last reason is read from the vetting page, so the two can't differ
const vet = fs.readFileSync(path.join(S.root, 'carrier-vetting.html'), 'utf8'), last = vet.slice(vet.indexOf('Track record</h3>')).match(/Turned away for<\/p><ul>([\s\S]*?)<\/ul>/)[1].match(/<li[^>]*>([\s\S]*?)<\/li>/g).map(x => x.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").trim()), cap = s => s[0].toUpperCase() + s.slice(1);
const pages = {
  'dock-load-sheets.html': S.page({ by: 'make-dock-sheets.js', file: 'dock-load-sheets.html', title: 'Printable Load Sheets: Flatbed, Step Deck, RGN, Conestoga, Hotshot | EFG', desc: 'One page for the dock for each open deck trailer: deck sizes, what to have ready, the tiedown rule, and blank lines for your load. Free to print.', css: [V.css], js: [V.js], body: 'pl dls', mainClass: 'sy ds', crumbs: [['Resources', 'resources.html'], ['Load sheets', 'dock-load-sheets.html']], main: dock }),
  'vendor-file.html': S.page({ by: 'make-dock-sheets.js', file: 'vendor-file.html', title: 'One Page for Your Vendor File | Engineered Freight Group', desc: 'For purchasing and vendor approval: who Engineered Freight Group is, the authority we operate under, how carriers are checked, the one setup step and the paper for each load.', css: [V.css], js: [V.js], body: 'pl dls', mainClass: 'sy ds', crumbs: [['Approved vendor', 'approved-vendor.html'], ['Vendor file', 'vendor-file.html']], main: vendor.replace('TRACK', cap(last.join(', '))) })
};
module.exports = { SHEETS, pages };
if (require.main === module) {
  S.finish(pages);
  if (process.argv.includes('--pdf')) (async () => {
    const http = require('http'), dir = path.join(S.root, 'assets', 'sheets'); fs.mkdirSync(dir, { recursive: true });
    const TY = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', woff2: 'font/woff2', svg: 'image/svg+xml' };
    const srv = http.createServer((q, r) => { const f = path.join(S.root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TY[f.split('.').pop()] || 'application/octet-stream'); r.end(b); }); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); const at = 'http://127.0.0.1:' + srv.address().port + '/', b = await require('playwright').chromium.launch(), p = await b.newPage();
    await p.route(u => !u.href.startsWith(at), r => r.abort());
    for (const [u, f] of SHEETS.map(s => ['dock-load-sheets.html#' + s.id, 'load-sheet-' + s.id]).concat([['vendor-file.html', 'efg-vendor-file']])) { await p.goto('about:blank'); await p.goto(at + u, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.pdf({ path: path.join(dir, f + '.pdf'), format: 'Letter', preferCSSPageSize: true, printBackground: true }); console.log('wrote assets/sheets/' + f + '.pdf'); }
    await b.close(); srv.close();
  })();
}
