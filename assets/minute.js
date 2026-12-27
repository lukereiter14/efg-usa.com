/* The folded guides. A link to a place inside a fold opens it. Printing opens every fold, then puts them back. */
(function () {
  'use strict';
  function go() {
    var id = location.hash.slice(1), e = id && document.getElementById(id), shut = false;
    if (!e || !e.closest('main')) return;
    for (var d = e; d && d.nodeName !== 'MAIN'; d = d.parentElement) if (d.nodeName === 'DETAILS' && !d.open) { d.open = true; shut = true; }
    if (shut) e.scrollIntoView();
  }
  addEventListener('hashchange', go);
  document.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('main a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) setTimeout(go, 0); });
  go();
  var was = [];
  addEventListener('beforeprint', function () { was = [].filter.call(document.querySelectorAll('main details:not([open])'), function (d) { d.open = true; return true; }); });
  addEventListener('afterprint', function () { was.forEach(function (d) { d.open = false; }); was = []; });

  // the state table: the list or the map picks a state, and its row fills the answer
  var pick = document.getElementById('st'); if (!pick) return;
  var cells = document.querySelectorAll('.lim dd'), name = document.getElementById('st-name'), more = document.getElementById('st-more'), office = document.getElementById('st-office');
  function show() {
    var head = document.getElementById('t-' + pick.value), row = head.parentElement.querySelectorAll('td'), a = head.querySelector('a');
    for (var i = 0; i < cells.length; i++) cells[i].innerHTML = row[i].innerHTML;
    name.textContent = head.textContent; more.textContent = head.textContent + ' in full'; more.setAttribute('href', a.getAttribute('href')); office.href = row[4].querySelector('a').href;
    document.querySelectorAll('.usm a').forEach(function (m) { m.setAttribute('class', m.getAttribute('data-s') === pick.value ? 'on' : ''); });
  }
  pick.parentElement.hidden = false; pick.addEventListener('change', show);
  document.querySelector('.usm').addEventListener('click', function (ev) {
    var m = ev.target.closest('a'); if (!m) return; ev.preventDefault(); ev.stopPropagation(); pick.value = m.getAttribute('data-s'); show();
    var top = document.getElementById('answer').getBoundingClientRect().top; if (top > innerHeight - 160) name.scrollIntoView();
  });
  show();
})();
