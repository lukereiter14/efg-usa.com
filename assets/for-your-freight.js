// for-your-freight.html: reads the picks from the part of the link after the # and fills in the page.
// The link carries a signature, a name, a city and keys. Every sentence shown comes from this file or the page, never from the link,
// and the name and city go in as plain text only. A link that is missing, changed or not signed with our key goes to the Industries page.
(function () {
  'use strict';
  var C = window.CompanyLink, $ = function (id) { return document.getElementById(id); };
  // the trailers shown when the link names none
  var TAKES = {
    steel: ['flatbed', 'stepdeck', 'conestoga'], lumber: ['flatbed', 'conestoga', 'hotshot'], precast: ['flatbed', 'stepdeck', 'rgn'], brick: ['flatbed', 'stepdeck', 'conestoga'],
    building: ['flatbed', 'stepdeck', 'conestoga'], formwork: ['flatbed', 'stepdeck', 'conestoga'], pipe: ['flatbed', 'stepdeck', 'conestoga'], cranemats: ['flatbed', 'stepdeck', 'conestoga'],
    machinery: ['stepdeck', 'conestoga', 'rgn'], farm: ['flatbed', 'stepdeck', 'rgn'], containers: ['flatbed', 'stepdeck', 'rgn'], truckbodies: ['flatbed', 'stepdeck', 'rgn'],
    conveyors: ['flatbed', 'stepdeck', 'conestoga'], tanks: ['flatbed', 'stepdeck', 'heavyhaul'], rental: ['stepdeck', 'hotshot', 'rgn'], hvac: ['flatbed', 'stepdeck', 'conestoga'],
    crushing: ['stepdeck', 'rgn', 'heavyhaul'], electrical: ['stepdeck', 'rgn', 'heavyhaul'], poles: ['flatbed', 'stepdeck', 'heavyhaul'], wind: ['stepdeck', 'rgn', 'heavyhaul'],
    solar: ['flatbed', 'stepdeck', 'conestoga'], guardrail: ['flatbed', 'stepdeck', 'hotshot'], nursery: ['flatbed', 'stepdeck', 'conestoga'], modular: ['stepdeck', 'rgn', 'heavyhaul'],
    boats: ['stepdeck', 'rgn', 'heavyhaul'], playground: ['flatbed', 'stepdeck', 'conestoga']
  };
  function away() {
    var c = /[?&]c=([\w-]+)/.exec(location.search);   // our own email code, so an opened link still counts on the page it lands on. Nothing else goes along
    location.replace('industries.html' + (c ? '?c=' + c[1] : ''));
  }
  function cell(tag, text, label) { var e = document.createElement(tag); e.textContent = text; if (label) e.setAttribute('data-h', label); else e.scope = 'row'; return e; }
  function lower(name) { return /^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1); }

  function fill(k) {
    var trailers = k.trailers.length ? k.trailers : k.products.reduce(function (a, p) { return a.concat(TAKES[p].filter(function (t) { return a.indexOf(t) < 0; })); }, []);
    document.title = 'Open deck freight for ' + k.company + ' | Engineered Freight Group';
    $('fy-h1').textContent = 'Open deck freight for ' + k.company;
    $('fy-sub').textContent = 'I put this page together for the shipping team' + (k.city ? ' in ' + k.city + ', ' + C.STATES[k.state] : '') + '. It covers ' +
      k.products.map(function (p) { return lower(C.PRODUCTS[p][0]); }).join(', plus ') + ': how it ships and the ' + (trailers.length > 1 ? 'trailers' : 'trailer') + ' it rides on.';
    if (k.sentBy) { $('fy-by').textContent = 'Sent to you by ' + k.sentBy.replace(/\.$/, '') + '.'; $('fy-by').hidden = false; }
    var opened = false;
    k.products.forEach(function (p) {
      var part = document.importNode($('fy-' + p).content, true), img = part.querySelector('img'), table = part.querySelector('.cb');
      if (img && !opened) { $('fy-top').insertBefore(img, $('fy-top').firstChild); img.setAttribute('fetchpriority', 'high'); opened = true; }   // the first photo opens the page
      else if (img) { img.loading = 'lazy'; img.sizes = '(max-width:900px) 100vw, 47vw'; table.parentNode.insertBefore(img, table); }                          // the second stands beside its own words, the table under both
      $('fy-freight').appendChild(part);
    });
    if (!opened) $('fy-top').classList.add('words');
    [].forEach.call(document.querySelectorAll('[data-trailer]'), function (r) { r.hidden = trailers.indexOf(r.getAttribute('data-trailer')) < 0; });
    if (trailers.length < 2) $('fy-trailers-h').textContent = 'The trailer it rides on';
    k.lanes.forEach(function (x) {
      var r = $('fy-lanes-list').appendChild(document.createElement('tr'));
      r.appendChild(cell('th', x.from === x.to ? 'Within ' + C.STATES[x.from] : C.STATES[x.from] + ' to ' + C.STATES[x.to]));
      r.appendChild(cell('td', C.SOURCES[x.source], 'Where I got it'));
      $('fy-lanes').hidden = false;
    });
    $('fy-wait').parentNode.removeChild($('fy-wait'));
    $('fy').hidden = false;
    document.documentElement.setAttribute('data-fy', 'company');
  }

  var picks = C && C.read(location.hash);
  if (!picks) away();
  else C.signed(picks, window.CompanyKey).then(function (ours) { if (ours) fill(picks); else away(); }).catch(away);

  // links inside this page move the view and the focus but leave the address alone, because the address holds the picks
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'), to = a && $(a.getAttribute('href').slice(1));
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView();
    to.focus({ preventScroll: true });
  });
  // another link pasted into the same tab
  window.addEventListener('hashchange', function () { location.reload(); });
})();
