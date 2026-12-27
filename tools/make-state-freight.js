// Writes flatbed-freight-michigan.html, flatbed-freight-ohio.html and flatbed-freight-indiana.html.
// Tons come from assets/lane-map-data.json, size and weight from assets/state-limits.json, so a page can't disagree with the lane map or the state limits.
// Every sentence that says "most", "more" or "no state" is checked against the figures here: if new figures make it untrue, the script stops.
// node tools/make-state-freight.js     node tools/make-state-freight.js --check
'use strict';
const S = require('./page-shell.js'), L = require('../assets/lane-map.js'), D = require('../assets/lane-map-data.json'), US = require('../assets/us-states.json'), T = require('../assets/state-limits.json');
const M = L.model(D), tons = L.tons, name = c => US[c][0], slug = c => 'flatbed-freight-' + name(c).toLowerCase() + '.html';
const need = (ok, say) => { if (!ok) throw new Error('no longer true, write it again: ' + say); };
const rank = (f, k, c) => D.states.map(s => [s, M.state(f, s)[k]]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === c) + 1;
const t = (f, a, b) => tons(M.state(f, a).out.find(l => l.to === b).k);
const ft = i => Math.floor(i / 12) + "'" + (i % 12 ? (i % 12) + '"' : ''), src = (k, w) => `<a href="${S.esc(T.sources[k].url)}" rel="noopener">${w}</a>`;

