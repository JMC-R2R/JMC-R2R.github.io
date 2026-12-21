/* Shared by the Time & Payroll pages (index, login, tracker).
 * Live: everything the team shares (hours, approvals, leave, photos, chat) is kept in the Time and Payroll database and
 * loaded after sign-in. This file holds no staff, pay or client data. Only screen preferences stay in the browser. */
(function () {
  'use strict';
  var KEY = 'tp_live_v1_';
  var TP = window.TP = {};
  TP.$ = function (s) { return document.querySelector(s); };
  TP.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var clone = function (o) { return o === undefined ? o : JSON.parse(JSON.stringify(o)); };
  // DB = what came from the database after sign-in (memory only). SHARED keys read from it, and saving one sends the change to the database.
  // TAB keys last for this browser tab only. Everything else is a screen preference kept in this browser.
  TP.DB = {};
  var SHARED = { manual: 1, otapps: 1, leave: 1, holidays: 1, flags: 1, otrm: 1, remarks: 1, paid: 1, avatars: 1, log: 1, pr: 1, ratereq: 1, leaveAllow: 1, chat: 1, chatRead: 1, notifSeen: 1 };
  var TAB = { monthHist: 1, histRun: 1, histTried: 1, flash: 1, cloudReload: 1, deskToast: 1, deskLog: 1, deskSynced: 1 };
  var box = function (k) { return TAB[k] ? sessionStorage : localStorage; };
  TP.store = {
    get: function (k, d) {
      if (SHARED[k]) return TP.DB[k] === undefined ? d : clone(TP.DB[k]);
      try { var v = box(k).getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
    },
    set: function (k, v) {
      if (SHARED[k]) { if (TP.sync) TP.sync(k, clone(v)); else TP.DB[k] = clone(v); return true; }
      try { box(k).setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    del: function (k) { if (SHARED[k]) return; try { box(k).removeItem(KEY + k); } catch (e) {} },
    key: function (k) { return KEY + k; }
  };
  TP.toast = function (m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.style.display = 'block'; clearTimeout(TP.toast.t); TP.toast.t = setTimeout(function () { t.style.display = 'none'; }, 2800); };

  // The team, approvers and start dates come from the staff list in the database (boot.js fills these after sign-in).
  TP.PEOPLE = []; TP.APPROVERS = []; TP.ACCOUNTS = []; TP.START = {}; TP.ME = null;
  TP.onTeam = function (n) { return TP.PEOPLE.some(function (p) { return p[0] === n; }); };

  // Melbourne working days, as in the Apps Script original.
  TP.TZN = 'Australia/Melbourne';
  TP.melNow = function () { try { return new Date(new Date().toLocaleString('en-US', { timeZone: TP.TZN })); } catch (e) { return new Date(); } };
  TP.ymd = function (d) { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  TP.melYmd = function (ts) { try { return TP.ymd(new Date(new Date(ts).toLocaleString('en-US', { timeZone: TP.TZN }))); } catch (e) { return TP.ymd(ts); } };
  TP.melHm = function (ts) { return new Date(ts).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: TP.TZN }); };
  TP.rng = function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // Screenshots are kept in private storage, never in the browser. cloudShots = the ones loaded for this page, with short-lived links.
  TP.cloudShots = [];
  TP.shots = function () { return TP.cloudShots; };
  TP.log = function () { return TP.store.get('log', []); };
  TP.addLog = function (e) { var l = TP.log(); l.push(e); TP.store.set('log', l); };

  // In-page confirm.
  TP.ask = function (msg, okLabel, onOk) {
    var m = document.createElement('div'); m.className = 'modal ask';
    m.innerHTML = '<div class="box" role="alertdialog" aria-modal="true"><p></p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-no>Cancel</button><button class="btn" data-ok></button></div></div>';
    m.querySelector('p').textContent = msg; m.querySelector('[data-ok]').textContent = okLabel || 'OK';
    var close = function () { m.remove(); };
    m.onclick = function (e) { if (e.target === m || e.target.hasAttribute('data-no')) close(); if (e.target.hasAttribute('data-ok')) { close(); onOk(); } };
    document.body.appendChild(m); m.querySelector('[data-ok]').focus();
  };

  // Team photos: {name: small JPEG data URL}. Initials on a coloured circle when there is no photo.
  TP.avatars = function () { return TP.store.get('avatars', {}); };
  var PCOLS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#6a4ce2', '#d6336c'];
  TP.pcol = function (name) { var k = TP.PEOPLE.map(function (p) { return p[0]; }).indexOf(name); return k >= 0 ? PCOLS[k % PCOLS.length] : TP.APPROVERS.indexOf(name) >= 0 ? '#17B4F0' : null; };
  TP.avatarHTML = function (name, size, map) {
    var a = (map || TP.avatars())[name], s = size || 32, h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    var ini = name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    var pc = TP.pcol(name) || 'hsl(' + h + ',42%,40%)'; // each person keeps their own colour (the dashboard's), shown as a soft tint
    return '<span class="av' + (a ? '' : ' tint') + '" style="width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * 0.38) + 'px;--pc:' + pc + '">' + (a ? '<img src="' + a + '" alt="">' : TP.esc(ini)) + '</span>';
  };

})();
