/* R2R Tracker in the browser. Tracks time against a client and task and takes a screenshot of the shared screen every
 * 10 minutes while the timer runs. Time and screenshots are saved to the Time and Payroll database; screenshots go to
 * private storage and are never kept in the browser. */
(function () {
  'use strict';
  var $ = TP.$, esc = TP.esc, store = TP.store;
  var EVERY = 10 * 60e3, IDLE_MS = 5 * 60e3;
  var me = null, tm = null, stream = null, video = null, timer = null, buckets = {}, winStart = 0, recent = [], today = [];
  try { if (window.top !== window.self) { void window.top.location.href; } } catch (e) { document.body.innerHTML = ''; return; } // only ever framed by Time & Payroll itself

  function show(v) { ['vLogin', 'vConsent', 'vTrack'].forEach(function (id) { $('#' + id).hidden = id !== v; }); }
  function route() {
    TP.start(function () {
      me = TP.ME;
      if (!me.tracked) { show('vLogin'); $('#err').textContent = 'The tracker is for team members whose time is tracked. Review time in Time & Payroll.'; $('#vLogin a').href = 'index.html'; $('#vLogin a').textContent = 'Open Time & Payroll'; return; }
      show('vTrack'); $('#me').textContent = me.name;
      var t = TP.melYmd(Date.now()); today = TP.log().filter(function (e) { return e.who === me.name && !e.desk && (e.ymd || TP.melYmd(e.start)) === t; });
      drawToday(); drawLast();
      var mine = TP.taskOptions(me.name), other = Object.keys(TP.CLIENTS).map(function (k) { return TP.CLIENTS[k] + ' · '; });
      $('#taskList').innerHTML = mine.concat(other).map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
      if (!$('#task').value && mine.length) $('#task').value = mine[0];
      capNote('You\'ll be asked which screen to share when you press Start.');
    }, {
      noPoll: true,
      signedOut: function (why) { show('vLogin'); if (why === 'denied') $('#err').textContent = 'Your email is not on the Time and Payroll staff list. Ask Jose or Chris to add you.'; },
      consent: function () { show('vConsent'); $('#agree').checked = false; $('#agreeGo').disabled = true; }
    });
  }
  $('#agree').onchange = function () { $('#agreeGo').disabled = !$('#agree').checked; };
  $('#agreeGo').onclick = function () { this.disabled = true; TP.cloud.rpc('tp_consent', { p_version: TP.NOTICE }).then(function () { try { if (window.top !== window.self) { window.top.location.reload(); return; } } catch (e) {} route(); }, function (e) { $('#cErr').textContent = e.message; }); };
  $('#agreeNo').onclick = function () { TP.cloud.signOut(); };
  $('#out').onclick = function () {
    var go = function () { if (tm) stop(); TP.cloud.idle().then(function () { TP.cloud.signOut(); }); };
    if (tm) TP.ask('Stop the timer and sign out?', 'Stop and sign out', go); else go();
  };

  // ---- activity: share of the 10 slices of each 10 minutes that had mouse or keyboard input in this window ----
  ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) {
    addEventListener(ev, function () {
      if (!tm || tm.prompt) return;
      tm.last = Date.now();
      buckets[Math.floor((Date.now() - winStart) / (EVERY / 10))] = 1;
    }, { passive: true });
  });
  var activity = function () { var n = 0; for (var i = 0; i < 10; i++) if (buckets[i]) n++; return n * 10; };
  var dur = function (ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  // ---- screen capture ----
  function capNote(t) { $('#capNote').textContent = t; }
  function startStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) return Promise.reject(new Error('This browser can\'t share a screen.'));
    return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: false }).then(function (s) {
      stream = s; video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = s;
      s.getVideoTracks()[0].addEventListener('ended', function () { stream = null; video = null; if (tm) capNote('Screen sharing stopped, so no screenshots are being taken. Press Take one now to share again.'); });
      return video.play();
    });
  }
  function stopStream() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; video = null; }
  function grab() {
    if (!video || !video.videoWidth) return null;
    var w = 1280, h = Math.round(video.videoHeight * w / video.videoWidth), c = document.createElement('canvas');
    c.width = w; c.height = h; c.getContext('2d').drawImage(video, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.6);
  }
  function snap() {
    if (!tm) return;
    var now = Date.now(), act = tm.prompt ? 0 : activity(), img = grab();
    buckets = {}; winStart = now; tm.nextAt = now + EVERY;
    if (!img) { tm.missed++; capNote('No screenshot was taken at ' + TP.melHm(now) + ' because no screen is shared. Press Take one now to share your screen.'); return; }
    tm.shots++;
    recent.unshift({ t: TP.melHm(now), act: act, img: img }); recent = recent.slice(0, 3); drawLast();
    TP.cloud.saveShot(img, now, act, tm.task).then(function () { capNote('Sharing your screen. Last screenshot saved at ' + TP.melHm(now) + '.'); },
      function (e) { capNote('The ' + TP.melHm(now) + ' screenshot could not be saved: ' + e.message); });
  }

  // ---- timer ----
  function start() {
    tm = { start: Date.now(), last: Date.now(), idleMs: 0, prompt: false, kept: 0, drop: 0, shots: 0, missed: 0, task: $('#task').value.trim() || 'No task' };
    newSeg(tm.start);
    store.set('trk_now', { who: me.name, task: tm.task, start: tm.start }); // so Time & Payroll can ask "are you still working on ...?"
    buckets = {}; winStart = Date.now(); tm.nextAt = Date.now() + EVERY;
    $('#go').textContent = 'Stop'; $('#go').classList.add('stop'); $('#state').textContent = 'Running'; $('#task').disabled = true; $('#snap').disabled = false;
    if (!stream) startStream().then(function () { capNote('Sharing your screen. Your browser shows that it is being shared.'); })
      .catch(function (err) { capNote('Screen sharing wasn\'t allowed (' + (err && err.name === 'NotAllowedError' ? 'you or the browser declined it' : (err.message || err)) + '), so no screenshots are being taken. Your approver will see that. Press Take one now to share your screen.'); });
    timer = setInterval(tick, 1000);
  }
  function tick() {
    if (!tm) return;
    var now = Date.now();
    $('#clock').textContent = dur(now - tm.start - tm.idleMs);
    $('#next').textContent = 'Next screenshot in ' + dur(Math.max(0, tm.nextAt - now)).replace(/^0:/, '');
    if (!tm.prompt && now - tm.last > IDLE_MS) idlePrompt();
    if (now >= tm.nextAt) snap();
    if (!tm.prompt && now - tm.seg >= SEG_MS) saveSeg(now, true); // hourly: Jose and the Operations Manager see the time while the timer runs
  }
  // ---- saved in blocks: each block is its own time entry (the database keeps entries once and never overlapping) ----
  var SEG_MS = 60 * 60 * 1000;
  function newSeg(at) { tm.seg = at; tm.segIdleMs = 0; tm.segDrop = 0; tm.segKept = 0; tm.segShots = tm.shots; }
  function saveSeg(end, more) {
    var mins = Math.max(0, Math.round((end - tm.seg - tm.segIdleMs) / 60e3 * 10) / 10);
    var e = { id: 'w' + tm.seg, who: me.name, task: tm.task, start: tm.seg, end: end, ymd: TP.melYmd(tm.seg), minutes: mins, idle: tm.segDrop, kept: tm.segKept, shots: tm.shots - tm.segShots, source: 'tracker' };
    TP.addLog(e); today.push(e);
    if (more) { newSeg(end); drawToday(); TP.cloud.idle().then(function () { $('#state').textContent = 'Running · ' + mins + ' min saved at ' + TP.melHm(end); }); }
    return mins;
  }
  function idleOff(from, now) { tm.idleMs += now - from; tm.segIdleMs += now - Math.max(from, tm.seg); } // idle that began before this block counts only from the block's start
  function idlePrompt() {
    tm.prompt = true; var from = tm.last, mins = Math.max(1, Math.round((Date.now() - from) / 60e3));
    $('#state').textContent = 'Idle';
    $('#prompt').innerHTML = '<div class="idlebox"><b>No activity since ' + TP.melHm(from) + ' (' + mins + ' min)</b><p class="small">Were you working away from the computer, for example on a call?</p><div class="row"><button class="btn ghost sm" id="keep">Keep the time</button><button class="btn ghost sm" id="drop">Discard idle time</button></div></div>';
    $('#keep').onclick = function () { var m = Math.max(1, Math.round((Date.now() - from) / 60e3)); tm.prompt = false; tm.last = Date.now(); tm.kept += m; tm.segKept += m; $('#prompt').innerHTML = ''; $('#state').textContent = 'Running · idle time kept (your approver will review it)'; };
    $('#drop').onclick = function () { var m = Math.max(1, Math.round((Date.now() - from) / 60e3)); idleOff(from, Date.now()); tm.prompt = false; tm.last = Date.now(); tm.drop += m; tm.segDrop += m; $('#prompt').innerHTML = ''; $('#state').textContent = 'Running · ' + m + ' idle minutes discarded'; };
  }
  function stop() {
    clearInterval(timer); stopStream();
    var end = Date.now();
    if (tm.prompt) idleOff(tm.last, end); // stopped while away and unanswered: that time is not counted
    var mins = Math.max(0, Math.round((end - tm.start - tm.idleMs) / 60e3 * 10) / 10); // the whole run, for the message
    saveSeg(end, false); // the last block
    tm = null; store.del('trk_now');
    $('#go').textContent = 'Start'; $('#go').classList.remove('stop'); $('#state').textContent = 'Stopped · saving ' + mins + ' min…'; $('#task').disabled = false; $('#prompt').innerHTML = '';
    $('#snap').disabled = true; $('#next').textContent = 'Every 10 minutes';
    drawToday();
    TP.cloud.idle().then(function () {
      $('#state').textContent = 'Stopped · ' + mins + ' min saved'; TP.toast('Saved ' + mins + ' minutes. It shows in Time & Payroll.');
      try { if (window.parent !== window && window.parent.TP && window.parent.TP.poll) window.parent.TP.poll(); } catch (err) {}
    });
  }
  $('#go').onclick = function () { if (!tm) start(); else stop(); };
  $('#snap').onclick = function () {
    if (!tm) return;
    if (!stream) startStream().then(function () { capNote('Sharing your screen.'); setTimeout(snap, 600); }).catch(function () { capNote('Screen sharing wasn\'t allowed, so no screenshot was taken.'); });
    else snap();
  };

  function drawLast() {
    $('#last').innerHTML = recent.length ? recent.map(function (x) {
      return '<figure><div class="sv"><img src="' + x.img + '" alt="Screenshot at ' + esc(x.t) + '"></div><figcaption>' + esc(x.t) + ' · ' + x.act + '%</figcaption></figure>';
    }).join('') : '<p class="note">No screenshots yet this session.</p>';
  }
  function drawToday() {
    $('#today').innerHTML = today.length ? today.slice().reverse().map(function (e) { return '<div><span>' + esc(e.task) + '</span><b>' + e.minutes + ' min</b></div>'; }).join('') + '<div><span>Total</span><b>' + Math.round(today.reduce(function (s, e) { return s + e.minutes; }, 0)) + ' min</b></div>' : '<p class="note">Nothing tracked today.</p>';
  }
  addEventListener('beforeunload', function (e) { if (tm) { e.preventDefault(); e.returnValue = ''; } });
  if (window.self !== window.top) document.body.classList.add('embedded'); // opened inside Time & Payroll
  route();
})();
