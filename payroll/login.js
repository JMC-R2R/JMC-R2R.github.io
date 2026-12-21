/* Sign in with a code emailed to the person's Ready to Rank address. Only people on the Time and Payroll staff list get in. */
(function () {
  'use strict';
  var $ = TP.$, step = 'email', email = '';
  try { if (window.top !== window.self) { window.top.location.replace(location.href); return; } } catch (e) { document.body.innerHTML = ''; return; }
  if (location.hash === '#denied') { $('#err').textContent = 'That email is not on the Time and Payroll staff list. Ask Jose or Chris to add you.'; history.replaceState(null, '', location.pathname); }
  else if (TP.cloud.connected()) { location.replace('index.html'); return; }
  function reset() { step = 'email'; $('#codeBox').hidden = true; $('#againP').hidden = true; $('#email').disabled = false; $('#go').textContent = 'Email me a code'; $('#code').value = ''; $('#err').textContent = ''; $('#email').focus(); }
  $('#again').onclick = reset;
  $('#f').onsubmit = function (e) {
    e.preventDefault(); $('#err').textContent = '';
    var go = $('#go'); if (go.disabled) return;
    if (step === 'email') {
      email = $('#email').value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#err').textContent = 'Enter your email address.'; $('#email').focus(); return; }
      go.disabled = true; go.textContent = 'Sending…';
      TP.cloud.sendCode(email).then(function () {
        step = 'code'; go.disabled = false; go.textContent = 'Sign in'; $('#email').disabled = true; $('#codeBox').hidden = false; $('#againP').hidden = false;
        $('#sent').textContent = 'We emailed a code to ' + email + '. It can take a minute to arrive.'; $('#code').focus();
      }, function (er) {
        go.disabled = false; go.textContent = 'Email me a code';
        $('#err').textContent = /signup|not allowed|not found/i.test(er.message) ? 'That email is not set up for Time and Payroll. Use your Ready to Rank email, or ask Jose or Chris to add you.'
          : /rate|seconds|too many/i.test(er.message) ? 'A code was sent a moment ago. Wait a minute before asking for another.' : 'The code was not sent: ' + er.message;
      });
      return;
    }
    var code = $('#code').value.replace(/\D/g, '');
    if (code.length < 6 || code.length > 8) { $('#err').textContent = 'Enter the code from the email (6 to 8 digits).'; $('#code').focus(); return; }
    go.disabled = true; go.textContent = 'Signing in…';
    TP.cloud.verify(email, code).then(function () { return TP.claim(); }).then(function () { return TP.cloud.rpc('tp_boot'); }).then(function () { location.replace('index.html'); }, function (er) {
      go.disabled = false; go.textContent = 'Sign in';
      if (/staff list/.test(er.message)) { TP.cloud.drop(); reset(); $('#err').textContent = 'That email is not on the Time and Payroll staff list. Ask Jose or Chris to add you.'; return; }
      $('#err').textContent = /expired|invalid/i.test(er.message) ? 'That code did not work. It may have been used up or timed out. Ask for a new code and type it in without pressing the button in the email.' : er.message;
      $('#code').focus();
    });
  };
  $('#email').focus();
})();
