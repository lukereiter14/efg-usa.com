/* EFG customer portal. Plain JavaScript, no libraries of its own.
 *
 * WHAT THIS IS
 *   What stands behind EFG Portal: who is signed in, where the loads come from, one load, the quote request and the account. Every load comes from our own list and our office after sign-in; there is no made-up load in this file.
 *   The bar, the menu and the list of loads are drawn by portal-app.js, one load by load-page.js, and the request, one quote and the messages by portal-front.js. The sample (portal-sample.html, portal-sample.js) uses the same files and cannot reach anything.
 *
 * SEAMS
 *   PORTAL_CONFIG  the addresses.   Auth  who is signed in.   Data  getList(), getLoads(), getLoad(id), getQuotes(), getFull(load), ask(load, words), getDocuments(load), openDocument(doc).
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
    /* What the person told us once: their name, company and phone. It is only shown and filled in, it never opens anything. */
    function told(u) { var m = u.user_metadata || {}; return { name: trim(m.full_name), org: trim(m.company), phone: trim(m.phone_said), asked: m.asked === true || !!trim(m.full_name) }; }
    function plus(o, u) { var t = told(u), k; for (k in t) o[k] = t[k]; return o; }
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
              return plus({ uid: u.id, email: u.email, account: n || u.email, companies: list, hasPw: hasPw(u), linked: !(q && !q.error && q.data && !q.data.length) }, u);      // linked is false only when the lookup worked and found no company
            }).catch(function () { return plus({ uid: u.id, email: u.email, account: u.email, companies: [], hasPw: hasPw(u) }, u); });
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
      know: function (d) {
        return get().then(function (c) { return c.auth.updateUser({ data: d }); }).then(function (r) { if (r.error) throw r.error; return true; });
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
  var DOC_TYPES = { ratecon: 'Rate confirmation', bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', invoice: 'Invoice', signed_quote: 'Signed quote', securement_photo: 'Photo' };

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
      getQuotes: function (more) { var q = { do: 'quotes' }, k; for (k in more || {}) if (more[k]) q[k] = k === 'find' ? more[k] : +more[k]; return this.desk(q, 6000); },
      getRequests: function () { return this.desk({ do: 'requests' }, 6000); },
      /* One question, an answer to a quote, or a request. An answer that is not ok says why. */
      desk: function (q, ms) {
        if (!PORTAL_CONFIG.feed || !window.fetch) return settle({ on: false, ok: false, why: 'off' });
        return token_().then(function (t) { if (!t) throw new Error('signed out'); return send(t, q, ms || 12000); }).then(function (r) { return r.json(); });
      },
      /* "Send this on": the pages of one load for the plant, the receiver and accounts payable. Switched off at our office: {on: false}, and nothing is drawn. */
      onward: function (l) {
        var me = this, id = l.ref || l.number; function ask(q) { q.load = id; return me.desk(q, q.do === 'page_links' ? 6000 : 12000); }
        return { read: function () { return ask({ do: 'page_links' }); }, off: function (link) { return ask({ do: 'page_off', id: link, key: window.EFGQuotes.key() }); },
          send: function (w) { w.do = 'send_on'; return ask(w).then(function (r) { var m = r && r.ok && /#([0-9a-f]{64})$/.exec(r.url); if (m) r.url = 'https://efg-usa.com/l.html#' + m[1]; return r; }); } };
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
  /* An invoice and a signed quote carry a price: only for the company that pays (papers-room.js).
   * taken: where a photo was made, 'pickup' or 'delivery'. The office does not send it yet; without it the photo is a photo, and nothing is said about before and after. */
  function papersOf(l, all) {
    var n = [l.id, l.number, l.ref].map(ref_).filter(Boolean);
    var out = all.filter(function (p) { return p && p.paper && DOC_TYPES[p.kind] && window.EFGRoom.paid(p) && (n.indexOf(ref_(p.ref)) >= 0 || n.indexOf(ref_(p.number)) >= 0); }).map(function (p) {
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
    o.pickup_no = typeof f.pickup_no === 'string' ? f.pickup_no : '';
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
  var hand = { view: view, papers: function (l) { return Data.getDocuments(l); }, open: function (d) { return Data.openDocument(d); }, me: function () { return me(); }, fresh: function () { Data.fresh(); },
    list: function () { var s = state.session; return Data.getList().then(function (r) { r.linked = !(s && s.linked === false && !r.loads.length); return r; }); },
    every: function () { var s = state.session; return Promise.all([Data.getList(), Data.getPapers()]).then(function (a) { if (s && s.linked === false && !a[0].loads.length) return { linked: false }; return a[1] ? a[0].loads.map(function (l) { return { load: l, docs: podFirst(papersOf(l, a[1])) }; }) : null; }); } };
  var papers = window.EFGPapers && window.EFGPapers.make(hand);
  /* Quotes (quote-page.js): the history, one quote, the answers. Until the office says that they are on, its screens are the ones without it: the form and what was sent from this device. */
  function put(verb) { return function (words) { var q = { do: verb }, k; for (k in words) q[k] = /^(quote|version)$/.test(k) ? +words[k] : k === 'rate' ? +words[k] : words[k]; return Data.desk(q); }; }
  var desk = { view: view, drop: function () { state.carry = null; }, form: function (rush) { viewQuotes(rush ? 'rush' : ''); }, off: function (parts) { viewQuotes(parts[1] || '', parts[2] || ''); }, sent: function () { return window.EFGFront.sent.all(); }, me: function () { return me(); },
    again: function (q, fields) { state.carry = { fields: fields, tool: null, quote: String(q.id || q.quote), named: q.quote ? 'quote ' + (/^\d+$/.test(q.quote) ? 'Q-' : '') + q.quote : 'your last request', from: q.quote && !q.mail ? { quote: +q.quote, version: +q.version, stops: !!(q.stops && q.stops.length > 2) } : null }; location.hash = '#/quotes/new'; },
    /* The load a booked quote became. The office can name it (load). Without that: the one load with the same towns and the same pickup day, when there is one such load and one such quote. */
    load: function (q, all) { return Data.getList().then(function (r) {
      function flat(t) { return trim(t).toLowerCase().replace(/[^a-z]+/g, ''); }
      if (q.load) return r.loads.filter(function (l) { return [l.id, l.number, l.ref].some(function (n) { return n && ref_(n) === ref_(q.load); }); })[0] || null;
      function twin(p, d, t) { return !!q.pickup_on && flat(p) === flat(q.pickup) && flat(d) === flat(q.delivery) && t === q.pickup_on; }
      var a = r.loads.filter(function (l) { return l.status !== 'cancelled' && twin(city(l.origin), city(l.dest), l.facts && l.facts.pickup && l.facts.pickup.date || l.pickup.date); });
      return a.length === 1 && all.filter(function (x) { return x.stands === 'won' && twin(x.pickup, x.delivery, x.pickup_on); }).length <= 1 ? a[0] : null; }); },
    showLoad: function (l, then) { viewLoad(key(l), '', '', then); },
    source: { quotes: function (q) { return Data.getQuotes(q); }, requests: function () { return Data.getRequests(); }, say: put('quote_say'), ask: put('request') },
    write: write, kept: function (about, all) { all.forEach(function (w) { window.EFGFront.sent.add({ id: 'd' + Date.now() + Math.random().toString(16).slice(2, 8), kind: 'note', at: Date.now(), about: about, words: w }); }); },      // the shipment details of an accepted quote go to Luke as a message
    tries: function (a) { return window.EFGMore ? window.EFGMore.tries(a) : null; } };
  var quotes = window.EFGQuotes && window.EFGQuotes.make(desk);
  var app = window.EFGApp.make({
    papers: papers, contact: 'at ' + SITE.phone, map: PORTAL_CONFIG.map,
    carry: { load: function (l, back) { nextFrom(l, back)(); }, quote: function (q) { desk.again(q, window.EFGQuotes.reuse(q)); } },      // a lane becomes a new request
    ready: function () { return !!state.session; },
    source: {
      loads: function () { var s = state.session; return Data.getList().then(function (r) { r.linked = r.loads.length ? true : s.linked; r.company = s.companies && s.companies.length ? s.account : ''; return r; }, function () { return { loads: [], answered: false, linked: s.linked }; }); },
      quotes: function () { if (!quotes) return Data.getQuotes(); quotes.fresh(); return quotes.load(); },      // Loads asks anew each time it opens, so a new rate is there at once
      again: function () { Data.fresh(); if (quotes) quotes.fresh(); }
    },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); },
    screens: {
      load: function (id, print) { viewLoad(id, '', print); },
      quotes: function (parts) { if (quotes) quotes.route(parts); else viewQuotes(parts[1] || '', parts[2] || ''); },
      messages: function (parts) { F.messages({ app: app, me: me(), loads: function () { return Data.getLoads(); }, write: write, files: !!document.getElementById('tpl-quote').content.querySelector('form').getAttribute('data-endpoint') }, parts[1] || '', part_(parts[2])); },
      tools: window.EFGTools && function () { tools.route(location.hash); },
      account: function () { viewAccount(); },
      settings: function (parts) { viewSettings(parts[1] || parts[0]); }
    }
  });
  hand.app = desk.app = app;
  var F = window.EFGFront;
  var mount = app.mount, route = app.route, say = app.say;
  // Tools (portal-tools.js): a tool can only hand its numbers over. They wait here, in this page only, until the request is sent or emptied.
  var tools = window.EFGTools && window.EFGTools.make({ view: view, mount: mount, carry: function (fields, tool) { state.carry = fields ? { fields: fields, tool: tool } : null; if (location.hash === '#/quotes/new') route(); else location.hash = '#/quotes/new'; } });
  var chip = window.EFGLoad.tag;
  function tpl(id) { var t = document.getElementById(id); return t ? t.content.cloneNode(true) : document.createDocumentFragment(); }
  function row(k, v) { if (!v || /^[\s,]*(pieces?|to)?[\s,]*$/.test(v) || v === '0 lb') return ''; return '<div class="row"><b>' + esc(k) + '</b><span>' + v + '</span></div>'; }
  function window_(p) { return fdate(p.date) + (p.from && p.to ? ', ' + ftime(p.from) + ' to ' + ftime(p.to) : ''); }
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
  /* Who to contact on a load: with the form of the load when the office takes one, else through Messages, which works by email today. */
  function part_(x) { try { return decodeURIComponent(x || ''); } catch (e) { return ''; } }
  function whoOn(l) { return window.EFGApp.who(window.EFGLoad.canAsk(l) ? 'form' : '#/messages/' + encodeURIComponent(key(l))); }
  function loadPage(l, docs, message, then) {      // then: the page of a quote draws its own part under the load
    var live = app.now();
    Data.getFull(l).then(function (full) {
      if (!live()) return;
      var one = whole(l, full);
      mount(window.EFGLoad.page(one, { docs: '<p class="pt-none" id="pt-papers">Looking for paperwork.</p>', who: whoOn(one) }), 'load', 'Load ' + one.id, !!message);
      whenPapers(docs, one, function (rows, pod, lost) { $('#pt-papers').outerHTML = window.EFGLoad.paperwork(one, rows, pod, lost); });
      window.EFGLoad.bind(view, one, { next: nextFrom(one), back: nextFrom(one, true), map: PORTAL_CONFIG.map, ask: function (words) { return Data.ask(one, words); }, again: function (t) { if (!live()) return; Data.fresh(); app.next(); viewLoad(key(l), t, '', then); } });
      if (papers) papers.load(one, docs); window.EFGLink.fold(view, one, Data.onward(one), live, docs); if (then) then();
      if (message) window.EFGLoad.tell(view, message);
    }).catch(function () { if (live()) loadFail(); });
  }

  function viewLoad(id, message, print, then) {
    var live = app.now();
    Data.getLoad(id).then(function (got) {
      if (!live()) return; var l = got.load;
      if (l && print === 'heavy' && window.EFGHeavy) { (l.facts ? Data.getFull(l) : settle(null)).then(function (full) { if (live() && !window.EFGHeavy.show(whole(l, full), { app: app, view: view, map: PORTAL_CONFIG.map, company: me().company })) location.replace('#/load/' + encodeURIComponent(key(l))); }); return; }
      if (l && papers && papers.has(print)) { (l.facts ? Data.getFull(l) : settle(null)).then(function (full) { if (live()) papers.screen(print, whole(l, full)); }); return; }      // one page to print
      if (l && l.facts) { loadPage(l, Data.getDocuments(l), message || '', then); return; }
      if (!l && !got.answered) { loadFail(); return; }      // the office is silent: nobody can say that the load is not there
      if (!l) { mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We can\u2019t find that load</h2><p class="pt-lede">The link may be old or cut short. All your loads are in the list.</p><a class="btn line" href="#/loads">Back to your loads</a></div>', 'load', 'Load not found'); return; }
      var calm = window.EFGLoad.calm(l), none = '<p class="pt-none" id="pt-papers">Looking for paperwork.</p>', L = window.EFGLoad, S = window.EFGShow, pics = '<div class="lt-photos" hidden></div>';
      var h = '<div class="pt-card pt-wide lp"><a class="more pt-back" href="#/loads">Loads</a>' +
        '<div class="ls-head"><div class="pt-lh"><div>' + L.title(l) + (l.refs.length ? '<p class="pt-refs">' + L.refs(l) + '</p>' : '') + '</div>' + chip(l.status) + '</div>' + S.acts() + '</div>' +
        (l.told ? '' : '<p class="ap-behind" id="pt-behind">We could not get the latest on this load just now, so this page may be behind. <button class="pt-linkbtn" type="button">Try again</button></p>') +
        S.top(l, L.extras(l)) + '<div class="ls-fr">' + L.onLine(l) + L.also(l) + '</div>' + '<div class="lt-new"></div><div class="lt-top">' + (calm ? pics + L.thanks(none, L.repeat(l)) : '') + '</div>' +
        '<div class="lt-cols"><div class="ls-main"><div class="lt lt-only"><section class="lp-mapbox" aria-label="Map" hidden></section></div><section class="ls-sec" aria-labelledby="pt-h-where"><div class="lt-hh"><h3 id="pt-h-where">Where your load is</h3></div>' + timeline(l) + '</section></div>' +
        '<div class="lt-side">' + whoOn(l) + (calm ? '' : '<section class="pt-sec lp-docs" aria-labelledby="pt-h-docs"><h3 id="pt-h-docs">Paperwork</h3>' + pics + none + '</section>' + L.repeat(l)) +
        '<section class="pt-sec" aria-labelledby="pt-h-spec"><h3 id="pt-h-spec">Load details</h3><div class="pt-spec">' + row('Trailer', esc(l.equipment)) + row('From', esc(city(l.origin))) + row('To', esc(city(l.dest))) + row('Pickup', esc(window_(l.pickup))) + row('Delivery', l.delivery && l.delivery.date ? esc(window_(l.delivery)) : '') +
        row('Rate', 'We send it to you in writing') + '</div></section></div></div></div>';
      mount(h, 'load', 'Load ' + l.id);
      if (!l.told) $('#pt-behind button').addEventListener('click', function () { this.disabled = true; Data.fresh(); app.next(); viewLoad(id, '', '', then); });
      window.EFGLoad.quiet(view, l, { next: nextFrom(l), back: nextFrom(l, true) }); S.bind(view); window.EFGTrack.draw($('.lp-mapbox', view), l, PORTAL_CONFIG.map).catch(function () { /* the page says it all without a picture */ });
      var docs = Data.getDocuments(l, !got.answered); 
      whenPapers(docs, l, function (rows, pod, lost) {
        if ($('#pt-papers')) $('#pt-papers').outerHTML = window.EFGLoad.paperwork(l, rows, pod, lost);
      });
      if (papers) papers.load(l, docs); if (then) then();
    }).catch(function () { if (live()) loadFail(); });
  }

  /* ---- how a request or a message goes out: the site's own way (src/site.js), the same Web3Forms post with only the filled fields and a subject. send-request.js watches it and saves the same words, and the files, in our own system.
   * It posts to the form service named on the form (data-endpoint, from form-service.json). With no service it opens the visitor's email app, exactly like the site form's mailto mode. */
  function post(f, fd, w3f) {
    var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : 0;
    return fetch(f.getAttribute('data-endpoint'), { method: 'POST', body: fd, headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(timer); if (!w3f) return r.ok; return r.json().then(function (j) { return r.ok && !!j && j.success === true; }, function () { return false; }); }, function () { clearTimeout(timer); return false; });
  }
  function byMail(subject, text) {
    var a = document.createElement('a'); a.href = 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text).replace(/%0A/g, '%0D%0A');
    a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function send(f, x) {
    var fd = new FormData(), w3f = f.getAttribute('data-service') === 'web3forms';
    var s = state.session, co = state.co, c = state.carry, from = c && !came_(f) && /^quote /.test(c.named || '') ? 'Same freight as ' + c.named + '.' : '';      // the office's door writes this line itself
    if (!f.getAttribute('data-endpoint')) { byMail(x.subject, x.text() + (from ? '\n\n' + from : '')); return settle('mail'); }
    x.fields(fd); function old() { if (from) fd.set('description', [fd.get('description'), from].filter(Boolean).join('\n\n')); fd.append(w3f ? 'subject' : '_subject', x.subject); return post(f, fd, w3f).then(function (good) { return good ? 'real' : false; }); }
    if (!quotes) return old();
    /* One request, one way. The office's door when the quotes are on, and the form service in every other case: off, not known, something the door does not take, or the office does not have it for sure. */
    return Promise.race([quotes.load().catch(function () { return null; }), new Promise(function (r) { setTimeout(r, 3000); })]).then(function () {      // no answer in three seconds: not known
      var w = forDoor(f, fd); if (!w || !quotes.isOn() && !quotes.tried(w)) return { how: 'no' };      // tried: it may be in already, so it does not go another way
      if (window.EFGMore && state.session === s && state.co === co) window.EFGMore.stay(f); return quotes.file(w);
    }).then(function (r) { return r.how === 'in' ? { how: 'real', ref: r.ref } : r.how === 'no' ? old() : { how: 'lost' }; });
  }
  /* What the office's door takes, and what it knows from the sign-in. How it loads, the dock hours and the PO stand in the notes as they were typed. Any other box with something in it (urgent, files): the whole request goes the way it always went, so nothing on it is lost. -> the words for the door, or null */
  var SAID = 'load_method dock_hours po'.split(' '), DOOR = 'name phone pickup_city pickup_zip pickup_date delivery_city delivery_zip delivery_date commodity pieces length_ft width_ft height_ft weight_lb trailer tarps description'.split(' '), KNOWN = 'access_key from_name source email portal_email company'.split(' ');
  function came_(f) { var m = f.efgMore && f.efgMore.mem(); return !!(m && m.came && m.came.gone); }
  function forDoor(f, fd) {
    var x = {}, bad = false, s = state.session, c = state.carry, co = trim(fd.get('company')), mail = trim(fd.get('email')).toLowerCase(), w = { kind: 'new', fields: x }, S = window.EFGStops, st = S && S.read(f); if (!s || mail && mail !== String(s.email).toLowerCase()) return null;
    if (came_(f)) c = null;      // his own words made it another load
    fd.forEach(function (v, k) { v = typeof v === 'string' ? trim(v) : 'file'; if (!v || KNOWN.indexOf(k) >= 0 || SAID.indexOf(k) >= 0 || k === 'stops') return; if (DOOR.indexOf(k) < 0) bad = true; else x[k] = v; });
    ['pickup', 'delivery'].forEach(function (k) { var m = /^(.*?[a-z.,)])[\s,]+(\d{5}(?:-\d{4})?)$/i.exec(x[k + '_city'] || ''); if (m) { x[k + '_city'] = m[1].replace(/[\s,]+$/, ''); x[k + '_zip'] = m[2]; } });      // the form has one box for the town and its ZIP
    if (co && s.companies && s.companies.length && co !== s.account) x.description = 'Company: ' + co + (x.description ? '\n' + x.description : '');      // the door writes the company of the sign-in
    for (var k in x) if (x[k].length > (k === 'description' ? 2000 : 200)) bad = true;
    if (st && st.length > 2) { w.stops = st;      // the list also stays in the notes, in words: an office that does not know `stops` yet leaves it out and says nothing
      if (JSON.stringify(st).length > 5500) bad = true; }
    if (c && c.from) { w.kind = 'reuse'; w.quote = c.from.quote; w.version = c.from.version; if (!w.stops && !c.from.stops) w.stops = []; }      // with no list the office copies the stops that quote had
    return bad || JSON.stringify(w).length > 11000 ? null : w;
  }
  /* A message: the same way, with the words, what it is about and who wrote it. Its files go to our office behind it (send-request.js), and the mail names them. */
  function write(m) {
    var t = document.getElementById('tpl-quote').content.querySelector('form'), fd = new FormData(), w3f = t.getAttribute('data-service') === 'web3forms', w = me(), subject = 'Portal message: ' + (m.about || w.name || w.email);
    if (!t.getAttribute('data-endpoint')) { byMail(subject, m.text); return settle(true); }
    ['access_key', 'from_name'].forEach(function (n) { var i = t.querySelector('[name=' + n + ']'); if (i) fd.append(n, i.value); });
    var v = { source: 'portal message', name: w.name || w.email, company: w.company, phone: w.phone, email: w.email, about: m.about, description: m.text, attached: m.files, portal_email: w.email }, k; for (k in v) if (v[k]) fd.append(k, v[k]);
    fd.append(w3f ? 'subject' : '_subject', subject); return post(t, fd, w3f);
  }
  /* Who asks, as far as we know: what the person told us once, and the company EFG linked. A company that is only a web address is not a name. */
  function me() { var s = state.session || {}, c = s.companies && s.companies.length ? s.account : ''; return { name: s.name || '', company: c && !/^\S+[.@]\S+$/.test(c) ? c : s.org || '', phone: s.phone || '', email: s.email || '' }; }
  function know(d) {      // remembered with the sign-in, for the next request. A fault costs nothing: it is asked again
    var s = state.session, o = { asked: true }; s.asked = true; if (d) { s.name = d.name; s.org = d.company; if (d.phone) s.phone = d.phone; o.full_name = d.name.slice(0, 120); o.company = d.company.slice(0, 120); if (d.phone) o.phone_said = d.phone.slice(0, 40); }
    app.person(person_(s)); return Auth.know(o).catch(function () { /* it stays for this visit */ });
  }
  function person_(s) { var o = {}, k; for (k in s) o[k] = s[k]; if (s.companies.length < 2 && me().company) o.account = me().company, o.companies = []; return o; }

  /* '#/quotes' the request, 'rush' with Urgent on, 'all' the history, 'sent/<id>' one request, '<number>' one quote */
  function viewQuotes(a, b) {
    var live = app.now();
    if (!a || a === 'new' || a === 'rush') {
      F.ask({ app: app, view: view, me: me(), page: 'portal', urgent: a === 'rush', carry: function () { return state.carry; }, setCarry: function (c) { state.carry = c; }, loads: function () { return Data.getLoads(); }, saved: function () { return Data.saved(); }, history: function () { return !!quotes && quotes.isOn(); }, quotes: function () { return quotes ? quotes.load() : Data.getQuotes(); }, map: PORTAL_CONFIG.map, send: send, tried: function (f, fd) { return !!quotes && quotes.tried(forDoor(f, fd)); }, know: know });
      return;
    }
    if (a === 'sent') { F.request(app, b); return; }
    view.setAttribute('aria-busy', 'true');
    (quotes ? quotes.load() : Data.getQuotes()).catch(function () { return null; }).then(function (q) {      // without the office's quotes: what was sent from this device, and where the rate is
      if (!live()) return; if (a === 'all') { F.history(app, q); return; }
      if (q) { F.mailed(app); return; }
      mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We can\u2019t show this quote right now</h2><p class="pt-lede">Try again in a minute. The same quote is in our email to you.</p><button class="btn line" id="pt-retry" type="button">Try again</button></div>', 'fail', 'Quote'); $('#pt-retry').addEventListener('click', route);
    });
  }

  /* ---- the account: who is signed in and what we call them. Settings: the password, the papers, the icon for a phone. */
  function viewAccount() {
    var s = state.session, m = me(), many = s.companies.length > 1, linked = s.companies.length > 0, live = app.now();
    app.sections('Account', [
      ['who', 'Your details', '<form class="msgf" id="ac-f" novalidate><div class="fr"><div class="fld"><label for="ac-n">Your name</label><input id="ac-n" type="text" autocomplete="name" autocapitalize="words" maxlength="120" value="' + esc(m.name) + '"></div><div class="fld"><label for="ac-p">Phone</label><input id="ac-p" type="tel" autocomplete="tel" maxlength="40" value="' + esc(m.phone) + '"></div>' +
        (linked && m.company === s.account ? '' : '<div class="fld"><label for="ac-c">Company</label><input id="ac-c" type="text" autocomplete="organization" autocapitalize="words" maxlength="120" value="' + esc(s.org || '') + '"></div>') + '</div><p class="err" role="alert" hidden></p><p class="fine" id="ac-ok" role="status" hidden>Saved. Your next request is filled in with this.</p><div class="fact"><button class="btn line" type="submit">Save</button></div></form>' +
        '<div class="pt-spec ac-s">' + row('Company', linked && m.company === s.account ? esc(s.account) + (many ? ' <span class="pt-soft">Pick the other one at the top.</span>' : '') : '') + row('Loads', s.linked === false ? 'We are connecting your loads. Until then we send updates by email.' : '') + row('Email', esc(s.email)) + '</div>'],
      ['contact', 'Contact us', '<div class="pt-spec">' + row('Phone', '<a href="tel:' + esc(SITE.tel) + '">' + esc(SITE.phone) + '</a>') + row('Email', '<a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + '</a>') + '</div><p class="ap-all"><a href="#/messages">Send a message</a></p>'],
      window.EFGApp.creditPart
    ], '', 'account');
    var g = $('#ac-f'), e = $('.err', g), done = $('#ac-ok');
    g.addEventListener('input', function () { e.hidden = done.hidden = true; });
    g.addEventListener('submit', function (x) { x.preventDefault(); var n = trim($('#ac-n').value), c = $('#ac-c'), b = $('button', g); if (!n) { e.textContent = 'Add your name.'; e.hidden = false; $('#ac-n').focus(); return; } b.disabled = true;
      know({ name: n, company: c ? trim(c.value) : s.org || '', phone: trim($('#ac-p').value) }).then(function () { if (live()) { b.disabled = false; done.hidden = false; } }); });
  }
  function viewSettings(at) {
    var s = state.session, live = app.now();
    app.sections('Settings', [
      ['password', s.hasPw ? 'Change your password' : 'Set a password', '<p>You can also sign in with a link or a code by email, without a password.</p><form class="msgf" id="pt-chg" novalidate><input type="email" autocomplete="username" value="' + esc(s.email) + '" hidden readonly><div class="fld"><label for="pt-chg-pw">New password (8 or more characters)</label>' +
        '<div class="pt-pwbox"><input id="pt-chg-pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required aria-describedby="pt-chg-e"><button class="pt-show" type="button" data-for="pt-chg-pw" aria-pressed="false">Show</button></div></div>' +
        '<p class="err" id="pt-chg-e" role="alert" hidden></p><p class="fine" id="pt-chg-ok" role="status" hidden></p><div class="fact"><button class="btn line" type="submit">Save password</button></div></form>'],
      ['phone', 'On your phone', '<p>Put EFG Portal on your home screen. iPhone: Share, then Add to Home Screen. Android: the browser menu, then Install or Add to Home screen.</p>']
    ].concat(papers ? [papers.settings()] : []), /^(password|prints)$/.test(at) ? at : '', 'settings'); if (papers) papers.bindSettings(at === 'prints');
    var f = $('#pt-chg'), i = $('#pt-chg-pw'), e1 = $('#pt-chg-e'), ok = $('#pt-chg-ok');
    $('.pt-show', f).addEventListener('click', function () { flip(this); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e1.hidden = true; ok.hidden = true;
      if (i.value.length < 8) { e1.textContent = 'Use 8 or more characters.'; e1.hidden = false; i.focus(); return; }
      var b = $('button[type=submit]', f); b.disabled = true;
      Auth.setPw(i.value).then(function () { s.hasPw = true; $('#pt-setpw').hidden = true; if (!live()) return; b.disabled = false; i.value = ''; ok.textContent = 'Saved. Use it next time you sign in.'; ok.hidden = false; })
        .catch(function (er) { b.disabled = false; e1.textContent = er && er.code === 'same_password' ? 'That is your current password. Pick a different one.' : pwDown(er); e1.hidden = false; });
    });
  }

  /* ------------------------------------------------------------------ routing and sign-in */
  var recovering = false;      // the customer came in by a reset link: the new-password form stays up until it is saved
  function showDash(sess) {
    if (recovering) return;
    forget(); state.session = sess; sign.hidden = true; dash.hidden = false; app.person(sess);
    var many = sess.companies && sess.companies.length > 1, pick = $('#pt-co');
    state.co = many ? sess.companies[0].id : '';
    if (many && !pick.onchange) pick.onchange = function () {      // the other company: nothing of the first one stays
      var id = pick.value; forget(); state.co = id; if (tools) window.EFGTools.owner(state.session.uid, id); if (window.EFGMore) window.EFGMore.owner(state.session.uid, id); if (papers) window.EFGPapers.owner(state.session.uid, id); F.sent.owner(state.session.uid, id); state.session.companies.forEach(function (c) { if (c.id === id) state.session.account = c.name; });
      if (/^#\/load\//.test(location.hash)) location.hash = '#/loads'; else route();
    };
    if (window.EFGMore) window.EFGMore.owner(sess.uid, state.co); if (papers) window.EFGPapers.owner(sess.uid, state.co);
    if (tools) window.EFGTools.owner(sess.uid, state.co);      // what is typed in a tool belongs to one person and one company
    F.sent.owner(sess.uid, state.co); $('#pt-setpw').hidden = sess.hasPw !== false || pwLater();
    if (!/^#\/./.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search + '#/loads'); } catch (e) { location.hash = '#/loads'; } }
    if (sess.asked || sess.name) { app.person(person_(sess)); route(); return; }
    F.hello({ app: app, me: me(), done: function (d) { know(d); app.quietFirst(); route(); } });      // once, after the first sign-in: the name and the company
  }
  /* stale: they came with a link or a code that no longer works. One line says so. */
  function showSign(stale) {
    var out = state.session; forget(); if (tools && out) window.EFGTools.wipe(); if (window.EFGMore && out) window.EFGMore.wipe(); if (papers && out) window.EFGPapers.wipe(); if (out) F.sent.out(); state.session = null; dash.hidden = true; sign.hidden = false; app.person(null); app.title('Sign in');
    $('#pt-pw-form').hidden = false; $('#pt-signin-form').hidden = $('#pt-sent').hidden = $('#pt-enter').hidden = $('#pt-newpw-form').hidden = true; $('#pt-tabs').hidden = $('#pt-lede').hidden = false; $('#pt-stale').hidden = stale !== true;
    if (stale === true) { $('#pt-pw-link').click(); }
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
    $('#pt-stale').hidden = true; $('#pt-sent-to').textContent = email; $('#pt-code').value = ''; $('#pt-code-e').hidden = true; $('#pt-sent-had').hidden = !isNew;
    $('#pt-code-go').textContent = type === 'recovery' ? 'Continue' : isNew ? 'Confirm and sign in' : 'Sign in';
    var s = $('#pt-sent'); s.hidden = false; $('#pt-code').focus();
  }
  function askNewPw() { recovering = true; sign.hidden = false; dash.hidden = true; pwf.hidden = true; sf.hidden = true; $('#pt-tabs').hidden = true; $('#pt-lede').hidden = true; $('#pt-sent').hidden = true; npf.hidden = false; npw.focus(); }
  $$('.pt-show').forEach(function (b) { b.addEventListener('click', function () { flip(b); }); });
  function flip(b) { var i = document.getElementById(b.getAttribute('data-for')), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); i.focus(); }
  {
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
      Auth.resetPw(v).then(function () { askCode(v, 'recovery', false); }).catch(function (er) { pwMsg(sendDown(er)); });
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
  }
  sf.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = trim(semail.value), msg = emailError(v);
    serr.textContent = msg; serr.hidden = !msg; semail.parentNode.classList.toggle('bad', !!msg);
    if (msg) { semail.setAttribute('aria-invalid', 'true'); semail.focus(); return; }
    semail.removeAttribute('aria-invalid');
    var b = $('button[type=submit]', sf); b.disabled = true;
    Auth.signIn(v).then(function (r) {
      b.disabled = false; askCode(v, 'email', false);
    }).catch(function (er) { b.disabled = false; serr.textContent = sendDown(er); serr.hidden = false; });
  });
  /* Two limits with the same code: one mail a minute for an address ("for security purposes, you can only request this after 48 seconds"), and so many mails an hour for everybody. Only the first one means that a mail went out. */
  function sendDown(er) {
    var c = (er && er.code) || '', m = (er && er.message) || ''; if (/security purposes|only request this after/i.test(m)) return 'We just sent one. Wait a minute, then press it again.';
    return /rate_limit/.test(c) || /rate limit|too many/i.test(m) || er && er.status === 429 ? 'We can\u2019t send an email right now. Try again later, or ' + callUs() : 'That did not send. Try again, or ' + callUs();
  }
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
  $('#pt-sent-back').addEventListener('click', function () { showSign(); setCreating(false); pwe.focus(); });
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
  /* A link that no longer works: it was opened before, it is old, or it was asked for on another device. The sign-in service says so in the address (#error=... or ?error=...), or leaves a ?code= that this device cannot use. */
  var was = location.hash + ' ' + location.search, dead = !enter && (/[#?&]error(_code|_description)?=/.test(was) || /[?&](code|token|token_hash)=/.test(location.search));
  if (dead && /[#?&]error/.test(was)) try { history.replaceState(null, '', location.pathname); } catch (e) { /* the line below says it */ }
  if (enter) {
    recovering = true; sign.hidden = false; dash.hidden = true; pwf.hidden = true; sf.hidden = true; $('#pt-tabs').hidden = true; $('#pt-lede').hidden = true; $('#pt-enter').hidden = false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* the token works once anyway */ }
    var rec = enter[1] === 'recovery', eb = $('#pt-enter-go'), ee = $('#pt-enter-e');
    if (rec) { $('#pt-enter-h').textContent = 'Choose a new password'; $('#pt-enter-t').textContent = 'Press the button, then pick your new password.'; eb.textContent = 'Continue'; }
    eb.addEventListener('click', function () {
      eb.disabled = true; ee.hidden = true;
      Auth.verifyLink(enter[2], enter[1]).then(function () { $('#pt-enter').hidden = true; if (rec) { askNewPw(); return; } recovering = false; return Auth.session().then(function (s) { if (s) showDash(s); else showSign(); }); })
        .catch(function (er) { eb.disabled = false; if (er && er.status >= 400 && er.status < 500) { recovering = false; showSign(true); return; } ee.textContent = 'That did not go through. Check your connection and try again.'; ee.hidden = false; });
    });
    $('#pt-enter-back').addEventListener('click', function () { recovering = false; $('#pt-enter').hidden = true; Auth.session().then(function (s) { if (s) showDash(s); else showSign(); }, showSign); });
  }

  Auth.session().then(function (s) { if (dead) try { history.replaceState(null, '', location.pathname + (s ? location.hash : '')); } catch (e) { /* ignore */ } if (s) showDash(s); else if (!recovering) showSign(dead); }).catch(function () { if (!recovering) showSign(); });
  window.EFGPortal = { config: PORTAL_CONFIG, Auth: Auth, Data: Data };      // handles for the test and for the console; nothing secret is on them
})();
