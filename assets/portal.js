/* EFG customer portal. Plain JavaScript, no libraries of its own.
 *
 * WHAT THIS IS
 *   The signed-in pages: loads, one load, a freight quote request, contact, password. Every load comes from our own list and our office after sign-in; there is no made-up load in this file.
 *   The sample to show around is its own page (portal-sample.html, portal-sample.js) and cannot reach anything.
 *   One load is drawn by load-page.js, the same file the sample uses.
 *
 * SEAMS
 *   PORTAL_CONFIG  the addresses.   Auth  who is signed in.   Data  getLoads(), getLoad(id), getFull(load), ask(load, words), getDocuments(load), openDocument(doc).
 *
 * SECURITY, said plainly
 *   This page is static. Anything in this file or in the page can be read by anyone who opens it, so a static page can NEVER be the security boundary.
 *   Real customer data only ever arrives from a backend that checks who is asking: Supabase Auth plus row-level security, and the office's own function (see Data below).
 *
 * WORDING
 *   The page follows the site's word rules (no rates, no invented proof). It may say "live tracking" (Luke, Dec 22 2026). It never says the updates are automatic. No price is ever shown; Luke sets every price.
 */
(function () {
  'use strict';
  var root = document.getElementById('portal');
  if (!root) return;

  /* ------------------------------------------------------------------ 1. CONFIG */
  var PORTAL_CONFIG = {
    supabase: {
      url: 'https://nqavmzupxmjkdayovsbx.supabase.co',             // https://<project>.supabase.co
      anonKey: 'sb_publishable_JTPf2_0_QnIdQ6_eyvkgdw_3elcRO5J',         // the public "anon" key (safe in a page ONLY because row-level security guards every table)
      lib: 'assets/supabase-2.45.4.js',   // our own copy (supabase-js 2.45.4, MIT), loaded on demand: no outside script runs beside a signed-in customer
      redirect: 'https://efg-usa.com/portal'         // where the emailed link returns to; empty = this page
    },
    map: 'assets/load-map-data.js?v=1',      // our own picture behind the map; read only when a load page opens
    feed: 'https://axyntpuyafmslzarlgds.supabase.co/functions/v1/portal-loads'      // latest load details from our office. Empty = the page shows only its own list
  };
  var SITE = { email: root.getAttribute('data-email') || '', phone: root.getAttribute('data-phone') || '', tel: root.getAttribute('data-tel') || '' };

  /* ------------------------------------------------------------------ small helpers */
  function settle(v) { return new Promise(function (r) { r(v); }); }      // an already-answered promise
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return [].slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function say(t) { var n = $('#pt-say'); if (n) { n.textContent = ''; setTimeout(function () { n.textContent = t; }, 30); } }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fdate(d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : ''; }
  function ftime(t) { var m = /(\d\d):(\d\d)/.exec(t || ''); if (!m) return ''; var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function fnum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function key(l) { return l.uid || l.id; }      // the load's own id where there is one: two loads can share a number
  function city(p) { return p.city + (p.state ? ', ' + p.state : ''); }
  function callUs() { return 'call or text us at ' + SITE.phone + '.'; }
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ------------------------------------------------------------------ 2. WHO IS SIGNED IN
   * Email and password first; an emailed link or code is the backup. The sign-in library is our own copy, loaded on demand. */
  function supabaseAuth(cfg) {
    var client = null, loading = null;
    function get() {
      if (client) return settle(client);
      if (!loading) loading = new Promise(function (ok, bad) {
        if (!cfg.url || !cfg.anonKey) { bad(new Error('Supabase is not configured')); return; }
        var s = document.createElement('script'); s.src = cfg.lib; s.async = true;
        s.onload = function () {
          if (!window.supabase || !window.supabase.createClient) { loading = null; bad(new Error('Could not load the sign-in library')); return; }
          client = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage } });
          ok(client);
        };
        s.onerror = function () { loading = null; bad(new Error('Could not load the sign-in library')); };      // the next try loads it again
        document.head.appendChild(s);
      });
      return loading;
    }
    function hasPw(u) { return !!(u.user_metadata && u.user_metadata.pw_set); }      // only decides whether the "Set a password" note shows
    return {
      client: get,
      signIn: function (email) {
        return get().then(function (c) { return c.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true, emailRedirectTo: cfg.redirect || (location.origin + location.pathname) } }); })
          .then(function (r) {
            // An address that is not invited gets the same "check your email" screen, so nobody can probe who is a customer.
            if (r.error && /signups? not allowed|not found|invalid login/i.test(r.error.message || '')) return { sent: true };
            if (r.error) throw r.error;
            return { sent: true };
          });
      },
      verifyCode: function (email, code, type) {
        return get().then(function (c) { return c.auth.verifyOtp({ email: email, token: code, type: type || 'email' }); })
          .then(function (r) { if (r.error) throw r.error; return true; });
      },
      verifyLink: function (hash, type) {
        return get().then(function (c) { return c.auth.verifyOtp({ token_hash: hash, type: type }); })
          .then(function (r) { if (r.error) throw r.error; return true; });
      },
      session: function () {
        return get().then(function (c) { return c.auth.getSession(); })
          .then(function (r) {
            var u = r.data && r.data.session && r.data.session.user; if (!u) return null;
            return get().then(function (c) { return c.from('companies').select('id,name').order('name').limit(20); }).then(function (q) {
              var list = (q && q.data) || [], n = list[0] && list[0].name;
              return { uid: u.id, email: u.email, account: n || u.email, companies: list, hasPw: hasPw(u), linked: !(q && !q.error && q.data && !q.data.length) };      // linked is false only when the lookup worked and found no company
            }).catch(function () { return { uid: u.id, email: u.email, account: u.email, companies: [], hasPw: hasPw(u) }; });
          });
      },
      signInPw: function (email, pw) {
        return get().then(function (c) { return c.auth.signInWithPassword({ email: email, password: pw }); })
          .then(function (r) {
            if (r.error) throw r.error;
            if (r.data && r.data.user && !hasPw(r.data.user)) return get().then(function (c) { return c.auth.updateUser({ data: { pw_set: true } }); }).then(function () { return true; }, function () { return true; });
            return true;
          });
      },
      signUpPw: function (email, pw) {
        return get().then(function (c) { return c.auth.signUp({ email: email, password: pw, options: { data: { pw_set: true }, emailRedirectTo: cfg.redirect || (location.origin + location.pathname) } }); })
          .then(function (r) { if (r.error) throw r.error; return { confirm: !(r.data && r.data.session) }; });
      },
      resetPw: function (email) {
        return get().then(function (c) { return c.auth.resetPasswordForEmail(email, { redirectTo: cfg.redirect || (location.origin + location.pathname) }); })
          .then(function (r) { if (r.error) throw r.error; return true; });
      },
      setPw: function (pw) {
        return get().then(function (c) { return c.auth.updateUser({ password: pw, data: { pw_set: true } }); })
          .then(function (r) { if (r.error) throw r.error; return true; });
      },
      onRecovery: function (fn) {
        get().then(function (c) { c.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') fn(); }); }).catch(function () { /* sign-in says so when it is tried */ });
      },
      userId: function () { return get().then(function (c) { return c.auth.getSession(); }).then(function (r) { var u = r.data && r.data.session && r.data.session.user; return u ? u.id : ''; }); },
      // tells who is signed in now, also when another tab signed out or signed in as someone else
      onChange: function (fn) {
        get().then(function (c) { c.auth.onAuthStateChange(function (ev, s) { if (ev !== 'INITIAL_SESSION') setTimeout(function () { fn((s && s.user && s.user.id) || ''); }, 0); }); }).catch(function () { /* sign-in says so when it is tried */ });
      },
      signOut: function () { return get().then(function (c) { return c.auth.signOut(); }); }
    };
  }
  var Auth = supabaseAuth(PORTAL_CONFIG.supabase);

  /* ------------------------------------------------------------------ 3. DATA */
  var STAGES = window.EFGLoad.stages, stage = window.EFGLoad.stage, statusLabel = window.EFGLoad.stageName;      // the six stages, and what each older word means (load-page.js)
  var DOC_TYPES = { ratecon: 'Rate confirmation', bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', invoice: 'Invoice', securement_photo: 'Photo' };

  /* Two sources. The portal's own list of loads (row-level security: only the customer's own), and the office's function, which knows the latest and checks the company again. */
  function supabaseData(auth) {
    var kept = { token: '', co: '', at: 0, got: null };      // one answer is used for a minute, so moving between screens does not ask again
    /* A person of two companies looks at one at a time and says which. The server decides whether it is theirs; the page only asks. */
    function several() { return !!(state.session && state.session.companies && state.session.companies.length > 1); }
    function send(token, q, ms) {
      var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, ms) : 0, body = q;
      if (several()) { body = body || {}; body.company = state.co; }
      return fetch(PORTAL_CONFIG.feed, { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('no answer'); return r; });
    }
    function token_() { return auth.client().then(function (c) { return c.auth.getSession(); }).then(function (r) { return (r && r.data && r.data.session && r.data.session.access_token) || ''; }); }
    function mineOnly(rows) { return several() ? rows.filter(function (r) { return !r.company_id || r.company_id === state.co; }) : rows; }
    function ask(token) {
      var timer = 0;
      return send(token, null, 4000).then(function (r) { return r.json(); })
        .then(function (j) { clearTimeout(timer); if (!j || !Array.isArray(j.loads)) throw new Error('no answer'); return j.loads.filter(function (x) { return x && (x.ref || x.number); }); });
    }
    function live() {      // never fails: with no answer the page shows its own list, as before
      if (!PORTAL_CONFIG.feed || !window.fetch) return settle([]);
      return token_().then(function (token) {
        if (!token) return [];
        var co = several() ? state.co : '';
        if (kept.token !== token || kept.co !== co || Date.now() - kept.at > 60000) kept = { token: token, co: co, at: Date.now(), got: ask(token).catch(function () { kept.at = 0; return []; }) };
        return kept.got;
      }).catch(function () { return []; });
    }
    return {
      getLoads: function () {
        return Promise.all([auth.client().then(function (c) { return c.from('loads').select('*').order('pickup_date', { ascending: false }); }), live()])
          .then(function (a) { var r = a[0]; if (r.error) throw r.error; return merge(mineOnly(r.data).map(rowToLoad), a[1]); });
      },
      getLoad: function (id) {
        return live().then(function (feed) {
          if (/^live:/.test(id)) return merge([], feed).filter(function (l) { return l.uid === id; })[0] || null;
          return auth.client().then(function (c) { return c.from('loads').select('*').eq(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? 'id' : 'ref', id).order('created_at', { ascending: false }).limit(1); })
            .then(function (r) {
              if (r.error) throw r.error;
              var own = mineOnly(r.data), mine = own[0] ? rowToLoad(own[0]) : null, all = merge(mine ? [mine] : [], feed);
              return mine ? all.filter(function (l) { return l.uid === mine.uid; })[0] : all.filter(function (l) { return l.id === id; })[0] || null;
            });
        });
      },
      /* One load with its history and what was asked. No answer: null, and the page shows what the list already knows. */
      getFull: function (l) {
        return token_().then(function (t) { return t ? send(t, { do: 'load', load: l.ref || l.number }, 4000).then(function (r) { return r.json(); }) : null; })
          .then(function (j) { return j && j.load && Array.isArray(j.load.steps) && j.load.as_of ? j.load : null; }).catch(function () { return null; });
      },
      /* A request, a problem or an answer about a delivery. It changes nothing on the load. */
      ask: function (l, words) {
        var q = { do: 'ask', load: l.ref || l.number }, k; for (k in words) q[k] = words[k];
        return token_().then(function (t) { if (!t) throw new Error('signed out'); return send(t, q, 12000); }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) kept.at = 0; return j; });
      },
      fresh: function () { kept.at = 0; },
      /* The papers we show for a load. No answer, or none shown: an empty list, never an error on the load page. The office's list gives a load its ref or number: without either, the office did not answer or does not know the load, so it is not asked. */
      getDocuments: function (l) {
        if (!l || !(l.ref || l.number) || !PORTAL_CONFIG.feed || !window.fetch) return settle([]);
        return token_().then(function (t) { return t ? send(t, { do: 'papers' }, 6000).then(function (r) { return r.json(); }) : null; }).then(function (j) {
          var n = [l.id, l.number, l.ref].map(ref_).filter(Boolean);
          return ((j && Array.isArray(j.papers) && j.papers) || []).filter(function (p) { return p && p.paper && DOC_TYPES[p.kind] && (n.indexOf(ref_(p.ref)) >= 0 || n.indexOf(ref_(p.number)) >= 0); })
            .map(function (p) { return { id: p.paper, loadId: l.id, type: p.kind, name: DOC_TYPES[p.kind], date: p.date || '', file: '' }; });
        }).catch(function () { return []; });
      },
      /* One paper: ask for a link (it works once, for this person, for a few minutes), use it at once, hand the file to the browser. No address of a file is ever in the page. */
      openDocument: function (d) {
        return token_().then(function (t) {
          return send(t, { do: 'link', paper: d.id }, 8000).then(function (r) { return r.json(); }).then(function (j) { return send(t, { do: 'open', link: j.link }, 30000); })
            .then(function (r) { var m = /filename="([\w.-]+)"/.exec(r.headers.get('content-disposition') || ''); return r.blob().then(function (b) { return { blob: b, name: m ? m[1] : 'paper' }; }); });
        });
      },
      forget: function () { kept = { token: '', co: '', at: 0, got: null }; }
    };
  }
  function placeOf(t) { var m = String(t || '').split(','); return { city: trim(m[0] || ''), state: trim(m[1] || '') }; }
  function rowToLoad(r) {       // table row (loads) -> the shape the screens use
    // The table holds the current step only, not when each step happened, so no step times are shown (created_at is when the row was typed in).
    return { id: r.ref || r.id, uid: r.id, status: stage(r.status), equipment: r.trailer || '', commodity: '', pieces: '', weightLb: 0, dims: '', po: '',
      origin: placeOf(r.origin), dest: placeOf(r.destination), pickup: { date: r.pickup_date || '', from: '', to: '' }, delivery: { date: '', from: '', to: '' }, events: {} };
  }
  /* ---- the latest details for each load. Where both lists have the same load number, the newer details win. */
  function ref_(v) { return trim(v).toUpperCase(); }
  function spot(p, was) { return p && p.city ? { city: p.city, state: p.state || '' } : was; }
  function fromLive(f, was) {
    // "planned" says only that the truck has not left the pickup, so our own list stands for every stage up to Loaded, whichever older word it was stored by. A list that says delivered or cancelled gives way to it. No word from the office: our own list
    var status = was && (!f.stage || f.stage === 'planned' && /^(open|covered|dispatched|pickup|loaded)$/.test(was.status)) ? was.status : stage(f.stage);
    var o = {}, k; for (k in was) o[k] = was[k];
    o.number = f.number || ''; o.ref = f.ref || '';
    if (!was) o = { id: f.number || f.ref, number: f.number || '', ref: f.ref || '', uid: 'live:' + (f.ref || f.number), equipment: '', commodity: '', pieces: '', weightLb: 0, dims: '', po: '', origin: { city: '', state: '' }, dest: { city: '', state: '' },
      pickup: { date: '', from: '', to: '' }, delivery: { date: '', from: '', to: '' }, events: {} };
    o.status = status; o.equipment = f.equipment || o.equipment; o.origin = spot(f.origin, o.origin); o.dest = spot(f.destination, o.dest);
    if (f.pickup_date) o.pickup = { date: f.pickup_date, from: '', to: '' };
    if (f.delivery_date) o.delivery = { date: f.delivery_date, from: '', to: '' };
    o.last = f.last && f.last.city && f.last.at ? f.last : null;      // a place with no time is never shown: it would read as current
    o.expectedAt = f.expected_at || '';
    if (f.facts && Array.isArray(f.facts.steps) && f.facts.as_of) { o.facts = f.facts; o.status = stage(f.facts.milestone); }      // the dated facts, once EFG has turned them on
    return o;
  }
  function merge(own, feed) {
    var used = [], out = own.map(function (l) {
      for (var i = 0; i < feed.length; i++) {
        var f = feed[i], n = ref_(l.id);
        if (!used[i] && n && (n === ref_(f.number) || n === ref_(f.ref))) { used[i] = true; return fromLive(f, l); }
      }
      return l;
    });
    feed.forEach(function (f, i) { if (!used[i]) out.push(fromLive(f, null)); });
    return out.sort(function (a, b) { return a.pickup.date < b.pickup.date ? 1 : a.pickup.date > b.pickup.date ? -1 : 0; });
  }
  /* Times are said in Central time, with the day when it is not today. */
  function central(iso, withDay) {
    var d = new Date(iso); if (!iso || isNaN(d.getTime()) || !window.Intl) return '';
    try {
      var z = { timeZone: 'America/Chicago' }, day = function (x) { return x.toLocaleDateString('en-US', { timeZone: z.timeZone, month: 'short', day: 'numeric' }); };
      var t = d.toLocaleTimeString('en-US', { timeZone: z.timeZone, hour: 'numeric', minute: '2-digit' });
      return (withDay || day(d) !== day(new Date()) ? day(d) + ', ' : '') + t + ' CT';
    } catch (e) { return ''; }
  }
  function today_() { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); } catch (e) { return ''; } }
  function liveLines(l) {      // only for a load that is on its way
    if (l.status === 'delivered' || l.status === 'cancelled') return [];
    var out = [], at = l.last ? central(l.last.at) : '';
    if (l.last && at) out.push('Last update: near ' + city(l.last) + ', ' + at);
    if (l.expectedAt && new Date(l.expectedAt).getTime() > Date.now()) out.push('Expected delivery ' + central(l.expectedAt, true));
    else if (l.status === 'loaded' && l.delivery && l.delivery.date && l.delivery.date >= today_()) out.push('Expected delivery ' + fdate(l.delivery.date));
    return out;
  }
  var Data = supabaseData(Auth);

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function downloadDoc(doc, load, b) {
    var mine = state.session, note = b.parentNode.querySelector('.pt-derr'); b.disabled = true; note.hidden = true;
    Data.openDocument(doc).then(function (f) { b.disabled = false; if (mine !== state.session) return; saveBlob(f.blob, f.name); say(doc.name + ' downloaded.'); })
      .catch(function () { b.disabled = false; note.hidden = false; });
  }

  /* ------------------------------------------------------------------ views */
  var view = $('#pt-view'), dash = $('#pt-dash'), sign = $('#pt-signin'), nav = $('#pt-nav');
  var state = { filter: 'all', q: '', session: null, loads: null, co: '' };
  function forget() { if (tools) tools.close(); state.carry = null; state.filter = 'all'; state.q = ''; state.loads = null; state.co = ''; view.innerHTML = ''; if (Data.forget) Data.forget(); }      // nothing of the last person stays in the page

  // Tools (portal-tools.js): a tool can only hand its numbers over. They wait here, in this page only, until the request is sent or emptied.
  var tools = window.EFGTools && nav && window.EFGTools.make({ view: view, mount: mount, carry: function (fields, tool) { state.carry = fields ? { fields: fields, tool: tool } : null; if (location.hash === '#/quote') route(); else location.hash = '#/quote'; } });
  var chip = window.EFGLoad.tag;
  function tpl(id) { var t = document.getElementById(id); return t ? t.content.cloneNode(true) : document.createDocumentFragment(); }
  function mount(node, name) {
    view.innerHTML = '';
    if (typeof node === 'string') view.innerHTML = node; else view.appendChild(node);
    view.setAttribute('data-view', name);
    var h = $('[data-focus]', view);
    var top = dash.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * .6) { try { dash.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) { /* old browser */ } }
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } say(h.textContent); }
  }
  function row(k, v) { if (!v || /^[\s,]*(pieces?|to)?[\s,]*$/.test(v) || v === '0 lb') return ''; return '<div class="row"><b>' + esc(k) + '</b><span>' + v + '</span></div>'; }
  function window_(p) { return fdate(p.date) + (p.from && p.to ? ', ' + ftime(p.from) + ' to ' + ftime(p.to) : ''); }
  function mailAbout(l) {
    var subj = 'Question' + ' about load ' + l.id;
    return 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent('Load ' + l.id + ' (' + city(l.origin) + ' to ' + city(l.dest) + ')\n' + (l.po ? 'PO ' + l.po + '\n' : '') + '\nMy question:\n');
  }
  function loadFail() {
    mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We could not open your loads</h2><p class="pt-lede">Check your connection and try again, or ' + esc(callUs()) + '</p><button class="btn" id="pt-retry" type="button">Try again</button></div>', 'fail');
    $('#pt-retry').addEventListener('click', route);
  }

  var turn = 0;      // counts screens: an answer that comes back after the customer has moved on draws nothing
  function viewLoads() {
    var my = turn;
    Data.getLoads().then(function (loads) {
      if (my !== turn) return;
      state.loads = loads;
      if (!loads.length) {
        mount('<div class="pt-card pt-wide"><div class="label">Loads</div><h2 data-focus tabindex="-1">Your loads</h2>' + (state.session && state.session.linked === false ?
          '<p class="pt-lede">Your sign-in is not linked to a company yet. To fix it, ' + esc(callUs()) + '</p>' :
          '<p class="pt-lede">No loads yet. Each load you have with us shows here.</p><a class="btn" href="#/quote">Request a freight quote</a>') + '</div>', 'loads');
        return;
      }
      var h = '<div class="pt-card pt-wide"><div class="label">Loads</div><h2 data-focus tabindex="-1">Your loads</h2>' +
        '<div class="pt-tools msgf"><div class="fld"><label for="pt-q">Search loads</label><input id="pt-q" type="search" inputmode="search" autocomplete="off" placeholder="Load, city, PO or freight" maxlength="60" value="' + esc(state.q) + '"></div>' +
        '<div class="pt-filter" role="group" aria-label="Show loads by status"><button type="button" data-f="all" aria-pressed="false">All</button>' +
        STAGES.map(function (s) { return s.key; }).concat(loads.map(function (l) { return l.status; })).filter(function (k, i, all) { return all.indexOf(k) === i; }).map(function (k) { return '<button type="button" data-f="' + esc(k) + '" aria-pressed="false">' + esc(statusLabel(k)) + '</button>'; }).join('') + '</div></div>' +
        '<p class="pt-count" id="pt-count" role="status" aria-live="polite"></p><ul class="pt-loads" id="pt-list"></ul></div>';
      mount(h, 'loads');
      $('#pt-q').addEventListener('input', function (e) { state.q = e.target.value; paint(); });
      $$('.pt-filter button').forEach(function (b) { b.addEventListener('click', function () { state.filter = b.getAttribute('data-f'); paint(); }); });
      paint();
    }).catch(function () { if (my === turn) loadFail(); });
    function paint() {
      var q = trim(state.q).toLowerCase();
      var list = state.loads.filter(function (l) {
        if (state.filter !== 'all' && l.status !== state.filter) return false;
        if (!q) return true;
        return [l.id, statusLabel(l.status), l.po, l.commodity, l.equipment, city(l.origin), city(l.dest)].join(' ').toLowerCase().indexOf(q) >= 0;
      });
      $$('.pt-filter button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === state.filter ? 'true' : 'false'); });
      $('#pt-count').textContent = list.length + (list.length === 1 ? ' load' : ' loads') + (state.filter !== 'all' ? ' with status ' + statusLabel(state.filter) : '');
      $('#pt-list').innerHTML = list.length ? list.map(function (l) {
        return '<li><a class="pt-load" href="#/load/' + encodeURIComponent(key(l)) + '"><span class="pt-lid">' + esc(l.id) + '</span>' + (l.facts ? window.EFGLoad.chip(l) : chip(l.status)) +
          '<span class="pt-route">' + esc(city(l.origin)) + ' <i>to</i> ' + esc(city(l.dest)) + '</span>' +
          '<span class="pt-meta">' + esc(l.equipment) + (l.weightLb ? ' &middot; ' + fnum(l.weightLb) + ' lb' : '') + (l.pickup.date ? ' &middot; Pickup ' + esc(fdate(l.pickup.date)) : '') + '</span>' +
          (l.facts ? window.EFGLoad.card(l) : liveLines(l).map(function (t) { return '<span class="pt-meta pt-live">' + esc(t) + '</span>'; }).join('')) + '</a></li>';
      }).join('') : '<li class="pt-empty">No loads match. Clear the search or pick All.</li>';
    }
  }

  function timeline(l) {
    // the load's status is the current stage, and every stage before it is done. A quote, or a word we do not know, lights none
    if (l.status === 'cancelled') return '<p class="pt-none">This load was cancelled.</p>';
    var last = -1, lost = /^is:/.test(l.status);
    STAGES.forEach(function (s, i) { if (s.key === l.status) last = i; });
    return '<ol class="pt-steps">' + STAGES.map(function (s, i) {
      var st = i < last || (i === last && l.status === 'delivered') ? 'done' : i === last ? 'now' : 'later';
      var detail = '';
      if (s.key === 'open' && l.status === 'quote') detail = '<span class="pt-det">Starts when you say yes to the quote.</span>';
      return '<li data-state="' + st + '"><span class="pt-hex" aria-hidden="true"></span><span class="pt-sn"><b>' + esc(s.label) + '</b><span class="pt-sr"> (' + (st === 'done' ? 'done' : st === 'now' ? 'current stage' : lost ? 'not known' : 'not yet') + ')</span></span>' +
        '<span class="pt-when">' + (st === 'done' ? 'Done' : st === 'now' ? 'Now' : lost ? 'Not known' : 'Not yet') + '</span>' + detail + '</li>';
    }).join('') + '</ol>';
  }
  function docRows(docs, load) {
    if (!docs.length) return '<p class="pt-none">No paperwork yet. It shows here as the load moves.</p>';
    return '<ul class="pt-docs">' + docs.map(function (d) {
      return '<li><span class="pt-dn"><b>' + esc(d.name) + '</b> ' + '<span class="pt-dd">' + (load ? '' : esc(d.loadId) + ' &middot; ') + esc(d.file) + (d.date ? (d.file ? ' &middot; ' : '') + esc(fdate(d.date)) : '') + '</span><span class="err pt-derr" role="alert" hidden>That did not open. Try again, or ' + esc(callUs()) + '</span></span>' +
        '<button class="btn line pt-dl" type="button" data-doc="' + esc(d.id) + '">Download<span class="pt-sr"> ' + esc(d.name) + ' for ' + esc(d.loadId) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function bindDocs(scope, docs, loadFor) {
    $$('.pt-dl', scope).forEach(function (b) {
      b.addEventListener('click', function () { var d = docs.filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0]; if (d) downloadDoc(d, loadFor(d), b); });
    });
  }

  function foot(l) { return '<div class="pt-foot"><a class="btn" href="' + mailAbout(l) + '">Message us about this load</a><p class="fine">Or call or text <span class="nb"><a href="tel:' + esc(SITE.tel) + '">' + esc(SITE.phone) + '</a></span>.</p></div>'; }
  /* Paperwork never holds up a page: the page is drawn first, and the papers go into their place when they come. */
  function whenPapers(papers, load, put) {
    var my = turn;
    papers.then(function (docs) { if (my !== turn) return; put(docs.length ? docRows(docs, load) : ''); bindDocs(view, docs, function () { return load; }); });
  }
  /* The full page: every milestone with its time and source, what is confirmed, requests, map, paperwork and history (load-page.js draws it). */
  function loadPage(l, papers, message) {
    var my = turn;
    Data.getFull(l).then(function (full) {
      if (my !== turn) return;
      var one = {}, k; for (k in l) one[k] = l[k];
      if (full) { one.facts = full; one.history = full.history || []; one.asks = full.asks || []; }
      mount(window.EFGLoad.page(one, { docs: '<p class="pt-none" id="pt-papers">Looking for paperwork.</p>', foot: foot(one) }), 'load');
      whenPapers(papers, one, function (rows) { $('#pt-papers').outerHTML = rows || '<p class="pt-none">No paperwork yet.</p>'; });
      window.EFGLoad.bind(view, one, { map: PORTAL_CONFIG.map, ask: function (words) { return Data.ask(one, words); }, again: function (t) { if (my !== turn) return; Data.fresh(); turn++; viewLoad(key(l), t); } });
      if (message) window.EFGLoad.tell(view, message);
    }).catch(function () { if (my === turn) loadFail(); });
  }

  function viewLoad(id, message) {
    var my = turn;
    Data.getLoad(id).then(function (l) {
      if (my !== turn) return;
      if (l && l.facts) { loadPage(l, Data.getDocuments(l), message || ''); return; }
      if (!l) { mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We cannot find that load</h2><p class="pt-lede">It may be a typo in the address.</p><a class="btn" href="#/loads">Back to your loads</a></div>', 'load'); return; }
      var h = '<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">All loads</a>' +
        '<div class="pt-lh"><div><div class="label">Load <span class="pt-lid">' + esc(l.id) + '</span></div><h2 data-focus tabindex="-1">' + esc(city(l.origin)) + ' <i>to</i> ' + esc(city(l.dest)) + '</h2></div>' + chip(l.status) + '</div>' +
        '<div class="pt-cols"><section aria-labelledby="pt-h-spec"><h3 id="pt-h-spec">Load details</h3><div class="pt-spec">' +
        row('EQUIP', esc(l.equipment)) + row('FROM', esc(city(l.origin))) + row('TO', esc(city(l.dest))) + row('PICKUP', esc(window_(l.pickup))) + row('DELIVERY', l.delivery && l.delivery.date ? esc(window_(l.delivery)) : '') +
        row('PO', esc(l.po)) + row('FREIGHT', l.commodity ? esc(l.commodity) + ', ' + l.pieces + (l.pieces === 1 ? ' piece' : ' pieces') : '') + row('WEIGHT', l.weightLb ? fnum(l.weightLb) + ' lb' : '') + row('SIZE', esc(l.dims)) +
        row('RATE', 'Rate in writing from EFG') + '</div></section>' +
        '<section aria-labelledby="pt-h-where"><h3 id="pt-h-where">' + (l.last ? 'Live tracking' : 'Where your load is') + '</h3>' +
        liveLines(l).map(function (t) { return '<p class="pt-meta pt-live">' + esc(t) + '</p>'; }).join('') + timeline(l) + '</section></div>' +
        foot(l) + '</div>';
      mount(h, 'load');
      whenPapers(Data.getDocuments(l), l, function (rows) { if (rows) $('.pt-foot', view).insertAdjacentHTML('beforebegin', '<section class="pt-sec" aria-labelledby="pt-h-docs"><h3 id="pt-h-docs">Paperwork for this load</h3>' + rows + '</section>'); });
    }).catch(function () { if (my === turn) loadFail(); });
  }

  /* ---- the quote form. It mirrors the site's own message form (src/site.js): same field names, same checks, and the same Web3Forms post (only the filled fields, plus a subject).
   * It posts to the form service named on the form (data-endpoint, from form-service.json),
   * and with no service it opens the visitor's email app, exactly like the site form's mailto mode. Hidden fields: source = "portal quote request", portal_email = the signed-in email. */
  var Q_FIELDS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['pickup_city', 'Pickup'], ['pickup_zip', 'Pickup zip'], ['pickup_date', 'Ready to load'],
    ['delivery_city', 'Delivery'], ['delivery_zip', 'Delivery zip'], ['commodity', 'What is it'], ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'],
    ['weight_lb', 'Weight (lb)'], ['trailer', 'Trailer'], ['tarps', 'Tarps'], ['urgent', 'Urgent'], ['portal_email', 'Signed in as'], ['source', 'Source']];
  var STATE_AB = /[\s,](A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[DLNA]|K[SY]|LA|M[EDAINSOT]|N[EVHJMYCD]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[TA]|W[AVIY]|AB|BC|MB|N[BLSTU]|ON|PE|QC|SK|YT)$/i;
  var STATE_NAME = /[\s,](alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming|district of columbia|ontario|quebec|manitoba|saskatchewan|alberta|british columbia|new brunswick|nova scotia|newfoundland|canada|mexico)$/i;
  function hasState(t) {      // a zip, a state or province at the end, or anything after a comma
    t = trim(t.replace(/\./g, '').replace(/[()]/g, ' ').replace(/\s+/g, ' '));
    return /\d{5}/.test(t) || /,\s*[a-z]{2}/i.test(t) || STATE_AB.test(t) || STATE_NAME.test(t);
  }
  /* "My truck didn't show" is this same request with two marks on it (tools/URGENT-MARKS.md): the start of the subject and the field urgent. Same form, same address, same check of who asks. */
  function rushLook(card, f, done) {
    $('.label', card).textContent = 'Canceled truck'; $('h2', card).textContent = 'My truck didn\u2019t show';
    $('.pt-lede', card).textContent = 'Your name and a phone or email are enough. Add what you know about the load. This is a request, not a booking: keep your other calls going until someone gives you a yes in writing.';
    ['pickup_city', 'delivery_city'].forEach(function (n) { var r = $('[data-f="' + n + '"] .req', f); if (r) r.remove(); f.elements[n].required = false; });
    var u = document.createElement('input'); u.type = 'hidden'; u.name = 'urgent'; u.value = 'Truck canceled'; f.appendChild(u);
    $('p.pt-d-real', done).textContent = 'It is marked as a canceled truck. A person reads it, then calls or writes to tell you whether we can cover it. No truck is booked yet, so keep your other calls going.';
    $('.again', done).textContent = 'Send another load';
    if (window.EFGDays) window.EFGDays(f.elements.pickup_date);
  }
  // numbers from a tool go into the boxes, and it says so. What is changed after that is kept while the person looks at another screen.
  function fillCarried(card, f) {
    var c = state.carry; if (!c) return;
    Object.keys(c.fields).forEach(function (n) { var el = f.elements[n]; if (!el) return; el.value = c.fields[n]; if (el.tagName === 'SELECT' && el.value !== c.fields[n]) el.value = ''; });
    var box = document.createElement('div'); box.className = 'pt-carried';
    box.innerHTML = '<p><b>Filled in from Tools: ' + esc(c.tool.name) + '.</b> Check it, add what is missing, then press Send. Nothing has been sent yet.</p><a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a><button class="pt-linkbtn" type="button">Start with an empty form</button>';
    f.parentNode.insertBefore(box, f);
    $('button', box).addEventListener('click', function () { state.carry = null; viewQuote(); });
    f.addEventListener('input', function (e) { if (state.carry === c && e.target.name && e.target.name !== 'botcheck') c.fields[e.target.name] = e.target.value; });
  }
  function viewQuote(rush) {
    mount(tpl('tpl-quote'), 'quote');
    var card = $('.pt-card', view), f = $('#pt-qf'), done = $('.pt-done', view), fail = $('.fail', f), btn = $('button[type=submit]', f), label = btn.textContent;
    f.elements.portal_email.value = state.session ? state.session.email : '';
    if (state.session) { f.elements.email.value = state.session.email; var co = state.session.account; if (co && !/^\S+[.@]\S+$/.test(co)) f.elements.company.value = co; }
    var now = new Date(), today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    f.elements.pickup_date.min = today;
    if (rush) rushLook(card, f, done); else fillCarried(card, f);
    function val(n) { var el = f.elements[n]; return el ? trim(el.value) : ''; }
    function mark(n, msg) {
      var w = $('[data-f="' + n + '"]', f), el = f.elements[n], e = w && $('.err', w); if (!w) return;
      w.classList.toggle('bad', !!msg); if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
      if (e) { e.textContent = msg || ''; e.hidden = !msg; }
    }
    function check() {
      var first = '', phone = val('phone'), email = val('email');
      (rush ? ['name'] : ['name', 'pickup_city', 'delivery_city']).forEach(function (n) {
        var bad = !val(n); mark(n, bad ? { name: 'Add your name.', pickup_city: 'Add the pickup city and state.', delivery_city: 'Add the delivery city and state.' }[n] : ''); if (bad && !first) first = n;
      });
      ['pickup', 'delivery'].forEach(function (n) {
        var c = val(n + '_city'); if (rush || !c || val(n + '_zip') || hasState(c)) return;
        mark(n + '_city', 'Add the state too, like Grand Rapids, MI.'); if (!first || first === 'name' || (n === 'pickup' && first === 'delivery_city')) first = n + '_city';
      });
      var d = val('pickup_date'), de = d && d < today ? 'Pick today or a later date.' : '';
      mark('pickup_date', de); if (de && (!first || first === 'name')) first = 'pickup_date';
      var pe = phone && phone.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : '';
      var ee = email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? 'Check that email. It should look like name@company.com.' : '';
      mark('phone', pe); mark('email', ee);
      var neither = !phone && !email, pair = $('.pair', f); if (pair) pair.classList.toggle('bad', neither);
      if (neither) { ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); }); if (!first) first = 'phone'; }
      if (!first && pe) first = 'phone'; if (!first && ee) first = 'email';
      return first;
    }
    function compose() {
      var L = []; Q_FIELDS.forEach(function (p) { var x = val(p[0]); if (x) L.push(p[1] + ': ' + x); });
      var m = val('description'); return L.join('\n') + (m ? '\n\nNotes:\n' + m : '');
    }
    function finish(mode) {
      $('#pt-sum').textContent = compose(); if (!rush) state.carry = null;
      done.setAttribute('data-dm', mode); f.hidden = true; $('.label', card).hidden = true; $('.pt-lede', card).hidden = true; $('h2', card).hidden = true; done.hidden = false;
      var h = $('h2:not([hidden])', done); done.focus({ preventScroll: true }); try { done.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) { /* old browser */ } say(h ? h.textContent : 'Done');
    }
    function busy(on) { btn.disabled = on; btn.textContent = on ? 'Sending…' : label; if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); fail.hidden = true;
      var bad = check(); if (bad) { f.elements[bad].focus(); return; }
      if (val('botcheck')) { finish('real'); return; }       // a robot filled the hidden field: look like it worked, send nothing
      var subject = (rush ? 'URGENT truck canceled, Website RFQ: ' : 'Portal quote request: ') + val('name') + (val('company') ? ' at ' + val('company') : '');
      var endpoint = f.getAttribute('data-endpoint'), w3f = f.getAttribute('data-service') === 'web3forms';
      if (endpoint) {
        busy(true);
        var fd;
        if (w3f) {                                           // the site form's exact method: only what was typed goes out, with Web3Forms' own subject field; the trap field stays home
          fd = new FormData(); var seen = {};
          [].forEach.call(f.elements, function (el) { var n = el.name; if (!n || n === 'botcheck' || el.type === 'submit' || seen[n]) return; seen[n] = 1; var v = val(n); if (v) fd.append(n, v); });
          fd.append('subject', subject);
        } else { fd = new FormData(f); fd.append('_subject', subject); }
        var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : 0;
        fetch(endpoint, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined })
          .then(function (r) { clearTimeout(timer); if (!w3f) return r.ok; return r.json().then(function (j) { return r.ok && !!j && j.success === true; }, function () { return false; }); })
          .then(function (good) { if (good) { busy(false); finish('real'); } else { busy(false); fail.hidden = false; fail.focus(); } })
          .catch(function () { clearTimeout(timer); busy(false); fail.hidden = false; fail.focus(); });
      } else {                                               // no form service: the visitor's email app, like the site form's mailto mode
        var a = document.createElement('a');
        a.href = 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(compose()).replace(/%0A/g, '%0D%0A');
        a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a); finish('mail');
      }
    });
    f.addEventListener('input', function (e) {
      var w = e.target.closest ? e.target.closest('[data-f]') : null; if (w && w.classList.contains('bad')) mark(w.getAttribute('data-f'), '');
      if (/_zip$/.test(e.target.name)) mark(e.target.name.replace('_zip', '_city'), '');
      if (e.target.name === 'phone' || e.target.name === 'email') { var p = $('.pair', f); if (p) p.classList.remove('bad'); }
    });
    $('.again', done).addEventListener('click', function () { viewQuote(rush); });
  }

  function viewContact() {
    mount(tpl('tpl-contact'), 'contact');
    var sel = $('#pt-about'), go = $('#pt-about-go'), box = $('.pt-msg', view); box.hidden = true;      // the load picker shows only when there is a load to pick
    Data.getLoads().then(function (loads) {
      if (!loads.length) return; box.hidden = false;
      sel.innerHTML = loads.map(function (l) { return '<option value="' + esc(key(l)) + '">' + esc(l.id + ', ' + city(l.origin) + ' to ' + city(l.dest)) + '</option>'; }).join('');
      function set() { var l = loads.filter(function (x) { return key(x) === sel.value; })[0]; if (l) go.setAttribute('href', mailAbout(l)); }
      sel.addEventListener('change', set); set();
    }).catch(function () { /* the phone and email above still work */ });
  }

  function viewPassword() {
    view.innerHTML = '<div class="pt-card"><h2>' + (state.session.hasPw ? 'Change your password' : 'Set a password') + '</h2><p class="pt-lede">Sign in with ' + esc(state.session.email) + ' and this password from now on.</p>' +
      '<form class="msgf" id="pt-chg" novalidate><input type="email" autocomplete="username" value="' + esc(state.session.email) + '" hidden readonly><div class="fld"><label for="pt-chg-pw">New password (8 or more characters)</label>' +
      '<div class="pt-pwbox"><input id="pt-chg-pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required><button class="pt-show" type="button" data-for="pt-chg-pw" aria-pressed="false">Show</button></div></div>' +
      '<p class="err" id="pt-chg-e" role="alert" hidden></p><p class="fine" id="pt-chg-ok" role="status" hidden></p><div class="fact"><button class="btn send" type="submit">Save password</button></div></form></div>';
    var f = $('#pt-chg'), i = $('#pt-chg-pw'), e1 = $('#pt-chg-e'), ok = $('#pt-chg-ok');
    $('.pt-show', f).addEventListener('click', function () { flip(this); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e1.hidden = true; ok.hidden = true;
      if (i.value.length < 8) { e1.textContent = 'Use 8 or more characters.'; e1.hidden = false; i.focus(); return; }
      var b = $('button[type=submit]', f); b.disabled = true;
      Auth.setPw(i.value).then(function () { b.disabled = false; i.value = ''; state.session.hasPw = true; $('#pt-setpw').hidden = true; ok.textContent = 'Saved. Use it next time you sign in.'; ok.hidden = false; })
        .catch(function (er) { b.disabled = false; e1.textContent = er && er.code === 'same_password' ? 'That is your current password. Pick a different one.' : pwDown(er); e1.hidden = false; });
    });
  }

  /* ------------------------------------------------------------------ routing and sign-in */
  function route() {
    turn++;
    if (!state.session) return;
    var parts = location.hash.replace(/^#\/?/, '').split('/'), v = parts[0] || 'loads';
    var cur = v === 'load' ? 'loads' : v;
    var pages = ['loads', 'quote', 'tools', 'contact', 'password'];
    if (pages.indexOf(cur) < 0) { cur = 'loads'; v = 'loads'; }
    $$('a', nav).forEach(function (a) { if (a.getAttribute('data-v') === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (tools && v !== 'tools') tools.hide();
    if (v === 'load' && parts[1]) { var id = ''; try { id = decodeURIComponent(parts[1]); } catch (e) { /* a broken address: no such load */ } viewLoad(id); } else if (v === 'quote') viewQuote(parts[1] === 'rush'); else if (v === 'tools' && tools) tools.route(location.hash); else if (v === 'contact') viewContact(); else if (v === 'password') viewPassword(); else viewLoads();
  }
  var recovering = false;      // the customer came in by a reset link: the new-password form stays up until it is saved
  function showDash(sess) {
    if (recovering) return;
    forget(); state.session = sess; sign.hidden = true; dash.hidden = false;
    $('#pt-acct').textContent = sess.account || ''; $('#pt-user').textContent = sess.email;
    var many = sess.companies && sess.companies.length > 1, pick = $('#pt-co');
    state.co = many ? sess.companies[0].id : ''; $('#pt-co-box').hidden = !many; $('#pt-acct').hidden = many;
    pick.innerHTML = many ? sess.companies.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('') : '';
    if (many && !pick.onchange) pick.onchange = function () {      // the other company: nothing of the first one stays
      var id = pick.value; forget(); state.co = id; if (tools) window.EFGTools.owner(state.session.uid, id); state.session.companies.forEach(function (c) { if (c.id === id) state.session.account = c.name; });
      if (/^#\/load\//.test(location.hash)) location.hash = '#/loads'; else route();
    };
    if (tools) window.EFGTools.owner(sess.uid, state.co);      // what is typed in a tool belongs to one person and one company
    $('#pt-setpw').hidden = sess.hasPw !== false || pwLater();
    if (!/^#\/./.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search + '#/loads'); } catch (e) { location.hash = '#/loads'; } }
    route();
  }
  function showSign() {
    var out = state.session; turn++; forget(); if (tools && out) window.EFGTools.wipe(); state.session = null; dash.hidden = true; sign.hidden = false; $('#pt-acct').textContent = ''; $('#pt-user').textContent = ''; $('#pt-co').innerHTML = '';
    if (Auth.signInPw) { $('#pt-pw-form').hidden = false; $('#pt-signin-form').hidden = true; } else { $('#pt-signin-form').hidden = false; }
    $('#pt-sent').hidden = true; $('#pt-tabs').hidden = !Auth.signInPw; $('#pt-lede').hidden = !Auth.signInPw;
  }
  function pwLater() { try { return sessionStorage.getItem('pt-pw-later') === '1'; } catch (e) { return false; } }
  function emailError(v) { return !v ? 'Add your email.' : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Check that email. It should look like name@company.com.'); }

  var sf = $('#pt-signin-form'), semail = $('#pt-email'), serr = $('#pt-email-e');

  /* Email and password sign-in (primary). The emailed link below stays as the backup. */
  var pwf = $('#pt-pw-form'), pwe = $('#pt-pw-email'), pwp = $('#pt-pw'), pwerr = $('#pt-pw-e'), pwok = $('#pt-pw-ok'), pwgo = $('#pt-pw-go'), creating = false;
  var npf = $('#pt-newpw-form'), npw = $('#pt-newpw'), nperr = $('#pt-newpw-e');
  function pwMsg(t, good) { pwerr.hidden = !!good || !t; pwok.hidden = !good || !t; (good ? pwok : pwerr).textContent = t || ''; }
  function pwDown(er) {      // says what went wrong, and never "wrong password" for a fault on our side
    var c = (er && er.code) || '', m = (er && er.message) || '';
    if (/rate_limit/.test(c) || /rate limit|too many|security purposes/i.test(m)) return 'Too many tries right now. Wait a while and try again, or ' + callUs();
    if (c === 'weak_password' || /password.*(weak|should|least)/i.test(m)) return 'That password is too easy to guess. Pick a longer one with letters and numbers.';
    if (c === 'email_address_invalid' || /email.*invalid|validate email/i.test(m)) return 'Check that email. It should look like name@company.com.';
    if (er && er.status >= 400 && er.status < 500) return 'That did not work. Try again, or ' + callUs();
    return 'Sign-in is not working right now. Check your connection and try again, or ' + callUs();
  }
  function setCreating(on) {
    creating = on; pwgo.textContent = on ? 'Create my account' : 'Sign in';
    $('#pt-tab-in').setAttribute('aria-pressed', on ? 'false' : 'true'); $('#pt-tab-new').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('#pt-lede').textContent = on ? 'Enter your work email and pick a password. We email you a code to confirm it is you.' : 'Use your email and password.';
    $('#pt-pw-l').textContent = on ? 'Pick a password (8 or more characters)' : 'Password'; $('#pt-pw-more').hidden = on;
    pwp.setAttribute('autocomplete', on ? 'new-password' : 'current-password'); pwMsg('');
  }
  var codeType = 'email';      // what the emailed code is for: 'email' (new account or sign-in) or 'recovery' (forgot password)
  function askCode(email, type, isNew) {
    codeType = type; pwf.hidden = true; sf.hidden = true; $('#pt-tabs').hidden = true; $('#pt-lede').hidden = true;
    $('#pt-sent-to').textContent = email; $('#pt-code').value = ''; $('#pt-code-e').hidden = true; $('#pt-sent-had').hidden = !isNew;
    $('#pt-code-go').textContent = type === 'recovery' ? 'Continue' : isNew ? 'Confirm and sign in' : 'Sign in';
    var s = $('#pt-sent'); s.hidden = false; $('#pt-code').focus();
  }
  function askNewPw() { recovering = true; sign.hidden = false; dash.hidden = true; pwf.hidden = true; sf.hidden = true; $('#pt-tabs').hidden = true; $('#pt-lede').hidden = true; $('#pt-sent').hidden = true; npf.hidden = false; npw.focus(); }
  $$('.pt-show').forEach(function (b) { b.addEventListener('click', function () { flip(b); }); });
  function flip(b) { var i = document.getElementById(b.getAttribute('data-for')), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); i.focus(); }
  if (Auth.signInPw) {
    $('#pt-tab-in').addEventListener('click', function () { setCreating(false); sf.hidden = true; pwf.hidden = false; });
    $('#pt-tab-new').addEventListener('click', function () { setCreating(true); sf.hidden = true; pwf.hidden = false; });
    pwf.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = trim(pwe.value), msg = emailError(v), p = pwp.value;
      if (msg) { pwMsg(msg); pwe.focus(); return; }
      if (!p) { pwMsg('Enter your password.'); pwp.focus(); return; }
      if (creating && p.length < 8) { pwMsg('Use 8 or more characters for the password.'); pwp.focus(); return; }
      pwgo.disabled = true; pwMsg('');
      if (creating) {
        Auth.signUpPw(v, p).then(function (r) {
          pwgo.disabled = false;
          if (r.confirm) { setCreating(false); pwp.value = ''; askCode(v, 'email', true); }
          else Auth.session().then(function (s) { if (s) showDash(s); });
        }).catch(function (er) { pwgo.disabled = false; if (/already|registered/i.test((er && er.message) || '')) { setCreating(false); pwp.value = ''; askCode(v, 'email', true); } else pwMsg(pwDown(er));      // the same screen as for a new address: it never says who has an account
         });
      } else {
        Auth.signInPw(v, p).then(function () { return Auth.session(); }).then(function (s) { pwgo.disabled = false; if (s) showDash(s); else pwMsg('That email or password did not match.'); })
          .catch(function (er) { pwgo.disabled = false; pwMsg(/confirm/i.test((er && er.message) || '') ? 'Confirm your email first. Open the link we sent you, then sign in.' : (er && er.code) === 'invalid_credentials' || /invalid login credentials/i.test((er && er.message) || '') ? 'That email or password did not match. Try again, or tap Forgot your password.' : pwDown(er)); });
      }
    });
    $('#pt-pw-forgot').addEventListener('click', function () {
      var v = trim(pwe.value), msg = emailError(v);
      if (msg) { pwMsg('Enter your email above, then tap Forgot your password.'); pwe.focus(); return; }
      Auth.resetPw(v).then(function () { askCode(v, 'recovery', false); }).catch(function (er) { pwMsg(pwDown(er)); });
    });
    $('#pt-pw-link').addEventListener('click', function () { pwf.hidden = true; sf.hidden = false; $('#pt-lede').textContent = 'We email you a link and a code. No password needed.'; semail.value = pwe.value; semail.focus(); });
    [pwe, pwp].forEach(function (i) { i.addEventListener('input', function () { pwMsg(''); }); });
    $('#pt-link-back').addEventListener('click', function () { sf.hidden = true; pwf.hidden = false; setCreating(false); });
    Auth.onRecovery(askNewPw);
    npf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (npw.value.length < 8) { nperr.textContent = 'Use 8 or more characters.'; nperr.hidden = false; return; }
      Auth.setPw(npw.value).then(function () { recovering = false; return Auth.session(); }).then(function (s) { npf.hidden = true; if (s) showDash(s); else showSign(); })
        .catch(function (er) { nperr.textContent = er && er.code === 'weak_password' ? pwDown(er) : er && er.code === 'same_password' ? 'That is your old password. Pick a different one.' : 'That did not save. Try the reset link again, or ' + callUs(); nperr.hidden = false; });
    });
    $('#pt-setpw-no').addEventListener('click', function () { try { sessionStorage.setItem('pt-pw-later', '1'); } catch (e) { /* it shows again next time */ } $('#pt-setpw').hidden = true; });
  } else { pwf.hidden = true; sf.hidden = false; $('#pt-tabs').hidden = true; $('#pt-link-back').parentNode.hidden = true; $('#pt-code-form').hidden = true; }
  sf.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = trim(semail.value), msg = emailError(v);
    serr.textContent = msg; serr.hidden = !msg; semail.parentNode.classList.toggle('bad', !!msg);
    if (msg) { semail.setAttribute('aria-invalid', 'true'); semail.focus(); return; }
    semail.removeAttribute('aria-invalid');
    var b = $('button[type=submit]', sf); b.disabled = true;
    Auth.signIn(v).then(function (r) {
      b.disabled = false; askCode(v, 'email', false);
    }).catch(function () { b.disabled = false; serr.textContent = 'That did not send. Try again, or call us.'; serr.hidden = false; });
  });
  semail.addEventListener('input', function () { serr.hidden = true; semail.removeAttribute('aria-invalid'); semail.parentNode.classList.remove('bad'); });
  var cf = $('#pt-code-form'), ccode = $('#pt-code'), cerr = $('#pt-code-e'), lastEmail = '';
  cf.addEventListener('submit', function (e) {
    e.preventDefault();
    var c = trim(ccode.value).replace(/\s+/g, ''), email = trim($('#pt-sent-to').textContent);
    if (!/^\d{6,10}$/.test(c)) { cerr.textContent = 'The code is numbers only. Check your email.'; cerr.hidden = false; ccode.focus(); return; }
    var b = $('button[type=submit]', cf); b.disabled = true;
    if (codeType === 'recovery') recovering = true;      // before the call: the sign-in that follows must not open the loads
    Auth.verifyCode(email, c, codeType).then(function () { return Auth.session(); }).then(function (s) { b.disabled = false; if (codeType === 'recovery') askNewPw(); else if (s) showDash(s); else { cerr.textContent = 'That code did not work. Check it, or ask for a new one.'; cerr.hidden = false; } })
      .catch(function () { b.disabled = false; if (codeType === 'recovery') recovering = false; cerr.textContent = 'That code did not work. Check it, or ask for a new one.'; cerr.hidden = false; });
  });
  ccode.addEventListener('input', function () { cerr.hidden = true; });
  $('#pt-sent-back').addEventListener('click', function () { showSign(); if (Auth.signInPw) { setCreating(false); pwe.focus(); } else semail.focus(); });
  $('#pt-out').addEventListener('click', function () { Auth.signOut().catch(function () { /* signed out here all the same */ }).then(function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } showSign(); say('You are signed out.'); }); });
  window.addEventListener('hashchange', route);
  /* Another tab signed out, the session ran out, or someone else signed in: this tab lets go of what it shows. */
  function whoNow(uid) {
    if (!state.session || recovering || uid === state.session.uid) return;
    if (!uid) { showSign(); say('You are signed out.'); return; }
    showSign(); Auth.session().then(function (s) { if (s) showDash(s); }).catch(function () { /* the sign-in form is up */ });
  }
  if (Auth.onChange) {
    Auth.onChange(whoNow);
    var look = function () { if (state.session && !document.hidden) Auth.userId().then(whoNow, function () { /* the next look asks again */ }); };
    document.addEventListener('visibilitychange', look); window.addEventListener('pageshow', function (e) { if (e.persisted) look(); });
  }

  /* An emailed link opens this page as #/enter/<email or recovery>/<token>. The token is spent only when the button is pressed:
   * company mail scanners open every link in an email, and a link that signs in by itself would be used up before the customer sees it. */
  var enter = Auth.verifyLink && /^#\/enter\/(email|recovery)\/([\w-]{16,})$/.exec(location.hash);
  if (enter) {
    recovering = true; sign.hidden = false; dash.hidden = true; pwf.hidden = true; sf.hidden = true; $('#pt-tabs').hidden = true; $('#pt-lede').hidden = true; $('#pt-enter').hidden = false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* the token works once anyway */ }
    var rec = enter[1] === 'recovery', eb = $('#pt-enter-go'), ee = $('#pt-enter-e');
    if (rec) { $('#pt-enter-h').textContent = 'Choose a new password'; $('#pt-enter-t').textContent = 'Press the button, then pick your new password.'; eb.textContent = 'Continue'; }
    eb.addEventListener('click', function () {
      eb.disabled = true; ee.hidden = true;
      Auth.verifyLink(enter[2], enter[1]).then(function () { $('#pt-enter').hidden = true; if (rec) { askNewPw(); return; } recovering = false; return Auth.session().then(function (s) { if (s) showDash(s); else showSign(); }); })
        .catch(function (er) { eb.disabled = false; ee.textContent = er && er.status >= 400 && er.status < 500 ? 'This link was already used or has expired. Go to sign in and ask for a new one.' : 'That did not go through. Check your connection and try again.'; ee.hidden = false; });
    });
    $('#pt-enter-back').addEventListener('click', function () { recovering = false; $('#pt-enter').hidden = true; Auth.session().then(function (s) { if (s) showDash(s); else showSign(); }, showSign); });
  }

  Auth.session().then(function (s) { if (s) showDash(s); else if (!recovering) showSign(); }).catch(function () { if (!recovering) showSign(); });
  window.EFGPortal = { config: PORTAL_CONFIG, Auth: Auth, Data: Data };      // handles for the test and for the console; nothing secret is on them
})();
