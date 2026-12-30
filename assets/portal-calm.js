/* Customer portal and its sample: Luke on every screen, one main action, the rest one press away. */
(function () {
  var view = document.getElementById('pt-view');
  if (!view) return;
  var all = false;
  /* Kept for this visit, so going back to the loads keeps the full list open. */
  try { all = sessionStorage.getItem('efg-sc-all') === '1'; } catch (e) {}
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  /* Who to call, on every screen: it stands above the screen, so nothing redraws it. */
  var app = view.closest('.ap-main');
  if (app && !app.querySelector('.sc-you')) {
    var you = el('aside', 'sc-you', '<span class="sc-face" aria-hidden="true"></span><p class="sc-who"><b>Luke Reiter</b><span>Your contact at EFG</span></p><a class="sc-call" href="tel:+16162725369" aria-label="Call Luke, (616) 272-5369"><span>Call</span><span class="sc-num">(616) 272-5369</span></a><a class="sc-msg" href="#/messages">Message</a>');
    you.setAttribute('aria-label', 'Your EFG contact');
    app.prepend(you);
  }
  function calm() {
    var loads = view.querySelector('#ap-loads'), head = view.querySelector('.ap-h');
    /* Only the loads screen is shortened; Week, Map and Lanes keep their tabs. */
    /* With no loads there is nothing to shorten, and the quotes asked for must show. */
    view.classList.toggle('sc-all', all || !loads || !view.querySelector('#pt-list > li'));
    if (!loads || !head) return;
    view.querySelectorAll('#pt-list span, #pt-list small, #pt-list p').forEach(function (s) { if (!s.children.length && /^BOL /.test(s.textContent)) s.classList.add('sc-bol'); });
    /* A customer with no loads yet already has one thing to do on this screen. */
    if (!view.querySelector('#pt-list > li') && !view.querySelector('.sc-hero')) return;
    if (!view.querySelector('.sc-hero')) {
      var hero = el('section', 'sc-hero', '<a class="btn" href="#/quote">Get a quote</a>');
      hero.setAttribute('aria-label', 'Get a quote and late loads');
      head.after(hero);
    }
    /* Every late load is said at the top, in the words of its own row, so none is lost in the short list. */
    var hero = view.querySelector('.sc-hero'), lates = [];
    view.querySelectorAll('#pt-list > li').forEach(function (li) {
      var m = li.textContent.match(/Running late(?:, expected (.*?(?:AM|PM) [A-Z]T))?|Late: the [a-z ]+? has passed/), a = m && li.querySelector('a[href^="#/load/"]');
      if (a) lates.push({ href: a.getAttribute('href'), id: (li.querySelector('.pt-lid') || a).textContent.trim(), when: m[1] || '', what: /^Running/.test(m[0]) ? ' is running late.' : ' is late.' });
    });
    /* The list puts late loads first: only if the last row drawn is late can there be more. */
    var last = view.querySelector('#pt-list > li:last-child'), part = !!view.querySelector('#ap-more') && !!last && /Running late|Late: the [a-z ]+? has passed/.test(last.textContent), key = JSON.stringify([lates, part]), q = view.querySelector('#pt-q'), f = view.querySelector('#pt-f');
    /* A search or filter shows only some rows: keep the lines from the full list. */
    if (hero.dataset.k !== key && !(q && q.value) && !(f && f.selectedIndex > 0)) {
      hero.dataset.k = key;
      hero.querySelectorAll('.sc-late').forEach(function (x) { x.remove(); });
      lates.forEach(function (l) {
        var line = el('p', 'sc-late'), b = el('b'), go = el('a');
        b.textContent = l.id + l.what; go.href = l.href; go.textContent = 'See the load';
        line.append(b, l.when ? ' Now expected ' + l.when + '. ' : ' ', go);
        hero.appendChild(line);
      });
      if (part) hero.appendChild(el('p', 'sc-late', 'Not every load is checked here yet. Show all to see any other late ones.'));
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
    var total = parseInt((view.querySelector('#pt-count') || {}).textContent, 10) || n;
    n = total;
    var label = all ? 'Show less' : n > 5 ? 'Show all ' + n + ' loads, search and downloads' : 'Show search and downloads';
    if (more.textContent !== label) more.textContent = label;
    more.setAttribute('aria-expanded', String(all));
  }
  /* The next person to sign in starts with the short screen. */
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#pt-out')) { all = false; try { sessionStorage.removeItem('efg-sc-all'); } catch (x) {} } }, true);
  new MutationObserver(calm).observe(view, { childList: true, subtree: true });
  /* The other parts of the sample, out of the strip and under the page. */
  var main = document.getElementById('main');
  if (main && document.body.classList.contains('sample')) main.appendChild(el('p', 'sc-also', 'More in this sample: <a href="#/freight">Pick your freight</a> &nbsp;&middot;&nbsp; <a href="#/emails">The emails</a> &nbsp;&middot;&nbsp; <a href="#/welcome">A first visit</a>'));
  calm();
}());
