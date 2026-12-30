/* Sample portal only: Luke first, one main action, the rest one press away. */
(function () {
  var view = document.getElementById('pt-view');
  if (!view) return;
  var all = false;
  /* Kept for this visit, so going back to the loads keeps the full list open. */
  try { all = sessionStorage.getItem('efg-sc-all') === '1'; } catch (e) {}
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function calm() {
    var loads = view.querySelector('#ap-loads'), head = view.querySelector('.ap-h');
    /* Only the loads screen is shortened; Week, Map and Lanes keep their tabs. */
    view.classList.toggle('sc-all', all || !loads);
    if (!loads || !head) return;
    view.querySelectorAll('#pt-list span, #pt-list small, #pt-list p').forEach(function (s) { if (!s.children.length && /^BOL /.test(s.textContent)) s.classList.add('sc-bol'); });
    if (!view.querySelector('.sc-hero')) {
      var hero = el('section', 'sc-hero', '<img src="assets/img/luke-reiter-480.webp" alt="Luke Reiter" width="72" height="72"><div class="sc-who"><p class="sc-name">Luke Reiter</p><p>Your contact at EFG. We pick up.</p><p><a href="tel:+16162725369">(616) 272-5369</a></p></div><div class="sc-acts"><a class="btn" href="#/quote">Get a quote</a><a href="#/messages">Send Luke a message</a></div>');
      hero.setAttribute('aria-label', 'Your EFG contact');
      head.after(hero);
    }
    /* A late load is said once, at the top, in the words of its own row. */
    var late = null, when = '';
    view.querySelectorAll('#pt-list > li').forEach(function (li) { var m = !late && li.textContent.match(/Running late, expected (.*?(?:AM|PM) CT)/); if (m) { late = li; when = m[1]; } });
    var line = view.querySelector('.sc-late'), a = late && late.querySelector('a[href^="#/load/"]');
    if (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(7)), want = id + '|' + when;
      if (!line) { line = el('p', 'sc-late'); view.querySelector('.sc-hero').appendChild(line); }
      if (line.dataset.k !== want) {
        line.dataset.k = want; line.textContent = '';
        var b = el('b'); b.textContent = id + ' is running late.';
        var go = el('a'); go.href = a.getAttribute('href'); go.textContent = 'See what we are doing';
        line.append(b, ' Now expected ' + when + '. ', go);
      }
    }
    if (!view.querySelector('.sc-more')) {
      var btn = el('button', 'pt-linkbtn sc-more');
      btn.type = 'button';
      btn.addEventListener('click', function () {
        all = !all;
        /* A search or filter must not keep working out of sight. */
        if (!all) [['#pt-q', 'input'], ['#pt-f', 'change']].forEach(function (x) { var f = view.querySelector(x[0]); if (!f || (x[1] === 'input' ? !f.value : !f.selectedIndex)) return; if (x[1] === 'input') f.value = ''; else f.selectedIndex = 0; f.dispatchEvent(new Event(x[1], { bubbles: true })); });
        try { sessionStorage.setItem('efg-sc-all', all ? '1' : ''); } catch (e) {} calm(); });
      loads.after(btn);
    }
    var n = view.querySelectorAll('#pt-list > li').length, more = view.querySelector('.sc-more');
    var label = all ? 'Show less' : n > 5 ? 'Show all ' + n + ' loads, search and downloads' : 'Show search and downloads';
    if (more.textContent !== label) more.textContent = label;
    more.setAttribute('aria-expanded', String(all));
  }
  new MutationObserver(calm).observe(view, { childList: true, subtree: true });
  /* The other parts of the sample, out of the strip and under the page. */
  var main = document.getElementById('main');
  if (main) main.appendChild(el('p', 'sc-also', 'More in this sample: <a href="#/freight">Pick your freight</a> &nbsp;&middot;&nbsp; <a href="#/emails">The emails</a> &nbsp;&middot;&nbsp; <a href="#/welcome">A first visit</a>'));
  calm();
}());