// one map: the state, and arrows to or from the five it trades the most with. Same crop for both maps on a page
const inBox = (p, b) => { const n = (p.match(/-?\d+(?:\.\d+)?/g) || []).slice(0, 2).map(Number); return n[0] > b[0] - 160 && n[0] < b[0] + b[2] + 160 && n[1] > b[1] - 160 && n[1] < b[1] + b[3] + 160; };
function map(code, freight, way, box) {
  const rows = M.state(freight, code)[way].slice(0, 5), most = rows[0].k, k = box[2] / 460, r1 = n => Math.round(n * 10) / 10;
  const ends = rows.map(l => way === 'out' ? l.to : l.from), states = Object.keys(US).filter(c => !['AK', 'HI'].includes(c) && inBox(US[c][3], box));
  let s = `<path class="us" d="${states.filter(c => c !== code && !ends.includes(c)).map(c => US[c][3]).join('')}"/><path class="us far" d="${ends.map(c => US[c][3]).join('')}"/><path class="us me" d="${US[code][3]}"/>`;
  rows.slice().reverse().forEach(l => {
    const a = US[l.from], b = US[l.to], x = b[1] - a[1], y = b[2] - a[2], len = Math.hypot(x, y), w = (2 + 5 * Math.sqrt(l.k / most)) * k, bend = len * .2;
    const mx = (a[1] + b[1]) / 2 - y / len * bend, my = (a[2] + b[2]) / 2 + x / len * bend, tx = b[1] - mx, ty = b[2] - my, q = Math.hypot(tx, ty), hd = Math.min(6 * k + w * 1.4, len * .45), ex = b[1] - tx / q * hd, ey = b[2] - ty / q * hd, h = hd * .55;
    s += `<path class="arc" stroke-width="${r1(w)}" d="M${a[1]} ${a[2]}Q${r1(mx)} ${r1(my)} ${r1(ex)} ${r1(ey)}"/><path class="hd" d="M${b[1]} ${b[2]}L${r1(ex - ty / q * h)} ${r1(ey + tx / q * h)}L${r1(ex + ty / q * h)} ${r1(ey - tx / q * h)}z"/>`;
  });
  const size = 19 * k; [code].concat(ends).forEach(c => {
    const p = US[c], o = PLACE[code + c] || [0, 24], off = p[1] < box[0] || p[2] > box[1] + box[3];      // a state outside the picture: its name stands where the arrow meets the edge
    s += `<text x="${r1(off ? box[0] + o[0] * k : p[1] + o[0] * k)}" y="${r1(off ? box[1] + box[3] + o[1] * k : p[2] + o[1] * k)}" font-size="${r1(size)}" stroke-width="${r1(size * .26)}">${off ? name(c) : c}</text>`;
  });
  const list = `<ol>${rows.map(l => `<li><span>${name(way === 'out' ? l.to : l.from)}</span> <b>${tons(l.k)}</b></li>`).join('')}</ol>`;
  return { svg: `<svg viewBox="${box.join(' ')}" role="img" aria-label="Map of ${way === 'out' ? 'where it goes from' : 'where it comes from into'} ${name(code)}. The same states are listed under it.">${s}</svg>`, list };
}
const PLACE = { MITX: [96, -16], MIMI: [26, 4], MIOH: [18, 26], MIIN: [2, 26], MIIL: [-14, 26], MIWI: [-26, 6], OHMI: [-4, -12], OHOH: [20, 24], INMI: [22, 6], INOH: [16, 26], INIL: [-14, 26], INWI: [-22, 6], ININ: [-18, 26] };
const pair = (code, a, b, box) => `<div class="two">${[a, b].map(m => { const g = map(code, m.f, m.way, box); return `<figure><figcaption><h3>${m.h}</h3><p>${m.p}</p></figcaption>${g.svg}${g.list}</figure>`; }).join('')}</div>`;
const SOURCE = `Tons by truck, ${D.year} estimate. All freight in the country, not our loads. The trailer is not recorded. Source: <a href="https://www.bts.gov/faf" rel="noopener">Freight Analysis Framework ${D.version}</a>.`;
// what leaves and what arrives, by kind of freight
const KINDS = { steel: ['Steel and metals', 'steel-metals-freight.html'], lumber: ['Lumber and wood', 'lumber-freight.html'], machinery: ['Machinery', 'machinery-freight.html'], concrete: ['Concrete and stone', 'precast-freight.html'] };
const goods = (code, order, say) => `<table class="led"><thead><tr><th scope="col">Freight</th><th scope="col">Leaves</th><th scope="col">Arrives</th></tr></thead><tbody>${order.map(k => { const s = M.state(k, code), n = x => tons(x).replace(' million tons', '').replace(',000 tons', 'k'); return `<tr><th scope="row"><a href="${KINDS[k][1]}">${KINDS[k][0]}</a> <span>${say[k]}</span></th><td>${n(s.leaves)}</td><td>${n(s.arrives)}</td></tr>`; }).join('')}</tbody></table>
<p class="sm">Million tons to and from other states. These are the federal groups, so some of it rides in other trailers: bulk cement, wood chips, household refrigerators.</p>`;
const photo = (f, w, h, alt) => `<img src="assets/img/${f}-900.jpg" width="${w}" height="${h}" alt="${S.esc(alt)}" fetchpriority="high">`;
const office = c => `<a href="${T.states[c].office.url}" rel="noopener">${T.states[c].office.name}</a>`;
const next = c => `<section class="nx"><div class="pad"><div class="in sec"><p class="lnk"><a href="equipment.html">Which trailer fits</a><a href="dock-load-sheets.html">Load sheets for the dock</a>${['MI', 'OH', 'IN'].filter(x => x !== c).map(x => `<a href="${slug(x)}">Flatbed freight in ${name(x)}</a>`).join('')}</p></div></div></section>`;
const lim = c => T.states[c].limits;

