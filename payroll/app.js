/* Time & Payroll - Ready to Rank. Live: the signed-in person and everything shared come from the Time and Payroll database
 * (boot.js). Staff are sent only their own records and no pay; the database enforces who can approve what. */









(function () {
  'use strict';
  var $ = TP.$, esc = TP.esc, store = TP.store, toast = TP.toast, PEOPLE = TP.PEOPLE;
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  // ---- who is signed in ----
  var ME = TP.ME; // who signed in, with their role from the staff list
  if (!ME) { location.replace('login.html'); return; }
  var MANAGER = ME.role === 'manager'; // Jose and the Operations Manager: see everyone and approve
  var VIS = MANAGER ? PEOPLE : PEOPLE.filter(function (p) { return p[0] === ME.name; });
  var visible = function (n) { return VIS.some(function (p) { return p[0] === n; }); };
  var AV = TP.avatars(), av = function (n, s) { return TP.avatarHTML(n, s, AV); };
  var drawWho = function () { $('#who').innerHTML = av(ME.name, 28) + '<span>Signed in as <b>' + esc(ME.name) + '</b></span><span class="role">' + (MANAGER ? 'Approver' : 'Staff') + '</span>'; };
  drawWho();
  $('#signout').onclick = function () { TP.cloud.signOut(); };
  if (!MANAGER) {
    $('#lead').textContent = 'Your hours, activity and screenshots for this month\'s pay period. Flagged time and manual hours are paid once Jose or the Operations Manager approves them.';
    $('#mgrOnly').hidden = true;
  }

  // ---- R2R Tracker pop-up. A window inside the page: the Claude page blocks real browser pop-ups, this can't be blocked.
  // Drag the title bar to move it, the corner to resize it. Closing only hides it, so a running timer keeps going.
  var pop = $('#trkPop'), frame = $('#trkFrame'), PW = store.get('popwin', null);
  function placePop() {
    var w = Math.min(PW ? PW.w : 420, innerWidth - 16), h = Math.min(PW ? PW.h : 740, innerHeight - 16);
    var x = PW ? PW.x : innerWidth - w - 24, y = PW ? PW.y : 76;
    pop.style.width = w + 'px'; pop.style.height = h + 'px';
    pop.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; pop.style.top = Math.max(8, Math.min(y, innerHeight - 48)) + 'px';
  }
  function setPop(open) {
    if (open && !frame.getAttribute('src')) frame.setAttribute('src', 'tracker.html');
    if (open) { placePop(); pop.classList.remove('min'); }
    pop.hidden = !open;
    $('#sideTracker .lbl').textContent = open ? 'Hide R2R Tracker' : 'Open R2R Tracker';
    $('#openTracker').innerHTML = (open ? 'Hide' : 'Open') + ' <span class="trkw">R2R </span>Tracker';
    $('#sideTracker').title = open ? 'Hide R2R Tracker' : 'Open R2R Tracker';
    $('#openTracker').setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  // Open R2R Tracker = the desktop app, opened as the person signed in here (r2rtracker://, registered by the desktop app on Windows).
  // It connects with the same email, so everything it records arrives in this web app. No desktop app on this computer: the browser tracker below.
  var DESKTOP_DL = TP.DESKTOP_DL || null; // go-live: where R2R hosts the signed installer
  function openDesktop() {
    var link = 'r2rtracker://open?email=' + encodeURIComponent(ME.email || '') + '&name=' + encodeURIComponent(ME.name || ''), left = false;
    var onBlur = function () { left = true; }; addEventListener('blur', onBlur);
    try { var a = document.createElement('a'); a.href = link; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
    setTimeout(function () {
      removeEventListener('blur', onBlur);
      if (left) { toast('R2R Tracker desktop app opened as ' + ME.name + '. Everything it records shows here.'); return; }
      setPop(true); // nothing opened: offer the browser tracker, with how to get the desktop app
    }, 1500);
  }
  // The Claude test links can't open other apps ("this link can't be opened here"), so there the strip says how to open it instead.
  // On R2R's own hosting (TP.SUPA set) the button opens the desktop app directly.
  var CAN_LAUNCH = !!(TP.cloud && TP.cloud.on);
  function deskStrip() {
    var s = $('#deskStrip'); if (!s) { s = document.createElement('div'); s.id = 'deskStrip'; s.className = 'deskstrip'; pop.insertBefore(s, frame); }
    s.innerHTML = '<b>Use the R2R Tracker desktop app</b>' + (CAN_LAUNCH
      ? '<span>It tracks all your apps and takes the 10-minute screenshots. Sign in with ' + esc(ME.email || 'your email') + ' and it syncs here.</span>' +
        '<span class="row"><button class="btn sm" type="button" id="deskOpen">Open desktop app</button>' + (DESKTOP_DL ? '<a class="btn ghost sm" href="' + esc(DESKTOP_DL) + '" target="_blank" rel="noopener">Download for Windows</a>' : '<span class="note">Not installed? Ask Chris for the installer.</span>') + '</span>'
      : '<span>This test page can\'t open other apps. Open <b>R2R Tracker</b> from the Windows Start menu, or click the blue R icon near the clock if it is already running.</span>' +
        '<span>It tracks all your apps and takes the 10-minute screenshots. To bring its hours and screenshots in here, use <b>Screenshots → Sync from desktop app</b>. The browser tracker below still works too.</span>');
    if (CAN_LAUNCH) $('#deskOpen').onclick = openDesktop;
  }
  deskStrip();
  $('#openTracker').onclick = function () { if (!pop.hidden) { setPop(false); return; } if (CAN_LAUNCH && /Windows/.test(navigator.userAgent) && !/Mobile/.test(navigator.userAgent)) openDesktop(); else setPop(true); };
  $('#popX').onclick = function () { setPop(false); };
  $('#popMin').onclick = function () { pop.classList.toggle('min'); $('#popMin').textContent = pop.classList.contains('min') ? '+' : '–'; };
  (function () {
    var mode = null, sx, sy, r;
    function down(m) { return function (e) { if (m === 'move' && e.target.closest('button')) return; mode = m; sx = e.clientX; sy = e.clientY; r = pop.getBoundingClientRect(); frame.style.pointerEvents = 'none'; e.target.setPointerCapture(e.pointerId); e.preventDefault(); }; }
    function move(e) {
      if (!mode) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (mode === 'move') { pop.style.left = Math.max(0, Math.min(innerWidth - 80, r.left + dx)) + 'px'; pop.style.top = Math.max(0, Math.min(innerHeight - 40, r.top + dy)) + 'px'; }
      else { pop.style.width = Math.max(320, r.width + dx) + 'px'; pop.style.height = Math.max(260, r.height + dy) + 'px'; }
    }
    function up() { if (!mode) return; mode = null; frame.style.pointerEvents = ''; var b = pop.getBoundingClientRect(); PW = { x: b.left, y: b.top, w: b.width, h: pop.classList.contains('min') && PW ? PW.h : b.height }; store.set('popwin', PW); }
    [['#popBar', 'move'], ['#popGrip', 'size']].forEach(function (p) { var el = $(p[0]); el.addEventListener('pointerdown', down(p[1])); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
    addEventListener('resize', function () { if (!pop.hidden) placePop(); });
  })();

  var save = function (name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  // ---- pay period: this calendar month, cut-off on the last day ----
  var day0 = function (d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d; };
  var isBD = function (d) { return d.getDay() % 6 !== 0; };
  var lastBD = function (d) { d = day0(d); while (!isBD(d)) d.setDate(d.getDate() - 1); return d; };
  var fmt = function (d, o) { return d.toLocaleDateString('en-AU', o); };
  var NOWM = TP.melNow(), DEC_END = new Date(2026, 11, 31);
  // R2R Tracker desktop app days (synced into the log) extend the real data past the last work-log day
  var DESKD = {}; TP.log().forEach(function (e) { if (e.ymd) DESKD[e.ymd] = 1; });
  var REALTO = Object.keys(DESKD).concat([TP.TASK_TO || '', TP.ymd(NOWM)]).sort().pop();
  var CAP = REALTO ? new Date(REALTO + 'T00:00:00') : DEC_END; // real hours: Slack and Calendar to TP.TASK_TO, then the desktop app
  var ASOF = day0(NOWM > CAP ? CAP : NOWM);
  // ---- pay period picker (18/12/2026): every month with real data (from TP.TASK_FROM) can be opened; the latest is the default ----
  var PERIODS = [], LATEST = TP.ymd(ASOF).slice(0, 7);
  for (var pm = new Date((TP.TASK_FROM || TP.ymd(ASOF)).slice(0, 7) + '-01T00:00:00'); TP.ymd(pm).slice(0, 7) <= LATEST; pm.setMonth(pm.getMonth() + 1)) PERIODS.push(TP.ymd(pm).slice(0, 7));
  var PER = store.get('period', LATEST); if (PERIODS.indexOf(PER) < 0) PER = LATEST;
  var PAST = PER !== LATEST;
  // Month over month needs last month's totals. If they're missing or out of date, open last month once in the background,
  // save its totals (monthHist) and come straight back. HISTRUN = this load is only that background pass.
  var HISTRUN = store.get('histRun', null);
  if (HISTRUN && !PAST) { store.del('histRun'); HISTRUN = null; }
  if (!HISTRUN && !PAST) {
    var H0 = store.get('monthHist', {}), PPM = PERIODS[PERIODS.indexOf(PER) - 1];
    if (PPM && (!H0[PPM] || H0[PPM].v !== TP.DATAV) && store.get('histTried', null) !== TP.DATAV) { store.set('histTried', TP.DATAV); store.set('histRun', { back: PER }); store.set('period', PPM); TP.reload(); return; }
  }
  if (PAST) ASOF = new Date(+PER.slice(0, 4), +PER.slice(5, 7), 0); // a past month: the whole month, to its last day
  var MSTART = new Date(ASOF.getFullYear(), ASOF.getMonth(), 1), MEND = new Date(ASOF.getFullYear(), ASOF.getMonth() + 1, 0);
  var PFROM = TP.ymd(MSTART) > TP.TASK_FROM ? TP.ymd(MSTART) : TP.TASK_FROM, PTO = TP.ymd(ASOF) < REALTO ? TP.ymd(ASOF) : REALTO; // real data inside this period
  var dk = TP.dk; // 'Name|' + dk(ymd) keys the day hours: 'dd' in December, 'mmdd' in other months
  var workedOn = function (ymd) { var dh = TP.DAYHOURS || {}, k = dk(ymd); return !!DESKD[ymd] || Object.keys(dh).some(function (x) { return x.split('|')[1] === k && dh[x][0] > 0; }); }; // weekend days count when someone worked
  // ---- holidays off: the company holiday calendar, kept by Jose or the Operations Manager (paid or unpaid) ----
  var HOLS = store.get('holidays', []);
  var eachDay = function (from, to, f) { for (var x = new Date(from + 'T00:00:00'), e = new Date(to + 'T00:00:00'); x <= e; x.setDate(x.getDate() + 1)) f(TP.ymd(x), new Date(x)); };
  var HOLI = {}; HOLS.forEach(function (h) { eachDay(h.from, h.to, function (y) { HOLI[y] = h; }); }); // ymd -> holiday (weekdays count)
  // ---- leave: staff apply, Jose or the Operations Manager approves. Paid leave counts as a full day (half for a half day). ----
  var LTYPES = [['vac', 'Vacation leave', true], ['sick', 'Sick leave', true], ['emer', 'Emergency leave', true], ['unpaid', 'Unpaid leave', false]];
  var ltype = function (k) { return LTYPES.filter(function (t) { return t[0] === k; })[0] || LTYPES[0]; };
  function leaveList() {
    var L = store.get('leave', null);
    if (!L) L = [];

    L = L.filter(function (l) { return TP.onTeam(l.who); });
    store.set('leave', L);
    return L;
  }
  var LEAVE = leaveList(), LVD = {}, LVP = {}, LVDAY = {}; // approved and waiting leave per 'Name|ymd' (working days only)
  LEAVE.forEach(function (l) { if (l.st === 'approved' || l.st === 'pending') eachDay(l.from, l.to, function (y, x) { if (isBD(x) && !HOLI[y]) { (l.st === 'approved' ? LVD : LVP)[l.who + '|' + y] = l; if (l.st === 'approved') LVDAY[y] = 1; } }); });
  var lvDays = function (l) { var k = 0; eachDay(l.from, l.to, function (y, x) { if (isBD(x) && !HOLI[y]) k++; }); return l.half ? k / 2 : k; };
  var SHIFT = null, inShift = function (ymd) { return !!SHIFT && ymd >= SHIFT.from && ymd <= SHIFT.to; }; // scheduled 8 h shifts after the last real day
  var DAYS = []; for (var d = new Date(MSTART); d <= ASOF; d.setDate(d.getDate() + 1)) if (isBD(d) || workedOn(TP.ymd(d))) DAYS.push(new Date(d));
  var LD = DAYS.length - 1; // the last day with real hours
  for (d = new Date(ASOF.getTime() + 864e5); d <= MEND; d.setDate(d.getDate() + 1)) if (isBD(d) && (HOLI[TP.ymd(d)] || inShift(TP.ymd(d)) || LVDAY[TP.ymd(d)])) DAYS.push(new Date(d));
  var DYMD = DAYS.map(TP.ymd), NHOL = DYMD.filter(function (y, i) { return HOLI[y] && isBD(DAYS[i]); }).length, NSHIFT = DYMD.filter(function (y, i) { return i > LD && inShift(y) && !HOLI[y]; }).length;
  var LDS = LD; while (LDS > 0 && DYMD[LDS] > TP.TASK_TO) LDS--; // the last work-log day: the test samples stay on it
  var dayName = function (i) { return fmt(DAYS[i], { weekday: 'short', day: 'numeric', month: 'short' }); };
  var ymdName = function (ymd) { return fmt(new Date(ymd + 'T00:00:00'), { weekday: 'short', day: 'numeric', month: 'short' }); };
  var dayOf = function (ymd) { return DYMD.indexOf(ymd); };
  var dshort = function (ymd) { return fmt(new Date(ymd + 'T00:00:00'), { day: 'numeric', month: 'short', year: ymd.slice(0, 4) === TP.ymd(ASOF).slice(0, 4) ? undefined : 'numeric' }); };
  var rangeTxt = function (a, b) { return a === b ? dshort(a) : a.slice(0, 7) === b.slice(0, 7) ? (+a.slice(8)) + ' to ' + dshort(b) : dshort(a) + ' to ' + dshort(b); };
  var HMON = HOLS.filter(function (h) { return h.to >= TP.ymd(MSTART) && h.from <= TP.ymd(MEND); }); // holidays in this pay period
  var MONTH = fmt(ASOF, { month: 'long', year: 'numeric' }), CUTOFF = fmt(MEND, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  var WEEKS = [];
  DAYS.forEach(function (dd, i) {
    var m = new Date(dd); m.setDate(m.getDate() - (m.getDay() + 6) % 7);
    var k = TP.ymd(m), w = WEEKS[WEEKS.length - 1];
    if (!w || w.k !== k) WEEKS.push(w = { k: k, idx: [] });
    w.idx.push(i);
  });
  WEEKS.forEach(function (w) { w.label = dayName(w.idx[0]) + (w.idx.length > 1 ? ' to ' + dayName(w.idx[w.idx.length - 1]) : ''); });
  var when = function (ts) { return new Date(ts).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: TP.TZN }); };

  // ---- pay settings: each person has a rate and a pay currency (USD or AUD). Rates are placeholders. ----
  var CURS = ['USD', 'AUD'];
  var PR0 = { ot: 1, otAfter: 8, pay: {} };
  var PR = TP.payFor(TP.ymd(MEND)), EDIT = null; // rates that applied in this pay period (approvers only)
  PR.ot = 1; // overtime is paid at the same hourly rate (confirmed by Chris 16/12/2026)
  var CFG = function () { return EDIT || PR; };

  // ---- manual hours (need approval) and remarks ----
  function manual() {
    var m = store.get('manual', null);
    if (m) return m;
    return [];








  }

  // ---- OT applications (from 18 Dec 2026): every overtime needs a reason and approval from Jose or the Operations Manager,
  // applied for at least 8 hours before it starts. Pre-shift and post-shift OT: 2 hours at most each. Holiday OT and rest day OT (RDOT) up to 12 hours.
  var OT_FROM = '2026-12-18', OT_LEAD = 8;
  var OTT = [['pre', 'Pre-shift OT', 2], ['post', 'Post-shift OT', 2], ['hol', 'Holiday OT', 12], ['rd', 'Rest day OT (RDOT)', 12]];
  var ottype = function (k) { return OTT.filter(function (t) { return t[0] === k; })[0] || OTT[1]; };
  var OTA = store.get('otapps', null);
  if (!OTA) OTA = [];
  OTA = OTA.filter(function (a) { return TP.onTeam(a.who); }); store.set('otapps', OTA);
  var otHours = function (n, ymd, st) { return sum(OTA.filter(function (a) { return a.who === n && a.ymd === ymd && a.st === st; }), function (a) { return a.hours; }); };
  var tmin = function (t) { var p = String(t || '').split(':'); return p.length === 2 ? +p[0] * 60 + +p[1] : NaN; };
  var t12 = function (t) { var m = tmin(t), h = Math.floor(m / 60); return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); };

  // ---- data: the sample month plus tracker and timer entries ----
  var TSD, FLAGS, LOG, DEC, MAN, RMK, PAID, OTRM = {};
  // a desktop app task ("Client name - SEO report") to a client: matched by client name, R2R work is internal
  function deskClient(text) {
    var s = String(text).toLowerCase(), parts = String(text).split(/\s+[-–:|]\s+/), hit = null;
    Object.keys(TP.CLIENTS || {}).forEach(function (k) {
      var nm = TP.CLIENTS[k].replace(/\s*\(.*\)$/, '').toLowerCase();
      if (!hit && (s.indexOf(nm) >= 0 || s.indexOf(k.replace(/-/g, ' ')) >= 0)) hit = { ck: k, client: TP.CLIENTS[k] };
    });
    if (!hit && /\b(r2r|ready to rank|internal|admin|training)\b/.test(s)) hit = { ck: 'internal', client: (TP.CLIENTS && TP.CLIENTS.internal) || 'R2R internal' };
    if (!hit) hit = { ck: 'desk:' + parts[0].toLowerCase().trim(), client: parts[0].trim() };
    hit.task = parts.length > 1 ? parts.slice(1).join(' - ') : String(text);
    return hit;
  }
  function build() {

    TSD = {};
    PEOPLE.forEach(function (p) {
      var n = p[0];
      TSD[n] = DAYS.map(function (dd, i) {
        var r = base(dd, i), y = DYMD[i], lv = LVD[n + '|' + y], dh = TP.DAYHOURS && TP.DAYHOURS[n + '|' + dk(y)];
        if (lv && !r.holName) { // approved leave: a full day replaces the day's hours (real hours worked still count); a half day halves a scheduled shift
          if (!lv.half) r = dh && dh[0] ? { h: dh[0], act: 0, idle: 0, trk: 0, noact: 1 } : { h: 0, act: 0, idle: 0, trk: 0, off: 1, noact: 1 };
          else if (r.shift) r.h = SHIFT.h / 2;
          var t = ltype(lv.type); r.lv = lv.half ? 0.5 : 1; r.lvPaid = t[2]; r.lvName = t[1];
        }
        var mt = TP.MEETTRIM && TP.MEETTRIM[n + '|' + dk(y)]; // team meeting over 2 h: the extra minutes come off the day
        if (mt && r.h && !r.shift) { r.h = Math.max(0, +(r.h - mt / 60).toFixed(2)); r.mtrim = mt; }
        if (y > TP.TASK_TO && i <= LD && !r.holName && !r.lv) r = { h: 0, act: 0, idle: 0, trk: 0, off: 1, noact: 1 }; // after the work logs only desktop app days are real
        return r;
      });
      function base(dd, i) { // a day's recorded hours, or nothing. Never filled in. noact = no activity reading exists for the day.
        var y = DYMD[i], hd = HOLI[y], none = { h: 0, act: 0, idle: 0, trk: 0, off: 1, noact: 1 };
        if (hd) return { h: 0, act: 0, idle: 0, trk: 0, off: 1, noact: 1, hol: isBD(dd) && hd.paid ? 1 : 0, holName: hd.name, holUnpaid: !hd.paid };
        if (y < (TP.START[n] || '')) return none;
        var dh = TP.DAYHOURS && TP.DAYHOURS[n + '|' + dk(y)];
        if (!dh || !dh[0]) { if (dh) none.src = 'none'; return none; }
        return { h: +(+dh[0]).toFixed(2), act: 0, idle: 0, trk: 0, noact: 1, est: 1 };
      }
    });

    FLAGS = [];


    FLAGS = FLAGS.filter(function (f) { return TP.onTeam(f.who); }); // a one-person link keeps only that person's flags
    LOG = TP.log();
    // R2R Tracker desktop app: its day is the real record, so it replaces that day's hours and activity (not added on top)
    var DTASK = [], DTKEY = {};
    LOG.forEach(function (e) {
      if (!e.desk) return;
      var di = dayOf(e.ymd); if (di < 0 || !TSD[e.who]) return;
      var x = TSD[e.who][di], lv = x.lv ? { lv: x.lv, lvPaid: x.lvPaid, lvName: x.lvName } : {};
      x = TSD[e.who][di] = Object.assign({ h: +(e.minutes / 60).toFixed(2), act: e.act || 0, idle: 0, trk: e.minutes, desk: e }, lv, x.hol ? { hol: x.hol, holName: x.holName } : {});
      if (e.kept) FLAGS.push({ id: 'dk:' + e.who + ':' + e.ymd, who: e.who, day: di, type: 'idle', min: e.kept, note: e.kept + ' away minutes kept on the R2R Tracker desktop app' + (e.why && e.why.length ? ': ' + e.why.join('; ') : '') + '.' });
      if (e.minutes >= 30 && e.act < 50) FLAGS.push({ id: 'dl:' + e.who + ':' + e.ymd, who: e.who, day: di, type: 'low', min: 0, note: 'Activity ' + e.act + '% on the R2R Tracker desktop app (' + Math.round(e.minutes) + ' min tracked). Could be reading, calls or research.' });
      // its clients and tasks become that day's work items for client allocation and overtime evidence
      (e.tasks || []).forEach(function (t, i) {
        if (!t[0] || t[0] === 'No task' || !(t[1] > 0)) return;
        var c = deskClient(t[0]); DTKEY[e.who + '|' + e.ymd] = 1;
        DTASK.push({ id: 'dt:' + e.who + ':' + e.ymd + ':' + i, ymd: e.ymd, who: e.who, ck: c.ck, client: c.client, task: c.task, src: ['desktop'], st: 'done', mins: 0, w: t[1] });
      });
    });
    FLAGS = FLAGS.filter(function (f) { return !(TSD[f.who] && TSD[f.who][f.day] && TSD[f.who][f.day].desk) || /^d[kl]/.test(f.id); }); // a desktop day keeps only its own flags
    if (!TP.TASKS0) TP.TASKS0 = TP.TASKS || [];
    TP.TASKS = TP.TASKS0.filter(function (t) { return t.mins || !DTKEY[t.who + '|' + t.ymd]; }).concat(DTASK); // a desktop day's tasks replace that day's logged items (meetings stay)
    LOG.forEach(function (e) {
      var di = dayOf(e.ymd || TP.melYmd(e.start)); if (di < 0 || !TSD[e.who] || e.desk) return;
      TSD[e.who][di].h = +(TSD[e.who][di].h + e.minutes / 60).toFixed(2); if (e.minutes > 0) TSD[e.who][di].off = 0;
      if (e.source === 'tracker') TSD[e.who][di].trk += e.minutes;
      if (e.kept) FLAGS.push({ id: 't:' + e.who + ':' + e.end, who: e.who, day: di, type: 'idle', min: e.kept, note: e.kept + ' idle minutes kept on the ' + (e.source === 'tracker' ? 'R2R Tracker' : 'timer') + ' (' + e.task + ').' });
    });
    DEC = store.get('flags', {}); OTRM = store.get('otrm', {});
    FLAGS.forEach(function (f) { var x = DEC[f.id]; f.st = x ? x.st : 'pending'; f.by = x && x.by; });
    MAN = manual(); RMK = store.get('remarks', {}); PAID = store.get('paid', {}); AV = TP.avatars();
  }
  build();

  // ---- sums ----
  var FT = { idle: 'Idle time', manual: 'Manual time', low: 'Low activity' };
  function dayCalc(n, di) {
    var x = TSD[n][di], ymd = DYMD[di], held = 0, ded = 0, mAp = 0, mPen = 0;
    FLAGS.forEach(function (f) { if (f.who === n && f.day === di) { if (f.st === 'pending') held += f.min; else if (f.st === 'deducted') ded += f.min; } });
    MAN.forEach(function (m) { if (m.who === n && m.ymd === ymd) { if (m.st === 'approved') mAp += m.hours; else if (m.st === 'pending') mPen += m.hours; } });
    var hol = x.hol ? CFG().otAfter : 0; // a paid holiday counts as a full regular day
    var lv = x.lv && x.lvPaid ? CFG().otAfter * x.lv : 0; // approved paid leave: a full day, or half for a half day
    var ap = Math.max(0, x.h - (held + ded) / 60) + mAp + hol + lv, ot = Math.max(0, ap - CFG().otAfter), rm = OTRM[n + ':' + ymd], rmv = 0, otHeld = 0, otNo = 0, otA = 0;
    if (ymd >= OT_FROM) { // from 18 Dec 2026 all overtime needs an approved OT application; every hour worked on a rest day or holiday is overtime
      if (!isBD(DAYS[di]) || x.holName) ot = Math.max(0, ap - hol - lv);
      otA = otHours(n, ymd, 'approved');
      var nap = Math.max(0, ot - otA);
      otHeld = Math.min(nap, otHours(n, ymd, 'pending')); otNo = nap - otHeld; ap -= nap; ot -= nap;
    }
    if (rm && ot >= 0.01) { rmv = Math.min(ot, rm.h == null ? ot : rm.h); ap -= rmv; ot -= rmv; if (ot < 0.01) { ap -= ot; ot = 0; } } // only the overtime hours removed (with a remark) come off; regular hours never change
    return { x: x, ap: ap, reg: ap - ot, ot: ot, held: held / 60 + mPen + otHeld, ded: ded / 60, mAp: mAp, mPen: mPen, hol: hol, lv: lv, rmv: rmv, rm: rm, sh: x.shift ? x.h : 0, otHeld: otHeld, otNo: otNo, otA: otA };
  }
  function sumDays(n, idx) {
    var r = { t: 0, act: 0, ap: 0, reg: 0, ot: 0, held: 0, ded: 0, mAp: 0, mPen: 0, hol: 0, lv: 0, rmv: 0, sh: 0, otHeld: 0, otNo: 0 };
    idx.forEach(function (di) { var c = dayCalc(n, di); r.t += c.x.h; r.act += c.x.act; ['ap', 'reg', 'ot', 'held', 'ded', 'mAp', 'mPen', 'hol', 'lv', 'rmv', 'sh', 'otHeld', 'otNo'].forEach(function (k) { r[k] += c[k]; }); });
    var on = idx.filter(function (di) { return !TSD[n][di].off && !TSD[n][di].shift && !TSD[n][di].noact; }).length; r.act = on ? Math.round(r.act / on) : null;
    return r;
  }
  var ALL = DAYS.map(function (x, i) { return i; });
  function prTot(n) {
    var r = sumDays(n, ALL), p = CFG().pay[n] || { rate: 0, cur: 'USD' };
    r.rate = +p.rate || 0; r.cur = p.cur; r.gross = r.reg * r.rate + r.ot * r.rate * CFG().ot;
    return r;
  }
  var money = function (v, cur) { return cur + ' ' + v.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var hrs = function (v) { return v.toFixed(2) + ' h'; };
  var actC = function (a) { return a < 50 ? 'act-lo' : a < 65 ? 'act-mid' : 'act-hi'; };
  var sum = function (a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); };
  function byCur(T) { var o = {}; T.forEach(function (r) { o[r[1].cur] = (o[r[1].cur] || 0) + r[1].gross; }); return CURS.filter(function (c) { return c in o; }).map(function (c) { return [c, o[c]]; }); }

  // ---- render everything ----
  function renderAll() {
    var T = VIS.map(function (p) { return [p[0], prTot(p[0])]; }), tracked = sum(T, function (x) { return x[1].t - x[1].sh; }), shifts = sum(T, function (x) { return x[1].sh; }),
      F = FLAGS.filter(function (f) { return visible(f.who); }), M = MAN.filter(function (m) { return visible(m.who); }),
      LVW = LEAVE.filter(function (l) { return visible(l.who) && l.st === 'pending'; }).length, OTW = OTA.filter(function (a) { return visible(a.who) && a.st === 'pending'; }).length,
      wait = F.filter(function (f) { return f.st === 'pending'; }).length + M.filter(function (m) { return m.st === 'pending'; }).length + Object.keys(RREQ).filter(visible).length + LVW + OTW;
    $('#prTitle').textContent = MANAGER ? 'Overview' : 'Your overview';
    $('#dEyebrow').textContent = MONTH + (PAST ? ' · closed pay period · ': ' to date · ') + wait + ' item' + (wait === 1 ? '' : 's') + (MANAGER ? ' to review' : ' waiting for approval');
    $('#period').innerHTML = '<b>Pay period</b> 1 to ' + MEND.getDate() + ' ' + MONTH + ' · <b>Cut-off</b> ' + CUTOFF + ' (monthly) · ' + (LD + 1) + ' working day' + (LD ? 's' : '') + (PAST ? ' with recorded work (closed)' : ' so far, to ' + dayName(LD)) + (NSHIFT ? ' · <b>Shifts</b> ' + (+SHIFT.from.slice(8)) + ' to ' + (+SHIFT.to.slice(8)) + ' Dec, ' + SHIFT.h + ' h a day (' + NSHIFT + ' weekdays)' : '') + (HMON.length ? ' · <b>Holidays</b> ' + HMON.map(function (h) { return esc(h.name) + ', ' + rangeTxt(h.from, h.to) + (h.paid ? ', paid off' : ', unpaid'); }).join('; ') : '');
    DQ = { flags: F.filter(function (f) { return f.st === 'pending'; }).length, man: M.filter(function (m) { return m.st === 'pending'; }).length, rates: Object.keys(RREQ).filter(visible).length,
      ot: OTW, lv: LVW, unpaid: VIS.filter(function (p) { return !PAID[invKey(p[0])]; }).length, wait: wait };
    renderDash();
    renderAlloc(); renderTeam(); renderFlags(F); renderManual(); renderOT(); renderOTA(); renderLeave(); renderSheet(); renderPay(T); renderShots(); drawLog(); drawWho();
    renderNav(F.filter(function (f) { return f.st === 'pending'; }).length, M.filter(function (m) { return m.st === 'pending'; }).length, sum(T, function (x) { return x[1].ot; }), VIS.filter(function (p) { return !PAID[invKey(p[0])]; }).length, LVW, OTW);
    renderNotif(); chatBadge();
  }

  // ---- Overview dashboard (18/12/2026): weekly and month over month views, replacing the section tiles ----
  // Each person keeps one colour (fixed, never by rank; the order passes the colour-blind checks). Hatched = scheduled shifts and paid time off, not yet worked.

  var pcol = function (n) { return TP.pcol(n) || '#6a4ce2'; };
  var DV = store.get('dash', null) || {}; DV.v = DV.v === 'month' ? 'month' : 'week'; DV.who = DV.who || 'all';
  if (!MANAGER || (DV.who !== 'all' && !visible(DV.who))) DV.who = 'all';
  var DQ = {}, SVGN = 0;
  var ymOf = function (d) { return TP.ymd(d).slice(0, 7); };
  var monName = function (ym, o) { return fmt(new Date(ym + '-01T00:00:00'), o || { month: 'long', year: 'numeric' }); };
  var prevYM = function (ym) { var d = new Date(ym + '-01T00:00:00'); d.setMonth(d.getMonth() - 1); return ymOf(d); };
  var CYM = ymOf(MSTART), PYM = prevYM(CYM), CMON = monName(CYM, { month: 'long' }), PMON = monName(PYM, { month: 'long' });
  // pay period picker, and this period's dates wherever the page names them
  $('#perSel').innerHTML = PERIODS.slice().reverse().map(function (p) { return '<option value="' + p + '"' + (p === PER ? ' selected' : '') + '>' + monName(p) + (p === LATEST ? ' (current)' : '') + '</option>'; }).join('');
  $('#perSel').onchange = function () { store.set('period', this.value); TP.reload(); };
  var longD = function (y, o) { return fmt(new Date(y + 'T00:00:00'), o || { day: 'numeric', month: 'long', year: 'numeric' }); };
  [].forEach.call(document.querySelectorAll('.perRange'), function (e) { e.textContent = (+PFROM.slice(8)) + ' to ' + longD(PTO); });
  [].forEach.call(document.querySelectorAll('.dataRange'), function (e) { e.textContent = longD(TP.TASK_FROM, { day: 'numeric', month: 'long' }) + ' to ' + longD(TP.TASK_TO, { day: 'numeric', month: 'long' }); });
  var h1 = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };
  var money0 = function (v, cur) { return money(v, cur).replace(/\.\d\d$/, ''); };
  function dPeople() { return VIS.map(function (p) { return p[0]; }).filter(function (n) { return DV.who === 'all' || n === DV.who; }); }
  // approved hours, overtime, activity and pay over some days. Days after the last real day count as scheduled.
  function agg(people, idx) {
    var o = { ap: 0, sch: 0, ot: 0, actS: 0, actN: 0, pay: {}, days: 0, per: {} }, dset = {}; // days = days the chosen people actually had hours
    people.forEach(function (n) {
      var p = CFG().pay[n] || { rate: 0, cur: 'USD' }, r = +p.rate || 0, q = o.per[n] = { ap: 0, sch: 0, ot: 0, actS: 0, actN: 0, pay: 0, cur: p.cur };
      idx.forEach(function (di) {
        var c = dayCalc(n, di);
        if (di > LD) { q.sch += c.ap; return; }
        if (c.ap > 0.004) { dset[di] = 1; q.days = (q.days || 0) + 1; }
        q.ap += c.ap; q.ot += c.ot; q.pay += c.reg * r + c.ot * r * CFG().ot;
        if (!c.x.off && !c.x.shift && !c.x.noact) { q.actS += c.x.act; q.actN++; }
      });
      q.act = q.actN ? Math.round(q.actS / q.actN) : null;
      o.ap += q.ap; o.sch += q.sch; o.ot += q.ot; o.actS += q.actS; o.actN += q.actN; o.pay[q.cur] = (o.pay[q.cur] || 0) + q.pay;
    });
    o.days = Object.keys(dset).length; o.pd = people.reduce(function (s, n) { return s + (o.per[n].days || 0); }, 0); // pd = person-days, for fair per-day averages
    o.act = o.actN ? Math.round(o.actS / o.actN) : null;
    return o;
  }
  function dWeeks() {
    return WEEKS.map(function (w) {
      var mon = new Date(w.k + 'T00:00:00'), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
      var a = mon < MSTART ? MSTART : mon, b = sun > MEND ? MEND : sun;
      return { k: w.k, idx: w.idx, lab: a.getDate() + '–' + b.getDate() + ' ' + fmt(b, { month: 'short' }), real: w.idx.some(function (di) { return di <= LD; }) };
    });
  }
  // this month's approved hours per day, kept in the browser so next month can be compared against it
  function monthHist() {
    var H = store.get('monthHist', {}), nd = MEND.getDate(), o = { asof: ASOF.getDate(), days: nd, per: {}, v: TP.DATAV };
    VIS.forEach(function (p) {
      var n = p[0], a = agg([n], ALL).per[n], byd = {}, cum = [], c = 0;
      ALL.forEach(function (di) { if (di <= LD) byd[DAYS[di].getDate()] = (byd[DAYS[di].getDate()] || 0) + dayCalc(n, di).ap; });
      for (var d = 1; d <= nd; d++) { c += byd[d] || 0; cum.push(+c.toFixed(2)); }
      o.per[n] = { ap: +a.ap.toFixed(2), ot: +a.ot.toFixed(2), act: a.act, actN: a.actN, pay: MANAGER ? +a.pay.toFixed(2) : 0, cur: MANAGER ? a.cur : '', cum: cum };
    });
    H[CYM] = o; store.set('monthHist', H);
    return H;
  }

  // ---- chart parts (SVG). Thin marks, 4px rounded tops anchored to the baseline, a 2px gap between stacked parts, recessive grid. ----
  function niceStep(v) { if (!(v > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function nice(mx) { var st = niceStep(mx / 4); return { st: st, top: Math.max(st, Math.ceil(mx / st - 1e-9) * st) }; }
  var fmtN = function (v) { return v >= 1000 ? +(v / 1000).toFixed(1) + 'k' : String(+v.toFixed(1)); };
  var rtop = function (x, y, w, h, r) { r = Math.min(r, w / 2, h); return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z'; };
  var hatchDef = function (id) { return '<defs><pattern id="' + id + 'h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#EEF1F5"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9AA3B2" stroke-width="2"/></pattern></defs>'; };
  function grid(W, L, R, T, ph, y0) { var s = ''; for (var v = y0.st; v <= y0.top + 1e-9; v += y0.st) { var y = T + ph - v / y0.top * ph; s += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text class="yt" x="' + (L - 8) + '" y="' + (y + 4) + '">' + fmtN(v) + '</text>'; } return s + '<text class="yt" x="' + (L - 8) + '" y="' + (T + ph + 4) + '">0</text>'; }
  var tip = $('#dTip');
  function showTip(html, x, y) { tip.innerHTML = html; tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; tip.style.top = Math.max(8, y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px'; }
  function hideTip() { tip.hidden = true; }
  var tipRow = function (col, lab, val, hatch) { return '<div class="tr"><i class="sw' + (hatch ? ' hatch' : '') + '"' + (col ? ' style="background:' + col + '"' : '') + '></i><span>' + esc(lab) + '</span><b>' + val + '</b></div>'; };
  // stacked bars: cats = [{ lab, segs: [{ v, col, hatch }], total, sel, empty, tip, aria }]
  function sbar(el, cats, o) {
    var W = Math.max(280, el.clientWidth || 640), H = o.h || 260, L = 40, R = 8, T = 26, B = 30, pw = W - L - R, ph = H - T - B, id = 'dz' + (++SVGN);
    var tot = cats.map(function (c) { return sum(c.segs, function (g) { return g.v; }); }), y0 = nice(Math.max.apply(null, tot.concat([1])));
    var Y = function (v) { return T + ph - v / y0.top * ph; }, bw = pw / cats.length, w = Math.max(10, Math.min(o.bar || 56, bw * 0.56));
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria) + '">' + hatchDef(id) + grid(W, L, R, T, ph, y0);
    cats.forEach(function (c, i) {
      var x0 = L + bw * i, cx = x0 + bw / 2, x = cx - w / 2, acc = 0, segs = c.segs.filter(function (g) { return g.v > 0.004; }), b = '';
      if (c.sel) b += '<rect class="selbg" x="' + (x0 + 3) + '" y="' + (T - 22) + '" width="' + (bw - 6) + '" height="' + (ph + 22 + B - 2) + '" rx="8"/>';
      if (c.empty) b += '<line class="emptyl" x1="' + x + '" x2="' + (x + w) + '" y1="' + (T + ph - 1) + '" y2="' + (T + ph - 1) + '"/><text class="emptyt" x="' + cx + '" y="' + (T + ph - 10) + '">' + esc(c.empty) + '</text>';
      segs.forEach(function (g, j) {
        var ya = Y(acc + g.v), yb = Y(acc) - (j ? 2 : 0), hh = Math.max(0.5, yb - ya), fill = g.hatch ? 'url(#' + id + 'h)' : g.col; acc += g.v;
        b += j === segs.length - 1 ? '<path d="' + rtop(x, ya, w, hh, 4) + '" fill="' + fill + '"/>' : '<rect x="' + x + '" y="' + ya + '" width="' + w + '" height="' + hh + '" fill="' + fill + '"/>';
      });
      if (acc > 0 && c.total != null) b += '<text class="vt" x="' + cx + '" y="' + (Y(acc) - 7) + '">' + c.total + '</text>';
      b += '<text class="xt' + (c.sel ? ' on' : '') + '" x="' + cx + '" y="' + (H - 9) + '">' + esc(c.lab) + '</text>';
      b += '<rect class="hit' + (o.onSel ? ' sel' : '') + '" data-i="' + i + '" x="' + x0 + '" y="' + (T - 22) + '" width="' + bw + '" height="' + (ph + 22 + B) + '" tabindex="0" role="button" aria-label="' + esc(c.aria || c.lab) + '"/>';
      s += '<g class="bar" data-g="' + i + '">' + b + '</g>';
    });
    el.innerHTML = s + '<line class="bl" x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '"/></svg>';
    var hl = function (i) { el.classList.toggle('hovering', i >= 0); [].forEach.call(el.querySelectorAll('g.bar'), function (g) { g.classList.toggle('hov', +g.dataset.g === i); }); };
    el.onmousemove = function (e) { var t = e.target.closest('[data-i]'); if (!t) { hideTip(); hl(-1); return; } showTip(cats[+t.dataset.i].tip, e.clientX, e.clientY); hl(+t.dataset.i); };
    el.onmouseleave = function () { hideTip(); hl(-1); };
    el.onfocusin = function (e) { var t = e.target.closest('[data-i]'); if (!t) return; var r = t.getBoundingClientRect(); showTip(cats[+t.dataset.i].tip, r.left + r.width / 2, r.top + 30); hl(+t.dataset.i); };
    el.onfocusout = function () { hideTip(); hl(-1); };
    el.onclick = function (e) { var t = e.target.closest('[data-i]'); if (t && o.onSel) { hideTip(); o.onSel(+t.dataset.i); } };
    el.onkeydown = function (e) { var t = e.target.closest('[data-i]'); if (t && o.onSel && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.onSel(+t.dataset.i); } };
  }
  // lines over the days of a month: ser = [{ lab, col, dash, pts: [[day, value]], end }], with a crosshair and tooltip
  function lchart(el, ser, nd, o) {
    var W = Math.max(280, el.clientWidth || 640), H = o.h || 260, L = 40, R = 74, T = 18, B = 30, pw = W - L - R, ph = H - T - B, id = 'dz' + (++SVGN);
    var mx = 1; ser.forEach(function (s) { s.pts.forEach(function (p) { if (p[1] > mx) mx = p[1]; }); s.map = {}; s.pts.forEach(function (p) { s.map[p[0]] = p[1]; }); });
    var y0 = nice(mx), X = function (d) { return L + (d - 1) / (nd - 1) * pw; }, Y = function (v) { return T + ph - v / y0.top * ph; };
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria) + '">' + grid(W, L, R, T, ph, y0);
    [1, 8, 15, 22, nd].forEach(function (d) { s += '<text class="xt" x="' + X(d) + '" y="' + (H - 9) + '">' + d + ' ' + esc(o.mon) + '</text>'; });
    if (o.today) s += '<line class="todayl" x1="' + X(o.today) + '" x2="' + X(o.today) + '" y1="' + T + '" y2="' + (T + ph) + '"/><text class="todayt" x="' + (X(o.today) + 4) + '" y="' + (T + 10) + '">' + esc(o.todayLab) + '</text>';
    var ends = [];
    ser.forEach(function (sr) {
      if (!sr.pts.length) return;
      s += '<path class="ln" d="' + sr.pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('') + '" stroke="' + sr.col + '"' + (sr.dash ? ' stroke-dasharray="6 5"' : '') + '/>';
      var lp = sr.pts[sr.pts.length - 1];
      if (sr.end) { s += '<circle class="mk0" cx="' + X(lp[0]) + '" cy="' + Y(lp[1]) + '" r="4" fill="' + sr.col + '"/>'; ends.push({ x: X(lp[0]) + 8, y: Y(lp[1]) + 4, t: sr.end }); }
    });
    ends.sort(function (a, b) { return a.y - b.y; }).forEach(function (e, k, a) { if (k && e.y - a[k - 1].y < 14 && Math.abs(e.x - a[k - 1].x) < 70) e.y = a[k - 1].y + 14; s += '<text class="endl" x="' + e.x + '" y="' + e.y + '">' + esc(e.t) + '</text>'; });
    s += '<line class="xh" id="' + id + 'x" x1="0" x2="0" y1="' + T + '" y2="' + (T + ph) + '" visibility="hidden"/>';
    ser.forEach(function (sr, j) { s += '<circle class="mk" data-s="' + j + '" r="4" fill="' + sr.col + '" visibility="hidden"/>'; });
    s += '<line class="bl" x1="' + L + '" x2="' + (L + pw) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '"/><rect class="ov" x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" tabindex="0" aria-label="' + esc(o.aria) + '. Use the left and right arrow keys to read each day."/></svg>';
    el.innerHTML = s;
    var svg = el.querySelector('svg'), xh = svg.getElementById(id + 'x'), mk = svg.querySelectorAll('.mk'), cur = null;
    function at(d, cx, cy) {
      d = Math.max(1, Math.min(nd, d)); cur = d; xh.setAttribute('x1', X(d)); xh.setAttribute('x2', X(d)); xh.setAttribute('visibility', 'visible');
      var rows = '';
      ser.forEach(function (sr, j) { var v = sr.map[d]; if (v == null) { mk[j].setAttribute('visibility', 'hidden'); return; } mk[j].setAttribute('cx', X(d)); mk[j].setAttribute('cy', Y(v)); mk[j].setAttribute('visibility', 'visible'); rows += tipRow(sr.col, sr.lab, h1(v) + ' h'); });
      showTip('<p class="th">' + esc(o.tipDay(d)) + '</p>' + (rows || '<p class="tn">No hours on this day</p>'), cx, cy);
    }
    function off() { cur = null; hideTip(); xh.setAttribute('visibility', 'hidden'); [].forEach.call(mk, function (m) { m.setAttribute('visibility', 'hidden'); }); }
    var ov = svg.querySelector('.ov');
    ov.onmousemove = function (e) { var r = svg.getBoundingClientRect(); at(Math.round((e.clientX - r.left - L) / pw * (nd - 1)) + 1, e.clientX, e.clientY); };
    ov.onmouseleave = off; ov.onblur = off;
    ov.onkeydown = function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); var d = (cur || o.today || 1) + (e.key === 'ArrowRight' ? 1 : -1), r = svg.getBoundingClientRect(); at(d, r.left + X(Math.max(1, Math.min(nd, d))), r.top + T + 20); };
  }
  var legend = function (items) { return items.map(function (i) { return '<span class="lg' + (i.off ? ' off' : '') + '"><i class="' + (i.kind || 'sw') + '"' + (i.col ? ' style="--c:' + i.col + '"' : '') + '></i>' + esc(i.lab) + '</span>'; }).join(''); };
  var dtable = function (head, rows) { return '<table class="t"><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="n"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.c.map(function (c, i) { return '<td' + (i ? ' class="n"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; };
  var who = function (n) { return '<span class="pn"><i class="dot" style="--c:' + pcol(n) + '"></i>' + av(n, 22) + '<b>' + esc(n) + '</b></span>'; };
  // change against the comparison period: arrow and words, never colour alone
  function chg(cur, prev, kind) {
    if (cur == null || prev == null) return '<span class="dd na">No comparison</span>';
    var d = kind === 'pts' ? cur - prev : prev ? (cur - prev) / prev * 100 : null;
    if (d == null) return '<span class="dd na">No comparison</span>';
    var dir = Math.abs(d) < 0.5 ? 'flat' : d > 0 ? 'up' : 'down', txt = kind === 'pts' ? Math.abs(Math.round(d)) + ' pts' : Math.abs(d).toFixed(0) + '%';
    return '<span class="dd ' + dir + '"><i aria-hidden="true">' + (dir === 'up' ? '▲' : dir === 'down' ? '▼' : '■') + '</i>' + (dir === 'flat' ? 'No change' : (dir === 'up' ? 'Up ' : 'Down ') + txt) + '</span>';
  }
  var kpi = function (lab, val, change, sub, cls) { if (cls === 'money' && !MANAGER) return ''; return '<div class="dk' + (cls ? ' ' + cls : '') + '"><span class="dkl">' + lab + '</span><b>' + val + '</b><span class="dkc">' + (change || '') + '</span><span class="dks">' + (sub || '') + '</span></div>'; };
  var payTxt = function (p) { var k = CURS.filter(function (c) { return p[c] > 0.004; }); return k.length ? k.map(function (c) { return money0(p[c], c); }).join('<br>') : '-'; };
  var payOne = function (p) { var k = CURS.filter(function (c) { return p[c] > 0.004; }); return k.length === 1 ? p[k[0]] : null; };

  function renderDash() {
    var sec = $('#secOverview'); if (!sec || sec.hidden) return;
    var people = dPeople(), team = DV.who === 'all' && people.length > 1;
    $('#dWho').hidden = !MANAGER || VIS.length < 2;
    $('#dWho').innerHTML = '<option value="all">All team</option>' + VIS.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (DV.who === p[0] ? ' selected' : '') + '>' + esc(p[0]) + '</option>'; }).join('');
    [].forEach.call(document.querySelectorAll('.dseg button'), function (b) { b.setAttribute('aria-pressed', b.dataset.dv === DV.v ? 'true' : 'false'); });
    var legP = people.map(function (n) { return { lab: n, col: pcol(n) }; }), H = monthHist();
    if (DV.v === 'week') dashWeek(people, team, legP); else dashMonth(people, team, legP, H);
    renderQueue(); renderNext();
  }

  function dashWeek(people, team, legP) {
    var W = dWeeks().filter(function (w) { var a = agg(people, w.idx); return a.ap + a.sch > 0.004; });
    if (!W.length) { $('#dKpi').innerHTML = ''; $('#dMain').innerHTML = '<p class="note">No hours yet.</p>'; return; }
    var si = W.map(function (w) { return w.k; }).indexOf(DV.wk); if (si < 0) si = W.map(function (w) { return w.idx.indexOf(LD) >= 0; }).lastIndexOf(true); if (si < 0) si = W.length - 1;
    var w = W[si], pw = si > 0 ? W[si - 1] : null, A = agg(people, w.idx), P = pw && pw.real ? agg(people, pw.idx) : null;
    var perDay = P && A.days !== P.days, nP = people.length;
    var norm = function (o, v) { return perDay ? (o.pd ? v / o.pd : 0) : v; };
    var vs = P ? (perDay ? (team ? "per person per day, vs " : "per working day, vs ") : "vs ") + pw.lab : 'first week of the month';
    var dayAvg = function (o) { return o.pd ? o.ap / o.pd : 0; };
    if (w.real) {
      $('#dKpi').innerHTML = kpi('Approved hours', h1(A.ap), P ? chg(norm(A, A.ap), norm(P, P.ap)) + ' <span class="vs">' + vs + '</span>' : '', w.lab + ' · ' + A.days + ' working day' + (A.days === 1 ? '' : 's') + (A.sch ? ' · +' + h1(A.sch) + ' h scheduled' : ''), 'lead')
        + kpi('Average day', h1(dayAvg(A)) + '<small> h</small>', P ? chg(dayAvg(A), dayAvg(P)) + ' <span class="vs">vs ' + pw.lab + '</span>' : '', team ? 'per person per working day' : 'per working day')
        + kpi('Average activity', A.act == null ? '-' : A.act + '<small>%</small>', P ? chg(A.act, P.act, 'pts') + ' <span class="vs">vs ' + pw.lab + '</span>' : '', 'keyboard and mouse')
        + kpi('Overtime', h1(A.ot) + '<small> h</small>', P ? chg(norm(A, A.ot), norm(P, P.ot)) + ' <span class="vs">' + vs + '</span>' : '', 'approved overtime')
        + kpi(MANAGER && team ? 'Payroll' : 'Pay', payTxt(A.pay), P && payOne(A.pay) != null && payOne(P.pay) != null ? chg(norm(A, payOne(A.pay)), norm(P, payOne(P.pay))) + ' <span class="vs">' + vs + '</span>' : '', 'gross, approved hours', 'money');
    } else {
      $('#dKpi').innerHTML = kpi('Scheduled hours', h1(A.sch), '<span class="dd na">Not worked yet</span>', w.lab + ' · shifts and paid holidays', 'lead') + kpi('Average day', '-', '', 'once the week is worked') + kpi('Average activity', '-', '', 'once the week is worked') + kpi('Overtime', '-', '', 'needs an approved OT application') + kpi('Pay', '-', '', 'paid on approved hours', 'money');
    }
    var anySch = W.some(function (x) { return agg(people, x.idx).sch > 0.004; });
    $('#dMainT').textContent = 'Approved hours by week';
    $('#dMainS').textContent = CMON + ' ' + ASOF.getFullYear() + (team ? ', stacked by person' : '') + '. Select a week to compare it with the week before.';
    $('#dMainLeg').innerHTML = legend((team || people.length === 1 ? legP : []).concat(anySch ? [{ lab: 'Scheduled shifts and paid holidays', kind: 'sw hatch' }] : []));
    var cats = W.map(function (x, i) {
      var a = agg(people, x.idx), segs = people.map(function (n) { return { v: a.per[n].ap, col: pcol(n) }; }).concat([{ v: a.sch, hatch: 1 }]);
      return { lab: x.lab, segs: segs, sel: i === si, total: h1(a.ap + a.sch), aria: x.lab + ': ' + h1(a.ap) + ' approved hours' + (a.sch ? ', ' + h1(a.sch) + ' scheduled' : ''),
        tip: '<p class="th">' + esc(x.lab) + '</p>' + people.map(function (n) { return tipRow(pcol(n), n, h1(a.per[n].ap) + ' h'); }).join('') + (a.sch > 0.004 ? tipRow(null, 'Scheduled', h1(a.sch) + ' h', 1) : '') + '<div class="tr tot"><span>Total</span><b>' + h1(a.ap + a.sch) + ' h</b></div>' };
    });
    sbar($('#dMain'), cats, { h: 340, aria: 'Approved hours by week, ' + CMON, onSel: function (i) { DV.wk = W[i].k; store.set('dash', DV); renderDash(); } });
    $('#dMainTbl').innerHTML = dtable(['Week'].concat(people, anySch ? ['Scheduled'] : [], ['Total']), W.map(function (x) { var a = agg(people, x.idx); return { c: [x.lab].concat(people.map(function (n) { return h1(a.per[n].ap); }), anySch ? [h1(a.sch)] : [], ['<b>' + h1(a.ap + a.sch) + '</b>']) }; }));
    // day by day in the chosen week
    var dc = w.idx.map(function (di) {
      var segs = people.map(function (n) { var c = dayCalc(n, di); return { v: di > LD ? 0 : c.ap, col: pcol(n) }; }), sch = di > LD ? sum(people, function (n) { return dayCalc(n, di).ap; }) : 0, t = sum(segs, function (g) { return g.v; }) + sch;
      var lab = fmt(DAYS[di], { weekday: 'short' }) + ' ' + DAYS[di].getDate(), hol = HOLI[DYMD[di]];
      return { lab: lab, segs: segs.concat([{ v: sch, hatch: 1 }]), total: t ? h1(t) : null, empty: t ? null : hol ? 'Holiday' : 'Off', aria: dayName(di) + ': ' + h1(t) + ' hours',
        tip: '<p class="th">' + esc(dayName(di)) + (hol ? ' · ' + esc(hol.name) : di > LD ? ' · scheduled' : '') + '</p>' + people.map(function (n) { var c = dayCalc(n, di); return tipRow(di > LD ? null : pcol(n), n, h1(c.ap) + ' h', di > LD); }).join('') };
    });
    $('#dSubT').textContent = 'Day by day, ' + w.lab;
    $('#dSubS').textContent = 'Approved hours each day of the selected week' + (team ? ', stacked by person' : '') + '.';
    $('#dSubLeg').innerHTML = legend((team || people.length === 1 ? legP : []).concat(w.idx.some(function (di) { return di > LD; }) ? [{ lab: 'Scheduled', kind: 'sw hatch' }] : []));
    sbar($('#dSub'), dc, { aria: 'Approved hours per day, ' + w.lab, bar: 40, h: 230 });
    $('#dSubTbl').innerHTML = dtable(['Day'].concat(people), w.idx.map(function (di) { return { c: [dayName(di) + (di > LD ? ' (scheduled)' : '')].concat(people.map(function (n) { return h1(dayCalc(n, di).ap); })) }; }));
    // people: this week against last week
    $('#dPplT').textContent = team ? 'Team this week' : 'This week';
    $('#dPplS').textContent = w.lab + (P ? ' compared with ' + pw.lab + (perDay ? ' (' + A.days + ' and ' + P.days + ' working days, so change is per working day)' : '') : '');
    var rows = people.map(function (n) {
      var a = A.per[n], b = P && P.per[n];
      return { c: [who(n), h1(w.real ? a.ap : a.sch) + (w.real ? '' : ' <small>sched.</small>'), b ? h1(b.ap) : '-', b ? chg(perDay ? a.ap / (a.days || 1) : a.ap, perDay ? b.ap / (b.days || 1) : b.ap) : '-', a.act == null ? '-' : a.act + '%', h1(a.ot), w.real ? money0(a.pay, a.cur) : '-'] };
    });
    if (team) rows.push({ cls: 'total', c: ['<b>Total</b>', '<b>' + h1(w.real ? A.ap : A.sch) + '</b>', P ? '<b>' + h1(P.ap) + '</b>' : '-', P ? chg(norm(A, A.ap), norm(P, P.ap)) : '-', A.act == null ? '-' : A.act + '%', h1(A.ot), w.real ? payTxt(A.pay) : '-'] });
    $('#dPpl').innerHTML = dtable(['Person', w.lab, P ? pw.lab : 'Week before', perDay ? 'Change per day' : 'Change', 'Activity', 'Overtime'].concat(MANAGER ? ['Pay'] : []), MANAGER ? rows : rows.map(function (r) { var o = Object.assign({}, r); o.c = r.c.slice(0, -1); return o; })).replace(/^<table class="t">|<\/table>$/g, '');
  }

  function dashMonth(people, team, legP, H) {
    var A = agg(people, ALL), prev = H[PYM], nd = MEND.getDate(), today = ASOF.getDate();
    var pv = prev ? (function () { var o = { ap: 0, ot: 0, actS: 0, actN: 0, pay: {}, same: 0, n: 0 }; people.forEach(function (n) { var q = prev.per[n]; if (!q) return; o.n++; o.ap += q.ap; o.ot += q.ot; o.actS += (q.act || 0) * (q.actN || 0); o.actN += q.actN || 0; o.pay[q.cur] = (o.pay[q.cur] || 0) + q.pay; o.same += q.cum[Math.min(today, q.cum.length) - 1] || 0; }); o.act = o.actN ? Math.round(o.actS / o.actN) : null; return o.n ? o : null; })() : null;
    var vsP = ' <span class="vs">vs ' + PMON + '</span>', noP = '<span class="dd na">No ' + PMON + ' data</span>';
    $('#dKpi').innerHTML = kpi('Approved hours', h1(A.ap), pv ? chg(A.ap, pv.same) + ' <span class="vs">vs ' + PMON + ' at day ' + today + '</span>' : noP, 'to ' + fmt(ASOF, { day: 'numeric', month: 'short' }) + ' · ' + A.days + ' working days', 'lead')
      + kpi('Projected for ' + CMON, h1(A.ap + A.sch) + '<small> h</small>', pv ? chg(A.ap + A.sch, pv.ap) + vsP : noP, A.sch ? 'incl. ' + h1(A.sch) + ' h scheduled shifts and paid holidays' : 'nothing scheduled')
      + kpi('Average activity', A.act == null ? '-' : A.act + '<small>%</small>', pv ? chg(A.act, pv.act, 'pts') + vsP : noP, 'keyboard and mouse')
      + kpi('Overtime', h1(A.ot) + '<small> h</small>', pv ? chg(A.ot, pv.ot) + vsP : noP, 'approved overtime, month to date')
      + kpi(MANAGER && team ? 'Payroll so far' : 'Pay so far', payTxt(A.pay), pv && payOne(A.pay) != null && payOne(pv.pay) != null ? chg(payOne(A.pay), payOne(pv.pay)) + vsP : noP, 'gross, approved hours', 'money');
    // pace: hours added up day by day, this month against last month
    var byd = {}, sch = {}; ALL.forEach(function (di) { var d = DAYS[di].getDate(), v = sum(people, function (n) { return dayCalc(n, di).ap; }); if (di <= LD) byd[d] = (byd[d] || 0) + v; else sch[d] = (sch[d] || 0) + v; });
    var cum = [], c = 0, d; for (d = 1; d <= today; d++) { c += byd[d] || 0; cum.push([d, c]); }
    var proj = [[today, c]]; for (d = today + 1; d <= nd; d++) { c += sch[d] || 0; proj.push([d, c]); }
    var pc = []; if (prev) for (d = 1; d <= nd; d++) { var v = 0, any = false; people.forEach(function (n) { var q = prev.per[n]; if (q && q.cum.length) { any = true; v += q.cum[Math.min(d, q.cum.length) - 1]; } }); if (any) pc.push([d, v]); }
    var CC = '#257de0', PC = '#8C93A0', CLAB = CMON + ' to date', PLAB = CMON + ' projected', OLAB = PMON;
    $('#dMainT').textContent = 'Month-to-date pace';
    $('#dMainS').textContent = 'Approved hours added up day by day' + (team ? ' for the team' : '') + ', ' + CMON + (prev ? ' against ' + PMON : '') + '. The dashed line adds scheduled shifts and paid holidays.';
    $('#dMainLeg').innerHTML = legend([{ lab: CLAB, col: CC, kind: 'ln' }, { lab: PLAB, col: CC, kind: 'ln dash' }, prev ? { lab: OLAB, col: PC, kind: 'ln' } : { lab: OLAB + ': no tracked data (tracking started 1 ' + fmt(MSTART, { month: 'short' }) + ')', col: PC, kind: 'ln', off: 1 }]);
    var ser = [{ lab: CLAB, col: CC, pts: cum, end: h1(cum[cum.length - 1][1]) + ' h' }, { lab: PLAB, col: CC, dash: 1, pts: proj, end: proj.length > 1 ? h1(proj[proj.length - 1][1]) + ' h' : null }];
    if (pc.length) ser.push({ lab: OLAB, col: PC, pts: pc, end: h1(pc[pc.length - 1][1]) + ' h' });
    lchart($('#dMain'), ser, nd, { h: 340, aria: 'Month-to-date approved hours, ' + CMON, mon: fmt(MSTART, { month: 'short' }), today: today, todayLab: 'Today', tipDay: function (x) { return x + ' ' + CMON + (x > today ? ' · projected' : ''); } });
    $('#dMainTbl').innerHTML = dtable(['Day', CLAB, PLAB].concat(pc.length ? [OLAB] : []), proj.concat(cum).sort(function (a, b) { return a[0] - b[0]; }).filter(function (p, i, a) { return !i || a[i - 1][0] !== p[0]; }).map(function (p) { var dd = p[0], cv = dd <= today ? cum[dd - 1][1] : null, pv2 = dd >= today ? proj[dd - today][1] : null; return { c: [dd + ' ' + fmt(MSTART, { month: 'short' }), cv == null ? '-' : h1(cv), pv2 == null ? '-' : h1(pv2)].concat(pc.length ? [pc[dd - 1] ? h1(pc[dd - 1][1]) : '-'] : []) }; }));
    // months side by side, by person
    var mcats = [prev ? { ym: PYM, per: prev.per } : null, { ym: CYM }].map(function (m, i) {
      if (!m) return { lab: monName(PYM, { month: 'short', year: 'numeric' }), segs: [], empty: 'No data', tip: '<p class="th">' + esc(monName(PYM)) + '</p><p class="tn">No tracked data. Tracking started 1 ' + esc(fmt(MSTART, { month: 'short', year: 'numeric' })) + '.</p>' };
      var cur = m.ym === CYM, segs = people.map(function (n) { return { v: cur ? A.per[n].ap : (m.per[n] ? m.per[n].ap : 0), col: pcol(n) }; });
      if (cur) segs.push({ v: A.sch, hatch: 1 });
      var t = sum(segs, function (g) { return g.v; });
      return { lab: monName(m.ym, { month: 'short', year: 'numeric' }), segs: segs, sel: cur, total: h1(t), aria: monName(m.ym) + ': ' + h1(t) + ' hours',
        tip: '<p class="th">' + esc(monName(m.ym)) + (cur ? ' · to date' : '') + '</p>' + people.map(function (n) { return tipRow(pcol(n), n, h1(segs[people.indexOf(n)].v) + ' h'); }).join('') + (cur && A.sch > 0.004 ? tipRow(null, 'Scheduled', h1(A.sch) + ' h', 1) : '') + '<div class="tr tot"><span>Total</span><b>' + h1(t) + ' h</b></div>' };
    });
    $('#dSubT').textContent = 'Hours by month';
    $('#dSubS').textContent = 'Approved hours each month' + (team ? ', stacked by person' : '') + '. ' + CMON + ' includes what is scheduled to the end of the month.';
    $('#dSubLeg').innerHTML = legend((team || people.length === 1 ? legP : []).concat(A.sch ? [{ lab: 'Scheduled shifts and paid holidays', kind: 'sw hatch' }] : []));
    sbar($('#dSub'), mcats, { aria: 'Approved hours by month', bar: 72, h: 230 });
    $('#dSubTbl').innerHTML = dtable(['Month'].concat(people, ['Scheduled', 'Total']), mcats.map(function (m) { return { c: [m.lab].concat(m.segs.length ? people.map(function (n, i) { return h1(m.segs[i].v); }).concat([m.segs[people.length] ? h1(m.segs[people.length].v) : '-', '<b>' + m.total + '</b>']) : people.map(function () { return '-'; }).concat(['-', 'No data'])) }; }));
    $('#dPplT').textContent = team ? 'Team, month over month' : 'Month over month';
    $('#dPplS').textContent = CMON + ' to ' + fmt(ASOF, { day: 'numeric', month: 'short' }) + ' against ' + PMON + (prev ? ' at the same day' : ' (no data: tracking started 1 ' + fmt(MSTART, { month: 'short' }) + ')') + '.';
    var rows = people.map(function (n) {
      var a = A.per[n], q = prev && prev.per[n], same = q ? q.cum[Math.min(today, q.cum.length) - 1] : null;
      return { c: [who(n), q ? h1(same) : '-', h1(a.ap), q ? chg(a.ap, same) : '-', h1(a.ap + a.sch), a.act == null ? '-' : a.act + '%', h1(a.ot)] };
    });
    if (team) rows.push({ cls: 'total', c: ['<b>Total</b>', pv ? '<b>' + h1(pv.same) + '</b>' : '-', '<b>' + h1(A.ap) + '</b>', pv ? chg(A.ap, pv.same) : '-', '<b>' + h1(A.ap + A.sch) + '</b>', A.act == null ? '-' : A.act + '%', h1(A.ot)] });
    $('#dPpl').innerHTML = dtable(['Person', PMON, CMON + ' to date', 'Change', CMON + ' projected', 'Activity', 'Overtime'], rows).replace(/^<table class="t">|<\/table>$/g, '');
  }

  // needs attention: what is waiting, each opens its section
  function renderQueue() {
    $('#dQT').textContent = MANAGER ? 'Needs attention' : 'Waiting for approval';
    $('#dQS').textContent = DQ.wait ? DQ.wait + ' item' + (DQ.wait === 1 ? '' : 's') + (MANAGER ? ' to review' : ' with Jose or the Operations Manager') : 'Nothing waiting. All clear.';
    var R = [[DQ.flags, 'Flags', 'Idle time and low activity', 'secFlags'], [DQ.man, 'Manual hours', 'Time added by hand', 'secManual'], [DQ.ot, 'OT applications', 'Overtime needs approval first', 'secOT'],
      [DQ.lv, 'Leave requests', 'Vacation, sick and emergency', 'secLeave'], [DQ.rates, 'Rate changes', 'Requested pay rate changes', 'secPay'], [DQ.unpaid, 'Unpaid invoices', MONTH, 'secPay', 1]];
    R.sort(function (a, b) { return (b[0] > 0) - (a[0] > 0); });
    $('#dQueue').innerHTML = R.map(function (r) {
      var on = r[0] > 0, st = on ? (r[4] ? 'info' : 'warn') : 'ok';
      return '<button type="button" class="dqi ' + st + '" data-go="' + r[3] + '"><i class="ic" aria-hidden="true">' + (st === 'ok' ? '✓' : st === 'warn' ? '!' : 'i') + '</i><span class="dqt"><b>' + r[1] + '</b><small>' + (on ? esc(r[2]) : 'Nothing waiting') + '</small></span><em>' + (r[0] || 0) + '</em><span class="chev" aria-hidden="true">›</span></button>';
    }).join('');
  }
  // coming up: holidays, scheduled shifts, leave and OT from today
  function renderNext() {
    var today = TP.ymd(NOWM), it = [];
    HOLS.forEach(function (h) { if (h.to >= today) it.push([h.from, esc(h.name), rangeTxt(h.from, h.to) + (h.paid ? ' · paid holiday' : ' · unpaid holiday'), 'secLeave']); });
    if (SHIFT && SHIFT.to >= today) it.push([SHIFT.from > today ? SHIFT.from : today, 'Scheduled shifts', rangeTxt(SHIFT.from, SHIFT.to) + ' · ' + SHIFT.h + ' h a weekday', 'secSheet']);
    LEAVE.forEach(function (l) { if (visible(l.who) && l.to >= today && (l.st === 'approved' || l.st === 'pending')) it.push([l.from, esc(l.who) + ' · ' + ltype(l.type)[1], rangeTxt(l.from, l.to) + (l.half ? ' (half day)' : '') + ' · ' + (l.st === 'pending' ? 'waiting' : 'approved'), 'secLeave']); });
    OTA.forEach(function (a) { if (visible(a.who) && a.ymd >= today && (a.st === 'approved' || a.st === 'pending')) it.push([a.ymd, esc(a.who) + ' · ' + ottype(a.type)[1], t12(a.start) + ' to ' + t12(a.end) + ' · ' + (a.st === 'pending' ? 'waiting' : 'approved'), 'secOT']); });
    it.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    $('#dNext').innerHTML = it.slice(0, 5).map(function (x) { var dt = new Date(x[0] + 'T00:00:00'); return '<button type="button" class="dqi next" data-go="' + x[3] + '"><span class="dch"><b>' + dt.getDate() + '</b><small>' + fmt(dt, { month: 'short' }) + '</small></span><span class="dqt"><b>' + x[1] + '</b><small>' + x[2] + '</small></span><span class="chev" aria-hidden="true">›</span></button>'; }).join('') || '<p class="note">Nothing coming up.</p>';
  }
  $('#dWho').onchange = function () { DV.who = this.value; store.set('dash', DV); renderDash(); };
  [].forEach.call(document.querySelectorAll('.dseg button'), function (b) { b.onclick = function () { DV.v = b.dataset.dv; store.set('dash', DV); hideTip(); renderDash(); }; });
  $('#secOverview').addEventListener('click', function (e) { var b = e.target.closest('[data-tbl]'); if (!b) return; var t = $('#' + b.dataset.tbl), open = t.hidden; t.hidden = !open; b.textContent = open ? 'Hide table' : 'Show table'; b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
  var dashRT; addEventListener('resize', function () { clearTimeout(dashRT); dashRT = setTimeout(renderDash, 150); });

  // ---- client allocation, 1 to 17 December: which client brands the team spent their hours on ----
  // Tasks come from the team's work log (tasks.js). Hours: each person's approved hours for a day, split evenly
  // across the tasks they logged that day. Days with tracked hours but no logged task show as "Not linked to a task".
  var AL = { who: 'all' }, ALOPEN = {}, ALDAY = {};
  var inRange = function (ymd) { return ymd >= PFROM && ymd <= PTO; }; // this pay period's real days
  var counted = function (t) { return t.st === 'done' || t.st === 'progress'; }; // assigned and info items are listed, not given hours
  function allocCalc() {
    var people = VIS.map(function (p) { return p[0]; }).filter(function (n) { return AL.who === 'all' || n === AL.who; });
    var T = TP.TASKS.filter(function (t) { return inRange(t.ymd) && people.indexOf(t.who) >= 0; });
    // per person and day: meeting minutes come off first, the rest is split across the other work items, weighted by Slack activity
    var D = {};
    T.forEach(function (t) { if (!counted(t)) return; var k = t.who + '|' + t.ymd, d = D[k] || (D[k] = { meet: 0, n: 0 }); if (t.mins) d.meet += t.mins / 60; else d.n += t.w || 1; });
    var C = {}, P = {}, tot = 0, unl = 0;
    people.forEach(function (n) { P[n] = { n: n, h: 0, unl: 0, tasks: 0, done: 0, assigned: 0, meet: 0, meetH: 0, days: {}, src: {}, by: {} }; });
    T.forEach(function (t) {
      var di = dayOf(t.ymd), ap = di >= 0 ? dayCalc(t.who, di).ap : 0, d = D[t.who + '|' + t.ymd], h = 0;
      if (counted(t) && di >= 0) h = t.mins ? t.mins / 60 * Math.min(1, ap / d.meet) : d.n ? Math.max(0, ap - d.meet) * (t.w || 1) / d.n : 0;
      t.h = h; t.wk = di < 0;
      var c = C[t.ck] || (C[t.ck] = { ck: t.ck, name: t.client, h: 0, tasks: [], by: {} }), p = P[t.who];
      c.h += h; c.tasks.push(t); c.by[t.who] = (c.by[t.who] || 0) + h;
      p.h += h; p.tasks++; p.by[t.ck] = (p.by[t.ck] || 0) + h; tot += h;
      if (t.st === 'assigned') p.assigned++; else if (counted(t)) { p.done++; p.days[t.ymd] = (p.days[t.ymd] || 0) + 1; }
      if (t.mins) { p.meet++; p.meetH += h; }
      t.src.forEach(function (s) { p.src[s] = (p.src[s] || 0) + 1; });
    });
    people.forEach(function (n) { ALL.forEach(function (di) { if (!inRange(DYMD[di])) return; var d = D[n + '|' + DYMD[di]], a = dayCalc(n, di).ap, used = d ? (d.n ? a : Math.min(a, d.meet)) : 0; if (a - used > 0.001) { P[n].unl += a - used; unl += a - used; } }); });
    var list = Object.keys(C).map(function (k) { return C[k]; }).sort(function (a, b) { return b.h - a.h || b.tasks.length - a.tasks.length; });
    return { people: people, clients: list, P: P, tot: tot, unl: unl, tasks: T };
  }
  function renderAlloc() {
    if (!$('#alWho').options.length) $('#alWho').innerHTML = (VIS.length > 1 ? '<option value="all">Whole team</option>' : '') + VIS.map(function (p) { return '<option value="' + esc(p[0]) + '">' + esc(p[0]) + '</option>'; }).join('');
    $('#alWho').value = AL.who = VIS.length > 1 ? AL.who : VIS[0][0];
    var A = allocCalc(), max = A.clients.length ? A.clients[0].h : 1, CB = A.clients.filter(function (c) { return c.ck !== 'internal'; }), top = CB[0], INT = A.clients.filter(function (c) { return c.ck === 'internal'; })[0], cbH = CB.reduce(function (s, c) { return s + c.h; }, 0);
    $('#alAnswer').innerHTML = top ? (AL.who === 'all' ? 'The team' : esc(AL.who)) + ' spent the most client time on <b>' + esc(top.name) + '</b>: ' + hrs(top.h) + ', ' + Math.round(top.h / (cbH || 1) * 100) + '% of client hours, across ' + top.tasks.length + ' work item' + (top.tasks.length === 1 ? '' : 's') + '.' + (CB[1] ? ' Next: ' + esc(CB[1].name) + ' (' + hrs(CB[1].h) + ')' + (CB[2] ? ' and ' + esc(CB[2].name) + ' (' + hrs(CB[2].h) + ')' : '') + '.' : '') + (INT ? ' Internal work (meetings, R2R systems, hiring): ' + hrs(INT.h) + '.' : '') : 'No client work found in this period.';
    $('#alKpi').innerHTML = [[CB.length, 'client brands'], [A.tasks.length, 'work items found'], [cbH.toFixed(1) + ' h', 'hours on client brands'], [(INT ? INT.h : 0).toFixed(1) + ' h', 'internal hours'], [A.unl.toFixed(1) + ' h', 'hours not linked to a task']]
      .map(function (k) { return '<div class="kpi"><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('');
    // who spent the most time where
    $('#alPeople').innerHTML = A.people.map(function (n) {
      var p = A.P[n], ks = Object.keys(p.by).filter(function (x) { return x !== 'internal'; }).sort(function (a, b) { return p.by[b] - p.by[a]; }), k = ks[0], ch = ks.reduce(function (s, x) { return s + p.by[x]; }, 0);
      return '<div class="altop">' + av(n, 40) + '<div><b>' + esc(n) + '</b><div class="note">' + (k ? 'Most client time: <b class="hl">' + esc(TP.CLIENTS[k] || k) + '</b> · ' + hrs(p.by[k]) + (ch ? ' (' + Math.round(p.by[k] / ch * 100) + '% of client hours)' : '') : 'No client work found') + '</div>' +
        '<div class="note">' + ks.length + ' client' + (ks.length === 1 ? '' : 's') + ' · ' + hrs(ch) + ' client · ' + hrs(p.by.internal || 0) + ' internal' + (p.unl >= 0.01 ? ' · ' + hrs(p.unl) + ' not linked' : '') + '</div></div></div>';
    }).join('');
    // ranked bars: hours per client brand, most first
    $('#alBars').innerHTML = A.clients.map(function (c) {
      var tip = c.name + ': ' + hrs(c.h) + ' · ' + A.people.filter(function (n) { return c.by[n]; }).map(function (n) { return n + ' ' + c.by[n].toFixed(1) + ' h'; }).join(', ');
      return '<div class="albar" data-tip="' + esc(tip) + '"><span class="alname">' + esc(c.name) + '</span><span class="altrack"><i style="width:' + Math.max(1, c.h / (max || 1) * 100) + '%"></i></span><span class="alval"><b>' + c.h.toFixed(1) + ' h</b> <span class="note">' + c.tasks.length + ' task' + (c.tasks.length === 1 ? '' : 's') + '</span></span></div>';
    }).join('') || '<p class="muted">No tasks logged.</p>';
    // client x team member matrix: the team's allocation per client brand
    var shade = function (v) { if (v < 0.01) return ''; var a = 0.10 + 0.35 * Math.min(1, v / (max || 1)); return ' style="background:rgba(23,180,240,' + a.toFixed(2) + ')"'; };
    $('#alMatrix').innerHTML = '<thead><tr><th>Client brand</th>' + A.people.map(function (n) { return '<th class="n">' + av(n, 22) + ' ' + esc(n) + '</th>'; }).join('') + '<th class="n">Total</th><th class="n">Share</th></tr></thead><tbody>' +
      A.clients.map(function (c) {
        return '<tr><td><b>' + esc(c.name) + '</b></td>' + A.people.map(function (n) { var v = c.by[n] || 0; return '<td class="n"' + shade(v) + '>' + (v >= 0.01 ? v.toFixed(1) + ' h' : '<span class="note">-</span>') + '</td>'; }).join('') +
          '<td class="n"><b>' + c.h.toFixed(1) + ' h</b></td><td class="n">' + Math.round(c.h / (A.tot || 1) * 100) + '%</td></tr>';
      }).join('') +
      '<tr class="total"><td><b>Total on client tasks</b></td>' + A.people.map(function (n) { return '<td class="n"><b>' + A.P[n].h.toFixed(1) + ' h</b></td>'; }).join('') + '<td class="n"><b>' + A.tot.toFixed(1) + ' h</b></td><td></td></tr>' +
      '<tr><td class="note">Not linked to a task</td>' + A.people.map(function (n) { return '<td class="n note">' + A.P[n].unl.toFixed(1) + ' h</td>'; }).join('') + '<td class="n note">' + A.unl.toFixed(1) + ' h</td><td></td></tr></tbody>';
    // productivity: what each person did, from every source, and on which days
    var WD = ALL.filter(function (di) { return inRange(DYMD[di]); }), allDays = [];
    for (var dd = new Date(PFROM + 'T00:00:00'); TP.ymd(dd) <= PTO; dd.setDate(dd.getDate() + 1)) allDays.push(TP.ymd(dd));
    $('#alProd').innerHTML = '<thead><tr><th>Person</th><th class="n">Active days</th><th class="n">Work items</th><th class="n">Clients</th><th class="n">Meetings</th><th class="n">Assigned, open</th><th>Found in</th><th class="n">Hours on tasks</th><th class="n">Not linked</th></tr></thead><tbody>' +
      A.people.map(function (n) {
        var p = A.P[n], act = Object.keys(p.days).length, wdAct = WD.filter(function (di) { return p.days[DYMD[di]]; }).length;
        return '<tr><td><div class="pc">' + av(n, 26) + '<b>' + esc(n) + '</b></div></td><td class="n">' + wdAct + ' of ' + WD.length + (act > wdAct ? '<br><span class="note">+' + (act - wdAct) + ' weekend</span>' : '') + '</td><td class="n"><b>' + p.done + '</b></td><td class="n">' + Object.keys(p.by).filter(function (k) { return k !== 'internal'; }).length + '</td>' +
          '<td class="n">' + p.meet + (p.meetH ? '<br><span class="note">' + p.meetH.toFixed(1) + ' h</span>' : '') + '</td><td class="n">' + (p.assigned || '-') + '</td><td class="small">' + Object.keys(TP.SOURCES).filter(function (s) { return p.src[s]; }).map(function (s) { return '<span class="srcchip">' + TP.SOURCES[s] + ' ' + p.src[s] + '</span>'; }).join(' ') + '</td>' +
          '<td class="n"><b>' + p.h.toFixed(1) + ' h</b></td><td class="n note">' + p.unl.toFixed(1) + ' h</td></tr>';
      }).join('') + '</tbody>';
    var dmax = 1; A.people.forEach(function (n) { allDays.forEach(function (y) { dmax = Math.max(dmax, A.P[n].days[y] || 0); }); });
    $('#alDays').innerHTML = '<thead><tr><th>Person</th>' + allDays.map(function (y) { var d = new Date(y + 'T00:00:00'), we = d.getDay() % 6 === 0; return '<th class="n' + (we ? ' we' : '') + '">' + fmt(d, { weekday: 'narrow' }) + '<br>' + d.getDate() + '</th>'; }).join('') + '</tr></thead><tbody>' +
      A.people.map(function (n) {
        return '<tr><td><div class="pc">' + av(n, 22) + '<span>' + esc(n) + '</span></div></td>' + allDays.map(function (y) {
          var v = A.P[n].days[y] || 0, we = new Date(y + 'T00:00:00').getDay() % 6 === 0;
          return '<td class="n dcell' + (we ? ' we' : '') + '"' + (v ? ' style="background:rgba(23,180,240,' + (0.12 + 0.4 * v / dmax).toFixed(2) + ')"' : '') + ' title="' + esc(n) + ', ' + ymdName(y) + ': ' + v + ' work item' + (v === 1 ? '' : 's') + '">' + (v || '<span class="note">·</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
    var NT = (TP.NOTES || []).filter(function (x) { return inRange(TP.dymd(x[0])); }).filter(function (x) { return x[1] === 'Team' || A.people.indexOf(x[1]) >= 0; });
    $('#alNotes').innerHTML = NT.length ? NT.map(function (x) { return '<li><b>' + ymdName(TP.dymd(x[0])) + ' · ' + esc(x[1]) + ':</b> ' + esc(x[2]) + '</li>'; }).join('') : '<li class="note">Nothing noted.</li>';
    // tasks per client: a daily view under each brand, with every activity logged that day
    var tRow = function (t) {
      return '<tr><td><div class="pc">' + av(t.who, 24) + '<span>' + esc(t.who) + '</span></div></td><td>' + esc(t.task) + ({ assigned: ' <span class="pill p-held">Assigned</span>', progress: ' <span class="pill p-ok">In progress</span>', info: ' <span class="pill">Not counted</span>' }[t.st] || '') + (t.mins ? ' <span class="pill p-ot">Meeting ' + t.mins + ' min</span>' + (t.full ? ' <span class="pill p-held" title="Team meetings attended only by Janice, Jhen, Armand and Chris count at most 2 hours">Trimmed from ' + t.full + ' min</span>' : '') : '') + '</td><td class="small">' + t.src.map(function (s) { return '<span class="srcchip">' + esc(TP.SOURCES[s] || s) + '</span>'; }).join(' ') + '</td><td class="n">' + (!counted(t) ? '<span class="note">not counted</span>' : t.wk ? '<span class="note">weekend, not tracked</span>' : hrs(t.h)) + '</td></tr>';
    };
    var acts = function (n) { return n + ' activit' + (n === 1 ? 'y' : 'ies'); };
    $('#alTasks').innerHTML = A.clients.map(function (c) {
      var k = 'al:' + c.ck, byDay = {}, sel = ALDAY[c.ck] || '';
      c.tasks.forEach(function (t) { (byDay[t.ymd] || (byDay[t.ymd] = [])).push(t); });
      if (sel && !byDay[sel]) sel = '';
      var dh = function (y) { return (byDay[y] || []).reduce(function (s, t) { return s + (counted(t) && !t.wk ? t.h : 0); }, 0); };
      var dmx = 0.01; allDays.forEach(function (y) { dmx = Math.max(dmx, dh(y)); });
      var nDays = Object.keys(byDay).length;
      var strip = '<div class="cbdays" role="group" aria-label="' + esc(c.name) + ' by day"><button type="button" class="cbday all' + (sel ? '' : ' on') + '" data-ck="' + esc(c.ck) + '" data-day="">All<br>days</button>' + allDays.map(function (y) {
        var d = new Date(y + 'T00:00:00'), n = (byDay[y] || []).length, h = dh(y), we = d.getDay() % 6 === 0;
        return '<button type="button" class="cbday' + (we ? ' we' : '') + (sel === y ? ' on' : '') + '" data-ck="' + esc(c.ck) + '" data-day="' + y + '"' + (n ? '' : ' disabled') +
          ' title="' + esc(c.name + ', ' + ymdName(y) + ': ' + acts(n) + (h >= 0.01 ? ', ' + hrs(h) : '')) + '"' + (h >= 0.01 ? ' style="--a:' + (0.12 + 0.45 * h / dmx).toFixed(2) + '"' : '') + '>' +
          '<span class="dw">' + fmt(d, { weekday: 'narrow' }) + '</span><b>' + d.getDate() + '</b><span class="dv">' + (n ? (h >= 0.01 ? h.toFixed(1) + ' h' : n + '') : '-') + '</span></button>';
      }).join('') + '</div>';
      var body = Object.keys(byDay).sort().reverse().filter(function (y) { return !sel || y === sel; }).map(function (y) {
        var L = byDay[y], h = dh(y), who = [];
        L.forEach(function (t) { if (who.indexOf(t.who) < 0) who.push(t.who); });
        return '<div class="cbgroup"><div class="cbhead"><b>' + esc(fmt(new Date(y + 'T00:00:00'), { weekday: 'long', day: 'numeric', month: 'long' })) + '</b><span class="note">' + acts(L.length) + ' · ' + (h >= 0.01 ? hrs(h) : L.some(function (t) { return t.wk; }) ? 'weekend, not tracked' : 'no hours counted') + ' · ' + who.map(esc).join(', ') + '</span></div>' +
          '<div class="scroll"><table class="t"><thead><tr><th>Person</th><th>Activity</th><th>Found in</th><th class="n">Hours</th></tr></thead><tbody>' +
          L.slice().sort(function (a, b) { return a.who < b.who ? -1 : a.who > b.who ? 1 : 0; }).map(tRow).join('') + '</tbody></table></div></div>';
      }).join('');
      return '<details class="person" data-key="' + esc(k) + '"' + (ALOPEN[k] ? ' open' : '') + '><summary><span class="pname"><b>' + esc(c.name) + '</b><span class="note">' + A.people.filter(function (n) { return c.by[n] !== undefined; }).join(', ') + '</span></span><span class="psum"><b>' + hrs(c.h) + '</b><span class="note">' + acts(c.tasks.length) + ' · ' + nDays + ' day' + (nDays === 1 ? '' : 's') + '</span></span></summary>' +
        '<div class="cbdaily"><p class="note" style="margin:0 0 6px">Daily view: pick a day to see only that day, or All days. Hours per day are shown in each box.</p>' + strip + body + '</div></details>';
    }).join('');
  }
  $('#alWho').onchange = function () { AL.who = this.value; renderAlloc(); };
  $('#alTasks').addEventListener('click', function (e) { var b = e.target.closest('.cbday'); if (!b || b.disabled) return; ALDAY[b.dataset.ck] = b.dataset.day; ALOPEN['al:' + b.dataset.ck] = true; renderAlloc(); });
  $('#alTasks').addEventListener('toggle', function (e) { if (e.target.matches('details[data-key]')) ALOPEN[e.target.dataset.key] = e.target.open; }, true);
  (function () { // hover tooltip on the bars
    var tip = $('#alTip');
    $('#alBars').addEventListener('mousemove', function (e) { var b = e.target.closest('.albar'); if (!b) { tip.hidden = true; return; } tip.textContent = b.dataset.tip; tip.hidden = false; tip.style.left = Math.min(innerWidth - 300, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; });
    $('#alBars').addEventListener('mouseleave', function () { tip.hidden = true; });
  })();
  $('#alCsv').onclick = function () {
    var A = allocCalc(), q = function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    save('client-allocation-' + PFROM + '-to-' + PTO + '.csv', 'Client,Total hours,' + A.people.map(function (n) { return n + ' hours'; }).join(',') + ',Tasks\n' +
      A.clients.map(function (c) { return [c.name, c.h.toFixed(2)].concat(A.people.map(function (n) { return (c.by[n] || 0).toFixed(2); })).concat([c.tasks.length]).map(q).join(','); }).join('\n') +
      '\n\nDate,Person,Client,Task,Hours\n' + A.tasks.map(function (t) { return [t.ymd, t.who, t.client, t.task, t.wk ? 'weekend' : t.h.toFixed(2)].map(q).join(','); }).join('\n'));
  };

  // team photos: everyone can add or change their own photo; approvers can also set photos for the team
  var TEAM = TP.ACCOUNTS.map(function (a) { return [a.name, a.role === 'manager' ? a.title + ' · approver' : a.title]; });
  var canPhoto = function (n) { return MANAGER || n === ME.name; }, photoFor = null;
  // ---- hourly rate changes: Jose or Chris change anyone else's rate straight away; a person changing their own rate
  // sends a request, and the old rate is paid until Jose or Chris approves it ----
  var RREQ = {}; // nobody changes their own rate: another approver does it
  var rateDirect = function (n) { return MANAGER && n !== ME.name; };
  function setRate(n, rate, cur) {
    if (!MANAGER) return false; if (PAST) { toast('Rates can only be changed in the current pay period.'); return false; }
    var v = Math.round(+rate * 100) / 100;
    if (!(v >= 0.5) || v > 500) { toast('Enter a rate between 0.50 and 500.'); return false; }
    if (CURS.indexOf(cur) < 0) cur = 'USD';
    var p = PR.pay[n] || { rate: 0, cur: 'USD' };
    if (rateDirect(n)) {
      var old = money(+p.rate || 0, p.cur);
      PR.pay[n] = { rate: v, cur: cur, by: ME.name, at: Date.now() }; store.set('pr', PR); if (EDIT) EDIT.pay[n] = clone(PR.pay[n]);
      delete RREQ[n]; store.set('ratereq', RREQ);
      renderAll(); toast(n + '\'s rate changed from ' + old + ' to ' + money(v, cur) + ' an hour. Payroll updated.');
    } else {
      toast('Another approver has to change your own rate.'); return false;
      if (v === +p.rate && cur === p.cur) { delete RREQ[n]; store.set('ratereq', RREQ); renderAll(); toast('That is already your rate.'); return true; }
      RREQ[n] = { rate: v, cur: cur, by: ME.name, at: Date.now() }; store.set('ratereq', RREQ);
      renderAll(); toast('Rate change to ' + money(v, cur) + ' an hour sent to ' + (n === 'Chris' ? 'Jose' : 'Jose or Chris') + ' for approval. Your current rate is paid until then.');
    }
    return true;
  }
  function decideRate(n, yes) {
    var q = RREQ[n]; if (!q || !rateDirect(n)) return;
    if (yes) { PR.pay[n] = { rate: q.rate, cur: q.cur, by: q.by, at: q.at, ok: ME.name, okAt: Date.now() }; store.set('pr', PR); if (EDIT) EDIT.pay[n] = clone(PR.pay[n]); }
    delete RREQ[n]; store.set('ratereq', RREQ); renderAll();
    toast(n + '\'s rate change to ' + money(q.rate, q.cur) + (yes ? ' approved. Payroll updated.' : ' not approved. The current rate stays.'));
  }
  function rateReqHTML(n) {
    var q = RREQ[n]; if (!q) return '';
    return '<div class="ratereq"><span class="pill p-held">Requested ' + money(q.rate, q.cur) + ' / hour</span><span class="note">by ' + esc(q.by) + ' ' + when(q.at) + (rateDirect(n) ? '' : ' · waiting for ' + (n === 'Chris' ? 'Jose' : 'Jose or Chris')) + '</span>' +
      (rateDirect(n) ? '<span class="row nowrap" style="margin:4px 0 0;justify-content:center"><button class="btn sm" data-rok="' + esc(n) + '">Approve</button><button class="btn ghost sm" data-rno="' + esc(n) + '">Don\'t approve</button></span>' : '') + '</div>';
  }
  function rateLine(n) { if (!MANAGER) return '';
    var p = PR.pay[n]; if (!p) return '';
    return '<span class="rate"><b>' + money(+p.rate || 0, p.cur) + '</b> / hour' + (p.by ? '<br><span class="note">' + (p.ok ? 'requested by ' + esc(p.by) + ', approved by ' + esc(p.ok) + ' ' + when(p.okAt) : 'changed by ' + esc(p.by) + ' ' + when(p.at)) + '</span>' : '') + '</span>' + rateReqHTML(n) +
      (canPhoto(n) ? '<button class="btn ghost sm" data-rateof="' + esc(n) + '">' + (rateDirect(n) ? 'Change hourly rate' : 'Request a rate change') + '</button>' : '');
  }
  function askRate(n) {
    var p = RREQ[n] || PR.pay[n] || { rate: 0, cur: 'USD' }, m = document.createElement('div'); m.className = 'modal ask';
    m.innerHTML = '<div class="box" role="dialog" aria-modal="true"><p></p><div class="row" style="gap:8px;align-items:flex-end"><label class="note" style="flex:1">Hourly rate<input type="number" min="0.5" max="500" step="0.5" data-r style="width:100%;margin-top:4px"></label><label class="note">Currency<select data-c style="margin-top:4px">' + CURS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label></div><div class="err" role="alert"></div><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-no>Cancel</button><button class="btn" data-ok></button></div></div>';
    m.querySelector('p').textContent = rateDirect(n) ? 'Change the hourly rate for ' + n + '. Overtime is paid at the same rate. Pay and invoices update straight away.' : 'Request a new hourly rate. ' + (n === 'Chris' ? 'Jose' : 'Jose or Chris') + ' must approve it before it is used for payout. Overtime is paid at the same rate.';
    m.querySelector('[data-ok]').textContent = rateDirect(n) ? 'Save rate' : 'Send for approval';
    var r = m.querySelector('[data-r]'), c = m.querySelector('[data-c]'), er = m.querySelector('.err'), close = function () { m.remove(); };
    r.value = p.rate; c.value = p.cur;
    var ok = function () { var v = +r.value; if (!(v >= 0.5) || v > 500) { er.textContent = 'Enter a rate between 0.50 and 500.'; r.focus(); return; } close(); setRate(n, v, c.value); };
    m.onclick = function (e) { if (e.target === m || e.target.hasAttribute('data-no')) close(); if (e.target.hasAttribute('data-ok')) ok(); };
    m.onkeydown = function (e) { if (e.key === 'Escape') close(); if (e.key === 'Enter') ok(); };
    document.body.appendChild(m); r.focus(); r.select();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rateof],[data-rok],[data-rno],[data-rsave]'); if (!b) return;
    if (b.dataset.rateof) { if (canPhoto(b.dataset.rateof)) askRate(b.dataset.rateof); return; }
    if (b.dataset.rok) return decideRate(b.dataset.rok, true);
    if (b.dataset.rno) return decideRate(b.dataset.rno, false);
    var n = b.dataset.rsave, box = b.closest('.ratebox'); if (!canPhoto(n) || !box) return;
    setRate(n, box.querySelector('input').value, box.querySelector('select').value);
  });  // the person's latest R2R Tracker desktop app day, on their Team card
  function deskLine(n) {
    var e = TP.log().filter(function (x) { return x.desk && x.who === n; }).sort(function (a, b) { return a.ymd < b.ymd ? 1 : -1; })[0];
    if (!e) return '';
    return '<span class="note deskline">Desktop app · ' + esc(ymdName(e.ymd)) + ': ' + Math.floor(e.minutes / 60) + ':' + String(Math.floor(e.minutes % 60)).padStart(2, '0') + ' worked, ' + e.act + '% activity' + (e.task && e.task !== 'R2R Tracker desktop app' ? ', mostly ' + esc(e.task) : '') + '</span>';
  }
  function renderTeam() {
    $('#team').innerHTML = TEAM.map(function (t) {
      var n = t[0], has = !!AV[n];
      return '<div class="member' + (n === ME.name ? ' me' : '') + '">' + av(n, 64) + '<b>' + esc(n) + (n === ME.name ? ' <span class="note">(you)</span>' : '') + '</b><span class="note">' + esc(t[1]) + '</span>' +
        rateLine(n) + deskLine(n) +
        (canPhoto(n) ? '<div class="row"><button class="btn ghost sm" data-photo="' + esc(n) + '">' + (has ? 'Change photo' : 'Upload photo') + '</button>' + (has ? '<button class="btn ghost sm" data-unphoto="' + esc(n) + '">Remove</button>' : '') + '</div>' : '') + '</div>';
    }).join('');
  }
  $('#team').addEventListener('click', function (e) {
    var b = e.target.closest('[data-photo],[data-unphoto]'); if (!b) return;
    var n = b.dataset.photo || b.dataset.unphoto; if (!canPhoto(n)) return;
    if (b.dataset.photo) { photoFor = n; $('#avFile').value = ''; $('#avFile').click(); return; }
    var a = TP.avatars(); delete a[n]; store.set('avatars', a); AV = a; renderAll(); toast('Photo removed.');
  });
  $('#avFile').onchange = function () {
    var f = this.files[0], n = photoFor; if (!f || !n) return;
    if (!/^image\//.test(f.type)) { toast('Choose an image file (JPG or PNG).'); return; }
    if (f.size > 15e6) { toast('That image is too big. Choose one under 15 MB.'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var S = 160, c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = S;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S); // centre square crop
        var a = TP.avatars(); a[n] = c.toDataURL('image/jpeg', 0.85);
        if (!store.set('avatars', a)) { toast('Browser storage is full, so the photo was not saved.'); return; }
        AV = a; renderAll(); toast(n === ME.name ? 'Your photo is saved.' : n + '\'s photo is saved.');
      };
      img.onerror = function () { toast('That image could not be read. Try a JPG or PNG.'); };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  };

  // flags (idle and low activity)
  function renderFlags(F) {
    $('#prFlags').innerHTML = F.length ? F.map(function (f) {
      var acts = f.st !== 'pending' ? '<span class="pill ' + (f.st === 'deducted' ? 'p-no' : f.st === 'asked' ? 'p-held' : 'p-ok') + '">' + { approved: 'Approved', deducted: 'Not paid', asked: 'Asked' }[f.st] + (f.by ? ' · ' + esc(f.by) : '') + '</span>'
        : !(MANAGER && f.who !== ME.name) ? '<span class="pill p-held">Waiting for ' + (MANAGER ? 'Jose' : 'approval') + '</span>'
        : f.type === 'low' ? '<button class="btn ghost sm" data-fl="' + f.id + '" data-st="approved">It\'s fine</button><button class="btn ghost sm" data-fl="' + f.id + '" data-st="asked">Ask about it</button>'
        : '<button class="btn ghost sm" data-fl="' + f.id + '" data-st="approved">Approve</button><button class="btn ghost sm" data-fl="' + f.id + '" data-st="deducted">Don\'t pay</button>';
      return '<div class="flag withav">' + av(f.who, 34) + '<div><b>' + esc(f.who) + ' · ' + FT[f.type] + (f.min ? ' · ' + f.min + ' min' : '') + '</b><div class="note" style="margin:2px 0">' + dayName(f.day) + '</div><div class="small">' + esc(f.note) + '</div></div><div class="row">' + acts + '</div></div>';
    }).join('') : '<p class="muted">No flags.</p>';
  }
  $('#prFlags').addEventListener('click', function (e) {
    var b = e.target.closest('[data-fl]'); if (!b || !MANAGER) return;
    var f = FLAGS.filter(function (x) { return x.id === b.dataset.fl; })[0]; if (!f || f.st !== 'pending' || f.who === ME.name) return;
    DEC[f.id] = { st: b.dataset.st, by: ME.name, at: Date.now() }; store.set('flags', DEC); build(); renderAll();
    toast(f.who + '\'s ' + FT[f.type].toLowerCase() + ' marked “' + { approved: 'approved', deducted: 'not paid', asked: 'ask about it' }[b.dataset.st] + '”. Payroll updated.');
  });

  // manual hours (with remarks) and overtime per person
  var OPEN = {};
  $('#manWho').innerHTML = VIS.map(function (p) { return '<option>' + p[0] + '</option>'; }).join('');
  if (!MANAGER) $('#manWho').disabled = true;
  $('#manDay').innerHTML = DAYS.map(function (x, i) { return '<option value="' + i + '">' + dayName(i) + '</option>'; }).join(''); $('#manDay').value = LD;
  function remarksBox(key, auto) { // auto: a remark written from the activity (overtime), always first and always current
    var R = RMK[key] || [];
    return '<details class="rmk" data-key="' + esc(key) + '"' + (OPEN[key] ? ' open' : '') + '><summary>Remarks (' + (R.length + (auto ? 1 : 0)) + ')</summary>' +
      (auto ? '<div class="r auto"><b>From activity</b> <span class="note">automatic</span><div>' + esc(auto) + '</div></div>' : '') +
      R.map(function (r) { return '<div class="r"><b>' + esc(r.by) + '</b> <span class="note">' + when(r.at) + '</span><div>' + esc(r.text) + '</div></div>'; }).join('') +
      '<div class="row radd"><input data-rin aria-label="Add a remark" placeholder="Add a remark" maxlength="500"><button type="button" class="btn ghost sm" data-radd="' + esc(key) + '">Add</button></div></details>';
  }
  function renderManual() {
    var show = $('#manFilter').value;
    var items = MAN.filter(function (m) { return visible(m.who) && (show === 'all' || (show === 'wait') === (m.st === 'pending')); });
    items.sort(function (a, b) { return (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || (a.ymd < b.ymd ? 1 : a.ymd > b.ymd ? -1 : 0); });
    $('#manList').innerHTML = items.length ? items.map(function (m) {
      var acts = m.st === 'approved' ? '<span class="pill p-ok">Approved by ' + esc(m.dby) + ' · ' + when(m.dat) + '</span>'
        : m.st === 'rejected' ? '<span class="pill p-no">Not approved by ' + esc(m.dby) + ' · ' + when(m.dat) + '</span>'
        : MANAGER && m.who !== ME.name ? '<button class="btn sm" data-man="' + m.id + '" data-st="approved">Approve</button><button class="btn ghost sm" data-man="' + m.id + '" data-st="rejected">Don\'t approve</button>'
        : '<span class="pill p-held">Waiting for ' + (m.who === 'Chris' ? 'Jose' : 'Jose or Chris') + '</span>' + (m.by === ME.name ? '<button class="btn ghost sm" data-wd="' + m.id + '">Withdraw</button>' : '');
      return '<div class="flag withav">' + av(m.who, 34) + '<div><b>' + esc(m.who) + ' · Manual time · ' + hrs(m.hours) + '</b><div class="note" style="margin:2px 0">' + ymdName(m.ymd) + ' · added by ' + esc(m.by) + ' on ' + when(m.at) + '</div><div class="small">' + esc(m.reason) + '</div>' + remarksBox('m:' + m.id) + '</div><div class="row acts">' + acts + '</div></div>';
    }).join('') : '<p class="muted">Nothing here.</p>';
  }
  $('#manFilter').onchange = renderManual;
  // ---- overtime evidence (18/12/2026): what the activity says about a day's overtime, from the tasks per client.
  // Tasks have no clock times, so the overtime is shared across that day's client work in proportion to its hours (meetings use their real length).
  function otEvidence(n, di) {
    var ymd = DYMD[di], c = dayCalc(n, di), ap = c.ap + c.rmv, otAll = c.ot + c.rmv, x = c.x;
    var T = (TP.TASKS || []).filter(function (t) { return t.who === n && t.ymd === ymd && counted(t); });
    var meet = sum(T.filter(function (t) { return t.mins; }), function (t) { return t.mins / 60; }), wsum = sum(T.filter(function (t) { return !t.mins; }), function (t) { return t.w || 1; });
    var C = {}, src = {};
    T.forEach(function (t) {
      var h = t.mins ? t.mins / 60 * Math.min(1, meet ? ap / meet : 0) : wsum ? Math.max(0, ap - meet) * (t.w || 1) / wsum : 0;
      var k = t.ck === 'internal' ? 'Internal (R2R)' : t.client, g = C[k] || (C[k] = { name: k, h: 0, tasks: [], internal: t.ck === 'internal' });
      g.h += h; g.tasks.push(t.task + (t.mins ? ' (meeting, ' + Math.round(t.mins) + ' min' + (t.full ? ', trimmed from ' + t.full : '') + ')' : '')); t.src.forEach(function (s) { src[s] = 1; });
    });
    var share = ap ? otAll / ap : 0, list = Object.keys(C).map(function (k) { var g = C[k]; g.ot = g.h * share; return g; }).sort(function (a, b) { return b.h - a.h; });
    var clientOT = sum(list.filter(function (g) { return !g.internal; }), function (g) { return g.ot; });
    var F = FLAGS.filter(function (f) { return f.who === n && f.day === di; }), idle = sum(F.filter(function (f) { return f.type === 'idle'; }), function (f) { return f.min; }), low = F.some(function (f) { return f.type === 'low'; });
    var apps = OTA.filter(function (a) { return a.who === n && a.ymd === ymd && a.st !== 'rejected'; });
    var notes = [], lvl;
    if (!T.length && !apps.some(function (a) { return a.st === 'approved'; })) { lvl = 'none'; notes.push('no work logged for this day'); }
    else if ((x.act && x.act < 50) || low || idle >= 15) { lvl = 'check'; if (x.act && x.act < 50) notes.push('activity ' + x.act + '%'); if (low) notes.push('low activity flagged'); if (idle >= 15) notes.push(idle + ' idle minutes'); }
    else lvl = 'ok';
    if (lvl !== 'none' && T.length && !clientOT && list.length) notes.push('only internal work logged');
    var srcTxt = Object.keys(src).map(function (s) { return (TP.SOURCES || {})[s] || s; }).join(', ');
    var top = list.slice(0, 3).map(function (g) { return g.name + ' ' + hrs(g.ot); }).join(', ') + (list.length > 3 ? ', +' + (list.length - 3) + ' more' : '');
    var summary = 'Activity ' + (x.act ? x.act + '%' : 'not tracked') + ' · ' + T.length + ' work item' + (T.length === 1 ? '' : 's') + ' across ' + list.length + ' client' + (list.length === 1 ? '' : 's') +
      (list.length ? ' · overtime ' + hrs(otAll) + ' shared as ' + top : '') + (meet ? ' · meetings ' + hrs(meet) : '') + (x.trk ? ' · R2R Tracker ' + Math.round(x.trk) + ' min' : '') +
      (c.mAp ? ' · includes ' + hrs(c.mAp) + ' approved manual time' : '') + (apps.length ? ' · OT application ' + apps.map(function (a) { return t12(a.start) + ' to ' + t12(a.end) + ' (' + (a.st === 'approved' ? 'approved' : 'waiting') + ')'; }).join(', ') : '') +
      (srcTxt ? ' · from ' + srcTxt : '') + (notes.length ? ' · check: ' + notes.join(', ') : '');
    return { lvl: lvl, list: list, summary: summary, ot: otAll, act: x.act, idle: idle, apps: apps, notes: notes };
  }
  var LVLTXT = { ok: ['✓', 'Supported by activity'], check: ['!', 'Check the activity'], none: ['✕', 'No work logged'] };
  function otEvidenceHTML(ev, open) {
    var L = LVLTXT[ev.lvl];
    return '<details class="otev lvl-' + ev.lvl + '"' + (open ? ' open' : '') + '><summary><i aria-hidden="true">' + L[0] + '</i><b>' + L[1] + '</b><span>' + (ev.list.length ? ev.list.slice(0, 3).map(function (g) { return esc(g.name) + ' ' + hrs(g.ot); }).join(' · ') + (ev.list.length > 3 ? ' · +' + (ev.list.length - 3) : '') : 'no client tasks') + (ev.act ? ' · activity ' + ev.act + '%' : '') + (ev.notes.length ? ' · ' + esc(ev.notes.join(', ')) : '') + '</span></summary>' +
      '<table class="t otevt"><thead><tr><th>Client</th><th class="n">Hours that day</th><th class="n">Overtime share</th><th>Work</th></tr></thead><tbody>' +
      (ev.list.map(function (g) { return '<tr><td><b>' + esc(g.name) + '</b></td><td class="n">' + hrs(g.h) + '</td><td class="n">' + hrs(g.ot) + '</td><td class="small">' + g.tasks.map(esc).join('<br>') + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="note">No client work logged for this day.</td></tr>') +
      '</tbody></table>' + (ev.apps.length ? '<p class="small">OT application: ' + ev.apps.map(function (a) { return esc(ottype(a.type)[1]) + ', ' + t12(a.start) + ' to ' + t12(a.end) + ' (' + (a.st === 'approved' ? 'approved' : 'waiting') + ') · ' + esc(a.reason); }).join('<br>') + '</p>' : '') +
      '<p class="note">From the client tasks logged that day (work log, Slack, Calendar, GitHub, Drive, meeting notes). Tasks have no clock times, so the overtime is shared across the day\'s work by hours.</p></details>';
  }
  // overtime: one collapsible card per person (photo, total, days), each day with its own remarks
  function renderOT() {
    var P = CFG();
    $('#otRule').textContent = 'Hours over ' + P.otAfter + ' a day, paid at the same hourly rate. Open a person to see each day and add remarks.' + (MANAGER ? ' Overtime can be removed with a remark (staff can remove their own).' : ' You can remove your own overtime, but a remark is required.');
    $('#otList').innerHTML = VIS.map(function (p) {
      var n = p[0], days = [], tot = 0;
      ALL.forEach(function (di) { var c = dayCalc(n, di); if (c.ot >= 0.01 || c.rmv >= 0.01) { days.push([di, c]); tot += c.ot; } });
      var live = days.filter(function (d) { return d[1].ot >= 0.01; }), nrm = days.filter(function (d) { return d[1].rmv >= 0.01; }).length;
      var pay = P.pay[n] || { rate: 0, cur: 'USD' }, amt = tot * pay.rate * P.ot, unremarked = live.filter(function (d) { return !(RMK['ot:' + n + ':' + DYMD[d[0]]] || []).length; }).length;
      var head = av(n, 40) + '<span class="pname"><b>' + esc(n) + '</b><span class="note">' + esc(p[1]) + '</span></span><span class="psum">' +
        (days.length ? '<b>' + hrs(tot) + '</b><span class="note">' + live.length + ' day' + (live.length === 1 ? '' : 's') + (MANAGER ? ' · ' + money(amt, pay.cur) : '') + (function () { var k = live.filter(function (d) { return otEvidence(n, d[0]).lvl !== 'ok'; }).length; return k ? ' · <b class="otchk">' + k + ' to check against activity</b>' : ' · all supported by activity'; })() + (unremarked ? ' · ' + unremarked + ' without a written remark' : '') + (nrm ? ' · ' + nrm + ' removed' : '') + '</span>' : '<span class="note">No overtime this month</span>') + '</span>';
      if (!days.length) return '<div class="person none">' + head + '</div>';
      var k = 'otp:' + n;
      return '<details class="person" data-key="' + esc(k) + '"' + (OPEN[k] ? ' open' : '') + '><summary>' + head + '</summary><div class="otdays">' +
        days.slice().reverse().map(function (d) {
          var c = d[1], key = n + ':' + DYMD[d[0]], can = canPhoto(n), canRs = c.rm && (MANAGER || (n === ME.name && c.rm.by === ME.name));
          var rmCard = '', ev = otEvidence(n, d[0]);
          if (c.rmv) rmCard = '<div class="otday removed"><div class="row between" style="margin:0"><b>' + dayName(d[0]) + '</b><span class="row nowrap" style="margin:0"><span class="pill p-no">' + hrs(c.rmv) + ' removed</span>' + (canRs ? '<button class="btn ghost sm" data-otrs="' + esc(key) + '">Restore</button>' : '') + '</span></div><div class="note" style="margin:2px 0">Removed by ' + esc(c.rm.by) + ' · ' + when(c.rm.at) + ' · not paid</div><div class="small">Reason: ' + esc(c.rm.why) + '</div>' + (c.rm.ev ? '<div class="small otevsaved">Activity when removed: ' + esc(c.rm.ev) + '</div>' : '') + (c.ot >= 0.01 ? '' : otEvidenceHTML(ev) + remarksBox('ot:' + key, ev.summary)) + '</div>';
          if (c.ot < 0.01) return rmCard;
          return rmCard + '<div class="otday"><div class="row between" style="margin:0"><b>' + dayName(d[0]) + '</b><span class="row nowrap" style="margin:0"><span class="pill p-ot">' + hrs(c.ot) + ' over ' + P.otAfter + ' h</span>' + (can ? '<button class="btn ghost sm" data-otrm="' + esc(key) + '">Remove</button>' : '') + '</span></div><div class="note" style="margin:2px 0">' + (c.rmv ? 'Still to be paid after the removal - ' : '') + 'Approved hours ' + hrs(c.ap) + (c.mAp ? ' (includes ' + hrs(c.mAp) + ' manual)' : '') + (MANAGER ? ' · ' + money(c.ot * pay.rate * P.ot, pay.cur) : '') + '</div>' + otEvidenceHTML(ev) + remarksBox('ot:' + n + ':' + DYMD[d[0]], ev.summary) + '</div>';
        }).join('') + '</div></details>';
    }).join('');
  }
  // remove overtime: an approver must give a reason, which is also saved as a remark on that day
  function askReason(msg, okLabel, onOk, extra) {
    var m = document.createElement('div'); m.className = 'modal ask' + (extra ? ' wide' : '');
    m.innerHTML = '<div class="box" role="dialog" aria-modal="true"><p></p>' + (extra || '') + '<label class="note" for="otWhy">Remark (required)</label><textarea id="otWhy" rows="3" maxlength="500" style="width:100%;margin:4px 0 2px"></textarea><div class="err" role="alert" style="min-height:1.2em"></div><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-no>Cancel</button><button class="btn" data-ok></button></div></div>';
    m.querySelector('p').textContent = msg; m.querySelector('[data-ok]').textContent = okLabel;
    var ta = m.querySelector('textarea'), er = m.querySelector('.err'), close = function () { m.remove(); };
    m.onclick = function (e) {
      if (e.target === m || e.target.hasAttribute('data-no')) close();
      if (e.target.hasAttribute('data-ok')) { var t = ta.value.trim(); if (t.length < 5) { er.textContent = 'Add a remark explaining why (at least 5 characters).'; ta.focus(); return; } close(); onOk(t); }
    };
    m.onkeydown = function (e) { if (e.key === 'Escape') close(); };
    document.body.appendChild(m); ta.focus();
  }
  $('#otList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-otrm],[data-otrs]'); if (!b) return;
    var key = b.dataset.otrm || b.dataset.otrs, n = key.split(':')[0], ymd = key.split(':')[1]; if (!canPhoto(n)) return; if (b.dataset.otrs && !MANAGER && (OTRM[key] || {}).by !== ME.name) return;
    if (b.dataset.otrm) {
      var c = dayCalc(n, dayOf(ymd)), ev = otEvidence(n, dayOf(ymd));
      askReason('Remove ' + hrs(c.ot) + ' of overtime for ' + n + ' on ' + ymdName(ymd) + '? It will not be paid. Check the activity first: the remark is saved with it.', 'Remove overtime', function (why) {
        var old = OTRM[key]; OTRM[key] = old ? { by: ME.name, at: Date.now(), why: old.why + ' / ' + why, h: +((old.h || 0) + c.ot).toFixed(2), ev: ev.summary } : { by: ME.name, at: Date.now(), why: why, h: +c.ot.toFixed(2), ev: ev.summary }; store.set('otrm', OTRM);
        RMK['ot:' + key] = (RMK['ot:' + key] || []).concat({ by: ME.name, at: Date.now(), text: 'Removed ' + hrs(c.ot) + ' of overtime: ' + why + ' | Activity that day: ' + ev.summary }); store.set('remarks', RMK);
        OPEN['otp:' + n] = true; renderAll(); toast(n + ' overtime on ' + ymdName(ymd) + ' removed. Payroll updated.');
      }, otEvidenceHTML(ev, true));
    } else {
      var ev2 = otEvidence(n, dayOf(ymd));
      askReason('Restore ' + n + ' overtime on ' + ymdName(ymd) + '? It will be paid again. Check the activity first: the remark is saved with it.', 'Restore overtime', function (why) {
        delete OTRM[key]; store.set('otrm', OTRM);
        RMK['ot:' + key] = (RMK['ot:' + key] || []).concat({ by: ME.name, at: Date.now(), text: 'Restored overtime: ' + why + ' | Activity that day: ' + ev2.summary }); store.set('remarks', RMK);
        OPEN['otp:' + n] = true; renderAll(); toast(n + ' overtime on ' + ymdName(ymd) + ' restored. Payroll updated.');
      }, otEvidenceHTML(ev2, true));
    }
  });
  function addRemark(key, input) {
    var t = input.value.trim(); if (!t) { input.focus(); return; }
    RMK[key] = (RMK[key] || []).concat({ by: ME.name, at: Date.now(), text: t }); store.set('remarks', RMK); OPEN[key] = true;
    renderAll(); toast('Remark added.');
  }
  ['#manList', '#otList', '#otaList', '#lvList'].forEach(function (s) {
    $(s).addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-rin]')) { e.preventDefault(); addRemark(e.target.closest('details.rmk').dataset.key, e.target); } });
    $(s).addEventListener('toggle', function (e) { if (e.target.matches('details[data-key]')) OPEN[e.target.dataset.key] = e.target.open; }, true);
    $(s).addEventListener('click', function (e) { var b = e.target.closest('[data-radd]'); if (b) addRemark(b.dataset.radd, b.parentNode.querySelector('input')); });
  });
  $('#manList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-man],[data-wd]'); if (!b) return;
    var id = b.dataset.man || b.dataset.wd, m = MAN.filter(function (x) { return x.id === id; })[0]; if (!m || m.st !== 'pending') return;
    if (b.dataset.wd) {
      if (m.by !== ME.name) return;
      TP.ask('Withdraw ' + hrs(m.hours) + ' of manual time for ' + ymdName(m.ymd) + '?', 'Withdraw', function () { MAN.splice(MAN.indexOf(m), 1); store.set('manual', MAN); renderAll(); toast('Manual time withdrawn.'); });
      return;
    }
    if (!MANAGER || m.who === ME.name) return; // approvers can't approve their own time
    m.st = b.dataset.st; m.dby = ME.name; m.dat = Date.now(); store.set('manual', MAN); renderAll();
    toast(m.who + '\'s ' + hrs(m.hours) + ' manual time ' + (m.st === 'approved' ? 'approved. It now counts in payroll.' : 'not approved. It won\'t be paid.'));
  });
  $('#manForm').onsubmit = function (e) {
    e.preventDefault();
    var h = Math.round((+$('#manHrs').value || 0) * 4) / 4, why = $('#manWhy').value.trim(), who = $('#manWho').value, ymd = DYMD[+$('#manDay').value];
    $('#manErr').textContent = '';
    if (h < 0.25 || h > 12) { $('#manErr').textContent = 'Enter between 0.25 and 12 hours.'; $('#manHrs').focus(); return; }
    if (why.length < 5) { $('#manErr').textContent = 'Add a reason so the approver knows what the time was for.'; $('#manWhy').focus(); return; }
    MAN.push({ id: 'm' + Date.now(), who: who, ymd: ymd, hours: h, reason: why, by: ME.name, at: Date.now(), st: 'pending' });
    store.set('manual', MAN); $('#manWhy').value = ''; $('#manFilter').value = 'all'; renderAll();
    toast(hrs(h) + ' for ' + who + ' on ' + ymdName(ymd) + ' sent to Jose or the Operations Manager for approval.');
  };

  // ---- shared by OT applications and leave: who can approve, newest first, reload after a change to days off ----
  var fillWho = function (sel) { if (!$(sel).options.length) $(sel).innerHTML = VIS.map(function (p) { return '<option>' + esc(p[0]) + '</option>'; }).join(''); };
  var keyOf = function (x) { return x.ymd || x.from; };
  var byNewest = function (a, b) { return (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || (keyOf(a) < keyOf(b) ? 1 : keyOf(a) > keyOf(b) ? -1 : 0); };
  function actsFor(x, kind) {
    if (x.st === 'approved') return '<span class="pill p-ok">Approved by ' + esc(x.dby) + ' · ' + when(x.dat) + '</span>' + (kind === 'lv' && MANAGER && x.who !== ME.name ? '<button class="btn ghost sm" data-lvcancel="' + x.id + '">Cancel leave</button>' : '');
    if (x.st === 'rejected') return '<span class="pill p-no">Not approved by ' + esc(x.dby) + ' · ' + when(x.dat) + '</span>';
    if (MANAGER && x.who !== ME.name) return '<button class="btn sm" data-' + kind + '="' + x.id + '" data-st="approved">Approve</button><button class="btn ghost sm" data-' + kind + '="' + x.id + '" data-st="rejected">Don\'t approve</button>';
    return '<span class="pill p-held">Waiting for ' + (x.who === 'Chris' ? 'Jose' : 'Jose or Chris') + '</span>' + (x.by === ME.name ? '<button class="btn ghost sm" data-' + kind + 'wd="' + x.id + '">Withdraw</button>' : '');
  }
  var reloadWith = function (msg) { store.set('flash', msg); TP.reload(); }; // holidays and leave change which days are worked, so the month is rebuilt
  (function () { var f = store.get('flash', null); if (f) { store.set('flash', null); setTimeout(function () { toast(f); }, 400); } })();

  // ---- OT applications: date, start and end time, type and reason; approved before it counts in pay ----
  function otaCheck() {
    var ymd = $('#otaDay').value, type = $('#otaType').value, t = ottype(type), s = tmin($('#otaStart').value), e = tmin($('#otaEnd').value);
    if (!ymd) return { err: 'Pick the date of the overtime.' };
    if (isNaN(s) || isNaN(e)) return { err: 'Enter the start and end time.' };
    if (e <= s) return { err: 'The end time must be after the start time. Overtime past midnight needs a second application for the next day.' };
    var h = (e - s) / 60, rest = !isBD(new Date(ymd + 'T00:00:00')), hol = HOLI[ymd];
    if (h > t[2]) return { err: t[1] + ' can be ' + t[2] + ' hours at most. This is ' + hrs(h) + '.', h: h };
    if (type === 'hol' && !hol) return { err: 'Holiday OT is only for a day in the holiday calendar, and ' + ymdName(ymd) + ' is not a holiday.', h: h };
    if (type === 'rd' && !rest) return { err: 'Rest day OT (RDOT) is only for a rest day (Saturday or Sunday).', h: h };
    if ((type === 'pre' || type === 'post') && (rest || hol)) return { err: ymdName(ymd) + ' is ' + (hol ? 'a holiday, so use Holiday OT.' : 'a rest day, so use Rest day OT (RDOT).'), h: h };
    var lead = (new Date(ymd + 'T' + $('#otaStart').value + ':00') - TP.melNow()) / 36e5;
    if (lead < OT_LEAD) return { err: 'Apply at least ' + OT_LEAD + ' hours before the overtime starts. ' + (lead <= 0 ? 'This time has already started.' : 'This one starts in ' + lead.toFixed(1) + ' hours.'), h: h };
    return { h: h };
  }
  function otaHint() { var r = otaCheck(); $('#otaCount').textContent = r.h ? hrs(r.h) + ' of overtime' : ''; }
  function renderOTA() {
    fillWho('#otaWho');
    if (!$('#otaType').options.length) $('#otaType').innerHTML = OTT.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + ' (max ' + t[2] + ' h)</option>'; }).join('');
    if (!$('#otaDay').value) { var tm = new Date(TP.melNow().getTime() + 864e5); $('#otaDay').value = TP.ymd(tm); $('#otaDay').min = TP.ymd(TP.melNow()); }
    otaHint();
    var show = $('#otaFilter').value;
    var items = OTA.filter(function (a) { return visible(a.who) && (show === 'all' || (show === 'wait') === (a.st === 'pending')); }).sort(byNewest);
    $('#otaList').innerHTML = items.length ? items.map(function (a) {
      return '<div class="flag withav">' + av(a.who, 34) + '<div><b>' + esc(a.who) + ' · ' + esc(ottype(a.type)[1]) + ' · ' + hrs(a.hours) + '</b><div class="note" style="margin:2px 0">' + ymdName(a.ymd) + ', ' + t12(a.start) + ' to ' + t12(a.end) + ' · applied by ' + esc(a.by) + ' on ' + when(a.at) + '</div><div class="small">Reason: ' + esc(a.reason) + '</div>' + remarksBox('ota:' + a.id) + '</div><div class="row acts">' + actsFor(a, 'ota') + '</div></div>';
    }).join('') : '<p class="muted">Nothing here.</p>';
  }
  $('#otaFilter').onchange = renderOTA;
  ['#otaDay', '#otaType', '#otaStart', '#otaEnd'].forEach(function (s) { $(s).addEventListener('input', function () { $('#otaErr').textContent = ''; otaHint(); }); });
  $('#otaForm').onsubmit = function (e) {
    e.preventDefault();
    var r = otaCheck(), why = $('#otaWhy').value.trim(), who = $('#otaWho').value;
    $('#otaErr').textContent = '';
    if (r.err) { $('#otaErr').textContent = r.err; return; }
    if (why.length < 5) { $('#otaErr').textContent = 'Add a reason so the approver knows why the overtime is needed.'; $('#otaWhy').focus(); return; }
    var a = { id: 'o' + Date.now(), who: who, ymd: $('#otaDay').value, type: $('#otaType').value, start: $('#otaStart').value, end: $('#otaEnd').value, hours: +r.h.toFixed(2), reason: why, by: ME.name, at: Date.now(), st: 'pending' };
    OTA.push(a); store.set('otapps', OTA); $('#otaWhy').value = ''; $('#otaFilter').value = 'all'; renderAll();
    toast(ottype(a.type)[1] + ', ' + hrs(a.hours) + ' on ' + ymdName(a.ymd) + ', sent to ' + (who === 'Chris' ? 'Jose' : 'Jose or the Operations Manager') + ' for approval.');
  };
  $('#otaList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ota],[data-otawd]'); if (!b) return;
    var id = b.dataset.ota || b.dataset.otawd, a = OTA.filter(function (x) { return x.id === id; })[0]; if (!a || a.st !== 'pending') return;
    if (b.dataset.otawd) {
      if (a.by !== ME.name) return;
      TP.ask('Withdraw the ' + ottype(a.type)[1] + ' application for ' + ymdName(a.ymd) + '?', 'Withdraw', function () { OTA.splice(OTA.indexOf(a), 1); store.set('otapps', OTA); renderAll(); toast('OT application withdrawn.'); });
      return;
    }
    if (!MANAGER || a.who === ME.name) return; // no one approves their own overtime
    a.st = b.dataset.st; a.dby = ME.name; a.dat = Date.now(); store.set('otapps', OTA); renderAll();
    toast(a.who + '\'s ' + ottype(a.type)[1] + ' ' + (a.st === 'approved' ? 'approved. Up to ' + hrs(a.hours) + ' of overtime that day can be paid.' : 'not approved. Overtime that day won\'t be paid.'));
  });

  // ---- leave: apply, approve, balances; holiday calendar ----
  var LA = store.get('leaveAllow', { vac: 5, sick: 5, emer: 3 }), LYEAR = TP.ymd(ASOF).slice(0, 4); // days a year; placeholders until Jose and Chris set them
  var daysInYear = function (l, yr) { var t = 0; eachDay(l.from, l.to, function (y, x) { if (y.slice(0, 4) === yr && isBD(x) && !HOLI[y]) t += l.half ? 0.5 : 1; }); return t; };
  var usedIn = function (n, k, st, yr) { return sum(LEAVE.filter(function (l) { return l.who === n && l.type === k && l.st === st; }), function (l) { return daysInYear(l, yr || LYEAR); }); };
  var dnum = function (v) { return (+v.toFixed(1)) + ' day' + (v === 1 ? '' : 's'); };
  function lvHint() {
    var f = $('#lvFrom').value, t = $('#lvTo').value || f;
    $('#lvHalfL').hidden = !(f && f === t); if (f !== t) $('#lvHalf').checked = false;
    $('#lvCount').textContent = f && t >= f ? dnum(lvDays({ from: f, to: t, half: $('#lvHalf').checked })) + ' of leave (weekends and holidays are not counted)' : '';
  }
  function renderLeave() {
    fillWho('#lvWho');
    if (!$('#lvType').options.length) $('#lvType').innerHTML = LTYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + (t[2] ? '' : ' (not paid)') + '</option>'; }).join('');
    $('#lvDayH').textContent = CFG().otAfter; lvHint();
    var show = $('#lvFilter').value;
    var items = LEAVE.filter(function (l) { return visible(l.who) && (show === 'all' || (show === 'wait') === (l.st === 'pending')); }).sort(byNewest);
    $('#lvList').innerHTML = items.length ? items.map(function (l) {
      var t = ltype(l.type);
      return '<div class="flag withav">' + av(l.who, 34) + '<div><b>' + esc(l.who) + ' · ' + esc(t[1]) + ' · ' + dnum(lvDays(l)) + (l.half ? ' (half day)' : '') + '</b><div class="note" style="margin:2px 0">' + rangeTxt(l.from, l.to) + ' · ' + (t[2] ? 'paid' : 'not paid') + ' · applied by ' + esc(l.by) + ' on ' + when(l.at) + '</div><div class="small">Reason: ' + esc(l.reason) + '</div>' + remarksBox('lv:' + l.id) + '</div><div class="row acts">' + actsFor(l, 'lv') + '</div></div>';
    }).join('') : '<p class="muted">Nothing here.</p>';
    // balances for this year
    var paidT = LTYPES.filter(function (t) { return t[2]; });
    $('#lvYear').textContent = LYEAR;
    $('#lvBal').innerHTML = '<thead><tr><th>Person</th>' + paidT.map(function (t) { return '<th class="n">' + t[1] + '</th>'; }).join('') + '<th class="n">Unpaid leave</th></tr></thead><tbody>' +
      VIS.map(function (p) {
        var n = p[0];
        return '<tr>' + pcell(p) + paidT.map(function (t) {
          var used = usedIn(n, t[0], 'approved'), wait = usedIn(n, t[0], 'pending'), left = (LA[t[0]] || 0) - used;
          return '<td class="n"><b>' + (+left.toFixed(1)) + ' left</b><br><span class="small">' + (+used.toFixed(1)) + ' of ' + (LA[t[0]] || 0) + ' used</span>' + (wait ? '<br><span class="small act-mid">' + (+wait.toFixed(1)) + ' waiting</span>' : '') + '</td>';
        }).join('') + '<td class="n">' + (+usedIn(n, 'unpaid', 'approved').toFixed(1)) + ' days</td></tr>';
      }).join('') + '</tbody>';
    $('#lvAllow').innerHTML = MANAGER ? '<span class="small">Yearly allowance (days)</span>' + paidT.map(function (t) { return '<label class="small">' + t[1] + ' <input type="number" min="0" max="60" step="0.5" data-allow="' + t[0] + '" value="' + (LA[t[0]] || 0) + '" style="width:70px"></label>'; }).join('') + '<button type="button" class="btn ghost sm" id="lvAllowSave">Save allowance</button>'
      : '<span class="small">Yearly allowance: ' + paidT.map(function (t) { return t[1].toLowerCase() + ' ' + (LA[t[0]] || 0) + ' days'; }).join(', ') + '.</span>';
    // holiday calendar
    var hs = HOLS.slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; });
    $('#holList').innerHTML = '<thead><tr><th>Holiday</th><th>Dates</th><th class="n">Weekdays off</th><th>Pay</th>' + (MANAGER ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (hs.length ? hs.map(function (h) { var k = 0; eachDay(h.from, h.to, function (y, x) { if (isBD(x)) k++; }); return '<tr><td><b>' + esc(h.name) + '</b></td><td>' + rangeTxt(h.from, h.to) + '</td><td class="n">' + k + '</td><td>' + (h.paid ? '<span class="pill p-ok">Paid off</span>' : '<span class="pill p-held">Unpaid</span>') + '</td>' + (MANAGER ? '<td><button type="button" class="btn ghost sm" data-holrm="' + esc(h.id) + '">Remove</button></td>' : '') + '</tr>'; }).join('')
        : '<tr><td colspan="5" class="muted">No holidays in the calendar.</td></tr>') + '</tbody>';
    $('#holForm').hidden = !MANAGER;
  }
  $('#lvFilter').onchange = renderLeave;
  ['#lvFrom', '#lvTo', '#lvHalf'].forEach(function (s) { $(s).addEventListener('input', function () { $('#lvErr').textContent = ''; if (s === '#lvFrom' && (!$('#lvTo').value || $('#lvTo').value < $('#lvFrom').value)) $('#lvTo').value = $('#lvFrom').value; lvHint(); }); });
  $('#lvForm').onsubmit = function (e) {
    e.preventDefault();
    var who = $('#lvWho').value, type = $('#lvType').value, t = ltype(type), f = $('#lvFrom').value, to = $('#lvTo').value || f, why = $('#lvWhy').value.trim(), half = $('#lvHalf').checked && f === to, err = '';
    var l = { id: 'l' + Date.now(), who: who, type: type, from: f, to: to, half: half, reason: why, by: ME.name, at: Date.now(), st: 'pending' }, days = f && to >= f ? lvDays(l) : 0;
    if (!f) err = 'Pick the first day of leave.';
    else if (to < f) err = 'The last day can\'t be before the first day.';
    else if (!days) err = 'Those dates are all weekends or holidays, so no leave is needed.';
    else if (days > 30) err = 'Apply for 30 working days at most at a time.';
    else if (why.length < 5) err = 'Add a reason so the approver knows what the leave is for.';
    else if (LEAVE.some(function (x) { return x.who === who && (x.st === 'pending' || x.st === 'approved') && x.from <= to && x.to >= f; })) err = who + ' already has leave on some of those days.';
    else if (t[2]) [f.slice(0, 4), to.slice(0, 4)].filter(function (y, i, a) { return a.indexOf(y) === i; }).forEach(function (yr) { // the allowance is per calendar year
      var had = usedIn(who, type, 'approved', yr) + usedIn(who, type, 'pending', yr);
      if (!err && had + daysInYear(l, yr) > (LA[type] || 0)) err = 'This goes over ' + who + '\'s ' + t[1].toLowerCase() + ' allowance for ' + yr + ' (' + (LA[type] || 0) + ' days a year, ' + (+had.toFixed(1)) + ' used or waiting). Apply for unpaid leave for the extra days.';
    });
    $('#lvErr').textContent = err; if (err) return;
    LEAVE.push(l); store.set('leave', LEAVE);
    reloadWith(t[1] + ' for ' + who + ', ' + rangeTxt(f, to) + ' (' + dnum(days) + '), sent to ' + (who === 'Chris' ? 'Jose' : 'Jose or the Operations Manager') + ' for approval.');
  };
  $('#lvList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lv],[data-lvwd],[data-lvcancel]'); if (!b) return;
    var id = b.dataset.lv || b.dataset.lvwd || b.dataset.lvcancel, l = LEAVE.filter(function (x) { return x.id === id; })[0]; if (!l) return;
    var t = ltype(l.type);
    if (b.dataset.lvcancel) {
      if (!MANAGER || l.st !== 'approved' || l.who === ME.name) return;
      TP.ask('Cancel ' + l.who + '\'s approved ' + t[1].toLowerCase() + ' (' + rangeTxt(l.from, l.to) + ')? Those days go back to normal working days.', 'Cancel leave', function () { l.st = 'rejected'; l.dby = ME.name; l.dat = Date.now(); (RMK['lv:' + l.id] = RMK['lv:' + l.id] || []).push({ by: ME.name, at: Date.now(), text: 'Approved leave cancelled.' }); store.set('remarks', RMK); store.set('leave', LEAVE); reloadWith(l.who + '\'s leave cancelled.'); });
      return;
    }
    if (l.st !== 'pending') return;
    if (b.dataset.lvwd) {
      if (l.by !== ME.name) return;
      TP.ask('Withdraw the ' + t[1].toLowerCase() + ' request for ' + rangeTxt(l.from, l.to) + '?', 'Withdraw', function () { LEAVE.splice(LEAVE.indexOf(l), 1); store.set('leave', LEAVE); reloadWith('Leave request withdrawn.'); });
      return;
    }
    if (!MANAGER || l.who === ME.name) return; // no one approves their own leave
    l.st = b.dataset.st; l.dby = ME.name; l.dat = Date.now(); store.set('leave', LEAVE);
    reloadWith(l.who + '\'s ' + t[1].toLowerCase() + ' ' + (l.st === 'approved' ? 'approved.' + (t[2] ? ' It is paid as normal working days.' : ' It is not paid.') : 'not approved.'));
  });
  $('#secLeave').addEventListener('click', function (e) {
    if (e.target.id === 'lvAllowSave' && MANAGER) {
      [].forEach.call(document.querySelectorAll('[data-allow]'), function (i) { LA[i.dataset.allow] = Math.max(0, Math.min(60, +i.value || 0)); });
      store.set('leaveAllow', LA); renderLeave(); toast('Leave allowance saved.'); return;
    }
    var b = e.target.closest('[data-holrm]'); if (!b || !MANAGER) return;
    var h = HOLS.filter(function (x) { return x.id === b.dataset.holrm; })[0]; if (!h) return;
    TP.ask('Remove "' + h.name + '" (' + rangeTxt(h.from, h.to) + ') from the holiday calendar? Those days go back to normal working days.', 'Remove', function () { HOLS.splice(HOLS.indexOf(h), 1); store.set('holidays', HOLS); reloadWith('Holiday removed.'); });
  });
  $('#holForm').onsubmit = function (e) {
    e.preventDefault(); if (!MANAGER) return;
    var name = $('#holName').value.trim(), f = $('#holFrom').value, to = $('#holTo').value || f, err = '';
    if (name.length < 3) err = 'Give the holiday a name.'; else if (!f) err = 'Pick the first day.'; else if (to < f) err = 'The last day can\'t be before the first day.';
    else if (HOLS.some(function (h) { return h.from <= to && h.to >= f; })) err = 'Those dates overlap a holiday already in the calendar.';
    $('#holErr').textContent = err; if (err) return;
    HOLS.push({ id: 'h' + Date.now(), name: name, from: f, to: to, paid: $('#holPaid').value === '1' }); store.set('holidays', HOLS);
    reloadWith(name + ' added to the holiday calendar.');
  };
  $('#holFrom').addEventListener('input', function () { if (!$('#holTo').value || $('#holTo').value < $('#holFrom').value) $('#holTo').value = $('#holFrom').value; });

  // timesheet: daily or weekly view
  var VIEW = { mode: 'week', sub: 'sum', day: LD, week: Math.max(0, WEEKS.map(function (w) { return w.idx.indexOf(LD) >= 0; }).indexOf(true)) };
  // the working day as 48 ten-minute screenshot slots, 9:00 to 17:00 (same numbers the screenshots show)
  var HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
  var hLabel = function (h) { return (h > 12 ? h - 12 : h) + (h < 12 ? 'am' : 'pm'); };
  var hourOf = function (ts) { return +new Date(ts).toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: TP.TZN }); };
  function slots(n, di) {
    var x = TSD[n][di], R = TP.rng(n.length * 100 + di), idleSlot = -1, out = [];
    for (var i = 0; i < 48; i++) {
      var mins = 9 * 60 + i * 10, idle = i === idleSlot;
      out.push({ i: i, h: Math.floor(mins / 60), t: Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0'), idle: idle, a: idle ? 0 : Math.max(15, Math.min(99, Math.round(x.act + (R() - 0.5) * 40)) ) });
    }
    return out;
  }
  function cell(n, di) {
    var c = dayCalc(n, di), x = c.x;
    var ymd = DYMD[di], lvp = LVP[n + '|' + ymd], extra =(c.otHeld >= 0.01 ? '<br><span class="small act-mid">' + c.otHeld.toFixed(2) + ' h OT waiting</span>' : '') + (c.otNo >= 0.01 ? '<br><span class="small act-lo">' + c.otNo.toFixed(2) + ' h OT not approved</span>' : '') + (lvp ? '<br><span class="small act-mid">' + esc(ltype(lvp.type)[1]) + (lvp.half ? ' (half)' : '') + ' waiting</span>' : '');
    if (x.shift && !x.lv) return '<td class="n shift">Shift<br><span class="pill p-held">Scheduled</span><br><span class="small">' + hrs(c.ap) + '</span>' + (c.ot >= 0.01 ? '<br><span class="small otc">' + c.ot.toFixed(2) + ' h OT</span>' : '') + extra + '</td>';
    if (x.holName) return '<td class="n hol">' + esc(x.holName) + '<br><span class="pill ' + (x.hol ? 'p-ok">Paid off' : 'p-held">Unpaid') + '</span>' + (x.hol ? '<br><span class="small">' + hrs(c.hol) + ' paid</span>' : '') + (c.ap - c.hol >= 0.01 ? '<br><span class="src">+' + hrs(c.ap - c.hol) + ' worked</span>' : '') + extra + '</td>';
    if (x.lv && x.off) return '<td class="n hol">' + esc(x.lvName) + '<br><span class="pill ' + (x.lvPaid ? 'p-ok">Paid' : 'p-held">Unpaid') + '</span>' + (c.lv ? '<br><span class="small">' + hrs(c.lv) + ' paid</span>' : '') + extra + '</td>';
    if (x.shift && x.lv) return '<td class="n shift">Shift, half day<br><span class="pill p-ok">' + esc(x.lvName) + '</span><br><span class="small">' + hrs(c.ap) + (c.lv ? ' incl. ' + hrs(c.lv) + ' leave' : '') + '</span>' + extra + '</td>';
    return '<td class="n">' + x.h.toFixed(1) + ' h' + (x.noact ? '' : '<br><span class="small ' + actC(x.act) + '">' + x.act + '%</span>') + (x.mtrim ? '<br><span class="small act-lo" title="Team meeting over 2 h trimmed">' + x.mtrim + 'm meeting trimmed</span>' : '') + (x.idle ? '<br><span class="small act-lo">' + x.idle + 'm idle</span>' : '') + (x.lv ? '<br><span class="src">+' + hrs(c.lv) + ' ' + esc(x.lvName.toLowerCase()) + (x.lv < 1 ? ' (half day)' : '') + '</span>' : '') + extra +
      (x.trk ? '<br><span class="src">+' + Math.round(x.trk) + 'm tracker</span>' : '') + (c.mAp ? '<br><span class="src">+' + c.mAp + ' h manual</span>' : '') +
      (c.mPen ? '<br><span class="small act-mid">' + c.mPen + ' h manual waiting</span>' : '') + (c.ot >= 0.01 ? '<br><span class="small otc">' + c.ot.toFixed(2) + ' h OT</span>' : '') + '</td>';
  }
  function pcell(p) { return '<td><div class="pc">' + av(p[0], 30) + '<span><b>' + esc(p[0]) + '</b><br><span class="note">' + esc(p[1]) + '</span></span></div></td>'; }
  function renderSheet() {
    [].forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.setAttribute('aria-pressed', b.dataset.view === VIEW.mode ? 'true' : 'false'); });
    [].forEach.call(document.querySelectorAll('[data-sub]'), function (b) { b.setAttribute('aria-pressed', b.dataset.sub === VIEW.sub ? 'true' : 'false'); });
    $('#subSeg').hidden = VIEW.mode !== 'day'; $('#tsNote').hidden = !(VIEW.mode === 'day' && VIEW.sub === 'hour');
    var pick = $('#tsPick');
    pick.innerHTML = VIEW.mode === 'day' ? DAYS.map(function (x, i) { return '<option value="' + i + '">' + dayName(i) + '</option>'; }).join('') : WEEKS.map(function (w, i) { return '<option value="' + i + '">' + w.label + '</option>'; }).join('');
    pick.value = VIEW.mode === 'day' ? VIEW.day : VIEW.week;
    if (VIEW.mode === 'week') {
      var idx = WEEKS[VIEW.week].idx;
      $('#tsTitle').textContent = 'Timesheet: week of ' + WEEKS[VIEW.week].label;
      $('#prSheet').innerHTML = '<thead><tr><th>Person</th>' + idx.map(function (di) { return '<th class="n">' + dayName(di) + '</th>'; }).join('') + '<th class="n">Tracked</th><th class="n">Approved</th><th class="n">Overtime</th><th class="n">Activity</th></tr></thead><tbody>' +
        VIS.map(function (p) {
          var n = p[0], w = sumDays(n, idx);
          return '<tr>' + pcell(p) + idx.map(function (di) { return cell(n, di); }).join('') +
            '<td class="n"><b>' + w.t.toFixed(1) + ' h</b></td><td class="n">' + w.ap.toFixed(1) + ' h' + (w.held ? '<br><span class="small act-mid">' + w.held.toFixed(1) + ' h held</span>' : '') + '</td><td class="n">' + (w.ot >= 0.01 ? w.ot.toFixed(2) + ' h' : '-') + '</td>' + (w.act == null ? '<td class="n">-</td></tr>' : '<td class="n ' + actC(w.act) + '">' + w.act + '%</td></tr>');
        }).join('') + '</tbody>';
    } else if (VIEW.sub === 'hour') {
      var dh = VIEW.day, real = TP.shots();
      $('#tsTitle').textContent = 'Timesheet: ' + fmt(DAYS[dh], { weekday: 'long', day: 'numeric', month: 'long' }) + ', per hour';
      $('#prSheet').innerHTML = '<thead><tr><th>Person</th>' + HOURS.map(function (h) { return '<th class="n">' + hLabel(h) + '</th>'; }).join('') + '<th class="n">Day</th></tr></thead><tbody>' +
        VIS.map(function (p) {
          var n = p[0], x = TSD[n][dh], S = slots(n, dh), scale = Math.min(1, x.h / 8);
          return '<tr>' + pcell(p) + HOURS.map(function (h) {
            var hs = S.filter(function (s) { return s.h === h; }), idle = hs.filter(function (s) { return s.idle; }).length, work = hs.length - idle,
              a = work ? Math.round(sum(hs.filter(function (s) { return !s.idle; }), function (s) { return s.a; }) / work) : 0,
              mins = Math.round(work * 10 * scale), dhr = x.desk && x.desk.hours ? x.desk.hours[h] || [0, 0] : null, trk = real.filter(function (s) { return s.who === n && s.ymd === DYMD[dh] && hourOf(s.ts) === h; }).length;
            if (dhr) { mins = dhr[0]; a = dhr[1]; idle = 0; } // a desktop app day: the real minutes and activity for this hour
            return '<td class="n' + (idle ? ' idlecell' : '') + '">' + mins + 'm<br><span class="small ' + actC(a) + '">' + a + '%</span>' + (idle ? '<br><span class="small act-lo">' + idle * 10 + 'm idle</span>' : '') + (trk ? '<br><span class="src">' + trk + ' tracker shot' + (trk === 1 ? '' : 's') + '</span>' : '') + '</td>';
          }).join('') + '<td class="n"><b>' + x.h.toFixed(2) + ' h</b><br><span class="small ' + actC(x.act) + '">' + x.act + '%</span></td></tr>';
        }).join('') + '</tbody>';
    } else {
      var di = VIEW.day;
      $('#tsTitle').textContent = 'Timesheet: ' + fmt(DAYS[di], { weekday: 'long', day: 'numeric', month: 'long' });
      $('#prSheet').innerHTML = '<thead><tr><th>Person</th><th class="n">Tracked</th><th class="n">Activity</th><th class="n">Idle</th><th class="n">From tracker</th><th class="n">Manual approved</th><th class="n">Manual waiting</th><th class="n">Approved hours</th><th class="n">Overtime</th></tr></thead><tbody>' +
        VIS.map(function (p) {
          var n = p[0], c = dayCalc(n, di), x = c.x;
          if (x.shift) return '<tr>' + pcell(p) + '<td class="n" colspan="6"><span class="pill p-held">Scheduled shift · ' + hrs(x.h) + '</span></td><td class="n"><b>' + hrs(c.ap) + '</b></td><td class="n">' + (c.ot >= 0.01 ? '<span class="otc">' + hrs(c.ot) + '</span>' : '-') + '</td></tr>';
          if (x.holName || (x.lv && x.off)) return '<tr>' + pcell(p) + '<td class="n" colspan="6"><span class="pill ' + (x.holName ? (x.hol ? 'p-ok">' + esc(x.holName) + ' · paid off' : 'p-held">' + esc(x.holName) + ' · unpaid') : (x.lvPaid ? 'p-ok">' : 'p-held">') + esc(x.lvName) + (x.lvPaid ? ' · paid' : '')) + '</span></td><td class="n"><b>' + hrs(c.ap) + '</b></td><td class="n">' + (c.ot >= 0.01 ? '<span class="otc">' + hrs(c.ot) + '</span>' : '-') + '</td></tr>';
          return '<tr>' + pcell(p) + '<td class="n">' + x.h.toFixed(2) + ' h</td>' + (x.noact ? '<td class="n">-</td>' : '<td class="n ' + actC(x.act) + '">' + x.act + '%</td>') + '<td class="n">' + (x.idle ? x.idle + ' min' : '-') + '</td>' +
            '<td class="n">' + (x.trk ? Math.round(x.trk) + ' min' : '-') + '</td><td class="n">' + (c.mAp ? hrs(c.mAp) : '-') + '</td><td class="n">' + (c.mPen ? '<span class="act-mid">' + hrs(c.mPen) + '</span>' : '-') + '</td>' +
            '<td class="n"><b>' + hrs(c.ap) + '</b></td><td class="n">' + (c.ot >= 0.01 ? '<span class="otc">' + hrs(c.ot) + '</span>' : '-') + '</td></tr>';
        }).join('') + '</tbody>';
    }
  }
  $('#viewSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (b) { VIEW.mode = b.dataset.view; renderSheet(); } });
  $('#subSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-sub]'); if (b) { VIEW.sub = b.dataset.sub; renderSheet(); } });
  $('#tsPick').onchange = function () { VIEW[VIEW.mode] = +$('#tsPick').value; renderSheet(); };

  // payroll run: monthly, per-person currency, edit mode for rates
  function renderPay(T) {
    if (!MANAGER) { $('#prPay').innerHTML = ''; return; } // pay is never drawn for staff, even out of sight
    var P = CFG();
    $('#payTitle').textContent = 'Payroll run: ' + MONTH;
    $('#payPeriod').textContent = 'Monthly · cut-off ' + CUTOFF + ' · to date: ' + dayName(LD);
    $('#otView').textContent = 'Overtime after ' + P.otAfter + ' h a day, at the hourly rate';
    $('#prPay').innerHTML = '<thead><tr><th>Person</th><th>Currency</th><th class="n">Approved hours</th><th class="n">Regular</th><th class="n">Overtime</th><th class="n">Manual (approved)</th><th class="n">Rate / hour</th><th class="n">Gross pay</th><th>Waiting review</th><th>Invoice</th></tr></thead><tbody>' +
      T.map(function (r) {
        var n = r[0], x = r[1];
        return '<tr>' + pcell([n, (PEOPLE.filter(function (q) { return q[0] === n; })[0] || [])[1] || '']) + '<td>' + (EDIT ? '<select data-cur="' + n + '" aria-label="Pay currency for ' + n + '">' + CURS.map(function (c) { return '<option' + (c === x.cur ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' : x.cur) + (RREQ[n] ? '<br><span class="small act-mid">' + RREQ[n].cur + ' requested</span>' : '') + '</td>' +
          '<td class="n">' + x.ap.toFixed(2) + '</td><td class="n">' + x.reg.toFixed(2) + (x.sh ? '<br><span class="small">incl. ' + x.sh.toFixed(0) + ' h shifts</span>' : '') + (x.hol ? '<br><span class="small">incl. ' + x.hol.toFixed(0) + ' h holiday</span>' : '') + (x.lv ? '<br><span class="small">incl. ' + (+x.lv.toFixed(2)) + ' h paid leave</span>' : '') + '</td><td class="n">' + x.ot.toFixed(2) + (x.rmv >= 0.01 ? '<br><span class="small">' + x.rmv.toFixed(2) + ' h removed</span>' : '') + (x.otNo >= 0.01 ? '<br><span class="small act-lo">' + x.otNo.toFixed(2) + ' h not approved</span>' : '') + '</td><td class="n">' + (x.mAp ? x.mAp.toFixed(2) : '-') + '</td>' +
          '<td class="n">' + (EDIT ? '<input type="number" min="0" step="0.5" data-rate="' + n + '" value="' + x.rate + '" aria-label="Rate for ' + n + '">' : canPhoto(n) ? '<div class="ratebox"><input type="number" min="0.5" max="500" step="0.5" value="' + (RREQ[n] ? RREQ[n].rate : x.rate) + '" aria-label="Hourly rate for ' + esc(n) + '"><select aria-label="Currency for ' + esc(n) + '">' + CURS.map(function (c) { return '<option' + (c === (RREQ[n] ? RREQ[n].cur : x.cur) ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><button type="button" class="btn ghost sm" data-rsave="' + esc(n) + '">' + (rateDirect(n) ? 'Save' : 'Request') + '</button></div><span class="small muted">Paid now: ' + money(x.rate, x.cur) + '</span>' + rateReqHTML(n) : money(x.rate, x.cur)) + '</td><td class="n"><b>' + money(x.gross, x.cur) + '</b></td>' +
          '<td>' + (x.held ? '<span class="pill p-held">' + x.held.toFixed(2) + ' h held</span>' : x.ded ? '<span class="note">' + x.ded.toFixed(2) + ' h not paid</span>' : '<span class="note">Clear</span>') + '</td><td><div class="row nowrap">' + paidPill(n) + '<button class="btn ghost sm" data-inv="' + n + '">Invoice</button></div></td></tr>';
      }).join('') + (MANAGER ? byCur(T).map(function (c) {
        var rows = T.filter(function (r) { return r[1].cur === c[0]; });
        return '<tr class="total"><td><b>Total ' + c[0] + '</b></td><td></td><td class="n"><b>' + sum(rows, function (r) { return r[1].ap; }).toFixed(2) + '</b></td><td></td><td class="n">' + sum(rows, function (r) { return r[1].ot; }).toFixed(2) + '</td><td></td><td></td><td class="n"><b>' + money(c[1], c[0]) + '</b></td><td></td><td></td></tr>';
      }).join('') : '') + '</tbody>';
  }
  function setEdit(on) {
    EDIT = on ? clone(PR) : null;
    $('#prEdit').hidden = on; $('#prSave').hidden = $('#prCancel').hidden = $('#otEdit').hidden = !on; $('#otView').hidden = on; $('#prCsv').disabled = on;
    if (on) { $('#prOt').value = EDIT.ot; $('#prOtAfter').value = EDIT.otAfter; }
    renderAll();
  }
  $('#prEdit').onclick = function () { if (!MANAGER) return; if (PAST) { toast('Rates can only be changed in the current pay period.'); return; } setEdit(true); };
  $('#prCancel').onclick = function () { setEdit(false); toast('Changes discarded.'); };
  $('#prSave').onclick = function () { PR = EDIT; store.set('pr', PR); setEdit(false); toast('Rates and currencies saved.'); };
  $('#prPay').addEventListener('change', function (e) {
    if (!EDIT) return; var t = e.target;
    if (t.dataset.rate) EDIT.pay[t.dataset.rate].rate = Math.max(0, +t.value || 0);
    if (t.dataset.cur) EDIT.pay[t.dataset.cur].cur = t.value;
    renderAll();
  });
  $('#prOt').onchange = function () { EDIT.ot = Math.max(1, +$('#prOt').value || 1); $('#prOt').value = EDIT.ot; renderAll(); };
  $('#prOtAfter').onchange = function () { EDIT.otAfter = Math.min(24, Math.max(1, +$('#prOtAfter').value || 8)); $('#prOtAfter').value = EDIT.otAfter; renderAll(); };
  $('#prCsv').onclick = function () {
    var q = function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    save('payroll-' + DYMD[0].slice(0, 7) + '.csv', 'Pay period,Person,Currency,Approved hours,Regular,Overtime,Manual hours approved,Paid leave hours,Holiday hours,Overtime not approved (unpaid),Rate,Gross,Hours held for review,Invoice,Paid\n' +
      PEOPLE.map(function (p) { var x = prTot(p[0]); return [MONTH + ' (cut-off ' + TP.ymd(MEND) + ')', p[0], x.cur, x.ap.toFixed(2), x.reg.toFixed(2), x.ot.toFixed(2), x.mAp.toFixed(2), x.lv.toFixed(2), x.hol.toFixed(2), x.otNo.toFixed(2), x.rate, x.gross.toFixed(2), x.held.toFixed(2), invNo(p[0]), PAID[invKey(p[0])] ? 'Paid ' + TP.ymd(PAID[invKey(p[0])].at) : 'Unpaid'].map(q).join(','); }).join('\n'));
  };

  // ---- invoices: one per person per pay period. Shows the hours, amount and cut-off date, and whether it has
  // been paid (like a receipt). Approvers mark it paid. Download gives a standalone file to keep, print or save as PDF.
  var YM = DYMD[0].slice(0, 7), INVN = null, LOGO = null;
  var invKey = function (n) { return n + '|' + YM; };
  var invNo = function (n) { return 'INV-' + YM.replace('-', '') + '-' + n.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6); };
  var fdate = function (ts) { return new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TP.TZN }); }; // timestamps, shown in Melbourne time
  function paidPill(n) { var p = PAID[invKey(n)]; return p ? '<span class="pill p-ok">Paid ' + new Date(p.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: TP.TZN }) + '</span>' : '<span class="pill p-held">Unpaid</span>'; }
  var INV_CSS = '.paper{background:#fff;color:#1d1f24;max-width:780px;margin:0 auto;border-radius:10px;overflow:hidden;font:14px/1.5 Archivo,Arial,sans-serif;position:relative}' +
    '.paper .ph{background:linear-gradient(100deg,#EAF7FE,#FFFFFF 60%,#FDF4EC);color:#14161B;border-bottom:1px solid #E5E8ED;padding:22px 28px;display:flex;justify-content:space-between;gap:20px;align-items:flex-start}.paper .ph img{height:34px;display:block}.paper .ph .brand{font-weight:900;font-size:20px}' +
    '.paper .ph .sub{color:#5B6272;font-size:12px;margin-top:6px}.paper .ph .right{text-align:right;font-size:13px;color:#5B6272}.paper .ph .doc{font-weight:900;font-size:24px;color:#14161B;letter-spacing:.02em}.paper .ph .doc span{color:#17B4F0}' +
    '.paper .pb{padding:22px 28px 26px}.paper .meta{display:grid;grid-template-columns:1fr 1fr;gap:12px 28px;margin-bottom:18px}.paper .meta div span{display:block;font:11px/1.4 "Space Mono",monospace;text-transform:uppercase;letter-spacing:.06em;color:#6b6f78}' +
    '.paper .meta b{font-weight:700}.paper table{width:100%;border-collapse:collapse;margin:6px 0 12px}.paper th{text-align:left;font:11px "Space Mono",monospace;text-transform:uppercase;color:#6b6f78;border-bottom:2px solid #1d1f24;padding:7px 6px;font-weight:400}' +
    '.paper td{padding:8px 6px;border-bottom:1px solid #e3e4e8}.paper .r{text-align:right;font-variant-numeric:tabular-nums}.paper tfoot td{border-bottom:0;font-weight:700}.paper tfoot tr.tot td{border-top:2px solid #1d1f24;font-size:16px}' +
    '.paper tfoot tr.due td{color:#0E7A55}.paper tfoot tr.due.open td{color:#B45309}.paper .sm{font-size:12px;color:#4b4f58}.paper h4{margin:18px 0 4px;font-size:13px}.paper .daily td,.paper .daily th{padding:4px 6px;font-size:12px}' +
    '.paper .status{display:inline-block;font-weight:700;padding:2px 10px;border-radius:99px;font-size:12px}.paper .status.paid{background:#DDF5EA;color:#0E7A55}.paper .status.unpaid{background:#FDF0D5;color:#B45309}' +
    '.paper .stamp{position:absolute;right:34px;top:120px;transform:rotate(-12deg);border:4px solid #0E9F6E;color:#0E9F6E;font:900 34px/1 Archivo,Arial,sans-serif;padding:6px 16px;border-radius:8px;opacity:.85;letter-spacing:.08em}' +
    '.paper .foot{margin-top:18px;padding-top:12px;border-top:1px solid #e3e4e8;font-size:11px;color:#6b6f78}' +
    '.paper .meta div span.status{display:inline-block;font:700 12px Archivo,Arial,sans-serif;text-transform:none;letter-spacing:0;margin-right:4px}';
  var st = document.createElement('style'); st.textContent = INV_CSS; document.head.appendChild(st);
  function invoiceHTML(n, logo) {
    var x = prTot(n), P = CFG(), p = PEOPLE.filter(function (q) { return q[0] === n; })[0] || [n, ''], pd = PAID[invKey(n)], m = function (v) { return money(v, x.cur); };
    var open = day0(TP.melNow()) <= MEND, otRate = x.rate * P.ot;
    var days = ALL.map(function (di) { return [di, dayCalc(n, di)]; }).filter(function (d) { return d[1].ap > 0; });
    return '<div class="paper">' + (pd ? '<div class="stamp">PAID</div>' : '') +
      '<div class="ph"><div>' + (logo ? '<img src="' + logo + '" alt="Ready to Rank">' : '<div class="brand">Ready to Rank</div>') + '<div class="sub">Time &amp; Payroll</div></div>' +
      '<div class="right"><div class="doc">INVOICE' + (pd ? ' <span>· RECEIPT</span>' : '') + '</div><div>No. ' + invNo(n) + '</div><div>Issued ' + fdate(Date.now()) + '</div></div></div>' +
      '<div class="pb"><div class="meta">' +
      '<div><span>From</span><b>' + esc(n) + '</b><br>' + esc(p[1]) + '</div><div><span>To</span><b>Ready to Rank</b><br>Payroll</div>' +
      '<div><span>Pay period</span><b>1 to ' + MEND.getDate() + ' ' + MONTH + '</b></div><div><span>Cut-off date</span><b>' + CUTOFF + '</b></div>' +
      '<div><span>Currency</span><b>' + x.cur + '</b></div><div><span>Status</span>' + (pd ? '<span class="status paid">Paid</span> on ' + fdate(pd.at) + (pd.ref ? '<br>Reference: ' + esc(pd.ref) : '') + '<br>Recorded by ' + esc(pd.by) : '<span class="status unpaid">Unpaid</span><br>Due after the cut-off on ' + CUTOFF) + '</div></div>' +
      '<table><thead><tr><th>Description</th><th class="r">Hours</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' +
      '<tr><td>Regular hours</td><td class="r">' + (x.reg - x.hol - x.sh - x.lv).toFixed(2) + '</td><td class="r">' + m(x.rate) + '</td><td class="r">' + m((x.reg - x.hol - x.sh - x.lv) * x.rate) + '</td></tr>' +
      (x.lv ? '<tr><td>Paid leave (approved)</td><td class="r">' + x.lv.toFixed(2) + '</td><td class="r">' + m(x.rate) + '</td><td class="r">' + m(x.lv * x.rate) + '</td></tr>' : '') +
      (x.sh ? '<tr><td>Scheduled shifts (' + (+SHIFT.from.slice(8)) + ' to ' + (+SHIFT.to.slice(8)) + ' Dec, ' + SHIFT.h + ' h a day)</td><td class="r">' + x.sh.toFixed(2) + '</td><td class="r">' + m(x.rate) + '</td><td class="r">' + m(x.sh * x.rate) + '</td></tr>' : '') +
      (x.hol ? '<tr><td>Holiday, paid off (' + HMON.filter(function (h) { return h.paid; }).map(function (h) { return esc(h.name) + ', ' + rangeTxt(h.from, h.to); }).join('; ') + ')</td><td class="r">' + x.hol.toFixed(2) + '</td><td class="r">' + m(x.rate) + '</td><td class="r">' + m(x.hol * x.rate) + '</td></tr>' : '') +
      '<tr><td>Overtime (over ' + P.otAfter + ' h a day, same hourly rate)</td><td class="r">' + x.ot.toFixed(2) + '</td><td class="r">' + m(otRate) + '</td><td class="r">' + m(x.ot * otRate) + '</td></tr></tbody>' +
      '<tfoot><tr class="tot"><td>Total</td><td class="r">' + x.ap.toFixed(2) + '</td><td></td><td class="r">' + m(x.gross) + '</td></tr>' +
      (pd ? '<tr><td colspan="3">Paid ' + fdate(pd.at) + '</td><td class="r">-' + m(x.gross) + '</td></tr><tr class="due"><td colspan="3">Balance due</td><td class="r">' + m(0) + '</td></tr>'
        : '<tr class="due open"><td colspan="3">Balance due</td><td class="r">' + m(x.gross) + '</td></tr>') + '</tfoot></table>' +
      '<p class="sm">' + (x.mAp ? 'Includes ' + x.mAp.toFixed(2) + ' h of manual time approved by Jose or the Operations Manager. ' : '') + (x.held ? x.held.toFixed(2) + ' h waiting for approval is not included. ' : '') + (x.ded ? x.ded.toFixed(2) + ' h of idle time was not paid. ' : '') + (x.rmv >= 0.01 ? x.rmv.toFixed(2) + ' h of overtime was removed by an approver and is not paid. ' : '') + (x.otNo >= 0.01 ? x.otNo.toFixed(2) + ' h of overtime had no approved OT application and is not paid. ' : '') + (RREQ[n] ? 'A rate change to ' + money(RREQ[n].rate, RREQ[n].cur) + ' an hour is waiting for approval and is not used here. ' : '') + 'Hours tracked: ' + x.t.toFixed(2) + ' h.</p>' +
      '<h4>Daily breakdown</h4><table class="daily"><thead><tr><th>Date</th><th class="r">Approved hours</th><th class="r">Overtime</th><th class="r">Amount</th></tr></thead><tbody>' +
      days.map(function (d) { var c = d[1]; return '<tr><td>' + dayName(d[0]) + (c.hol ? ' (holiday, paid off)' : '') + (c.lv ? ' (' + esc(c.x.lvName.toLowerCase()) + (c.x.lv < 1 ? ', half day' : '') + ')' : '') + (c.x.shift ? ' (scheduled shift)' : '') + '</td><td class="r">' + c.ap.toFixed(2) + '</td><td class="r">' + (c.ot >= 0.01 ? c.ot.toFixed(2) : '-') + '</td><td class="r">' + m(c.reg * x.rate + c.ot * otRate) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="foot">' + (open ? 'The pay period is still open: amounts are to ' + dayName(LD) + ' and become final at the cut-off. ' : '') + 'Tax and statutory deductions are not included.' + (TP.TASK_TO && PFROM <= TP.TASK_TO ? ' Hours up to ' + longD(TP.TASK_TO) + ' are estimates worked out from Slack, Calendar and work logs, not tracker records.' : '') + '</div></div></div>';
  }
  function openInv(n) {
    if (!MANAGER) return;
    if (!visible(n)) return; INVN = n;
    var pd = PAID[invKey(n)];
    $('#invDoc').innerHTML = invoiceHTML(n, 'assets/logo-ink.png');
    $('#invPay').innerHTML = pd ? '<span class="pill p-ok">Paid on ' + fdate(pd.at) + ' by ' + esc(pd.by) + '</span>' + (MANAGER ? '<button class="btn ghost sm" id="invUnmark">Mark as unpaid</button>' : '')
      : MANAGER ? '<input id="invRef" placeholder="Payment reference (optional)" maxlength="60" style="width:230px"><button class="btn" id="invMark">Mark as paid</button>' : '<span class="pill p-held">Unpaid</span>';
    $('#invM').hidden = false; $('#invX').focus();
  }
  $('#prPay').addEventListener('click', function (e) { var b = e.target.closest('[data-inv]'); if (b) openInv(b.dataset.inv); });
  $('#invM').addEventListener('click', function (e) {
    if (e.target.id === 'invM' || e.target.id === 'invX') { $('#invM').hidden = true; INVN = null; return; }
    if (!MANAGER || !INVN) return;
    if (e.target.id === 'invMark') { if (INVN === ME.name) { toast('Another approver has to record your own payment.'); return; } var px = prTot(INVN); PAID[invKey(INVN)] = { at: Date.now(), by: ME.name, ref: ($('#invRef').value || '').trim(), amt: +px.gross.toFixed(2), h: +px.ap.toFixed(2), cur: px.cur }; store.set('paid', PAID); toast(INVN + '\'s invoice marked as paid.'); renderAll(); openInv(INVN); }
    if (e.target.id === 'invUnmark') { var n = INVN; TP.ask('Mark ' + n + '\'s invoice as unpaid again?', 'Mark as unpaid', function () { delete PAID[invKey(n)]; store.set('paid', PAID); renderAll(); openInv(n); toast(n + '\'s invoice marked as unpaid.'); }); }
  });
  function logoData() {
    if (LOGO !== null) return LOGO;
    try { var im = $('#logoInk'), c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); LOGO = c.toDataURL('image/png'); } catch (err) { LOGO = ''; }
    return LOGO;
  }
  $('#invDl').onclick = function () {
    if (!INVN) return;
    save(invNo(INVN) + '.html', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + invNo(INVN) + ' - ' + esc(INVN) + ' - Ready to Rank</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;700;900&family=Space+Mono&display=swap" rel="stylesheet"><style>body{margin:0;padding:24px;background:#E9EAEE}' + INV_CSS +
      '@media print{body{background:#fff;padding:0}.paper{border-radius:0;max-width:none}}</style></head><body>' + invoiceHTML(INVN, logoData()) + '</body></html>', 'text/html');
    toast('Invoice downloaded. Open the file to print it or save it as a PDF.');
  };
  var printed = false; addEventListener('beforeprint', function () { printed = true; });
  $('#invPrint').onclick = function () {
    printed = false; document.body.classList.add('printing');
    try { window.print(); } catch (err) {}
    setTimeout(function () { document.body.classList.remove('printing'); if (!printed) toast('Printing is blocked in this page. Use "Download invoice", open the file and print it from there.'); }, 800);
  };

  // ---- screenshots: real ones from the R2R Tracker first, then the drawn sample day (every 10 minutes) ----
  $('#prWho').innerHTML = VIS.map(function (p) { return '<option value="' + p[0] + '">' + p[0] + ' · ' + p[1] + '</option>'; }).join('');
  $('#prWho').value = VIS.some(function (p) { return p[0] === 'Jhen'; }) ? 'Jhen' : VIS[0][0];
  $('#prDay').innerHTML = DAYS.slice(0, LD + 1).map(function (x, i) { return '<option value="' + i + '">' + dayName(i) + '</option>'; }).join(''); $('#prDay').value = LD;
  $('#prWho').onchange = $('#prDay').onchange = function () { renderShots(); };
  $('#prBlur').onchange = function () { $('#prShots').classList.toggle('blur', $('#prBlur').checked); };
  var shotBtn = function (attrs, inner, t, a, idle, extra) {
    return '<button class="shot" ' + attrs + '><span class="sv">' + inner + '</span><div class="meta"><span>' + esc(t) + (extra || '') + '</span><span class="' + actC(a) + '">' + (idle ? 'Idle' : a + '%') + '</span></div><div class="ab"><i style="width:' + a + '%;' + (a < 50 ? 'background:var(--red)' : '') + '"></i></div></button>';
  };
  // screenshots grouped by hour, each hour collapsible (tracker shots first, open by default)
  var SHOTOPEN = { trk: true };
  // ---- R2R Tracker desktop app: read its folder (days/<date>.json + shots/<date>/*.jpg) into hours, flags and screenshots ----
  // Each day becomes one log entry (replaced on every sync, so the latest totals always win); screenshots are added once each.
  // Staff can only bring in their own days; Jose and Chris can bring in anyone's.
  function deskThumb(file) {
    return new Promise(function (ok) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var w = 640, h = Math.round(im.height * w / im.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.6)); };
      im.onerror = function () { URL.revokeObjectURL(u); ok(null); };
      im.src = u;
    });
  }
  // one desktop app day (its day file, from the folder or the database) as that person's day in Time and Payroll
  function deskEntry(d, who) {
    var ss = (d.sessions || []).filter(function (s) { return s && s.start; }); if (!ss.length && !d.workedSec) return null;
    var start = ss.length ? Date.parse(ss[0].start) : Date.parse(d.date + 'T09:00:00'), end = ss.length ? Date.parse(ss[ss.length - 1].end || ss[ss.length - 1].start) : start;
    var act = Math.min(100, Math.round(100 * (d.activeSec || 0) / Math.max(1, (d.workedSec || 0) - (d.idleKeptSec || 0))));
    var acts = Object.keys(d.activities || {}).map(function (k) { return [k, Math.round(d.activities[k] / 60)]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
    var reasons = (d.idle || []).filter(function (x) { return x.kept && x.reason; }).map(function (x) { return x.reason; });
    var tasks = Object.keys(d.tasks || {}).map(function (k) { return [k, Math.round(d.tasks[k] / 6) / 10]; }).sort(function (a, b) { return b[1] - a[1]; });
    // per hour (Melbourne time, like the rest of the app): minutes worked and activity %, from the sessions, removed away time and active seconds per minute
    var off = ((ss[0] && ss[0].start.match(/[+-]\d\d:\d\d$/)) || [''])[0], H = {}, rm = (d.idle || []).filter(function (x) { return !x.kept; }).map(function (x) { return [Date.parse(x.from), Date.parse(x.to)]; });
    ss.forEach(function (s) { for (var t = Math.floor(Date.parse(s.start) / 6e4) * 6e4, e2 = Date.parse(s.end || s.start); t < e2; t += 6e4) { if (rm.some(function (r) { return t >= r[0] && t < r[1]; })) continue; var hh = hourOf(t); (H[hh] = H[hh] || [0, 0])[0]++; } });
    Object.keys(d.minutes || {}).forEach(function (k) { var t = Date.parse(d.date + 'T' + k + ':00' + off); if (isNaN(t)) return; var hh = hourOf(t); (H[hh] = H[hh] || [0, 0])[1] += d.minutes[k]; });
    var hours = {}; Object.keys(H).forEach(function (hh) { hours[hh] = [H[hh][0], H[hh][0] ? Math.min(100, Math.round(100 * H[hh][1] / (H[hh][0] * 60))) : 0]; });
    return { id: 'desk:' + who + ':' + d.date, who: who, task: tasks.length && tasks[0][0] !== 'No task' ? tasks[0][0] : 'R2R Tracker desktop app', start: start, end: end, ymd: d.date,
      minutes: Math.round((d.workedSec || 0) / 6) / 10, idle: Math.round((d.idleRemovedSec || 0) / 60), kept: Math.round((d.idleKeptSec || 0) / 60), why: reasons, source: 'tracker', desk: true, act: act, apps: acts, tasks: tasks, hours: hours, shots: (d.shots || []).length, synced: Date.now() };
  }
  function deskWho(d) { return (PEOPLE.filter(function (p) { return p[0].toLowerCase() === String(d.person || '').trim().toLowerCase(); })[0] || [])[0]; }
  function deskSync(files) {
    files = Array.prototype.slice.call(files || []);
    var path = function (f) { return (f.webkitRelativePath || f.name).replace(/\\/g, '/'); };
    var days = files.filter(function (f) { return /(^|\/)days\/\d{4}-\d{2}-\d{2}\.json$/.test(path(f)); });
    if (!days.length) { toast('No R2R Tracker data found. Pick the "R2R Tracker" folder (Open my folder in the desktop app shows where it is).'); return; }
    var byPath = {}; files.forEach(function (f) { var p = path(f), i = p.indexOf('shots/'); if (i >= 0) byPath[p.slice(i)] = f; });
    var logN = 0, shotN = 0, skipped = [], newDays = [], have = {}; TP.shots().forEach(function (s) { have[s.id] = 1; });
    Promise.all(days.map(function (f) { return f.text().then(function (t) { try { return JSON.parse(t.replace(/^﻿/, '')); } catch (e) { return null; } }); })).then(function (list) {
      var jobs = [];
      list.forEach(function (d) {
        if (!d || d.app !== 'R2R Tracker' || !d.person || !d.date) return;
        var who = deskWho(d);
        if (!who || (!MANAGER && (!ME || who !== ME.name))) { skipped.push(d.person); return; }
        var entry = deskEntry(d, who); if (!entry) return; var id = entry.id;
        var L = TP.log().filter(function (e) { return e.id !== id; }); L.push(entry); store.set('log', L); logN++; newDays.push(d.date);
        (d.shots || []).forEach(function (s) {
          var sid = 'desk:' + who + ':' + s.at, f = byPath[s.file]; if (have[sid] || !f) return; have[sid] = 1;
          jobs.push(deskThumb(f).then(function (img) {
            if (!img) return; var ts = Date.parse(s.at);
            TP.addShot({ id: sid, who: who, ts: ts, ymd: d.date, t: TP.melHm(ts), act: s.activity || 0, idle: false, task: (s.task && s.task !== 'No task' ? s.task + ' · ' : '') + (s.app || ''), img: img, mode: 'screen', desk: true }); shotN++;
          }));
        });
      });
      return Promise.all(jobs);
    }).then(function () {
      if (logN) store.set('deskSynced', Date.now());
      var msg = logN ? 'Synced ' + logN + ' day' + (logN === 1 ? '' : 's') + ' and ' + shotN + ' new screenshot' + (shotN === 1 ? '' : 's') + ' from the desktop app.' + (skipped.length ? ' Skipped other people\'s data.' : '') : (skipped.length ? 'That folder belongs to ' + skipped[0] + '. You can only sync your own.' : 'Nothing to sync in that folder.');
      // a day the page has not loaded yet (after the last real day): reload so every section includes it
      if (newDays.some(function (y) { return !DESKD[y] && y.slice(0, 7) === LATEST; })) { store.set('deskToast', msg); TP.reload(); return; }
      build(); renderAll(); toast(msg); deskNote();
    });
  }
  if (store.get('deskToast', null)) { setTimeout(function () { toast(store.get('deskToast', '')); store.del('deskToast'); }, 400); }
  function deskNote() { var t = store.get('deskSynced', 0); $('#deskNote').textContent = t ? 'Last synced ' + new Date(t).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + '. Sync again any time to bring in the latest.' : 'Bring in hours, activity, apps, away time and screenshots from the desktop app.'; }
  $('#deskIn').addEventListener('change', function () { deskSync(this.files); this.value = ''; });
  deskNote();

  // ---- go-live: the desktop app's data arrives by itself from Time and Payroll's own Supabase (cloud.js; off in the test links) ----
  var CLOUDT = 0;
  function cloudPull(first) {
    if (!TP.cloud || !TP.cloud.on || !TP.cloud.connected()) return;
    var to = PAST ? TP.ymd(MEND) : TP.ymd(new Date(Date.now() + 864e5)); // the desktop app's own day can be ahead of Melbourne's
    TP.cloud.load(TP.ymd(MSTART), to).then(function (r) {
      var newDays = [], L = TP.log().filter(function (e) { return !e.cloud; }), mine = function (who) { return who && (MANAGER || (ME && who === ME.name)); };
      r.days.forEach(function (d) {
        var who = deskWho(d); if (!mine(who)) return;
        var e = deskEntry(d, who); if (!e) return; e.cloud = true;
        L = L.filter(function (x) { return x.id !== e.id; }); L.push(e); newDays.push(d.date);
      });
      store.set('log', L);
      TP.cloudShots = r.shots.filter(function (s) { return mine(s.who) && s.url; }).map(function (s) {
        var ts = Date.parse(s.at), day = (s.path.split('/')[2]) || TP.melYmd(ts);
        return { id: 'cloud:' + s.path, who: s.who, ts: ts, ymd: day, t: TP.melHm(ts), act: s.activity, idle: false, task: (s.task && s.task !== 'No task' ? s.task + ' · ' : '') + s.app, img: s.url, mode: 'screen', desk: true };
      });
      CLOUDT = Date.now(); store.set('deskSynced', CLOUDT);
      if (newDays.some(function (y) { return !DESKD[y] && y.slice(0, 7) === LATEST; }) && !store.get('cloudReload', 0)) { store.set('cloudReload', 1); TP.reload(); return; }
      store.del('cloudReload');
      build(); renderAll(); cloudBar();
    }).catch(function (e) { cloudBar(e.message); });
  }
  function cloudBar(err) {
    $('#deskBar').innerHTML = '<div><b>R2R Tracker</b><span class="note" id="deskNote">' + (err ? 'Could not refresh: ' + esc(err) : CLOUDT ? 'Updated ' + new Date(CLOUDT).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) + '. New hours and screenshots appear by themselves every minute.' : 'Loading tracker data…') + '</span></div>';
  }














  if (TP.cloud && TP.cloud.on) { cloudBar(); cloudPull(true); setInterval(cloudPull, 60000); }

  function renderShots() {
    var n = $('#prWho').value, di = +$('#prDay').value;
    var real = TP.shots().filter(function (s) { return s.who === n && s.ymd === DYMD[di]; });
    var grp = function (key, title, meta, inner) { return '<details class="hourgrp" data-g="' + key + '"' + (SHOTOPEN[key] ? ' open' : '') + '><summary><b>' + title + '</b><span class="note">' + meta + '</span></summary><div class="shots">' + inner + '</div></details>'; };
    var out = '', dk = TP.log().filter(function (e) { return e.desk && e.who === n && e.ymd === DYMD[di]; })[0];
    if (dk) out += '<details class="hourgrp deskday" data-g="desk"' + (SHOTOPEN.desk ? ' open' : '') + '><summary><b>Desktop app: clients, tasks, apps and windows</b><span class="note">' + Math.floor(dk.minutes / 60) + ':' + String(Math.floor(dk.minutes % 60)).padStart(2, '0') + ' worked · ' + dk.act + '% activity' + (dk.kept ? ' · ' + dk.kept + ' min away kept' : '') + (dk.idle ? ' · ' + dk.idle + ' min away removed' : '') + '</span></summary>' +
      ((dk.tasks || []).length ? '<p class="dkh">Clients and tasks</p><table class="deskapps"><tbody>' + dk.tasks.map(function (a) { var c = deskClient(a[0]); return '<tr><td><b>' + esc(c.client) + '</b>' + (c.task !== a[0] ? ' · ' + esc(c.task) : '') + '</td><td>' + (a[1] < 1 ? '<1' : Math.round(a[1])) + ' min</td></tr>'; }).join('') + '</tbody></table>' : '') +
      (dk.why && dk.why.length ? '<p class="dkh">Away time kept as work</p><p class="small">' + dk.why.map(esc).join(' · ') + '</p>' : '') +
      '<p class="dkh">Apps and windows</p><table class="deskapps"><tbody>' + (dk.apps || []).map(function (a) { return '<tr><td>' + esc(a[0]) + '</td><td>' + (a[1] < 1 ? '<1' : a[1]) + ' min</td></tr>'; }).join('') + '</tbody></table></details>';
    if (real.length) {
      out += grp('trk', 'From the R2R Tracker', real.length + ' screenshot' + (real.length === 1 ? '' : 's'), real.map(function (s) {
        return shotBtn('data-real="' + esc(s.id) + '" data-t="' + esc(s.t) + '" data-a="' + s.act + '" data-i="' + (s.idle ? 1 : 0) + '"', s.img ? '<img src="' + s.img + '" alt="Screenshot at ' + esc(s.t) + '">' : s.svg, s.t, s.act, s.idle, s.mode === 'sample' ? ' <span class="src">sample</span>' : ' <span class="src">screen</span>');
      }).join(''));
    }
    if (!dk && !real.length) out += '<p class="muted">No screenshots for this day.</p>';






    $('#prShots').innerHTML = out;
  }
  $('#prShots').addEventListener('toggle', function (e) { if (e.target.matches('details.hourgrp')) SHOTOPEN[e.target.dataset.g] = e.target.open; }, true);
  $('#shotOpen').onclick = function () { SHOTOPEN.trk = true; HOURS.forEach(function (h) { SHOTOPEN['h' + h] = true; }); renderShots(); };
  $('#shotClose').onclick = function () { SHOTOPEN = {}; renderShots(); };
  $('#prShots').addEventListener('click', function (e) {
    var b = e.target.closest('.shot'); if (!b) return;
    $('#shotT').textContent = $('#prWho').value + ' · ' + dayName(+$('#prDay').value) + ' · ' + b.dataset.t + ' · ' + (b.dataset.i === '1' ? 'idle' : 'activity ' + b.dataset.a + '%') + (b.dataset.real ? ' · R2R Tracker' : ' · sample');
    $('#shotB').innerHTML = b.querySelector('.sv').innerHTML; $('#shotB').classList.toggle('blur', $('#prBlur').checked); $('#shotM').hidden = false; $('#shotX').focus();
  });
  $('#shotX').onclick = function () { $('#shotM').hidden = true; };
  $('#shotM').onclick = function (e) { if (e.target.id === 'shotM') $('#shotM').hidden = true; };
  addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#shotM').hidden = true; });

  // ---- web timer (the original "My timer") ----
  $('#tmWho').innerHTML = TP.onTeam(ME.name) ? '<option>' + esc(ME.name) + '</option>' : ''; if (!TP.onTeam(ME.name)) $('#tmCard').hidden = true;
  function tmTasks() { var o = TP.taskOptions($('#tmWho').value); $('#tmList').innerHTML = o.map(function (v) { return '<option value="' + esc(v) + '">'; }).join(''); $('#tmTask').value = o[0] || ''; }
  $('#tmWho').onchange = tmTasks; tmTasks();
  $('#tmWho').disabled = true;
  var IDLE_MS = 5 * 60e3, tm = { on: false, start: 0, last: Date.now(), idleMs: 0, prompt: false };
  ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) { addEventListener(ev, function () { if (!tm.prompt) tm.last = Date.now(); }, { passive: true }); });
  var dur = function (ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  setInterval(function () { if (!tm.on) return; var now = Date.now(); $('#tmClock').textContent = dur(now - tm.start - tm.idleMs); if (!tm.prompt && now - tm.last > IDLE_MS) idlePrompt(); }, 1000);
  function idlePrompt() {
    tm.prompt = true; var from = tm.last, mins = Math.round((Date.now() - from) / 60e3);
    $('#tmState').textContent = 'Idle';
    $('#tmPrompt').innerHTML = '<div class="idlebox"><b>No activity since ' + TP.melHm(from) + ' (' + mins + ' min)</b><p class="small">Were you working away from the computer, for example on a call?</p><div class="row"><button class="btn ghost sm" id="tmKeep">Keep the time</button><button class="btn ghost sm" id="tmDrop">Discard idle time</button></div></div>';
    $('#tmKeep').onclick = function () { tm.prompt = false; tm.last = Date.now(); $('#tmPrompt').innerHTML = ''; $('#tmState').textContent = 'Running · idle time kept (flagged for review)'; tm.kept = (tm.kept || 0) + mins; };
    $('#tmDrop').onclick = function () { tm.idleMs += Date.now() - from; tm.prompt = false; tm.last = Date.now(); $('#tmPrompt').innerHTML = ''; $('#tmState').textContent = 'Running · ' + mins + ' idle minutes discarded'; tm.drop = (tm.drop || 0) + mins; };
  }
  function drawLog() {
    var L = TP.log().filter(function (e) { return visible(e.who); }).slice(-15).reverse();
    $('#tmLog').innerHTML = L.map(function (e) {
      return '<div><span><b>' + esc(e.who) + '</b> · ' + esc(e.task) + ' · ' + e.minutes + ' min' + (e.idle ? ' · ' + e.idle + ' idle min discarded' : '') + (e.kept ? ' · ' + e.kept + ' idle min kept, needs review' : '') + (e.shots ? ' · ' + e.shots + ' screenshot' + (e.shots === 1 ? '' : 's') : '') + '</span><em>' + (e.source === 'tracker' ? 'R2R Tracker' : 'web timer') + '</em></div>';
    }).join('');
  }
  $('#tmGo').onclick = function () {
    if (!tm.on) { tm = { on: true, start: Date.now(), last: Date.now(), idleMs: 0, prompt: false }; $('#tmGo').textContent = 'Stop'; $('#tmGo').classList.add('stop'); $('#tmState').textContent = 'Running'; return; }
    var end = Date.now(), mins = Math.max(0, Math.round((end - tm.start - tm.idleMs) / 60e3 * 10) / 10), who = $('#tmWho').value, task = $('#tmTask').value.trim() || 'No task';
    tm.on = false; tm.prompt = false; $('#tmClock').textContent = dur(mins * 60e3); $('#tmGo').textContent = 'Start'; $('#tmGo').classList.remove('stop'); $('#tmState').textContent = 'Stopped'; $('#tmPrompt').innerHTML = '';
    TP.addLog({ id: 'w' + tm.start, who: who, task: task, start: tm.start, end: end, ymd: TP.melYmd(tm.start), minutes: mins, idle: tm.drop || 0, kept: tm.kept || 0, source: 'web' });
    build(); renderAll(); toast(who + ' logged ' + mins + ' minutes on ' + task + '.');
  };






  // ---- live link: the tracker panel, another tab or another person's window saving something updates this page ----
  TP.onData = function () {
    OTA = store.get('otapps', []); LA = store.get('leaveAllow', LA); CHAT = store.get('chat', {});
    if (!EDIT) PR = TP.payFor(TP.ymd(MEND));
    build(); renderAll(); if (!$('#chatBox').hidden) renderChat();
  };














  // ---- side panel: one section at a time. Click a section to open it; Overview has a card for each section. ----
  var NAV = [['secOverview', 'Overview'], ['secAlloc', 'Client allocation'], ['secTeam', 'Team'], ['secFlags', 'Flags and timer'], ['secManual', 'Manual hours'], ['secOT', 'Overtime'], ['secLeave', 'Holidays and leave'], ['secSheet', 'Timesheet'], ['secShots', 'Screenshots'], ['secPay', 'Payroll and invoices']];
  if (!MANAGER) { NAV = NAV.filter(function (s) { return s[0] !== 'secPay'; }); $('#secPay').hidden = true; }
  // ---- Staff and access (21/12/2026): approvers add team members and choose what each one can view ----
  // A team member's hidden sections come from the database at sign-in (TP.HIDE, cloud.js); the database also holds back
  // their screenshots when Screenshots is hidden. Overview is always shown; Payroll is approvers only.
  var SEE = [['secAlloc', 'Client allocation'], ['secTeam', 'Team'], ['secFlags', 'Flags and timer'], ['secManual', 'Manual hours'], ['secOT', 'Overtime'], ['secLeave', 'Holidays and leave'], ['secSheet', 'Timesheet'], ['secShots', 'Screenshots']];
  if (MANAGER) NAV.splice(NAV.length - 1, 0, ['secStaff', 'Staff and access']);
  else {
    $('#secStaff').remove();
    NAV = NAV.filter(function (s) { if ((TP.HIDE || []).indexOf(s[0]) < 0) return true; var el = document.getElementById(s[0]); if (el) el.hidden = true; return false; });
  }
  var STF = null, STFEDIT = null;
  var seeBoxes = function (hide) { return '<div class="seegrid">' + SEE.map(function (s) { return '<label><input type="checkbox" data-see="' + s[0] + '"' + (hide.indexOf(s[0]) < 0 ? ' checked' : '') + '> ' + s[1] + '</label>'; }).join('') + '</div>'; };
  var hideFrom = function (box) { return [].filter.call(box.querySelectorAll('[data-see]'), function (c) { return !c.checked; }).map(function (c) { return c.dataset.see; }); };
  var seeChips = function (p) { var h = (p && p.hide) || []; return '<div class="seechips">' + SEE.map(function (s) { var off = h.indexOf(s[0]) >= 0; return '<span' + (off ? ' class="off" title="Can\'t view"' : ' title="Can view"') + '>' + s[1] + '</span>'; }).join('') + '</div>'; };
  var fmtStart = function (d) { return d ? new Date(d + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'not set'; };
  function loadStaff() {
    if (!MANAGER) return;
    if (!TP.cloud || !TP.cloud.on) { $('#stfList').innerHTML = '<p class="note">Staff and access works in the live app.</p>'; return; }
    TP.cloud.rpc('tp_staff_list').then(function (r) { STF = r; drawStaff(); }, function (e) {
      var setup = e.status === 404 || /tp_staff_list/.test(e.message);
      $('#stfList').innerHTML = '<p class="err">' + esc(setup ? 'This section needs one database update from Jose (golive/staff-access.sql) before team members can be added here.' : e.message) + '</p>';
      $('#stfGo').disabled = setup;
    });
  }
  function drawStaff() {
    var S = STF.staff || [], I = STF.invites || [];
    $('#stfCount').textContent = S.filter(function (s) { return s.active; }).length + ' active' + (I.length ? ' · ' + I.length + ' not signed in yet' : '');
    var rows = S.map(function (s) {
      var locked = s.approver || s.name === ME.name;
      if (STFEDIT === s.name && !locked) return '<tr class="stfedit" data-stf="' + esc(s.name) + '"><td><b>' + esc(s.name) + '</b></td><td colspan="4">' +
        '<div class="grid2 tight"><label class="f"><span>Role</span><input data-k="title" maxlength="60" value="' + esc(s.title || '') + '"></label><label class="f"><span>Start date</span><input data-k="start" type="date" value="' + esc(s.start || '') + '"></label></div>' +
        '<label class="row small check"><input type="checkbox" data-k="tracked"' + (s.tracked ? ' checked' : '') + '> Time is tracked with the R2R Tracker</label> ' +
        '<label class="row small check"><input type="checkbox" data-k="active"' + (s.active ? ' checked' : '') + '> Can sign in (untick to stop their access; their records are kept)</label>' +
        '<fieldset class="stfsee"><legend>What they can view</legend>' + seeBoxes((s.perms && s.perms.hide) || []) + '</fieldset>' +
        '<div class="row"><button class="btn sm" data-act="save">Save</button><button class="btn ghost sm" data-act="cancel">Cancel</button><span class="err" data-k="err" role="alert"></span></div></td></tr>';
      var st = !s.active ? '<span class="pill p-no">Access stopped</span>' : s.tracked && !s.consent ? '<span class="pill p-held">Not yet accepted the tracking notice</span>' : '<span class="pill p-ok">Active</span>';
      return '<tr><td><b>' + esc(s.name) + '</b><div class="small muted">' + esc(s.title || '') + '</div></td><td>' + (s.approver ? 'Approver' : 'Team member') + '<div class="small muted">Started ' + esc(fmtStart(s.start)) + '</div></td><td>' + (s.tracked ? 'Tracked' : 'Not tracked') + '</td><td>' + st + '</td><td>' +
        (s.approver ? '<span class="small muted">Everything, including pay and approvals</span>' : seeChips(s.perms)) + '</td><td>' +
        (locked ? '<span class="small muted">' + (s.approver ? 'Set by Jose' : 'Your own record') + '</span>' : '<button class="btn ghost sm" data-act="edit" data-stf="' + esc(s.name) + '">Edit</button>') + '</td></tr>';
    }).join('');
    var inv = I.map(function (i) {
      return '<tr><td><b>' + esc(i.name) + '</b><div class="small muted">' + esc(i.title || '') + '</div></td><td>' + esc(i.email) + '<div class="small muted">Starts ' + esc(fmtStart(i.start)) + '</div></td><td>' + (i.tracked ? 'Tracked' : 'Not tracked') + '</td><td><span class="pill p-held">Added by ' + esc(i.by) + ', not signed in yet</span></td><td>' + seeChips(i.perms) +
        '</td><td><button class="btn ghost sm" data-act="uncancel" data-email="' + esc(i.email) + '">Cancel</button></td></tr>';
    }).join('');
    $('#stfList').innerHTML = '<div class="scroll"><table class="t"><thead><tr><th>Name</th><th>Role</th><th>Time</th><th>Status</th><th>Can view</th><th></th></tr></thead><tbody>' + rows + inv + '</tbody></table></div>' +
      '<p class="note">Every team member sees Overview, and only their own records in each section. Changes apply the next time they open Time and Payroll. Hiding Screenshots also stops the database sending them their screenshots; the tracker still takes them for Jose and the Operations Manager.</p>';
  }
  if (MANAGER) {
    $('#stfSee').innerHTML = seeBoxes([]);
    $('#stfList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.dataset.act;
      if (act === 'edit') { STFEDIT = b.dataset.stf; drawStaff(); return; }
      if (act === 'cancel') { STFEDIT = null; drawStaff(); return; }
      if (act === 'uncancel') {
        var em = b.dataset.email;
        TP.ask('Cancel adding ' + em + '? They won\'t be able to sign in.', 'Cancel it', function () { TP.cloud.rpc('tp_invite_cancel', { p_email: em }).then(function () { toast('Cancelled'); loadStaff(); }, function (er) { toast(er.message); }); });
        return;
      }
      if (act === 'save') {
        var tr = b.closest('tr'), q = function (k) { return tr.querySelector('[data-k="' + k + '"]'); }, name = tr.dataset.stf;
        b.disabled = true;
        TP.cloud.rpc('tp_staff_set', { p_name: name, p_title: q('title').value.trim(), p_tracked: q('tracked').checked, p_active: q('active').checked, p_start: q('start').value || null, p_perms: { hide: hideFrom(tr) } })
          .then(function () { STFEDIT = null; toast('Saved ' + name + '\'s access'); loadStaff(); }, function (er) { b.disabled = false; q('err').textContent = er.message; });
      }
    });
    $('#stfForm').onsubmit = function (e) {
      e.preventDefault(); var err = $('#stfErr'), go = $('#stfGo'); err.textContent = '';
      var name = $('#stfName').value.trim(), email = $('#stfEmail').value.trim().toLowerCase();
      if (!/^[A-Za-z]{2,30}$/.test(name)) { err.textContent = 'Use their first name, letters only.'; $('#stfName').focus(); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Enter their work email.'; $('#stfEmail').focus(); return; }
      go.disabled = true;
      TP.cloud.rpc('tp_staff_invite', { p_email: email, p_name: name, p_title: $('#stfTitle').value.trim(), p_tracked: $('#stfTracked').checked, p_start: $('#stfStart').value || null, p_perms: { hide: hideFrom($('#stfSee')) } })
        .then(function () {
          return TP.cloud.invite(email).then(function () { toast(name + ' added. They can sign in with ' + email + ' now.'); }, function (er) {
            err.textContent = name + ' is added, but their sign-in account could not be made automatically (' + er.message + '). Ask Jose to add ' + email + ' under Authentication, Users, in the database; then they can sign in.';
          });
        })
        .then(function () { go.disabled = false; $('#stfForm').reset(); $('#stfTracked').checked = true; $('#stfSee').innerHTML = seeBoxes([]); loadStaff(); }, function (er) { go.disabled = false; err.textContent = er.message; });
    };
  }
  var CUR = store.get('view', 'secOverview'); if (!NAV.some(function (s) { return s[0] === CUR; })) CUR = 'secOverview';
  function renderNav(flags, man, ot, unpaid, lvw, otw) {
    var badge = { secFlags: flags ? [flags, 'warn', flags + ' waiting'] : null, secManual: man ? [man, 'warn', man + ' waiting for approval'] : null,
      secOT: otw ? [otw, 'warn', otw + ' OT application' + (otw === 1 ? '' : 's') + ' waiting'] : ot >= 0.01 ? [ot.toFixed(1) + ' h', '', 'overtime this month'] : null,
      secLeave: lvw ? [lvw, 'warn', lvw + ' leave request' + (lvw === 1 ? '' : 's') + ' waiting'] : null, secPay: unpaid ? [unpaid, '', unpaid + ' unpaid invoice' + (unpaid === 1 ? '' : 's')] : null };
    $('#sideLinks').innerHTML = NAV.map(function (s) {
      var b = badge[s[0]];
      return '<a href="#' + s[0] + '" data-go="' + s[0] + '" title="' + s[1] + (b ? ' · ' + b[2] : '') + '"' + (s[0] === CUR ? ' class="on" aria-current="page"' : '') + '><svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (NICO[s[0]] || '') + '</svg><span class="lbl">' + s[1] + '</span>' + (b ? '<span class="nb ' + b[1] + '" title="' + b[2] + '">' + b[0] + '</span>' : '') + '</a>';
    }).join('');
  }
  // an icon for each section: with the words when the panel is open, icons only when it is minimised
  var NICO = {
    secOverview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    secAlloc: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.6A9 9 0 0 1 20.4 9H15z"/>',
    secTeam: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
    secFlags: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
    secManual: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    secOT: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 1.5M9.5 2.5h5M12 2.5V6"/>',
    secLeave: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M9 15.5l2 2 4-4"/>',
    secSheet: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 9v11"/>',
    secShots: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    secStaff: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.5 0 2.9.4 4 1.3"/><path d="M18 12.5l3 1.3v2.6c0 2.1-1.3 3.7-3 4.4-1.7-.7-3-2.3-3-4.4v-2.6z"/>',
    secPay: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>'
  };
  // each section heading gets its icon in a soft R2R-blue chip (the first heading of every card in that section)
  NAV.forEach(function (s) { var el = document.getElementById(s[0]); if (el && NICO[s[0]]) el.style.setProperty("--hico", 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + (getComputedStyle(el).getPropertyValue("--neon").trim() || "#17B4F0") + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + NICO[s[0]] + "</svg>") + '")'); });
  // minimise or expand the side panel (remembered in this browser). On phones the panel is a drawer and always shows the words.
  function setMin(min) {
    document.body.classList.toggle('side-min', min); store.set('sideMin', min);
    var b = $('#sideCollapse'); b.setAttribute('aria-expanded', min ? 'false' : 'true');
    b.title = min ? 'Expand the side panel to show the words' : 'Minimise the side panel to icons'; b.setAttribute('aria-label', b.title);
    setTimeout(renderDash, 260); // the charts take the new width
  }
  $('#sideCollapse').onclick = function () { setMin(!document.body.classList.contains('side-min')); };
  setMin(!!store.get('sideMin', false));
  function showView(id) {
    if (!NAV.some(function (s) { return s[0] === id; })) id = 'secOverview';
    CUR = id; store.set('view', id);
    NAV.forEach(function (s) { var el = document.getElementById(s[0]); if (el) el.hidden = s[0] !== id; });
    if (id === 'secOverview') renderDash();
    if (id === 'secStaff') loadStaff();
    [].forEach.call(document.querySelectorAll('#sideLinks a'), function (a) { var on = a.dataset.go === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    scrollTo(0, 0);
  }
  var setSide = function (open) { document.body.classList.toggle('side-open', open); $('#scrim').hidden = !open; $('#menuBtn').setAttribute('aria-expanded', open ? 'true' : 'false'); };
  ['#sideLinks', '#dQueue', '#dNext'].forEach(function (sel) {
    $(sel).addEventListener('click', function (e) { var a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); showView(a.dataset.go); setSide(false); });
  });
  $('#menuBtn').onclick = function () { setSide(!document.body.classList.contains('side-open')); };
  $('#scrim').onclick = function () { setSide(false); };
  $('#sideTracker').onclick = function () { setSide(false); $('#openTracker').click(); };

  // ---- notification bar (18/12/2026): every alert in one place, approve or decline each one, or approve all ----
  // Same rules as the sections: only Jose or the Operations Manager approves, and nobody approves their own (Chris's go to Jose).
  var NTAB = 'act', NSEEN = store.get('notifSeen', {}), NKIND = { fl: 'Flag', man: 'Manual hours', ota: 'OT application', lv: 'Leave', rate: 'Rate change' };
  var canDecide = function (who) { return MANAGER && who !== ME.name; };
  var dms = function (ymd) { return new Date(ymd + 'T00:00:00').getTime(); };
  function notifItems() {
    var I = [];
    FLAGS.forEach(function (f) {
      if (!visible(f.who)) return; var d = DEC[f.id], low = f.type === 'low';
      I.push({ k: 'fl', id: f.id, who: f.who, low: low, st: f.st === 'pending' ? 'pending' : f.st === 'deducted' ? 'rejected' : f.st, title: FT[f.type] + (f.min ? ' · ' + f.min + ' min' : ''), sub: dayName(f.day) + ' · ' + f.note, ts: dms(DYMD[f.day]), by: d && d.by, dat: d && d.at, yes: low ? 'It\'s fine' : 'Approve', no: low ? 'Ask about it' : 'Don\'t pay' });
    });
    MAN.forEach(function (m) { if (visible(m.who)) I.push({ k: 'man', id: m.id, ref: m, who: m.who, st: m.st, title: 'Manual hours · ' + hrs(m.hours), sub: ymdName(m.ymd) + ' · ' + m.reason, ts: m.at, by: m.dby, dat: m.dat }); });
    OTA.forEach(function (a) { if (visible(a.who)) I.push({ k: 'ota', id: a.id, ref: a, who: a.who, st: a.st, title: ottype(a.type)[1] + ' · ' + hrs(a.hours), sub: ymdName(a.ymd) + ', ' + t12(a.start) + ' to ' + t12(a.end) + ' · ' + a.reason, ts: a.at, by: a.dby, dat: a.dat }); });
    LEAVE.forEach(function (l) { if (visible(l.who)) I.push({ k: 'lv', id: l.id, ref: l, who: l.who, st: l.st, title: ltype(l.type)[1] + (l.half ? ' · half day' : ' · ' + lvDays(l) + ' day' + (lvDays(l) === 1 ? '' : 's')), sub: rangeTxt(l.from, l.to) + ' · ' + l.reason, ts: l.at, by: l.dby, dat: l.dat }); });
    Object.keys(RREQ).filter(visible).forEach(function (n) { var q = RREQ[n], p = PR.pay[n] || { rate: 0, cur: 'USD' }; I.push({ k: 'rate', id: n, who: n, st: 'pending', title: 'Rate change · ' + money(q.rate, q.cur) + ' an hour', sub: 'Now ' + money(+p.rate || 0, p.cur) + ' an hour', ts: q.at }); });
    I.forEach(function (it) { it.key = it.k + ':' + it.id; it.can = it.st === 'pending' && canDecide(it.who); });
    return I;
  }
  var recent = function (it) { return it.st !== 'pending' && it.dat && Date.now() - it.dat < 30 * 864e5; };
  var unseen = function (it) { return recent(it) && it.who === ME.name && it.dat > (NSEEN[ME.name] || 0); };
  function decideOne(it, yes) {
    if (!it.can) return false;
    if (it.k === 'fl') { DEC[it.id] = { st: yes ? 'approved' : it.low ? 'asked' : 'deducted', by: ME.name, at: Date.now() }; store.set('flags', DEC); return true; }
    if (it.k === 'rate') { var q = RREQ[it.id]; if (!q) return false; if (yes) { PR.pay[it.id] = { rate: q.rate, cur: q.cur, by: q.by, at: q.at, ok: ME.name, okAt: Date.now() }; store.set('pr', PR); } delete RREQ[it.id]; store.set('ratereq', RREQ); return true; }
    var x = it.ref; if (!x || x.st !== 'pending') return false;
    x.st = yes ? 'approved' : 'rejected'; x.dby = ME.name; x.dat = Date.now();
    store.set({ man: 'manual', ota: 'otapps', lv: 'leave' }[it.k], { man: MAN, ota: OTA, lv: LEAVE }[it.k]);
    return true;
  }
  function afterDecide(list, msg) {
    if (list.some(function (it) { return it.k === 'lv'; })) { store.set('notifOpen', true); reloadWith(msg); return; } // leave changes which days are worked
    build(); renderAll(); toast(msg);
  }
  var KICON = { fl: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>', man: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', ota: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 1.5M9.5 2.5h5"/>', lv: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', rate: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>' };
  function renderNotif() {
    var I = notifItems(), act = I.filter(function (it) { return it.st === 'pending'; }).sort(function (a, b) { return (b.can - a.can) || (b.ts || 0) - (a.ts || 0); }),
      upd = I.filter(recent).sort(function (a, b) { return b.dat - a.dat; }), nAct = I.filter(function (it) { return it.can; }).length, nNew = I.filter(unseen).length, badge = nAct + nNew;
    $('#bellN').hidden = !badge; $('#bellN').textContent = badge > 99 ? '99+' : badge;
    $('#bellBtn').setAttribute('aria-label', 'Notifications' + (badge ? ', ' + badge + ' new' : ''));
    $('#notifSub').textContent = MANAGER ? (nAct ? nAct + ' waiting for you to approve' : 'Nothing waiting for you') : (act.length ? act.length + ' waiting for Jose or Chris' : 'Nothing waiting') + (nNew ? ' · ' + nNew + ' new update' + (nNew === 1 ? '' : 's') : '');
    $('#notifTabs').innerHTML = [['act', MANAGER ? 'To approve' : 'Waiting', act.length], ['upd', 'Updates', upd.length]].map(function (t) { return '<button type="button" role="tab" data-nt="' + t[0] + '" aria-selected="' + (NTAB === t[0]) + '">' + t[1] + ' <em>' + t[2] + '</em></button>'; }).join('');
    $('#notifBar').innerHTML = NTAB === 'act' && nAct > 1 ? '<span class="note">Approve each one, or every item at once.</span><button type="button" class="btn sm" id="notifAll">Approve all (' + nAct + ')</button>' : '';
    $('#notifBar').hidden = !$('#notifBar').innerHTML;
    var L = NTAB === 'act' ? act : upd;
    $('#notifList').innerHTML = L.length ? L.map(function (it) {
      var st = it.st === 'pending' ? '' : '<span class="pill ' + (it.st === 'approved' ? 'p-ok' : it.st === 'asked' ? 'p-held' : 'p-no') + '">' + ({ approved: 'Approved', rejected: it.k === 'fl' ? 'Not paid' : 'Not approved', asked: 'Asked about it' }[it.st] || it.st) + (it.by ? ' by ' + esc(it.by) : '') + (it.dat ? ' · ' + when(it.dat) : '') + '</span>';
      var acts = it.can ? '<button type="button" class="btn sm" data-nk="' + it.key + '" data-yes="1">' + (it.yes || 'Approve') + '</button><button type="button" class="btn ghost sm" data-nk="' + it.key + '" data-yes="0">' + (it.no || 'Don\'t approve') + '</button>'
        : it.st === 'pending' ? '<span class="pill p-held">Waiting for ' + (it.who === 'Chris' ? 'Jose' : 'Jose or Chris') + '</span>' : st;
      return '<div class="nitem' + (it.can ? ' act' : '') + (unseen(it) ? ' new' : '') + '"><span class="nic k-' + it.k + '" aria-hidden="true"><svg class="ico" viewBox="0 0 24 24">' + KICON[it.k] + '</svg></span><div class="nbody"><div class="ntop"><b>' + esc(it.who) + '</b><span class="nkind">' + NKIND[it.k] + '</span></div><div class="ntitle">' + esc(it.title) + '</div><div class="nsub">' + esc(it.sub) + '</div><div class="nacts">' + acts + '<button type="button" class="btn ghost sm nchat" data-nchat="' + it.key + '" title="Chat about this">' + (it.st === 'pending' && !it.can ? 'Ask' : it.st === 'rejected' || it.st === 'asked' ? 'Dispute' : 'Discuss') + '</button><button type="button" class="linkbtn" data-ngo="' + it.k + '">Open</button></div></div></div>';
    }).join('') : '<div class="nempty"><b>' + (NTAB === 'act' ? 'All clear' : 'No updates yet') + '</b><span>' + (NTAB === 'act' ? (MANAGER ? 'Nothing is waiting for your approval.' : 'Nothing of yours is waiting for approval.') : 'Decisions from the last 30 days show here.') + '</span></div>';
    return I;
  }
  var SECOF = { fl: 'secFlags', man: 'secManual', ota: 'secOT', lv: 'secLeave', rate: 'secPay' };
  function setNotif(open) {
    $('#notif').hidden = !open; $('#bellBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { setChat(false); renderNotif(); var r = $('#bellBtn').getBoundingClientRect(), top = Math.max(8, r.bottom + 10); $('#notif').style.top = top + 'px'; $('#notif').style.maxHeight = 'calc(100vh - ' + (top + 16) + 'px)'; }
    else { NSEEN[ME.name] = Date.now(); store.set('notifSeen', NSEEN); renderNotif(); } // closing marks the updates as seen
  }
  $('#bellBtn').onclick = function () { setNotif($('#notif').hidden); };
  $('#notifX').onclick = function () { setNotif(false); $('#bellBtn').focus(); };
  $('#notif').addEventListener('click', function (e) {
    var t = e.target.closest('[data-nt]'); if (t) { NTAB = t.dataset.nt; renderNotif(); return; }
    var I = notifItems(), find = function (k) { return I.filter(function (it) { return it.key === k; })[0]; };
    var b = e.target.closest('[data-nk]');
    if (b) { var it = find(b.dataset.nk), yes = b.dataset.yes === '1'; if (it && decideOne(it, yes)) afterDecide([it], it.who + '\'s ' + NKIND[it.k].toLowerCase() + ' ' + (yes ? (it.k === 'fl' && it.low ? 'marked fine.' : 'approved.') : (it.k === 'fl' ? (it.low ? 'marked "ask about it".' : 'marked not paid.') : 'not approved.')) + ' Payroll updated.'); return; }
    if (e.target.id === 'notifAll') {
      var A = I.filter(function (it) { return it.can; });
      TP.ask('Approve all ' + A.length + ' items waiting for you? Flagged time is paid, manual hours and overtime count in payroll, and leave is booked.', 'Approve all', function () { var done = A.filter(function (it) { return decideOne(it, true); }); afterDecide(done, done.length + ' item' + (done.length === 1 ? '' : 's') + ' approved. Payroll updated.'); });
      return;
    }
    var c = e.target.closest('[data-nchat]'); if (c) { var x = find(c.dataset.nchat); if (x) openChat(x.who, NKIND[x.k] + ' · ' + x.title + ' · ' + x.sub.split(' · ')[0]); return; }
    var g = e.target.closest('[data-ngo]'); if (g) { setNotif(false); showView(SECOF[g.dataset.ngo]); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('#notif').hidden) setNotif(false); if (!$('#chatBox').hidden) setChat(false); } });
  document.addEventListener('mousedown', function (e) { if (!$('#notif').hidden && !e.target.closest('#notif,#bellBtn,.modal')) setNotif(false); });

  // ---- chat with Jose or Chris (18/12/2026): one conversation per team member, seen by both approvers. For disputes about hours, overtime, leave or pay. ----
  var CHAT = store.get('chat', {}), CREAD = store.get('chatRead', {}), CT = null, CREF = null;
  var myRead = function () { return CREAD[ME.name] || (CREAD[ME.name] = {}); };
  var threads = function () { return MANAGER ? VIS.map(function (p) { return p[0]; }) : [ME.name]; };
  var unread = function (t) { return (CHAT[t] || []).filter(function (m) { return m.by !== ME.name && m.at > (myRead()[t] || 0); }).length; };
  var tName = function (t) { return !MANAGER ? 'Jose and Chris' : t === ME.name ? 'You and Jose' : t; };
  var tSub = function (t) { return !MANAGER ? 'Ask about any hours, overtime, leave or pay you don\'t agree with' : t === ME.name ? 'Your own items go to Jose' : 'Jose and Chris both see this conversation'; };
  // Chat is kept in the Time and Payroll database: each person sees only their own conversation; Jose and Chris see all.


  var SHARED = null, SHON = false, SHN = 0;
  // Jose and Chris get one tab per team member (not the approvers), each opening that person's own chat
  var CHAT_TEAM = MANAGER ? VIS.map(function (p) { return p[0]; }).filter(function (n) { return TP.APPROVERS.indexOf(n) < 0; }) : [];












  function chatBadge() { var n = SHON ? SHN : threads().reduce(function (s, t) { return s + unread(t); }, 0); $('#chatN').hidden = !n; $('#chatN').textContent = n; $('#chatFab').setAttribute('aria-label', 'Chat' + (n ? ', ' + n + ' unread' : '')); }
  function setChat(open) {
    $('#chatBox').hidden = !open; $('#chatFab').setAttribute('aria-expanded', open ? 'true' : 'false'); $('#chatFab').classList.toggle('on', open);
    if (open) { if ($('#notif') && !$('#notif').hidden) setNotif(false); if (!MANAGER) CT = ME.name; renderChat(); setTimeout(function () { (CT ? $('#chatIn') : $('#chatThreads')).focus(); }, 30); }
  }
  function openChat(who, ref) {
    CT = MANAGER ? who : ME.name; CREF = ref || null;
    if (SHON && SHARED && SHARED.update) { try { SHARED.update(sharedCall({ who: MANAGER ? String(who || '') : '', ref: String(ref || ''), n: Date.now() })); } catch (e) {} }
    setChat(true);
  }
  function renderChat() {
    // a team member's chat is one window straight to Jose and Chris (their profile pictures in the header)
    $('#chatBox').classList.toggle('direct', !MANAGER); $('#chatPair').hidden = MANAGER;
    if (!MANAGER) $('#chatPair').innerHTML = av('Jose', 30) + av('Chris', 30);
    if (SHON && !MANAGER) { $('#chatT').textContent = 'Jose and Chris'; $('#chatS').textContent = 'For any dispute about hours, overtime, leave or pay'; }
    if (SHON) {
      ['#chatThreads', '#chatMsgs', '#chatForm', '#chatBack'].forEach(function (s) { $(s).hidden = true; });
      if (MANAGER) { $('#chatT').textContent = 'Disputes from the team'; $('#chatS').textContent = 'Each team member\'s chat with Jose and Chris'; }
      chatBadge(); return;
    }
    var list = !CT;
    $('#chatThreads').hidden = !list; $('#chatMsgs').hidden = list; $('#chatForm').hidden = list; $('#chatBack').hidden = list || !MANAGER;
    $('#chatT').textContent = list ? 'Chat' : tName(CT); $('#chatS').textContent = list ? 'Conversations with the team' : tSub(CT);
    if (list) {
      $('#chatThreads').innerHTML = threads().map(function (t) {
        var M = CHAT[t] || [], last = M[M.length - 1], u = unread(t);
        return '<button type="button" class="cthread' + (u ? ' unread' : '') + '" data-ct="' + esc(t) + '">' + av(t === ME.name ? 'Jose' : t, 34) + '<span class="cti"><b>' + esc(tName(t)) + '</b><small>' + (last ? esc((last.by === ME.name ? 'You: ' : last.by + ': ') + last.text) : 'No messages yet') + '</small></span><span class="ctm">' + (last ? '<small>' + when(last.at) + '</small>' : '') + (u ? '<em>' + u + '</em>' : '') + '</span></button>';
      }).join('');
      chatBadge(); return;
    }
    myRead()[CT] = Date.now(); store.set('chatRead', CREAD);
    var M = CHAT[CT] || [];
    $('#chatMsgs').innerHTML = M.length ? M.map(function (m) {
      var me = m.by === ME.name;
      return '<div class="cmsg' + (me ? ' me' : '') + '">' + (me ? '' : av(m.by, 26)) + '<div class="cb">' + (me ? '' : '<span class="cby">' + esc(m.by) + '</span>') + (m.ref ? '<span class="cquote">About: ' + esc(m.ref) + '</span>' : '') + '<p>' + esc(m.text).replace(/\n/g, '<br>') + '</p><span class="cat">' + when(m.at) + '</span></div></div>';
    }).join('') : '<div class="cempty"><b>Start the conversation</b><span>' + (MANAGER ? 'Messages here go to ' + esc(CT === ME.name ? 'Jose' : CT) + '.' : 'Jose and Chris both get your message. Say which day or item it is about, or use Ask or Dispute on a notification.') + '</span></div>';
    $('#chatRef').hidden = !CREF; $('#chatRef').innerHTML = CREF ? '<span>About: ' + esc(CREF) + '</span><button type="button" class="iconbtn sm" id="chatRefX" aria-label="Remove the item">✕</button>' : '';
    $('#chatMsgs').scrollTop = 1e6; chatBadge();
  }
  function sendChat() {
    var v = $('#chatIn').value.trim(); if (!v || !CT) return;
    CHAT = store.get('chat', {}); (CHAT[CT] = CHAT[CT] || []).push({ by: ME.name, at: Date.now(), text: v.slice(0, 1000), ref: CREF }); store.set('chat', CHAT);
    $('#chatIn').value = ''; $('#chatIn').style.height = ''; CREF = null; renderChat(); $('#chatIn').focus();
  }
  $('#chatFab').onclick = function () { setChat($('#chatBox').hidden); };
  $('#chatX').onclick = function () { setChat(false); $('#chatFab').focus(); };
  $('#chatBack').onclick = function () { CT = null; CREF = null; renderChat(); };
  $('#chatThreads').addEventListener('click', function (e) { var b = e.target.closest('[data-ct]'); if (b) { CT = b.dataset.ct; renderChat(); $('#chatIn').focus(); } });
  $('#chatForm').addEventListener('submit', function (e) { e.preventDefault(); sendChat(); });
  $('#chatForm').addEventListener('click', function (e) { if (e.target.closest('#chatRefX')) { CREF = null; renderChat(); } });
  $('#chatIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
  $('#chatIn').addEventListener('input', function () { this.style.height = ''; this.style.height = Math.min(120, this.scrollHeight) + 'px'; });

  if (store.get('notifOpen', false)) { store.set('notifOpen', false); setTimeout(function () { setNotif(true); }, 300); }

  // ---- greeting and idle check (18/12/2026) ----
  // "Hello <name>, are you ready to start your day?" once a day (Melbourne date) for whoever signs in.
  // After a few minutes with no mouse, keyboard or scrolling: "Hello <name>, are you still working on <last recorded activity>?"
  var FIRST = ME.name.split(' ')[0], dlgOpen = false;
  function dialog(cls, icon, title, sub, btns) {
    var m = document.createElement('div'); m.className = 'modal ask hello ' + cls;
    m.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-labelledby="hlT"><div class="hlic" aria-hidden="true">' + icon + '</div><h3 id="hlT"></h3><p class="hlsub"></p><div class="row hlbtns"></div></div>';
    m.querySelector('#hlT').textContent = title; m.querySelector('.hlsub').innerHTML = sub;
    btns.forEach(function (b) { var e = document.createElement('button'); e.type = 'button'; e.className = 'btn' + (b.ghost ? ' ghost' : ''); e.textContent = b.label; e.onclick = function () { close(); if (b.go) b.go(); }; m.querySelector('.hlbtns').appendChild(e); });
    function close() { m.remove(); dlgOpen = false; idleAt = Date.now(); }
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.body.appendChild(m); dlgOpen = true;
    var bs = m.querySelectorAll('.hlbtns .btn'); (bs[bs.length - 1] || m).focus();
  }
  var SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
  var CUP = '<svg viewBox="0 0 24 24"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 2.5c-.8 1 .8 2 0 3M12 2.5c-.8 1 .8 2 0 3"/></svg>';
  var onTeamMe = TP.onTeam(ME.name);
  function greet() {
    var key = ME.name + '|' + TP.melYmd(Date.now());
    if (store.get('hello', '') === key) return;
    store.set('hello', key);
    dialog('start', SUN, 'Hello ' + FIRST + ', are you ready to start your day?', esc(fmt(NOWM, { weekday: 'long', day: 'numeric', month: 'long' })) + (onTeamMe ? ' · Start the R2R Tracker when you begin so your hours are recorded.' : (DQ.wait ? ' · ' + DQ.wait + ' item' + (DQ.wait === 1 ? '' : 's') + ' waiting for your review.' : '')),
      [{ label: 'Not yet', ghost: 1 }, { label: onTeamMe ? 'Yes, open the R2R Tracker' : 'Yes, let\'s go', go: function () { if (onTeamMe) setPop(true); else showView('secOverview'); } }]);
  }
  // the last thing recorded for this person: the running tracker task, else their last saved time entry, else their last logged work item
  function lastActivity() {
    var now = store.get('trk_now', null);
    if (now && now.who === ME.name && now.task && now.task !== 'No task') return now.task;
    var L = TP.log().filter(function (e) { return e.who === ME.name && e.task && e.task !== 'No task'; }).sort(function (a, b) { return b.end - a.end; })[0];
    if (L) return L.task;
    var T = (TP.TASKS || []).filter(function (t) { return t.who === ME.name && (t.st === 'done' || t.st === 'progress'); }).sort(function (a, b) { return a.ymd < b.ymd ? 1 : a.ymd > b.ymd ? -1 : 0; })[0];
    return T ? T.task + (T.client && T.ck !== 'internal' ? ' (' + T.client + ')' : '') : '';
  }
  var IDLE_MIN = +store.get('idleMin', 5) || 5, idleAt = Date.now(), idleShown = false;
  function seen() { idleAt = Date.now(); idleShown = false; }
  ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) { addEventListener(ev, seen, { passive: true, capture: true }); });
  frame.addEventListener('load', function () { try { ['mousemove', 'mousedown', 'keydown', 'touchstart'].forEach(function (ev) { frame.contentWindow.addEventListener(ev, seen, { passive: true, capture: true }); }); } catch (e) {} }); // typing in the tracker counts too
  setInterval(function () {
    if (dlgOpen || idleShown || Date.now() - idleAt < IDLE_MIN * 60e3) return;
    idleShown = true;
    var act = lastActivity(), since = TP.melHm(idleAt), mins = Math.round((Date.now() - idleAt) / 60e3);
    dialog('idle', CUP, 'Hello ' + FIRST + ', are you still working' + (act ? ' on "' + (act.length > 80 ? act.slice(0, 77).replace(/[\s,;(]+\S*$/, '') + '…' : act) + '"' : '') + '?', 'No activity on this page since ' + esc(since) + ' (' + Math.max(1, mins) + ' min).' + (store.get('trk_now', null) ? ' The R2R Tracker is still running.' : ''),
      [{ label: 'No, I\'m taking a break', ghost: 1, go: function () { toast(store.get('trk_now', null) ? 'Enjoy your break. Stop the R2R Tracker if you\'re finishing for the day.' : 'Enjoy your break.'); } }, { label: 'Yes, still working', go: function () { toast('Thanks, ' + FIRST + '.'); } }]);
    idleShown = true;
  }, 15e3);

  if (HISTRUN) { monthHist(); store.set('period', HISTRUN.back); store.del('histRun'); TP.reload(); return; } // background pass: save last month's totals, then go back
  $('#estNote').textContent = TP.TASK_TO ? 'Hours up to ' + longD(TP.TASK_TO) + ' are estimates worked out from Slack, Calendar and work logs. After that, hours come only from the R2R Tracker, the web timer and approved manual hours.' : '';
  renderAll(); showView(CUR); greet();
})();
