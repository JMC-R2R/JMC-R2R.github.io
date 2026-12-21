/* Time & Payroll: sign-in and the link to the database.
 * Sign-in is a code emailed to the person's Ready to Rank address. The database only answers people on the Time and
 * Payroll staff list, returns pay only to approvers, and refuses anyone approving their own items. Nothing here can
 * override that: this file only asks, the database decides. */
(function () {
  'use strict';
  var TP = window.TP, C = TP.SUPA, KEY = 'auth', base = C.url.replace(/\/+$/, '');
  TP.cloud = { on: true };
  var auth = function () { return TP.store.get(KEY, null); };
  function keep(t, email) {
    var a = { access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000, uid: t.user && t.user.id, email: (t.user && t.user.email) || email };
    TP.store.set(KEY, a); return a;
  }
  function call(method, path, body, token, head) {
    var h = { apikey: C.anonKey, Authorization: 'Bearer ' + (token || C.anonKey) };
    if (body !== undefined && !(body instanceof Blob)) h['Content-Type'] = 'application/json';
    Object.keys(head || {}).forEach(function (k) { h[k] = head[k]; });
    return fetch(base + path, { method: method, headers: h, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var e2 = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ('Error ' + r.status)); e2.status = r.status; e2.code = j && j.code; throw e2; }
        return j;
      });
    }, function () { throw new Error('No connection. Check your internet and try again.'); });
  }
  var refreshing = null;
  function token() {
    var a = auth(); if (!a) return Promise.reject(Object.assign(new Error('Sign in again.'), { status: 401 }));
    if (a.exp > Date.now() + 90e3) return Promise.resolve(a.access);
    if (!refreshing) refreshing = call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: a.refresh }).then(function (t) { refreshing = null; return keep(t, a.email).access; },
      function (e) { refreshing = null; if (e.status >= 400 && e.status < 500) { TP.store.del(KEY); e.status = 401; } throw e; });
    return refreshing;
  }
  TP.cloud.email = function () { var a = auth(); return a && a.email; };
  TP.cloud.uid = function () { var a = auth(); return a && a.uid; };
  TP.cloud.connected = function () { return !!auth(); };
  TP.cloud.sendCode = function (email) { return call('POST', '/auth/v1/otp', { email: String(email).trim(), create_user: false }); };
  TP.cloud.verify = function (email, code) { return call('POST', '/auth/v1/verify', { type: 'email', email: String(email).trim(), token: String(code).replace(/\D/g, '') }).then(function (t) { keep(t, String(email).trim()); }); };
  // adding a team member (approvers): makes their sign-in account so their first code works. Sends them an email from the sign-in system.
  TP.cloud.invite = function (email) { return call('POST', '/auth/v1/otp', { email: String(email).trim().toLowerCase(), create_user: true }); };
  TP.cloud.drop = function () { TP.store.del(KEY); };
  TP.cloud.signOut = function () {
    var a = auth(), done = function () { TP.store.del(KEY); (window.top || window).location.replace('login.html'); };
    if (!a) return done();
    call('POST', '/auth/v1/logout?scope=local', undefined, a.access).then(done, done);
  };
  TP.cloud.rpc = function (fn, args) { return token().then(function (tk) { return call('POST', '/rest/v1/rpc/' + fn, args || {}, tk); }); };
  // Staff and access: the first sign-in of someone added in the app makes their staff record; every sign-in returns what they may view.
  // Before golive/staff-access.sql is applied the function doesn't exist yet, and everyone keeps seeing every section.
  TP.HIDE = [];
  TP.claim = function () {
    return TP.cloud.rpc('tp_claim').then(function (r) { TP.HIDE = (r && r.perms && r.perms.hide) || []; return r; }, function (e) { if (e.status === 404) return null; throw e; });
  };

  // ---- saving: each change goes to the database in order. If one is refused, say why and reload what is really saved. ----
  var Q = Promise.resolve(), pending = 0, failed = null;
  function send(fn, args) {
    pending++;
    Q = Q.then(function () { if (!failed) return TP.cloud.rpc(fn, args); }).catch(function (e) { failed = failed || e; }).then(function () {
      if (--pending) return;
      if (failed) { var m = failed.message; failed = null; TP.store.set('flash', 'Not saved: ' + m); location.reload(); return; }
      TP.cloud.rpc('tp_stamp').then(function (s) { TP.STAMP = s; }, function () {});
    });
  }
  var put = function (coll, id, data) { send('tp_put', { p_coll: coll, p_id: String(id), p_data: data }); };
  var del = function (coll, id) { send('tp_del', { p_coll: coll, p_id: String(id) }); };
  TP.cloud.busy = function () { return pending > 0; };
  TP.cloud.idle = function () { return Q.then(function () { return pending ? TP.cloud.idle() : null; }); };
  TP.reload = function () { TP.cloud.idle().then(function () { location.reload(); }); }; // reload only after everything is saved
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var byId = function (a) { var o = {}; (a || []).forEach(function (x) { if (x && x.id) o[x.id] = x; }); return o; };
  // The page changed a shared list: work out what changed and send only that.
  TP.sync = function (k, v) {
    var old = TP.DB[k], me = TP.ME && TP.ME.name, O, N;
    if (k === 'log') { // time entries: the web timer and browser tracker are saved; desktop app days come from the tracker's own records
      var keepDesk = (v || []).filter(function (e) { return e.desk; });
      TP.store.set('deskLog', keepDesk);
      O = byId(old);
      (v || []).forEach(function (e) { if (e.desk) return; if (!e.id) e.id = 'w' + e.start; if (!O[e.id]) put('log', e.id, { task: e.task, start: e.start, end: e.end, minutes: e.minutes, idle: e.idle || 0, kept: e.kept || 0, source: e.source, shots: e.shots || 0 }); });
      TP.DB.log = v; return;
    }
    TP.DB[k] = v;
    if (k === 'manual' || k === 'otapps' || k === 'leave' || k === 'holidays') {
      O = byId(old); N = byId(v);
      Object.keys(N).forEach(function (id) { if (!O[id]) put(k, id, N[id]); else if (k !== 'holidays' && O[id].st !== N[id].st) put(k, id, { st: N[id].st }); });
      Object.keys(O).forEach(function (id) { if (!N[id]) del(k, id); });
    } else if (k === 'flags' || k === 'otrm' || k === 'paid' || k === 'avatars') {
      O = old || {}; N = v || {};
      Object.keys(N).forEach(function (id) { if (!same(O[id], N[id])) put(k, id, k === 'avatars' ? { img: N[id] } : N[id]); });
      if (k !== 'flags') Object.keys(O).forEach(function (id) { if (!(id in N)) del(k, id); });
    } else if (k === 'remarks') {
      O = old || {};
      Object.keys(v || {}).forEach(function (id) { (v[id] || []).slice((O[id] || []).length).forEach(function (r) { put('remarks', id, { text: r.text }); }); });
    } else if (k === 'chat') {
      O = old || {};
      Object.keys(v || {}).forEach(function (t) { (v[t] || []).slice((O[t] || []).length).forEach(function (m) { if (m.by === me) send('tp_chat', { p_thread: t, p_text: m.text, p_ref: m.ref || null }); }); });
    } else if (k === 'pr') {
      O = (old && old.pay) || {};
      Object.keys((v && v.pay) || {}).forEach(function (n) { var a = O[n] || {}, b = v.pay[n]; if (+a.rate !== +b.rate || a.cur !== b.cur) send('tp_rate', { p_name: n, p_rate: +b.rate, p_cur: b.cur }); });
      if (old && v && +old.otAfter !== +v.otAfter) put('settings', 'otAfter', { v: +v.otAfter });
    } else if (k === 'leaveAllow') { if (!same(old, v)) put('settings', 'leaveAllow', v); }
    else if (k === 'chatRead' && me) { if (!same((old || {})[me], (v || {})[me])) put('prefs', me + ':chatRead', v[me] || {}); }
    else if (k === 'notifSeen' && me) { if ((old || {})[me] !== (v || {})[me]) put('prefs', me + ':notifSeen', { at: v[me] || 0 }); }
  };

  // ---- screenshots: private storage, one folder per person. Shown through links that stop working after an hour. ----
  var two = function (n) { return String(n).padStart(2, '0'); };
  TP.cloud.saveShot = function (dataUrl, ts, activity, task) {
    var bin = atob(dataUrl.split(',')[1]), buf = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    var d = new Date(new Date(ts).toLocaleString('en-US', { timeZone: TP.TZN })), path = 'shots/' + TP.cloud.uid() + '/' + TP.melYmd(ts) + '/' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) + '.jpg';
    return token().then(function (tk) { return call('POST', '/storage/v1/object/time-payroll/' + path, new Blob([buf], { type: 'image/jpeg' }), tk, { 'Content-Type': 'image/jpeg' }); })
      .then(function () { return TP.cloud.rpc('tp_track_shot', { p_path: path, p_at: new Date(ts).toISOString(), p_activity: Math.round(activity), p_app: 'Browser tracker', p_title: '', p_task: task || '' }); });
  };
  // tracker days and screenshots from..to (yyyy-mm-dd) that this person is allowed to see
  TP.cloud.load = function (from, to) {
    return TP.cloud.rpc('tp_track_load', { p_from: from, p_to: to }).then(function (r) {
      var days = (r.days || []).map(function (x) { x.app = 'R2R Tracker'; return x; }), shots = r.shots || [], paths = shots.map(function (s) { return s.path; });
      if (!paths.length) return { days: days, shots: [] };
      return token().then(function (tk) { return call('POST', '/storage/v1/object/sign/time-payroll', { expiresIn: 3600, paths: paths }, tk); }).then(function (signed) {
        var url = {}; (signed || []).forEach(function (x) { if (x && x.signedURL) url[x.path] = base + '/storage/v1' + x.signedURL.replace(/^\/storage\/v1/, ''); });
        return { days: days, shots: shots.map(function (s) { return { who: s.who, at: s.at, path: s.path, activity: s.activity || 0, app: s.app || '', task: s.task || '', url: url[s.path] }; }) };
      });
    });
  };
})();
