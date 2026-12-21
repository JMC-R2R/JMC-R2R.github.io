// Start Time & Payroll once the signed-in person's data has loaded. Refuses to run inside another site's frame.
(function () {
  'use strict';
  try { if (window.top !== window.self) { window.top.location.replace(location.href); return; } } catch (e) { document.body.innerHTML = ''; return; }
  TP.start(function () { var s = document.createElement('script'); s.src = 'app.js'; document.body.appendChild(s); });
})();
