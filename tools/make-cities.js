// Makes assets/city-list.js, the list behind the city boxes (city-fill.js). Run by hand, only when the list has to change:
//   node tools/make-cities.js <folder of npm zipcodes 8> <folder of npm all-the-cities 3, with pbf beside it>
// Post offices and ZIP codes: npm zipcodes (BSD license). Sizes, smaller towns and Canada: GeoNames (CC BY 4.0) by way of all-the-cities. Nothing is fetched here.
const fs = require('fs'), path = require('path'), [Z, C] = process.argv.slice(2);
const F = require('../assets/city-fill.js'), codes = require(path.resolve(Z, 'lib/codes.js')).codes, all = require(path.resolve(C, 'index.js'));
const CA = { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', 10: 'QC', 11: 'SK', 12: 'YT', 13: 'NT', 14: 'NU' }, US = F.US;
// a ZIP code that belongs to one company or office is not a town
const OFFICE = /\b(bmc|telephone|bank|insurance|university|company|co|inc|corp|irs|gov(ernment|t)?|admin|department|dept|gpo|brm|college|credit|electric|service|processing|publishing|magazine|assn|association)\b/i;
const by = {}, at = (s, name) => { const k = F.key(name), m = by[s] || (by[s] = {}); return m[k] || (m[k] = { name, pop: 0, zips: [] }); };
for (const c of all) {
  const s = c.country === 'US' ? c.adminCode : c.country === 'CA' ? CA[c.adminCode] : ''; if (!s || !/^[A-Z]{2}$/.test(s) || !/^P/.test(c.featureCode) || c.featureCode === 'PPLX') continue;
  const name = ({ 'New York City': 'New York', 'Washington, D.C.': 'Washington', 'The Bronx': 'Bronx', 'Lexington-Fayette': 'Lexington' }[c.name] || c.name).replace(/^City of /, '').replace(/[|;]/g, ' '), t = at(s, name); if (c.population > t.pop) { t.pop = c.population; t.name = name; }
}
for (const z of Object.values(codes)) { if (z.country !== 'US' || US.indexOf(z.state) < 0 || !/^\d{5}$/.test(z.zip) || !/[a-z]/i.test(z.city) || OFFICE.test(z.city)) continue; const t = at(z.state, z.city.trim()); if (t.zips.indexOf(z.zip) < 0) t.zips.push(z.zip); }
const out = []; let n = 0, zips = 0; const rows = [];
for (const s of Object.keys(by)) for (const t of Object.values(by[s])) rows.push([t, s]);
rows.sort((a, b) => b[0].pop - a[0].pop || (a[0].name < b[0].name ? -1 : a[0].name > b[0].name ? 1 : a[1] < b[1] ? -1 : 1));
for (const [t, s] of rows) {
  t.zips.sort(); n++; zips += t.zips.length; let last = 0; const size = Math.max(0, Math.round(Math.log2(Math.max(t.pop, Math.min(t.zips.length, 40) * 400) / 100)));
  (out[size] || (out[size] = [])).push(t.name + ';' + s + t.zips.map((z, i) => { const d = +z - last; last = +z; return (i ? '.' : '') + d.toString(36); }).join(''));
}
for (let i = 0; i < out.length; i++) out[i] = (out[i] || []).join('|');
fs.writeFileSync(path.join(__dirname, '../assets/city-list.js'), '/* The cities behind the city boxes (city-fill.js), read only when somebody starts to type. Made by tools/make-cities.js. ZIP codes: npm zipcodes (BSD). Sizes, smaller towns and Canada: GeoNames (geonames.org, CC BY 4.0).\n   One text for each size, small towns first. A town is its name, its state, and its ZIP codes as steps from one to the next, in base 36. */\nwindow.EFGCities=' + JSON.stringify(out) + ';\n');
console.log(n + ' cities, ' + zips + ' ZIP codes, ' + Object.keys(by).length + ' states and provinces');
