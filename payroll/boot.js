/* Time & Payroll: after sign-in, load what this person is allowed to see, then start the page.
 * Staff receive only their own hours and requests and no pay at all. Approvers receive everyone's, with pay. */
(function () {
  'use strict';
  var TP = window.TP, $ = TP.$, esc = TP.esc;
  TP.dk = function (ymd) { return ymd; }; TP.dymd = function (d) { return d; };
  TP.MEETMAX = 120;

  // turn the database answer into the lists the page works with
  function records(b) {
    var R = b.records || {}, me = b.me.name, D = {};
    var arr = function (k) { return (R[k] || []).map(function (r) { var o = Object.assign({}, r.data); o.id = r.id; return o; }); };
    var map = function (k, f) { var o = {}; (R[k] || []).forEach(function (r) { o[r.id] = f ? f(r.data) : r.data; }); return o; };
    ['manual', 'otapps', 'leave', 'holidays'].forEach(function (k) { D[k] = arr(k); });
    ['flags', 'otrm', 'remarks', 'paid'].forEach(function (k) { D[k] = map(k); });
    D.avatars = map('avatars', function (d) { return d.img; });
    D.weblog = arr('log').map(function (e) { e.who = e.who || me; return e; });
    var set = map('settings'), prefs = map('prefs');
    D.leaveAllow = set.leaveAllow; D.otAfter = set.otAfter ? +set.otAfter.v : 8;
    D.chatRead = {}; D.chatRead[me] = prefs[me + ':chatRead'] || {};
    D.notifSeen = {}; D.notifSeen[me] = (prefs[me + ':notifSeen'] || {}).at || 0;
    D.chat = {}; (b.chat || []).forEach(function (m) { (D.chat[m.t] = D.chat[m.t] || []).push({ by: m.by, at: m.at, text: m.text, ref: m.ref || null }); });
    D.ratereq = {};
    return D;
  }
  var SOFT = ['manual', 'otapps', 'flags', 'otrm', 'remarks', 'paid', 'avatars', 'weblog', 'leaveAllow', 'otAfter', 'chat', 'rates'], HARD = ['leave', 'holidays'];
  function apply(D, b, keys) {
    keys.forEach(function (k) {
      if (k === 'weblog') TP.DB.log = D.weblog.concat((TP.DB.log || []).filter(function (e) { return e.desk; }));
      else if (k === 'otAfter') TP.OTAFTER = D.otAfter;
      else if (k === 'rates') TP.RATES = b.rates || [];
      else TP.DB[k] = D[k];
    });
    TP.LAST = D; TP.LAST.rates = b.rates || []; TP.STAMP = b.stamp;
  }
  TP.hydrate = function (b) {
    var staff = b.staff || [], D = records(b), meta = b.meta || {};
    TP.ME = { name: b.me.name, role: b.me.approver ? 'manager' : 'staff', title: b.me.title, tracked: !!b.me.tracked, email: TP.cloud.email() };
    TP.PEOPLE = staff.filter(function (s) { return s.tracked; }).map(function (s) { return [s.name, s.title]; });
    TP.ACCOUNTS = staff.map(function (s) { return { name: s.name, role: s.approver ? 'manager' : 'staff', title: s.title }; });
    TP.APPROVERS = staff.filter(function (s) { return s.approver; }).map(function (s) { return s.name; });
    TP.START = {}; staff.forEach(function (s) { if (s.start) TP.START[s.name] = s.start; });
    TP.DB = {}; TP.DB.log = TP.store.get('deskLog', []);
    apply(D, b, SOFT.concat(HARD, ['chatRead', 'notifSeen', 'ratereq']));
    // work history: hours per day and work items. Up to range.to these are estimates from Slack, Calendar and work logs.
    TP.CLIENTS = meta.clients || {}; TP.NOTES = meta.notes || []; TP.SOURCES = meta.sources || {};
    TP.TASK_FROM = (meta.range || {}).from || TP.melYmd(Date.now()); TP.TASK_TO = (meta.range || {}).to || '';
    TP.TASKS = b.tasks || []; TP.TASKS0 = null;
    TP.DAYHOURS = {}; TP.MEETTRIM = {};
    (b.hours || []).forEach(function (h) { TP.DAYHOURS[h[0] + '|' + h[1]] = [+h[2]]; if (h[3]) TP.MEETTRIM[h[0] + '|' + h[1]] = +h[3]; });
    TP.DATAV = TP.TASK_TO + ':' + TP.TASKS.length + ':' + (b.hours || []).length;
    TP.taskOptions = function (who) {
      var seen = {}, out = [];
      TP.TASKS.slice().reverse().forEach(function (t) { if (who && t.who !== who) return; var v = t.client + ' · ' + t.task; if (!seen[v]) { seen[v] = 1; out.push(v); } });
      return out;
    };
  };
  // the rate that applied on a day (rates never change earlier months). Staff are never sent rates, so this is empty for them.
  TP.payFor = function (ymd) {
    var pay = {}; (TP.RATES || []).forEach(function (r) { if (r.from <= ymd) pay[r.name] = { rate: +r.rate, cur: r.cur, by: r.by, at: r.at }; });
    var pr = { ot: 1, otAfter: TP.OTAFTER || 8, pay: pay }; TP.DB.pr = JSON.parse(JSON.stringify(pr)); return pr;
  };

  // ---- other people's changes: checked every 45 seconds ----
  var typing = function () { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'file'; };
  var modal = function () { return !!document.querySelector('.modal:not([hidden])'); };
  function bar(msg) {
    var b = $('#syncBar'); if (!b) { b = document.createElement('div'); b.id = 'syncBar'; b.className = 'syncbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = '<span>' + esc(msg) + '</span><button class="btn sm" type="button">Refresh</button>'; b.querySelector('button').onclick = function () { TP.reload(); };
  }
  TP.poll = function () {
    if (!TP.ME || TP.cloud.busy()) return Promise.resolve();
    return TP.cloud.rpc('tp_stamp').then(function (s) {
      if (s === TP.STAMP || TP.cloud.busy()) return;
      return TP.cloud.rpc('tp_boot').then(function (b) {
        if (TP.cloud.busy()) return;
        var D = records(b), L = TP.LAST || {}, diff = function (k) { return JSON.stringify(k === 'rates' ? b.rates || [] : D[k]) !== JSON.stringify(L[k]); };
        var soft = SOFT.filter(diff), hard = HARD.filter(diff);
        if (hard.length) { // leave and holidays change which days count, so the month is rebuilt
          if (typing() || modal() || TP.store.get('trk_now', null)) { bar('Leave or holidays were updated.'); return; }
          TP.store.set('flash', 'Updated: leave or holidays changed.'); location.reload(); return;
        }
        if (!soft.length) { TP.STAMP = b.stamp; return; }
        if (typing() || modal()) return; // try again on the next check, so nothing being typed is lost
        apply(D, b, soft);
        if (TP.onData) TP.onData(soft);
      });
    }).catch(function (e) { if (e.status === 401) (window.top || window).location.replace('login.html'); });
  };

  // ---- starting a page ----
  function screen(html) { var s = $('#bootMsg'); if (!s) { s = document.createElement('div'); s.id = 'bootMsg'; s.className = 'bootmsg'; document.body.appendChild(s); } s.innerHTML = html; return s; }
  function consent(b, again) {
    var s = screen('<div class="card bootcard"><p class="eyebrow">Before you start</p><h1>How Time &amp; Payroll tracks your work</h1>' +
      '<p>Hi ' + esc(b.me.name) + '. Ready to Rank uses this to record working time and work out pay. Please read this before you use it.</p>' +
      '<h3>What is recorded, and only while your timer is running</h3><ul>' +
      '<li>your working time, and the client and task you choose</li>' +
      '<li>a screenshot of your screen every 10 minutes</li>' +
      '<li>how active the mouse and keyboard are, as a percentage. What you type is never recorded</li>' +
      '<li>on the R2R Tracker desktop app, the name of the app and window in use</li>' +
      '<li>time with no activity, which you can keep or discard, and the reason if you keep it</li></ul>' +
      '<p>Nothing is recorded while the timer is stopped.</p>' +
      '<h3>Who can see it</h3><ul><li>You see your own hours, screenshots and requests.</li>' +
      '<li>Jose and the Operations Manager see everyone\'s, so they can approve time and run payroll.</li>' +
      '<li>Other team members cannot see your records.</li></ul>' +
      '<p>If something recorded is wrong or captured something private, tell Jose or the Operations Manager, or use the chat in the app.</p>' +
      '<label class="row small check"><input type="checkbox" id="cAgree"> I have read this and agree to this tracking while my timer runs.</label>' +
      '<p class="err" id="cErr" role="alert"></p><div class="row" style="margin-top:12px"><button class="btn" id="cGo" disabled>Agree and continue</button><button class="btn ghost" id="cNo">Sign out</button></div></div>');
    s.querySelector('#cAgree').onchange = function () { s.querySelector('#cGo').disabled = !this.checked; };
    s.querySelector('#cNo').onclick = function () { TP.cloud.signOut(); };
    s.querySelector('#cGo').onclick = function () { this.disabled = true; TP.cloud.rpc('tp_consent', { p_version: TP.NOTICE }).then(again, function (e) { s.querySelector('#cErr').textContent = e.message; }); };
  }
  // run(ready, lite): lite = the tracker panel, which shows its own consent step
  TP.start = function (ready, opts) {
    opts = opts || {};
    if (!TP.cloud.connected()) { if (opts.signedOut) opts.signedOut(); else location.replace('login.html'); return; }
    TP.claim().then(function () { return TP.cloud.rpc('tp_boot'); }).then(function (b) {
      if (b.needConsent) { if (opts.consent) opts.consent(b); else consent(b, function () { location.reload(); }); return; }
      TP.hydrate(b); var m = $('#bootMsg'); if (m) m.remove(); document.body.classList.remove('booting');
      ready(b);
      if (!opts.noPoll) setInterval(TP.poll, 45000);
    }).catch(function (e) {
      if (e.status === 401) { TP.cloud.drop(); if (opts.signedOut) opts.signedOut(); else location.replace('login.html'); return; }
      if (/staff list/.test(e.message)) { TP.cloud.drop(); if (opts.signedOut) opts.signedOut('denied'); else location.replace('login.html#denied'); return; }
      screen('<div class="card bootcard"><h1>Time &amp; Payroll could not load</h1><p>' + esc(e.message) + '</p><div class="row"><button class="btn" id="bRetry">Try again</button><button class="btn ghost" id="bOut">Sign out</button></div></div>');
      $('#bRetry').onclick = function () { location.reload(); }; $('#bOut').onclick = function () { TP.cloud.signOut(); };
    });
  };
})();
