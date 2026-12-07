/* Month review (Jhen and Jose, 07/12/2026).
   The client's monthly report, shown on the page with one Download report button, the same as
   Steve Pallas's Monthly review. Each report is a row in pa_monthly_reviews and two files in the
   PRIVATE bucket pa-reviews/<slug>/<YYYY-MM>/ (the report as one HTML file and its PDF).
   Who can read them is decided in the database (pa_review_allowed): the Ready to Rank team, the
   client's hub logins and the client's dashboard logins. Nothing shows for a client until a report
   has been published for them, so dashboards without one are unchanged.
   Shared by the marketing dashboard (assets/dashboard.js), Cobalt and Manor.
   Usage: await R2RMonthReview.list(slug[, sb[, token]]) -> rows (newest first)
          R2RMonthReview.show(box, { sb, token, rows, month: 'YYYY-MM' })
   Each report belongs to its own month: picking a month with no report (a later month, or an
   earlier one before reports started) says the report for that month is unavailable (Jhen, 07/12/2026).                                   */
(function () {
  const SB_URL = 'https://tjgrtrazyepvbcmmdhet.supabase.co';
  const SB_KEY = 'sb_publishable_FeX9cGqiIHCfAlWA_yTJ9g_u_TM48T8';
  const BUCKET = 'pa-reviews';
  const HUB_STORE = 'sb-tjgrtrazyepvbcmmdhet-auth-token';
  const own = {};
  /* A page without its own Supabase client (Manor) reads with the signed-in person's token:
     the one it passes in, else the hub's sign-in (same origin). This client never refreshes or
     saves a session, because spending the hub's refresh token twice signs the hub out. */
  function client(sb, token) {
    if (sb) return Promise.resolve(sb);
    if (!token) { try { token = (JSON.parse(localStorage.getItem(HUB_STORE) || 'null') || {}).access_token || ''; } catch (e) { token = ''; } }
    const k = token || 'anon';
    if (!own[k]) own[k] = import('https://esm.sh/@supabase/supabase-js@2').then(m => m.createClient(SB_URL, SB_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: token ? { headers: { Authorization: 'Bearer ' + token } } : {} }));
    return own[k];
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const monthName = p => new Date(String(p).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });

  async function list(slug, sb, token) {
    try {
      const c = await client(sb, token);
      const { data, error } = await c.rpc('pa_review_list', { p_slug: slug });
      if (error) { console.warn('month review', error.message); return []; }
      return Array.isArray(data) ? data : [];
    } catch (e) { console.warn('month review', e && e.message); return []; }
  }

  function style() {
    if (document.getElementById('mrv-css')) return;
    const s = document.createElement('style'); s.id = 'mrv-css';
    s.textContent = `
.mrv{margin:0 0 28px}
.mrv-eb{font:700 11px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.7;margin:0 0 8px}
.mrv-h{font-size:26px;font-weight:800;margin:0 0 6px;line-height:1.2}
.mrv-sub{margin:0 0 16px;opacity:.8;font-size:15px;line-height:1.45;max-width:760px}
.mrv-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 14px}
.mrv-btn{appearance:none;border:0;border-radius:999px;padding:10px 18px;font:700 14px/1 inherit;font-family:inherit;cursor:pointer;
  background:var(--accent,var(--acc,#2563eb));color:#fff;display:inline-flex;align-items:center;gap:8px}
.mrv-btn.ghost{background:transparent;color:inherit;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.85}
.mrv-btn[disabled]{opacity:.5;cursor:wait}
.mrv-chip{appearance:none;border:0;border-radius:999px;padding:8px 14px;font:600 13px/1 inherit;font-family:inherit;cursor:pointer;
  background:rgba(127,127,127,.15);color:inherit}
.mrv-chip[aria-pressed="true"]{background:var(--accent,var(--acc,#2563eb));color:#fff}
.mrv-frame{position:relative;width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#0f0f12;
  box-shadow:0 10px 30px rgba(0,0,0,.25)}
.mrv-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.mrv-wait{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cfd3dc;font-size:15px;padding:20px;text-align:center}
.mrv-none{padding:34px 26px;border-radius:14px;background:rgba(127,127,127,.10);font-size:16px;line-height:1.5}
.mrv-more{margin-top:34px;padding-top:24px;border-top:1px solid rgba(127,127,127,.25)}`;
    document.head.appendChild(s);
  }

  async function mount(box, opt) {
    if (!box) return;
    style();
    const sb = await client(opt.sb, opt.token);
    const rows = opt.rows || await list(opt.slug, sb);
    if (!rows.length) { box.innerHTML = ''; return; }
    let sel = rows[0].period;
    const draw = () => {
      const r = rows.find(x => x.period === sel) || rows[0];
      const chips = rows.length > 1 ? rows.map(x =>
        `<button type="button" class="mrv-chip" data-p="${esc(x.period)}" aria-pressed="${x.period === r.period}">${esc(monthName(x.period))}</button>`).join('') : '';
      box.innerHTML = `<section class="mrv">
        <p class="mrv-eb">Month review</p>
        <h2 class="mrv-h">${esc(r.title || 'Your ' + monthName(r.period) + ' report')}</h2>
        <p class="mrv-sub">Your monthly report. Use the arrows or your keyboard to move through the pages, or download it as a PDF.</p>
        <div class="mrv-bar">${chips}${r.pdf_path ? '<button type="button" class="mrv-btn" data-mrv="pdf">Download report</button>' : ''}
          <button type="button" class="mrv-btn ghost" data-mrv="fs">Full screen</button></div>
        <div class="mrv-frame"><div class="mrv-wait">Loading your report…</div></div></section>`;
      box.querySelectorAll('.mrv-chip').forEach(b => b.onclick = () => { sel = b.dataset.p; draw(); });
      const pdf = box.querySelector('[data-mrv="pdf"]');
      if (pdf) pdf.onclick = async () => {
        pdf.disabled = true;
        const name = (r.pdf_path.split('/').pop() || 'report.pdf');
        const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(r.pdf_path, 600, { download: name });
        pdf.disabled = false;
        if (!error && data) { const a = document.createElement('a'); a.href = data.signedUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
        else console.warn('month review pdf', error && error.message);
      };
      box.querySelector('[data-mrv="fs"]').onclick = () => { const f = box.querySelector('.mrv-frame iframe'); if (f && f.requestFullscreen) f.requestFullscreen(); };
      frame(box.querySelector('.mrv-frame'), r);
    };
    async function frame(el, r) {
      try {
        // A fresh signed URL each time, fetched with no-store, so a replaced report shows at once (storage objects carry max-age=3600).
        const { data: su, error } = await sb.storage.from(BUCKET).createSignedUrl(r.html_path, 600);
        if (error) throw error;
        const res = await fetch(su.signedUrl, { cache: 'no-store' });
        if (!res.ok) throw new Error('report ' + res.status);
        // The report's 1280px page sits in a flex box and shrank to the frame when the frame was narrower than 1280px,
        // so pages reflowed and overlapped outside full screen (Jhen 07/12/2026). Keep it 1280px wide; it still scales to fit.
        const html = (await res.text()).replace(/<\/head>/i, '<style>#deck,.deck{flex:none!important}</style></head>');
        if (!el.isConnected) return;
        const f = document.createElement('iframe');
        f.setAttribute('sandbox', 'allow-scripts allow-popups');
        f.setAttribute('allow', 'fullscreen');
        f.setAttribute('allowfullscreen', '');
        f.title = r.title || 'Month review'; f.srcdoc = html;
        el.innerHTML = ''; el.appendChild(f);
      } catch (e) {
        console.warn('month review', e && e.message);
        el.innerHTML = '<div class="mrv-wait">This report could not be loaded. Refresh the page, or let us know.</div>';
      }
    }
    draw();
  }

  function show(box, opt) {
    if (!box) return;
    const month = String(opt.month || '').slice(0, 7);
    const r = (opt.rows || []).find(x => String(x.period).slice(0, 7) === month);
    if (r) return mount(box, Object.assign({}, opt, { rows: [r] }));
    style();
    const name = month ? monthName(month + '-01') : 'this month';
    box.innerHTML = `<section class="mrv"><p class="mrv-eb">Month review</p><h2 class="mrv-h">${esc(name)}</h2>
      <div class="mrv-none">Your report for ${esc(name)} is unavailable.</div></section>`;
  }

  window.R2RMonthReview = { list, mount, show };
})();