const PAGES = {};
// ---------- Michigan ----------
{
  const c = 'MI', a = M.state('all', c), l = lim(c), st = M.state('steel', c), lu = M.state('lumber', c);
  need(lu.leaves > 2 * lu.arrives, 'twice as much lumber leaves Michigan'); need(st.leaves / st.arrives > .7 && st.arrives / st.leaves > .7, 'steel both ways');
  need(a.out[0].to === 'OH' && a.out[1].to === 'IN' && a.into[0].from === 'IN' && a.into[1].from === 'OH', 'Ohio and Indiana are the two biggest both ways');
  need(st.out[0].to === 'OH' && st.into[0].from === 'IN', 'Ohio takes the most steel, Indiana sends the most'); need(rank('machinery', 'arrives', c) === 2 && rank('machinery', 'arrives', 'TX') === 1, 'only Texas takes in more machinery'); need(lu.out[0].to === 'IN', 'Indiana takes the most lumber');
  need(l.width.max === 102 && l.width.lower.max === 96 && l.trailer.max === 636 && l.trailer.lower.max === 600 && l.height.max === 162 && /no overweight permits/.test(T.states[c].notes[3].text), 'the Michigan limits');
  PAGES[c] = { title: 'Flatbed Freight in Michigan: What Moves, and Which Roads | EFG', desc: 'What leaves and arrives in Michigan by truck: steel, lumber, machinery and concrete, with federal figures. And how the legal truck shrinks off the designated highways.', main: `<section class="hr h-mi"><div class="pad"><div class="in"><h1>Flatbed freight in Michigan</h1><p class="say1">Steel moves both ways. More than twice as much lumber leaves as arrives.</p></div></div>
<figure class="rd">${photo('road-mackinac', 2400, 1547, 'The Mackinac Bridge from the air, with traffic on it and the Upper Peninsula ahead')}<figcaption>The Mackinac Bridge, Interstate 75</figcaption></figure></section>

<section id="lanes"><div class="pad"><div class="in sec"><h2 class="bh">Ohio and Indiana, both ways</h2>
<p>Texas is the long one: ${t('all', 'MI', 'TX')} down and ${t('all', 'TX', 'MI')} back.</p>
${pair(c, { f: 'all', way: 'out', h: 'Leaves Michigan', p: tons(a.leaves) + ' in all' }, { f: 'all', way: 'into', h: 'Arrives in Michigan', p: tons(a.arrives) + ' in all' }, [520, 75, 330, 270])}
<p class="sm">Steel and metals, wood, machinery, concrete and stone together. ${SOURCE} <a href="open-deck-lanes.html">Every state on the lane map</a></p></div></div></section>

<section id="freight"><div class="pad"><div class="in sec"><h2 class="bh">What is on the trucks</h2>
${goods(c, ['steel', 'lumber', 'machinery', 'concrete'], { steel: 'Ohio takes the most. Indiana sends the most.', lumber: `Indiana takes ${t('lumber', 'MI', 'IN')} of it.`, machinery: 'Only Texas takes in more.', concrete: `Another ${tons(M.state('concrete', c).stays)} never leaves the state.` })}</div></div></section>

<section id="limits"><div class="pad"><div class="in sec"><h2 class="bh">Ask which road the dock is on</h2>
<p>A full size truck is legal on Michigan's designated highways. On other roads the legal truck is narrower and shorter.</p>
<div class="dk"><table class="led cmp"><thead><tr><th scope="col">Without a permit</th><th scope="col">Designated</th><th scope="col">Other roads</th></tr></thead><tbody>
<tr><th scope="row">Width</th><td>${ft(l.width.max)}</td><td>${ft(l.width.lower.max)}</td></tr><tr><th scope="row">Trailer length</th><td>${ft(l.trailer.max)}</td><td>${ft(l.trailer.lower.max)}</td></tr><tr><th scope="row">Height</th><td>${ft(l.height.max)}</td><td>${ft(l.height.max)}</td></tr></tbody></table>
<div><p class="nxt"><b>Spring thaw.</b> The legal axle weights drop, and no overweight permits are issued. Plan heavy pieces around it.</p>
<p class="sm">Source: ${src('MI1', 'Michigan DOT form T-1')}, pages 1 and 3 to 5.</p>
<p class="nxt">We line up permits and escorts with the carrier. The state's permit office is ${office(c)}.</p>
<p class="lnk"><a href="size-weight-limits-michigan.html">All Michigan size and weight limits</a></p></div></div></div></div></section>
${next(c)}` };
}
// ---------- Ohio ----------
{
  const c = 'OH', a = M.state('all', c), s = M.state('steel', c), l = lim(c);
  need(rank('all', 'arrives', c) === 1 && s.arrives / a.arrives > .5, 'the most arrives in Ohio, over half of it steel'); need(s.into[0].from === 'IN' && s.into[1].from === 'PA', 'steel from Indiana and Pennsylvania');
  need(M.state('lumber', c).into[0].from === 'WV' && M.state('machinery', c).out[0].to === 'MI' && M.state('concrete', c).into[0].from === 'PA' && rank('steel', 'leaves', c) === 2 && rank('steel', 'leaves', 'IN') === 1, 'the Ohio rows');
  need(l.gross.max === 80000 && l.width.max === 102 && l.height.max === 162 && l.trailer.max === 636 && /24,000/.test(T.states[c].notes[1].text) && /65'/.test(T.states[c].notes[0].text), 'the Ohio limits');
  PAGES[c] = { title: 'Flatbed Freight in Ohio: Steel In, Steel Out, and the 80,000 lb Line | EFG', desc: 'Where the steel, lumber, machinery and concrete that arrive in Ohio by truck come from, with federal figures. And why extra axles do not raise the legal weight there.', main: `<section class="hr h-oh"><div class="tx"><h1>Flatbed freight in Ohio</h1><p class="say1">More steel, wood, machinery and concrete arrives here by truck than in any other state. Over half of it is steel and other metals.</p></div>
<figure class="rd">${photo('road-toledo', 2400, 1406, 'The cable-stayed Interstate 280 bridge over the Maumee River in Toledo, with cars on it')}<figcaption>Interstate 280 over the Maumee River, Toledo</figcaption></figure></section>

<section id="freight"><div class="pad"><div class="in sec"><h2 class="bh">${tons(a.arrives).replace(' tons', '')} tons in, ${tons(a.leaves).replace(' tons', '')} out</h2>
${goods(c, ['steel', 'concrete', 'lumber', 'machinery'], { steel: 'Only Indiana sends out more.', concrete: `Pennsylvania sends ${t('concrete', 'PA', 'OH')}.`, lumber: `West Virginia sends ${t('lumber', 'WV', 'OH')}.`, machinery: 'Michigan takes the most.' })}</div></div></section>

<section id="lanes"><div class="pad"><div class="in sec"><h2 class="bh">Where Ohio's steel comes from, and goes</h2>
${pair(c, { f: 'steel', way: 'into', h: 'Arrives in Ohio', p: tons(s.arrives) + ' of steel and metals' }, { f: 'steel', way: 'out', h: 'Leaves Ohio', p: tons(s.leaves) + ' of steel and metals' }, [545, 115, 370, 275])}
<p class="sm">${SOURCE} <a href="open-deck-lanes.html">Every state on the lane map</a></p></div></div></section>

<section id="limits"><div class="pad"><div class="in sec"><h2 class="bh">More axles don't buy more weight</h2>
<p>Ohio stops at 80,000 lb for the whole truck without a permit, however many axles are under it.</p>
<ul class="rls"><li><h3>Heavy but short</h3><p>Off the Interstate, two axles 4' apart or less may carry 24,000 lb together. The usual pair on the Interstate carries 34,000 lb.</p></li>
<li><h3>Truck and trailer</h3><p>The 53' trailer is for a tractor and semitrailer. Any other combination stops at 65' overall.</p></li>
<li><h3>Size</h3><p>${ft(l.width.max)} wide and ${ft(l.height.max)} high. The state has closed some roads to trucks that wide, and to 53' trailers.</p></li></ul>
<p class="sm">Source: ${src('OH8', 'Ohio DOT form OS-8')}, sections 5577.04 and 5577.05.</p>
<p class="nxt">Heavier than that needs a permit from ${office(c)}. We line it up with the carrier.</p>
<p class="lnk"><a href="size-weight-limits-ohio.html">All Ohio size and weight limits</a></p></div></div></section>
${next(c)}` };
}
// ---------- Indiana ----------
{
  const c = 'IN', s = M.state('steel', c), w = M.state('lumber', c), l = lim(c), near = ['OH', 'MI', 'KY'];
  need(rank('steel', 'leaves', c) === 1 && rank('pipe', 'leaves', c) === 1, 'no state sends out more steel, or more pipe'); need(w.arrives > 2 * w.leaves && w.into[0].from === 'MI', 'lumber comes in, most from Michigan');
  need(s.out[0].to === 'OH' && s.out[1].to === 'IL' && t('steel', 'IN', 'OH') === t('steel', 'IN', 'IL'), 'Ohio and Illinois take the same'); need(M.state('machinery', c).out[0].to === 'NY' && ['IL', 'OH'].includes(M.state('concrete', c).out[0].to), 'the Indiana rows');
  need(near.concat(c).every(x => lim(x).height.max === 162 && lim(x).width.max === 102 && lim(x).trailer.max === 636), 'four states with one height, width and trailer'); need(lim('KY').width.lower.max === 96 && lim('KY').gross.lower.max === 44000 && lim('MI').width.lower.max === 96 && /40'6"/.test(l.trailer.condition), 'the small road limits');
  const road = { IN: ["53' trailer, if it is 40'6\" or less from the kingpin to the last axle", 'FHWA_L'], OH: ["Some roads are closed to 8'6\" loads and 53' trailers", 'OH8'], MI: ["8' wide and a 50' trailer off the designated highways", 'MI1'], KY: ["8' wide on other state roads, and as little as 44,000 lb", lim('KY').width.src] };
  PAGES[c] = { title: 'Flatbed Freight in Indiana: Steel Out, Lumber In | EFG', desc: 'No state sends more steel to other states by truck than Indiana. Where it goes, where the lumber comes from, and what changes when the truck crosses into Ohio, Michigan or Kentucky.', main: `<section class="hr h-in"><figure class="rd">${photo('road-louisville', 2400, 1267, 'Interstate 65 crossing the Ohio River into Indiana, with signs for Jeffersonville and Clarksville')}<figcaption>Interstate 65 into Indiana, over the Ohio River</figcaption></figure>
<div class="pad"><div class="in"><h1>Flatbed freight in Indiana</h1><p class="say1">No state sends more steel and metals to other states by truck. Lumber comes the other way.</p></div></div></section>

<section id="lanes"><div class="pad"><div class="in sec"><h2 class="bh">Steel out, lumber in</h2>
${pair(c, { f: 'steel', way: 'out', h: 'Steel and metals leave', p: tons(s.leaves) + ' in all' }, { f: 'lumber', way: 'into', h: 'Lumber and wood arrive', p: tons(w.arrives) + ' in all' }, [470, 95, 330, 330])}
<p class="sm">${SOURCE} <a href="open-deck-lanes.html">Every state on the lane map</a></p></div></div></section>

<section id="limits"><div class="pad"><div class="in sec"><h2 class="bh">What changes at the state line</h2>
<p>Indiana and three of its neighbors allow the same truck on their main roads: ${ft(l.width.max)} wide, ${ft(l.height.max)} high, a 53' trailer and 80,000 lb. The last few miles are where they differ.</p>
<dl class="nb">${[c].concat(near).map(x => `<div><dt>${name(x)}</dt><dd>${S.esc(road[x][0])}. <small>${src(road[x][1], 'Source')}</small></dd></div>`).join('')}</dl>
<p class="nxt">Over any of these, the load needs a permit in each state it crosses. We line them up with the carrier. In Indiana the office is ${office(c)}.</p>
<p class="lnk"><a href="size-weight-limits-by-state.html#s-IN">All Indiana limits</a><a href="size-weight-limits-by-state.html">Every state, Illinois included</a></p></div></div></section>

<section id="freight"><div class="pad"><div class="in sec"><h2 class="bh">Every kind, both ways</h2>
${goods(c, ['steel', 'concrete', 'machinery', 'lumber'], { steel: `${tons(M.state('pipe', c).leaves)} of what leaves is pipe and other finished metal goods, the most of any state.`, concrete: `Illinois and Ohio take ${t('concrete', 'IN', 'IL')} each.`, machinery: `New York takes the most, ${t('machinery', 'IN', 'NY')}.`, lumber: 'Illinois takes the most of what leaves.' })}</div></div></section>
${next(c)}` };
  need(t('concrete', 'IN', 'IL') === t('concrete', 'IN', 'OH') && w.out[0].to === 'IL', 'Illinois and Ohio take the same concrete');
}
const out = {};
for (const c in PAGES) { const p = PAGES[c]; out[slug(c)] = S.page({ by: 'make-state-freight.js', file: slug(c), title: p.title, desc: p.desc, css: ['state-freight.css?v=1'], body: 'pl sfr', mainClass: 'sy sf', crumbs: [['Flatbed freight', 'flatbed-freight.html'], [name(c), slug(c)]], main: p.main }); }
if (require.main === module) S.finish(out);
module.exports = { slug, PAGES: out };
