// The lanes from lane-check.html, put into the quote form on send-a-load.html. They come from this browser (sessionStorage efg-lanes) or behind the # of the address, which no server sees. Nothing is sent here: he still reads the form and presses the button.
// Names used: pickup_city, delivery_city, trailer, commodity, description, the names of the form itself. With quote-more.js on the page its own carry() puts them in; without it they are written here.
// Tests: node tools/test-lane-check-page.js
(function () {
  'use strict';
  var card = document.querySelector('.msg[data-fp="send"]'), f = card && card.querySelector('form'), x = null, t = null, d, hash = /^#lanes=(.+)$/.exec(window.efgLoad || location.hash); if (!f) return; d = f.elements.description;
  // only lane 1 has boxes: one line under them says where the others are, for as long as they stand in the description
  var note = document.createElement('p'), at = f.elements.delivery_city, fx = d && d.closest('details'); note.className = 'help'; note.hidden = true; note.style.cssText = 'margin-top:10px;font-weight:700;color:var(--graphite)'; note.setAttribute('role', 'status'); note.setAttribute('data-lanes', '');
  if (at && at.closest('.fld')) { at = at.closest('.fr') || at.closest('.fld'); at.parentNode.insertBefore(note, at.nextSibling); }
  function others() { var n = d ? (d.value.match(/^Lane \d+: .+ to /gm) || []).length : 0, s = n ? 'Your other ' + (n === 1 ? 'lane is ' : n + ' lanes are ') + (fx ? 'under Add details.' : 'in the box below.') : ''; if (note.textContent !== s) note.textContent = s; note.hidden = !n; return n; }
  function open() { if (!others()) return; if (fx) fx.open = true; if (d.scrollHeight > d.clientHeight) d.style.height = d.scrollHeight + 6 + 'px'; }
  others(); f.addEventListener('input', others);
  try { t = sessionStorage.getItem('efg-lanes'); sessionStorage.removeItem('efg-lanes'); } catch (e) { /* no storage: they are in the address */ }
  if (hash) { t = hash[1]; history.replaceState(null, '', location.pathname + location.search + '#message'); card.scrollIntoView(); try { t = decodeURIComponent(t); } catch (e) { return; } }
  try { x = JSON.parse(t); } catch (e) { return; } if (!x || typeof x !== 'object') return;
  var o = {}, MAX = { pickup_city: 120, delivery_city: 120, trailer: 40, commodity: 160, description: 4000 }; Object.keys(MAX).forEach(function (k) { if (typeof x[k] === 'string' && x[k].trim()) o[k] = x[k].trim().slice(0, MAX[k]); }); if (!o.pickup_city || !o.delivery_city) return;
  function told(e) { ['input', 'change'].forEach(function (k) { e.dispatchEvent(new Event(k, { bubbles: true })); }); }
  if (f.efgMore && f.efgMore.carry) { f.efgMore.carry(o); f.dispatchEvent(new Event('input', { bubbles: true })); open(); return; }
  ['pickup_city', 'delivery_city', 'commodity', 'trailer'].forEach(function (k) { var e = f.elements[k]; if (!e || !o[k] || !('value' in e) || e.length && !e.options) return; e.value = o[k]; if (e.value) told(e); });
  if (d && o.description && d.value.indexOf(o.description) < 0) { d.value = (d.value.trim() ? d.value.trim() + '\n\n' : '') + o.description; told(d); }
  open();
})();
