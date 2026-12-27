/* EFG customer portal. Plain JavaScript, no libraries of its own.
 *
 * WHAT THIS IS
 *   What stands behind EFG Portal: who is signed in, where the loads come from, one load, the quote request and the account. Every load comes from our own list and our office after sign-in; there is no made-up load in this file.
 *   The bar, the menu, Home and the list of loads are drawn by portal-app.js, and one load by load-page.js. The sample (portal-sample.html, portal-sample.js) uses the same two files and cannot reach anything.
 *
 * SEAMS
 *   PORTAL_CONFIG  the addresses.   Auth  who is signed in.   Data  getList(), getLoads(), getLoad(id), getQuotes(q), getRequests(), askQuotes(q), getFull(load), ask(load, words), getDocuments(load), openDocument(doc).
 *
 * SECURITY, said plainly
 *   This page is static. Anything in this file or in the page can be read by anyone who opens it, so a static page can NEVER be the security boundary.
 *   Real customer data only ever arrives from a backend that checks who is asking: Supabase Auth plus row-level security, and the office's own function (see Data below).
 *
 * WORDING
 *   The page follows the site's word rules (no rates, no invented proof). It may say "live tracking" (Luke, Dec 22 2026). It never says the updates are automatic. The only prices shown are the rates Luke typed on a quote he sent (quote-page.js).
 */
