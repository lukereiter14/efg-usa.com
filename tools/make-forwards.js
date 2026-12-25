// The pages that left the public site on December 24, 2026, and where each old address sends its reader now.
// node tools/make-forwards.js          writes one small forward page for each
// node tools/make-forwards.js --check  exits 1 if one on disk no longer matches
// Why pages and not a rules file: the site is on GitHub Pages, which does not read _redirects and can't be set to send a 301. A page with a zero second refresh works there, with and without scripts.
// To bring a page back: take its line out here, then git checkout 62514fb -- <page>, and put its links and its sitemap line back.
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
// old page: [the closest public page, what that page is called in the link]. Never the customer log in: a stranger looking for facts would meet a locked door.
const MOVED = {
  'load-plan.html': ['equipment.html', 'Open deck trailers'],
  'how-many-per-truck.html': ['flatbed-freight.html', 'Flatbed freight'],
  'steel-weight-calculator.html': ['steel-metals-freight.html', 'Steel and metals freight'],
  'machine-sizes.html': ['equipment-rental-freight.html', 'Construction equipment freight'],
  'crane-day-planner.html': ['precast-freight.html', 'Precast concrete freight'],
  'shutdown-freight-planner.html': ['machinery-freight.html', 'Machinery freight'],
  'project-freight.html': ['how-we-work.html', 'How we work'],
  'us-trailer-sizes-metric.html': ['equipment.html', 'Open deck trailers'],
  'shipper-checklists.html': ['load-prep-guide.html', 'Get the load ready'],
  'branch-transfers.html': ['equipment-rental-freight.html', 'Construction equipment freight'],
  'machine-moves.html': ['equipment-rental-freight.html', 'Construction equipment freight'],
  'truck-canceled.html': ['hotshot-freight.html', 'Hotshot freight'],
  'auction-pickup.html': ['equipment-rental-freight.html', 'Construction equipment freight'],
  'seller-to-buyer.html': ['equipment-rental-freight.html', 'Construction equipment freight'],
  'port-of-baltimore-pickup.html': ['forwarders.html', 'For freight forwarders'],
  'when-something-goes-wrong.html': ['carrier-vetting.html', 'Carrier vetting'],
  'for-your-freight.html': ['industries.html', 'Freight by industry']
};
// The script keeps the ?c= code, so a link from one of our emails still counts as opened on the page it lands on, and drops anything else. The refresh is for readers without scripts.
const page = f => {
  const [to, name] = MOVED[f];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Made by tools/make-forwards.js. -->
<title>${name} | Engineered Freight Group</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="https://efg-usa.com/${to}">
<script>(function(){var c=/[?&]c=([\\w-]+)/.exec(location.search);location.replace('${to}'+(c?'?c='+c[1]:''));})();</script>
<meta http-equiv="refresh" content="0; url=${to}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<style>body{margin:0;padding:12vh 24px;background:#1F2328;color:#fff;font:400 18px/1.5 system-ui,sans-serif}a{color:#fff;font-weight:700}</style>
</head>
<body>
<p>This page has moved. <a href="${to}">${name}</a></p>
</body>
</html>
`;
};
module.exports = { MOVED, page };
if (require.main === module) {
  let bad = 0;
  for (const f in MOVED) {
    const p = path.join(root, f);
    if (!fs.existsSync(path.join(root, MOVED[f][0]))) { bad++; console.log('no such page: ' + MOVED[f][0]); }
    if (process.argv.includes('--check')) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== page(f)) { bad++; console.log('out of date: ' + f); } }
    else fs.writeFileSync(p, page(f));
  }
  console.log(Object.keys(MOVED).length + ' forward pages'); process.exitCode = bad ? 1 : 0;
}
