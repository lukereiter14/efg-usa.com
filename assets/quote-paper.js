/* The customer's copy of a quote request: one letter page in the look of our quotes, on the screen after sending, to save or print. Plain JavaScript. What stands on it comes from sheet() in quote-more.js.
 * On paper it stands alone: just before printing it is copied to the end of the page and everything else is left out (quote-paper.css). */
(function () {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var MOST = 1100, MOSTLINES = 18;      // letters and lines of his own words. More would not fit on one page
  function short(v) { var a = v.split('\n'), t = a.slice(0, MOSTLINES).join('\n').slice(0, MOST); return t.length < v.length ? t.replace(/\s+\S*$/, '') + ' ...\nThe rest is in the request you sent.' : v; }
  function show(box, d) {      // d: {pickup, delivery, ready, due, rows}
    var s = el('div', 'qpaper'), h = el('div', 'qpaper-h'), sub = el('p', 'qpaper-sub'), lane = el('div', 'qpaper-lane'), band = el('div', 'qpaper-band'), img = el('img'), foot = el('div', 'qpaper-foot'), b = el('button', 'btn line qpaper-go', 'Save or print'), now = new Date();
    img.src = 'assets/efg-band.svg?v=1'; img.alt = 'Engineered Freight Group'; img.width = 270; img.height = 57; band.appendChild(img);
    h.appendChild(el('h3', '', 'Quote request')); sub.appendChild(el('span', 'qpaper-no')); sub.appendChild(document.createTextNode(now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))); h.appendChild(sub);
    [['Pickup', d.pickup, d.ready], ['Delivery', d.delivery, d.due]].forEach(function (x) { if (!x[1] && !x[2]) return; var e = el('div'); e.appendChild(el('span', 'qpaper-k', x[0])); if (x[1]) e.appendChild(el('b', '', x[1])); if (x[2]) e.appendChild(el('span', '', x[2])); lane.appendChild(e); });
    [band, h, lane].forEach(function (e) { s.appendChild(e); });
    d.rows.forEach(function (g) { if (g[0]) s.appendChild(el('h4', '', g[0])); var l = el('dl'); g[1].forEach(function (r) { var w = el('div'); w.appendChild(el('dt', '', r[0])); w.appendChild(el('dd', '', short(r[1]))); l.appendChild(w); }); s.appendChild(l); });
    s.appendChild(el('p', 'qpaper-st', 'We have your request. Nothing is booked until you accept a quote.'));
    foot.innerHTML = '<span><b>Luke Reiter</b>, Engineered Freight Group</span><span>(616) 272-5369</span><span>efg-usa.com</span>'; s.appendChild(foot);
    b.type = 'button'; b.addEventListener('click', function () { window.print(); }); box.textContent = ''; box.appendChild(s); box.appendChild(b);
  }
  var copy = null, title = '', edge = null;      // edge: no margin round this paper only. The other papers of the portal keep theirs
  window.addEventListener('beforeprint', function () {
    var s = [].filter.call(document.querySelectorAll('.qpaper'), function (e) { return e.getClientRects().length; })[0], n; if (!s || copy) return;
    copy = s.cloneNode(true); copy.classList.add('qpaper-print'); document.body.appendChild(copy); edge = el('style', '', '@page{margin:0}'); document.head.appendChild(edge); document.documentElement.classList.add('qpaper-on'); n = s.querySelector('.qpaper-no').textContent.replace(/, $/, ''); title = document.title; document.title = 'EFG quote request' + (n ? ' ' + n : '');
  });
  window.addEventListener('afterprint', function () { if (!copy) return; copy.parentNode.removeChild(copy); copy = null; edge.parentNode.removeChild(edge); document.documentElement.classList.remove('qpaper-on'); document.title = title; });
  window.EFGPaper = { show: show };
})();