(function () {
  'use strict';
  var root = document.getElementById('pt-dash');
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
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fdate(d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : ''; }
  function ftime(t) { var m = /(\d\d):(\d\d)/.exec(t || ''); if (!m) return ''; var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function key(l) { return l.uid || l.id; }      // the load's own id where there is one: two loads can share a number
  function city(p) { return p.city + (p.state ? ', ' + p.state : ''); }
  function callUs() { return 'contact us at ' + SITE.phone + '.'; }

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
  var STAGES = window.EFGLoad.stages, stage = window.EFGLoad.stage;      // the six stages, and what each older word means (load-page.js)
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
        .then(function (r) { clearTimeout(timer); if (!r.ok) { var e = new Error('no answer'); e.said = r.status; throw e; } return r; });
    }
    function token_() { return auth.client().then(function (c) { return c.auth.getSession(); }).then(function (r) { return (r && r.data && r.data.session && r.data.session.access_token) || ''; }); }
    function mineOnly(rows) { return several() ? rows.filter(function (r) { return !r.company_id || r.company_id === state.co; }) : rows; }
    function ask(token) {
      var timer = 0;
      return send(token, null, 4000).then(function (r) { return r.json(); })
        .then(function (j) { clearTimeout(timer); if (!j || !Array.isArray(j.loads)) throw new Error('no answer'); return j.loads.filter(function (x) { return x && (x.ref || x.number); }); });
    }
    var OFF = { answered: false, loads: [] };
    function live() {      // never fails: with no answer the page shows its own list, and it knows that nobody answered
      if (!PORTAL_CONFIG.feed || !window.fetch) return settle(OFF);
      return token_().then(function (token) {
        if (!token) return OFF;
        var co = several() ? state.co : '';
        if (kept.token !== token || kept.co !== co || Date.now() - kept.at > 60000) {
          var mine = kept = { token: token, co: co, at: Date.now(), got: null };
          mine.got = ask(token).then(function (loads) { return { answered: true, loads: loads }; }, function () { mine.at = 0; return OFF; });
        }
        return kept.got;
      }).catch(function () { return OFF; });
    }
    return {
      /* The list, and whether the office answered. Our own list that cannot be read is a fault; an office that does not answer is said on the page. */
      getList: function () {
        return Promise.all([auth.client().then(function (c) { return c.from('loads').select('*').order('pickup_date', { ascending: false }); }), live()])
          .then(function (a) { var r = a[0]; if (r.error) throw r.error; return { loads: merge(mineOnly(r.data).map(rowToLoad), a[1].loads), answered: a[1].answered }; });
      },
      getLoads: function () { return this.getList().then(function (r) { return r.loads; }); },
      /* The quotes that were shown to this company. Switched off in the office: {on: false}. more: {quote} one with all its versions, {find} words to look for, {before} the older ones. */
      getQuotes: function (more) { var q = { do: 'quotes' }, k; for (k in more || {}) if (more[k]) q[k] = more[k]; return this.askQuotes(q, 6000); },
      getRequests: function () { return this.askQuotes({ do: 'requests' }, 6000); },
      /* One question or answer about a quote, or a request. An answer that is not ok says why. */
      askQuotes: function (q, ms) {
        if (!PORTAL_CONFIG.feed || !window.fetch) return settle({ on: false, ok: false, why: 'off' });
        return token_().then(function (t) { if (!t) throw new Error('signed out'); return send(t, q, ms || 10000); }).then(function (r) { return r.json(); });
      },
      /* {load, answered}. The load is null when nobody knows it; with no answer from the office that is not proven. */
      getLoad: function (id) {
        return live().then(function (got) {
          var feed = got.loads; function out(l) { return { load: l || null, answered: got.answered }; }
          if (/^live:/.test(id)) return out(merge([], feed).filter(function (l) { return l.uid === id; })[0]);
          return auth.client().then(function (c) { return c.from('loads').select('*').eq(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? 'id' : 'ref', id).order('created_at', { ascending: false }).limit(1); })
            .then(function (r) {
              if (r.error) throw r.error;
              var own = mineOnly(r.data), mine = own[0] ? rowToLoad(own[0]) : null, all = merge(mine ? [mine] : [], feed);
              return out(all.filter(function (l) { return mine ? l.uid === mine.uid : l.id === id; })[0]);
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
      /* The places this company saved with us, for "Use a saved address" at a stop. Switched off, not known or no answer: none, and the form does not speak of it. */
      saved: function () {
        if (!PORTAL_CONFIG.feed || !window.fetch) return settle([]);
        return token_().then(function (t) { return t ? send(t, { do: 'requests' }, 6000).then(function (r) { return r.json(); }) : null; }).then(function (j) {
          return (j && j.on === true && Array.isArray(j.profile) ? j.profile : []).filter(function (p) { return p && p.kind === 'plant' && p.item && p.fields && p.fields.city; }).slice(0, 50)
            .map(function (p) { var o = { item: String(p.item) }; ['name', 'city', 'state', 'zip', 'hours', 'note', 'contact', 'phone'].forEach(function (k) { o[k] = typeof p.fields[k] === 'string' ? p.fields[k] : ''; }); o.name = o.name || o.city; return o; });
        }).catch(function () { return []; });
      },
      /* Every paper we show this company, in one answer: null when nobody answered. */
      getPapers: function () {
        if (!PORTAL_CONFIG.feed || !window.fetch) return settle(null);
        return token_().then(function (t) { return t ? send(t, { do: 'papers' }, 6000).then(function (r) { return r.json(); }) : null; }).then(function (j) { return j && Array.isArray(j.papers) ? j.papers : null; }, function () { return null; });
      },
      /* The papers we show for a load. None shown: an empty list. No answer: an empty list marked lost, and the page says so. silent: the office just did not answer for this load, so it is not asked again. */
      getDocuments: function (l, silent) {
        function lost() { var none = []; none.lost = true; return none; }
        if (!l || !PORTAL_CONFIG.feed || !window.fetch) return settle([]);
        if (silent) return settle(lost());
        return this.getPapers().then(function (all) { return all ? papersOf(l, all) : lost(); }).catch(lost);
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
  /* taken: where a photo was made, 'pickup' or 'delivery'. The office does not send it yet; without it the photo is a photo, and nothing is said about before and after. */
  function papersOf(l, all) {
    var n = [l.id, l.number, l.ref].map(ref_).filter(Boolean);
    var out = all.filter(function (p) { return p && p.paper && DOC_TYPES[p.kind] && (n.indexOf(ref_(p.ref)) >= 0 || n.indexOf(ref_(p.number)) >= 0); }).map(function (p) {
      var at = p.kind === 'securement_photo' && (p.taken === 'pickup' || p.taken === 'delivery') ? p.taken : '';
      return { id: p.paper, loadId: l.id, type: p.kind, name: DOC_TYPES[p.kind] + (at ? ', at the ' + at : ''), date: p.date || '', file: '', taken: at };
    }); return window.EFGPapers ? window.EFGPapers.numbered(out) : out;      // two of a kind: which one it is
  }
  function placeOf(t) { var m = String(t || '').split(','); return { city: trim(m[0] || ''), state: trim(m[1] || '') }; }
  function rowToLoad(r) {       // table row (loads) -> the shape the screens use
    // The table holds the current step only, not when each step happened, so no step times are shown (created_at is when the row was typed in).
    return { id: r.ref || r.id, uid: r.id, told: false,      // told: the office sent this load too, so it is not only our own list that speaks
      status: stage(r.status), equipment: r.trailer || '', commodity: '', pieces: '', weightLb: 0, dims: '', po: '', refs: [],
      origin: placeOf(r.origin), dest: placeOf(r.destination), pickup: { date: r.pickup_date || '', from: '', to: '' }, delivery: { date: '', from: '', to: '' }, events: {} };
  }
  /* ---- the latest details for each load. Where both lists have the same load number, the newer details win. */
  function ref_(v) { return trim(v).toUpperCase(); }
  function spot(p, was) { return p && p.city ? { city: p.city, state: p.state || '' } : was; }
  function fromLive(f, was) {
    // "planned" says only that the truck has not left the pickup. Our own list stands beside it when it says more than Open (Covered to Loaded). One that says open, delivered or cancelled gives way to it. No word from the office: our own list
    var said = stage(f.stage), vague = said === 'unpicked', status = was && (!f.stage || vague && /^(covered|dispatched|pickup|loaded)$/.test(was.status)) ? was.status : said;
    var o = {}, k; for (k in was) o[k] = was[k];
    o.number = f.number || ''; o.ref = f.ref || '';
    if (!was) o = { id: f.number || f.ref, number: f.number || '', ref: f.ref || '', uid: 'live:' + (f.ref || f.number), equipment: '', commodity: '', pieces: '', weightLb: 0, dims: '', po: '', refs: [], origin: { city: '', state: '' }, dest: { city: '', state: '' },
      pickup: { date: '', from: '', to: '' }, delivery: { date: '', from: '', to: '' }, events: {} };
    o.told = true; o.status = status; o.vague = vague; o.equipment = f.equipment || o.equipment; o.origin = spot(f.origin, o.origin); o.dest = spot(f.destination, o.dest);
    if (f.pickup_date) o.pickup = { date: f.pickup_date, from: '', to: '' };
    if (f.delivery_date) o.delivery = { date: f.delivery_date, from: '', to: '' };
    o.last = f.last && f.last.city && f.last.at ? f.last : null;      // a place with no time is never shown: it would read as current
    o.expectedAt = f.expected_at && !window.EFGLoad.after(f.expected_at, o.delivery) ? f.expected_at : '';      // a time after the delivery day says the load is late: EFG tells that, not this list
    o.refs = window.EFGLoad.refsOf(f.refs);      // the customer's PO and BOL number. An office that does not send them yet: none
    o.po = o.refs.filter(function (x) { return x.kind === 'po'; }).map(function (x) { return x.value; })[0] || '';
    if (f.facts && Array.isArray(f.facts.steps) && f.facts.as_of) { o.facts = window.EFGLoad.shown(f.facts); o.status = stage(f.facts.milestone); }      // the dated facts, once EFG has turned them on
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
  var Data = supabaseData(Auth);

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function downloadDoc(doc, load, b) {
    var mine = state.session, note = b.parentNode.querySelector('.pt-derr'); b.disabled = true; note.hidden = true;
    Data.openDocument(doc).then(function (f) { b.disabled = false; if (mine !== state.session) return; saveBlob(f.blob, papers ? papers.fileName(doc, load, f.name) : f.name); say(doc.name + ' downloaded.'); })
      .catch(function () { b.disabled = false; note.hidden = false; });
  }

  /* ------------------------------------------------------------------ views */
  var view = $('#pt-view'), dash = $('#pt-dash'), sign = $('#pt-signin');
  var state = { session: null, co: '' };
  function forget() { if (tools) tools.close(); state.carry = null; state.co = ''; app.forget(); if (quotes) quotes.forget(); if (Data.forget) Data.forget(); }      // nothing of the last person stays in the page

  /* The frame (portal-app.js) draws the bar, the menu, Home and Loads. Here is what it asks for, and the screens that are this page's own. */
  /* Papers and prints (papers-prints.js) gets the loads and the papers from here and asks nobody itself. */
  var hand = { view: view, papers: function (l) { return Data.getDocuments(l); }, open: function (d) { return Data.openDocument(d); },
    every: function () { return Promise.all([Data.getList(), Data.getPapers()]).then(function (a) { return a[1] ? a[0].loads.map(function (l) { return { load: l, docs: podFirst(papersOf(l, a[1])) }; }) : null; }); } };
  var papers = window.EFGPapers && window.EFGPapers.make(hand);
  /* Quotes (quote-page.js): the lists, one quote, the answers. Until the office says that they are on, the screen is the request form and nothing else. */
  function put(verb) { return function (words) { var q = { do: verb }, k; for (k in words) q[k] = words[k]; return Data.askQuotes(q); }; }
  var desk = { view: view, form: function (rush, back) { viewQuote(rush, back); }, company: function () { var a = state.session && state.session.account; return a && !/^\S+[.@]\S+$/.test(a) ? a : ''; },
    again: function (q, fields) { state.carry = { fields: fields, quote: q }; location.hash = '#/quotes/new'; },
    mail: function (q) { return 'mailto:' + SITE.email + '?subject=' + encodeURIComponent('Question about quote Q-' + q.quote) + '&body=' + encodeURIComponent('Quote Q-' + q.quote + ', version ' + q.version + ', ' + q.pickup + ' to ' + q.delivery + '\n\nQuestion:\n'); },
    source: { quotes: function (q) { return Data.getQuotes(q); }, requests: function () { return Data.getRequests(); }, say: put('quote_say'), ask: put('request'), poOf: function (ref) { return window.EFGMore ? window.EFGMore.poOf(ref) : ''; } } };
  var quotes = window.EFGQuotes && window.EFGQuotes.make(desk);
  var app = window.EFGApp.make({
    papers: papers, contact: 'at ' + SITE.phone,
    ready: function () { return !!state.session; },
    source: {
      loads: function () { var s = state.session; return Data.getList().then(function (r) { r.linked = s.linked; r.company = s.companies && s.companies.length ? s.account : ''; return r; }, function () { return { loads: [], answered: false, linked: s.linked }; }); },
      quotes: function () { return quotes ? quotes.load() : Data.getQuotes(); },
      again: function () { Data.fresh(); if (quotes) quotes.fresh(); }
    },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); },
    screens: {
      load: function (id, print) { viewLoad(id, '', print); },
      quotes: function (parts) { if (quotes) quotes.route(parts); else viewQuote(parts[1] === 'rush'); },
      tools: window.EFGTools && function () { tools.route(location.hash); },
      account: function (parts) { viewAccount(parts[1] || parts[0]); }
    }
  });
  hand.app = desk.app = app;
  var mount = app.mount, route = app.route, say = app.say;
  // Tools (portal-tools.js): a tool can only hand its numbers over. They wait here, in this page only, until the request is sent or emptied.
  var tools = window.EFGTools && window.EFGTools.make({ view: view, mount: mount, carry: function (fields, tool) { state.carry = fields ? { fields: fields, tool: tool } : null; if (location.hash === '#/quotes/new') route(); else location.hash = '#/quotes/new'; } });
  var chip = window.EFGLoad.tag;
  function tpl(id) { var t = document.getElementById(id); return t ? t.content.cloneNode(true) : document.createDocumentFragment(); }
  function row(k, v) { if (!v || /^[\s,]*(pieces?|to)?[\s,]*$/.test(v) || v === '0 lb') return ''; return '<div class="row"><b>' + esc(k) + '</b><span>' + v + '</span></div>'; }
  function window_(p) { return fdate(p.date) + (p.from && p.to ? ', ' + ftime(p.from) + ' to ' + ftime(p.to) : ''); }
  function mailAbout(l, please) {
    var subj = 'Question' + ' about load ' + l.id;
    return 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent('Load ' + l.id + (window.EFGLoad.lane(l) ? ' (' + window.EFGLoad.lane(l) + ')' : '') + '\n' + (l.po ? 'PO ' + l.po + '\n' : '') + (please ? '\nPlease contact me about this load.\nContact me at: now\n' : '\nQuestion:\n'));
  }
  function loadFail() {
    mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We can\u2019t show this load right now</h2><p class="pt-lede">Try again in a minute, or ' + esc(callUs()) + '</p><button class="btn line" id="pt-retry" type="button">Try again</button></div>', 'fail', 'Load');
    $('#pt-retry').addEventListener('click', route);
  }

  function timeline(l) {
    // the load's status is the current stage, and every stage before it is done. A quote, or a word we do not know, lights none
    if (l.status === 'cancelled') return '<p class="pt-none">This load was cancelled.</p>';
    var last = -1, lost = /^is:/.test(l.status), load = 0, WORD = { done: ['done', 'Done'], now: ['current stage', 'Now'], unsure: ['not known here yet', 'Not known here yet'], later: lost ? ['not known', 'Not known'] : ['not yet', 'Not yet'] };
    STAGES.forEach(function (s, i) { if (s.key === l.status) last = i; if (s.key === 'loaded') load = i; });
    // the office did not answer, or did not send this load: our own list says what was reached at some time, so no stage is the current one and none after it is "not yet"
    var blind = l.told === false && last >= 0;
    // the office said only that the truck has not left the pickup: Open is behind it, and of the stages up to Pickup nothing is known here but what our own list says. Never "not yet"
    var unsure = l.vague || l.status === 'unpicked' || blind; if (l.told === false) load = STAGES.length;
    return '<ol class="pt-steps">' + STAGES.map(function (s, i) {
      var st = i < last || (i === last && (blind || l.status === 'delivered')) ? 'done' : i === last ? 'now' : l.status === 'unpicked' && s.key === 'open' ? 'done' : unsure && i < load ? 'unsure' : 'later';
      var detail = '';
      if (s.key === 'open' && l.status === 'quote') detail = '<span class="pt-det">This starts when you say yes to the quote.</span>';
      return '<li data-state="' + st + '"><span class="pt-hex" aria-hidden="true"></span><span class="pt-sn"><b>' + esc(s.label) + '</b><span class="pt-sr"> (' + WORD[st][0] + ')</span></span>' +
        '<span class="pt-when">' + WORD[st][1] + '</span>' + detail + '</li>';
    }).join('') + '</ol>';
  }
  function docRows(docs, load) {
    if (!docs.length) return '<p class="pt-none">No paperwork yet. It shows here as the load moves.</p>';
    return '<ul class="pt-docs">' + docs.map(function (d) {
      return '<li><span class="pt-dn"><b>' + esc(d.name) + (d.of > 1 ? ', ' + d.nth + ' of ' + d.of : '') + '</b> ' + '<span class="pt-dd">' + (load ? '' : esc(d.loadId) + ' &middot; ') + esc(d.file) + (d.date ? (d.file ? ' &middot; ' : '') + esc(fdate(d.date)) : '') + '</span><span class="err pt-derr" role="alert" hidden>That did not open. Try again, or ' + esc(callUs()) + '</span></span>' +
        '<button class="btn line pt-dl" type="button" data-doc="' + esc(d.id) + '">Download<span class="pt-sr"> ' + esc(d.name) + (d.of > 1 ? ', ' + d.nth + ' of ' + d.of + ',' : '') + ' for ' + esc(d.loadId) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function bindDocs(scope, docs, loadFor) {
    $$('.pt-dl', scope).forEach(function (b) {
      b.addEventListener('click', function () { var d = docs.filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0]; if (d) downloadDoc(d, loadFor(d), b); });
    });
  }

  /* Paperwork never holds up a page: the page is drawn first, and the papers go into their place when they come. */
  function whenPapers(papers, load, put) {
    var live = app.now();
    papers.then(function (docs) { if (!live()) return; var lost = docs.lost; docs = podFirst(docs); put(docs.length ? docRows(docs, load) : '', hasPod(docs), lost); bindDocs(view, docs, function () { return load; }); });
  }
  function podFirst(docs) { return docs.slice().sort(window.EFGLoad.podFirst(function (d) { return d.type; })); }
  function hasPod(docs) { return docs.some(function (d) { return d.type === 'pod'; }); }
  /* "Book the next one": the quote request, filled from this load. A request, like every other. */
  function nextFrom(l, back) { return function () { state.carry = { fields: window.EFGLoad.again(l, back), load: l, back: back }; location.hash = '#/quotes/new'; }; }      // back: the return trip
  /* The full page: every milestone with its time and source, what is confirmed, requests, map, paperwork and history (load-page.js draws it). */
  function whole(l, full) { var one = {}, k; for (k in l) one[k] = l[k]; if (full) { one.facts = window.EFGLoad.shown(full); one.history = full.history || []; one.asks = full.asks || []; } return one; }
  function loadPage(l, docs, message) {
    var live = app.now();
    Data.getFull(l).then(function (full) {
      if (!live()) return;
      var one = whole(l, full);
      mount(window.EFGLoad.page(one, { docs: '<p class="pt-none" id="pt-papers">Looking for paperwork.</p>', who: window.EFGApp.who(window.EFGLoad.canAsk(one) ? 'form' : mailAbout(one, true)) }), 'load', 'Load ' + one.id, !!message);
      whenPapers(docs, one, function (rows, pod, lost) { $('#pt-papers').outerHTML = window.EFGLoad.paperwork(one, rows, pod, lost); });
      window.EFGLoad.bind(view, one, { next: nextFrom(one), back: nextFrom(one, true), map: PORTAL_CONFIG.map, ask: function (words) { return Data.ask(one, words); }, again: function (t) { if (!live()) return; Data.fresh(); app.next(); viewLoad(key(l), t); } });
      if (papers) papers.load(one, docs);
      if (message) window.EFGLoad.tell(view, message);
    }).catch(function () { if (live()) loadFail(); });
  }

  function viewLoad(id, message, print) {
    var live = app.now();
    Data.getLoad(id).then(function (got) {
      if (!live()) return; var l = got.load;
      if (l && papers && papers.has(print)) { (l.facts ? Data.getFull(l) : settle(null)).then(function (full) { if (live()) papers.screen(print, whole(l, full)); }); return; }      // one page to print
      if (l && l.facts) { loadPage(l, Data.getDocuments(l), message || ''); return; }
      if (!l && !got.answered) { loadFail(); return; }      // the office is silent: nobody can say that the load is not there
      if (!l) { mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We can\u2019t find that load</h2><p class="pt-lede">The link may be old or cut short. All your loads are in the list.</p><a class="btn line" href="#/loads">Back to your loads</a></div>', 'load', 'Load not found'); return; }
      var h = '<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">All loads</a>' +
        '<div class="pt-lh"><div>' + window.EFGLoad.title(l) + (l.refs.length ? '<p class="pt-refs">' + window.EFGLoad.refs(l) + '</p>' : '') + window.EFGLoad.also(l) + '</div>' + chip(l.status) + '</div>' + window.EFGApp.who(mailAbout(l, true)) +
        (l.told ? '' : '<p class="ap-behind" id="pt-behind">We could not get the latest on this load just now, so this page may be behind. <button class="pt-linkbtn" type="button">Try again</button></p>') +
        (window.EFGLoad.calm(l) ? window.EFGLoad.thanks('<p class="pt-none" id="pt-papers">Looking for paperwork.</p>') : '') +
        window.EFGLoad.extras(l) +
        '<div class="pt-cols"><section aria-labelledby="pt-h-spec"><h3 id="pt-h-spec">Load details</h3><div class="pt-spec">' +
        row('Equipment', esc(l.equipment)) + row('From', esc(city(l.origin))) + row('To', esc(city(l.dest))) + row('Pickup', esc(window_(l.pickup))) + row('Delivery', l.delivery && l.delivery.date ? esc(window_(l.delivery)) : '') +
        row('Rate', 'We send it to you in writing') + '</div></section>' +
        '<section aria-labelledby="pt-h-where"><h3 id="pt-h-where">' + (l.last ? 'Live tracking' : 'Where your load is') + '</h3>' +
        app.lines(l).map(function (t) { return '<p class="pt-meta pt-live">' + esc(t) + '</p>'; }).join('') + timeline(l) + '</section></div></div>';
      mount(h, 'load', 'Load ' + l.id);
      if (!l.told) $('#pt-behind button').addEventListener('click', function () { this.disabled = true; Data.fresh(); app.next(); viewLoad(id); });
      window.EFGLoad.quiet(view, l, { next: nextFrom(l), back: nextFrom(l, true) });
      var docs = Data.getDocuments(l, !got.answered); 
      whenPapers(docs, l, function (rows, pod, lost) {
        if ($('#pt-papers')) $('#pt-papers').outerHTML = window.EFGLoad.paperwork(l, rows, pod, lost);
        else if (rows) $('.pt-card', view).insertAdjacentHTML('beforeend', '<section class="pt-sec" aria-labelledby="pt-h-docs"><h3 id="pt-h-docs">Paperwork for this load</h3>' + rows + '</section>');
      });
      if (papers) papers.load(l, docs);
    }).catch(function () { if (live()) loadFail(); });
  }

  /* ---- the quote form. It mirrors the site's own message form (src/site.js): same field names, same checks, and the same Web3Forms post (only the filled fields, plus a subject).
   * It posts to the form service named on the form (data-endpoint, from form-service.json),
   * and with no service it opens the visitor's email app, exactly like the site form's mailto mode. Hidden fields: source = "portal quote request", portal_email = the signed-in email. */
  var Q_FIELDS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['pickup_city', 'Pickup'], ['pickup_zip', 'Pickup zip'], ['pickup_date', 'Ready to load'],
    ['delivery_city', 'Delivery'], ['delivery_zip', 'Delivery zip'], ['delivery_date', 'Deliver by'], ['commodity', 'What is it'], ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'],
    ['weight_lb', 'Weight (lb)'], ['trailer', 'Trailer'], ['tarps', 'Tarps'], ['urgent', 'Urgent'], ['portal_email', 'Signed in as'], ['source', 'Source']];
  var STATE_AB = /[\s,](A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[DLNA]|K[SY]|LA|M[EDAINSOT]|N[EVHJMYCD]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[TA]|W[AVIY]|AB|BC|MB|N[BLSTU]|ON|PE|QC|SK|YT)$/i;
  var STATE_NAME = /[\s,](alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming|district of columbia|ontario|quebec|manitoba|saskatchewan|alberta|british columbia|new brunswick|nova scotia|newfoundland|canada|mexico)$/i;
  function hasState(t) {      // a zip, a state or province at the end, or anything after a comma
    t = trim(t.replace(/\./g, '').replace(/[()]/g, ' ').replace(/\s+/g, ' '));
    return /\d{5}/.test(t) || /,\s*[a-z]{2}/i.test(t) || STATE_AB.test(t) || STATE_NAME.test(t);
  }
  /* "The truck didn't show" is this same request with two marks on it (tools/URGENT-MARKS.md): the start of the subject and the field urgent. Same form, same address, same check of who asks. */
  function rushLook(card, f, done) {
    $('.label', card).textContent = 'Canceled truck'; $('h2', card).textContent = 'The truck didn\u2019t show';
    $('.pt-lede', card).textContent = 'Your name and a phone or email are enough. Add what you know about the load. This is a request, not a booking: keep your other options open until someone gives you a yes in writing.';
    ['pickup_city', 'delivery_city', 'trailer'].forEach(function (n) { var r = $('[data-f="' + n + '"] .req', f); if (r) r.remove(); f.elements[n].required = false; });
    var u = document.createElement('input'); u.type = 'hidden'; u.name = 'urgent'; u.value = 'Truck canceled'; f.appendChild(u);
    $('.pt-promise', done).remove(); $('p.pt-d-real', done).textContent = 'It is marked as a canceled truck. He reads it himself, then contacts you to say whether we can cover it. No truck is booked yet, so keep your other options open.';
    $('.again', done).textContent = 'Send another load';
    if (window.EFGDays) window.EFGDays(f.elements.pickup_date);
  }
  // numbers from a tool, or from a load that delivered, go into the boxes, and it says so. What is changed after that is kept while the person looks at another screen.
  function fillCarried(card, f) {
    var c = state.carry; if (!c) return;
    Object.keys(c.fields).forEach(function (n) { var el = f.elements[n]; if (!el) return; el.value = c.fields[n]; if (el.tagName === 'SELECT' && el.value !== c.fields[n]) el.value = ''; });
    if ((c.load || c.quote) && !f.elements.trailer.value) f.elements.trailer.value = 'Not sure';      // an older load with no trailer, or one that is not in the list, is still one press away
    if (c.fields.stops && window.EFGStops) window.EFGStops.fill(f, c.fields.stops, true);
    if (c.more && window.EFGMore) window.EFGMore.set(f, c.more);
    var box = document.createElement('div'); box.className = 'pt-carried';
    box.innerHTML = '<p><b>Filled in from ' + esc(c.load ? 'load ' + c.load.id + (c.back ? ', turned round' : '') : c.quote ? 'quote Q-' + c.quote.quote : 'Tools: ' + c.tool.name) + '.</b> Check it, add what is missing, then press Send. Nothing has been sent yet.</p>' + (c.load ? '<a href="#/load/' + encodeURIComponent(key(c.load)) + '">Go back to the load</a>' : c.quote ? '<a href="#/quotes/' + esc(c.quote.quote) + '">Go back to the quote</a>' : '<a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a>') + '<button class="pt-linkbtn" type="button">Start with an empty form</button>';
    f.parentNode.insertBefore(box, f);
    $('button', box).addEventListener('click', function () { state.carry = null; if (window.EFGMore) window.EFGMore.leave(f); viewQuote(false, !!$('.pt-back', card)); });
    f.addEventListener('input', function (e) {
      if (state.carry !== c) return; var n = e.target === f ? '' : e.target.name, d = window.EFGStops && window.EFGStops.draft(f); if (n && n !== 'botcheck') c.fields[n] = e.target.value;
      if (d) c.fields.stops = d; else delete c.fields.stops; if (window.EFGMore) c.more = window.EFGMore.get(f);
      if (e.target === f) ['pickup_city', 'pickup_zip', 'pickup_date', 'delivery_city', 'delivery_zip', 'delivery_date', 'description'].forEach(function (k) { c.fields[k] = f.elements[k].value; });      // the stops wrote these
    });
  }
  /* What the office's door takes of this form. Everything else on it (company, email, the canceled truck mark) it refuses, so those are looked at in ownWay. */
  var DOOR = 'name phone pickup_city pickup_zip pickup_date delivery_city delivery_zip delivery_date commodity pieces length_ft width_ft height_ft weight_lb trailer tarps description'.split(' ');
  /* fd: the request with its options on top of the notes, the stops not yet in the words. -> the words for the door, or null when something on the form would be lost there: then it goes the way it always went. */
  function forDoor(f, fd, stops) {
    var x = {}, s = state.session, big = false, mail = trim(f.elements.email.value).toLowerCase(), co = trim(f.elements.company.value), w = { kind: 'new', fields: x };
    if (!s || f.elements.urgent || mail && mail !== String(s.email).toLowerCase() || co && co !== s.account) return null;      // the door takes the address and the company from the sign-in
    DOOR.forEach(function (k) { var v = trim(fd.get(k)); if (v) x[k] = v; if (v.length > (k === 'description' ? 2000 : 200)) big = true; });
    if (stops) { w.stops = stops; if (JSON.stringify(stops).length > 5500) big = true; }
    if (state.carry && state.carry.quote) { w.kind = 'reuse'; w.quote = +state.carry.quote.quote; w.version = +state.carry.quote.version; }
    return big || JSON.stringify(w).length > 11000 ? null : w;
  }
  function viewQuote(rush, back) {
    mount(tpl('tpl-quote'), 'quote', rush ? 'The truck didn\u2019t show' : 'Request a quote');
    var card = $('.pt-card', view), f = $('#pt-qf'), done = $('.pt-done', view), fail = $('.fail', f), btn = $('button[type=submit]', f), label = btn.textContent;
    $('.pt-lede', card).insertAdjacentHTML('afterend', window.EFGApp.who());
    if (back) card.insertAdjacentHTML('afterbegin', '<a class="more pt-back" href="#/quotes">Quotes</a>');
    if (!rush && quotes) quotes.load().catch(function () { /* not known: the form goes the way it always went */ });
    f.elements.portal_email.value = state.session ? state.session.email : '';
    if (state.session) { f.elements.email.value = state.session.email; var co = state.session.account; if (co && !/^\S+[.@]\S+$/.test(co)) f.elements.company.value = co; }
    function today() { var now = new Date(); return now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2); }      // asked again when it is sent: a page can stay open over night
    f.elements.pickup_date.min = today();
    if (!rush && window.EFGStops) window.EFGStops.mount(f, { saved: function () { return Data.saved(); } });
    var more = !rush && window.EFGMore;      // one line, More options, the notes, and a request that waits (quote-more.js)
    if (more) more.mount(f, { map: PORTAL_CONFIG.map, loads: function () { return Data.getLoads(); } });
    if (rush) rushLook(card, f, done); else fillCarried(card, f);
    if (more) more.wait(f, { carry: state.carry, open: function () { state.carry = null; viewQuote(false, back); } });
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
      var d = val('pickup_date'), de = d && d < today() ? 'Pick today or a later date.' : '';
      mark('pickup_date', de); if (de && (!first || first === 'name')) first = 'pickup_date';
      var te = !rush && !val('trailer') ? 'Choose a trailer. Not sure is fine.' : '';
      mark('trailer', te); if (te && (!first || first === 'name')) first = 'trailer';
      var pe = phone && phone.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : '';
      var ee = email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? 'Check that email. It should look like name@company.com.' : '';
      mark('phone', pe); mark('email', ee);
      var neither = !phone && !email, pair = $('.pair', f); if (pair) pair.classList.toggle('bad', neither);
      if (neither) { ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); }); if (!first) first = 'phone'; }
      if (!first && pe) first = 'phone'; if (!first && ee) first = 'email';
      return first;
    }
    function compose(screen) {      // on the screen: what the customer wrote, without the two lines that only the office needs
      var L = [], st = window.EFGStops ? window.EFGStops.words(f) : '', op = more ? more.words(f) : '';
      Q_FIELDS.forEach(function (p) { var x = screen && (p[0] === 'portal_email' || p[0] === 'source' || (st && /^(pickup|delivery)_/.test(p[0]))) ? '' : val(p[0]); if (x && screen && /_date$/.test(p[0])) x = fdate(x) || x; if (x) L.push(p[1] + ': ' + x); });
      var m = val('description'); return (st ? st + '\n\n' : '') + (op ? op + '\n\n' : '') + L.join('\n') + (m ? '\n\nNotes:\n' + m : '');
    }
    function finish(mode, ref) {
      $('#pt-sum').textContent = compose(true); if (!rush) state.carry = null; if (more) more.sent(f, ref);
      if (ref) $('.pt-sum', done).insertAdjacentHTML('beforebegin', '<p class="pt-d-real qp-ref">Your reference is ' + esc(ref) + '. It stands under <a href="#/quotes">Quotes</a> while we work on it.</p>');
      say(window.EFGApp.received(card, mode));
    }
    function busy(on) { btn.disabled = on; btn.textContent = on ? 'Sending…' : label; if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); fail.hidden = true;
      var bad = check(); if (bad) { if (/^(pickup|delivery)_/.test(bad) && window.EFGStops && window.EFGStops.on(f)) window.EFGStops.open(f, bad); else f.elements[bad].focus(); return; }
      if (val('botcheck')) { finish('real'); return; }       // a robot filled the hidden field: look like it worked, send nothing
      if (more && more.hold(f)) return;      // a day that is gone, or a PO we have seen: it is asked once
      var subject = (rush ? 'URGENT truck canceled, Website RFQ: ' : 'Portal quote request: ') + val('name') + (val('company') ? ' at ' + val('company') : '');
      var endpoint = f.getAttribute('data-endpoint'), w3f = f.getAttribute('data-service') === 'web3forms';
      if (endpoint) {
        busy(true);
        var fd, door = null;
        if (w3f) {                                           // the site form's exact method: only what was typed goes out, with Web3Forms' own subject field; the trap field stays home
          fd = new FormData(); var seen = {}; if (more && window.EFGStops && window.EFGStops.on(f)) seen.delivery_date = 1;      // the stops say it themselves
          [].forEach.call(f.elements, function (el) { var n = el.name; if (!n || n === 'botcheck' || el.type === 'submit' || seen[n]) return; seen[n] = 1; var v = val(n); if (v) fd.append(n, v); });
          fd.append('subject', subject);
        } else { fd = new FormData(f); fd.append('_subject', subject); }
        if (more) more.put(fd, f);
        var notes = fd.get('description'), stops = window.EFGStops && window.EFGStops.read(f);
        if (window.EFGStops) window.EFGStops.put(fd, f);
        /* One request, one way. The office's door when the quotes are on, and the form service in every other case: off, not known, something the door does not take, or the office does not have it for sure. */
        if (!rush && quotes) Promise.race([quotes.load().catch(function () { return null; }), new Promise(function (r) { setTimeout(r, 3000); })]).then(function () {      // no answer in three seconds: not known
          if (!quotes.isOn()) return { how: 'no' };
          var d = new FormData(); fd.forEach(function (v, k) { d.set(k, v); }); if (notes) d.set('description', notes); else d.delete('description');      // the door gets the stops as a list
          door = forDoor(f, d, stops || null); return door ? quotes.file(door) : { how: 'no' };
        }).then(function (r) {
          if (r.how === 'in') { busy(false); finish('real', r.ref); } else if (r.how === 'no') old(); else { busy(false); fail.hidden = false; fail.focus(); }
        }); else old();
        function old() {
        var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : 0;
        fetch(endpoint, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined })
          .then(function (r) { clearTimeout(timer); if (!w3f) return r.ok; return r.json().then(function (j) { return r.ok && !!j && j.success === true; }, function () { return false; }); })
          .then(function (good) { if (good) { busy(false); finish('real'); } else { busy(false); fail.hidden = false; fail.focus(); } })
          .catch(function () { clearTimeout(timer); busy(false); fail.hidden = false; fail.focus(); });
        }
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
    $('.again', done).addEventListener('click', function () { viewQuote(rush, back); });
  }

  /* ---- the account: who is signed in, the password, how to reach us, and the icon for a phone. #/contact and #/password still open it, at their own part. */
  function viewAccount(at) {
    var s = state.session, many = s.companies.length > 1, live = app.now();
    app.sections('Account', [
      ['who', 'Your sign-in', '<div class="pt-spec">' + row('Company', s.companies.length ? esc(s.account) + (many ? ' <span class="pt-soft">Pick the other one at the top.</span>' : '') : s.linked === false ? 'Not linked yet. Contact us and we link it.' : '') + row('Email', esc(s.email)) + '</div>'],
      ['password', s.hasPw ? 'Change your password' : 'Set a password', '<form class="msgf" id="pt-chg" novalidate><input type="email" autocomplete="username" value="' + esc(s.email) + '" hidden readonly><div class="fld"><label for="pt-chg-pw">New password (8 or more characters)</label>' +
        '<div class="pt-pwbox"><input id="pt-chg-pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required aria-describedby="pt-chg-e"><button class="pt-show" type="button" data-for="pt-chg-pw" aria-pressed="false">Show</button></div></div>' +
        '<p class="err" id="pt-chg-e" role="alert" hidden></p><p class="fine" id="pt-chg-ok" role="status" hidden></p><div class="fact"><button class="btn line" type="submit">Save password</button></div></form>'],
      ['contact', 'Contact us', '<div class="pt-spec">' + row('Phone', '<a href="tel:' + esc(SITE.tel) + '">' + esc(SITE.phone) + '</a>') + row('Email', '<a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + '</a>') + '</div>' +
        '<div class="msgf" id="pt-msg" hidden><div class="fld"><label for="pt-about">Email us about a load</label><select id="pt-about"></select></div><div class="fact"><a class="btn line" id="pt-about-go" href="#">Write the email</a></div><p class="fine">This opens your email app with the load number filled in.</p></div>'],
      ['phone', 'On your phone', '<p>Put EFG Portal on your home screen. iPhone: Share, then Add to Home Screen. Android: the browser menu, then Install or Add to Home screen.</p>']
    ].concat(papers ? [papers.settings()] : [], [app.newsLink]), /^(contact|password|prints)$/.test(at) ? at : ''); if (papers) papers.bindSettings(at === 'prints');
    var f = $('#pt-chg'), i = $('#pt-chg-pw'), e1 = $('#pt-chg-e'), ok = $('#pt-chg-ok');
    $('.pt-show', f).addEventListener('click', function () { flip(this); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e1.hidden = true; ok.hidden = true;
      if (i.value.length < 8) { e1.textContent = 'Use 8 or more characters.'; e1.hidden = false; i.focus(); return; }
      var b = $('button[type=submit]', f); b.disabled = true;
      Auth.setPw(i.value).then(function () { s.hasPw = true; $('#pt-setpw').hidden = true; if (!live()) return; b.disabled = false; i.value = ''; ok.textContent = 'Saved. Use it next time you sign in.'; ok.hidden = false; })
        .catch(function (er) { b.disabled = false; e1.textContent = er && er.code === 'same_password' ? 'That is your current password. Pick a different one.' : pwDown(er); e1.hidden = false; });
    });
    Data.getLoads().then(function (loads) {      // the load picker shows only when there is a load to pick
      if (!live() || !loads.length) return;
      var sel = $('#pt-about'), go = $('#pt-about-go');
      sel.innerHTML = loads.map(function (l) { return '<option value="' + esc(key(l)) + '">' + esc(l.id + (l.po ? ', PO ' + l.po : '') + (window.EFGLoad.lane(l) ? ', ' + window.EFGLoad.lane(l) : '')) + '</option>'; }).join('');
      function set() { var l = loads.filter(function (x) { return key(x) === sel.value; })[0]; if (l) go.setAttribute('href', mailAbout(l)); }
      sel.addEventListener('change', set); set(); $('#pt-msg').hidden = false;
    }).catch(function () { /* the phone and email above still work */ });
  }

  /* ------------------------------------------------------------------ routing and sign-in */
  var recovering = false;      // the customer came in by a reset link: the new-password form stays up until it is saved
  function showDash(sess) {
    if (recovering) return;
    forget(); state.session = sess; sign.hidden = true; dash.hidden = false; app.person(sess);
    var many = sess.companies && sess.companies.length > 1, pick = $('#pt-co');
    state.co = many ? sess.companies[0].id : '';
    if (many && !pick.onchange) pick.onchange = function () {      // the other company: nothing of the first one stays
      var id = pick.value; forget(); state.co = id; if (tools) window.EFGTools.owner(state.session.uid, id); if (window.EFGMore) window.EFGMore.owner(state.session.uid, id); if (papers) window.EFGPapers.owner(state.session.uid, id); state.session.companies.forEach(function (c) { if (c.id === id) state.session.account = c.name; });
      if (/^#\/load\//.test(location.hash)) location.hash = '#/loads'; else route();
    };
    if (window.EFGMore) window.EFGMore.owner(sess.uid, state.co); if (papers) window.EFGPapers.owner(sess.uid, state.co);
    if (tools) window.EFGTools.owner(sess.uid, state.co);      // what is typed in a tool belongs to one person and one company
    $('#pt-setpw').hidden = sess.hasPw !== false || pwLater();
    if (!/^#\/./.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search + '#/home'); } catch (e) { location.hash = '#/home'; } }
    route();
  }
  function showSign() {
    var out = state.session; forget(); if (tools && out) window.EFGTools.wipe(); if (window.EFGMore && out) window.EFGMore.wipe(); if (papers && out) window.EFGPapers.wipe(); state.session = null; dash.hidden = true; sign.hidden = false; app.person(null); app.title('Sign in');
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
    creating = on; pwgo.textContent = on ? 'Create the account' : 'Sign in';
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
          .catch(function (er) { pwgo.disabled = false; pwMsg(/confirm/i.test((er && er.message) || '') ? 'Confirm your email first. Open the link we sent you, then sign in.' : (er && er.code) === 'invalid_credentials' || /invalid login credentials/i.test((er && er.message) || '') ? 'That email or password did not match. Try again, or press Forgot your password.' : pwDown(er)); });
      }
    });
    $('#pt-pw-forgot').addEventListener('click', function () {
      var v = trim(pwe.value), msg = emailError(v);
      if (msg) { pwMsg('Enter your email above, then press Forgot your password.'); pwe.focus(); return; }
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
    }).catch(function () { b.disabled = false; serr.textContent = 'That did not send. Try again, or contact us.'; serr.hidden = false; });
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
