/* Phone app · Reports: shows a PC report inside the page, PDF download + Share (same rule as the ERPNext app). */
(function () {
  'use strict';
  const M = document.getElementById('rp'); if (!M || !M.dataset.r) return;
  const R = M.dataset.r, D = M.dataset.date, TODAY = M.dataset.today;
  const V = document.getElementById('rpv'), dl = document.getElementById('rpdl'), sh = document.getElementById('rpsh');
  const go = (o) => { const q = new URLSearchParams({ r: R, date: D }); Object.keys(o).forEach((k) => q.set(k, o[k])); location.href = '/m/reports?' + q; };
  document.getElementById('rpd').onchange = function () {
    let v = this.value; if (!v) return;
    if (R === 'mon') v = v === TODAY.slice(0, 7) ? TODAY : v + '-' + String(new Date(+v.slice(0, 4), +v.slice(5, 7), 0).getDate()).padStart(2, '0');
    go({ date: v });
  };
  const fs = document.getElementById('rpf'); if (fs) fs.onchange = function () { go({ floor: this.value }); };

  const f = document.createElement('iframe'); f.src = M.dataset.src; f.title = 'Report'; f.style.height = '100px'; if (R === 'mp') f.style.width = '820px';
  f.style.visibility = 'hidden'; V.appendChild(f);
  let page = { land: false, a3: false }, zoom = true;
  function pageSize(d) {           // @page size from the report's own print CSS
    let s = '';
    const walk = (rules, inPrint) => { for (const r of rules) {
      if (r.cssRules && r.media) walk(r.cssRules, inPrint || /print/.test(r.media.mediaText));
      else if (r.type === 6 && r.style && r.style.size) { if (inPrint || !s) s = r.style.size; }
    } };
    for (const ss of d.styleSheets) { try { walk(ss.cssRules, false); } catch (e) { /* cross-origin sheet */ } }
    s = s.toLowerCase(); return { land: /landscape/.test(s), a3: /a3/.test(s) };
  }
  function fit() {
    const w = V.clientWidth, iw = Math.max(f.contentDocument.documentElement.scrollWidth, R === "mp" ? 0 : 0), ih = f.contentDocument.documentElement.scrollHeight;
    f.style.width = iw + 'px'; f.style.height = ih + 'px';
    const k = zoom ? Math.min(1, w / iw) : 1;
    f.style.transform = 'scale(' + k + ')'; V.style.height = zoom ? (ih * k + 4) + 'px' : '75vh';
  }
  f.onload = () => {
    const d = f.contentDocument;
    if (!d || /login/.test(f.contentWindow.location.pathname)) { V.innerHTML = '<div class="rp-err">Please sign in again.</div>'; return; }
    const st = d.createElement('style');            // PC page chrome off, report only
    st.textContent = '.sidebar,.topbar,.toolbar,.no-print,.flash,.mb-nav{display:none!important}.content,.main,body{margin:0!important;padding:4px!important}html,body{background:#fff!important;overflow:visible!important}';
    d.head.appendChild(st);
    page = pageSize(d);
    const m = document.getElementById('rpm'); if (m) m.remove();
    setTimeout(() => { fit(); f.style.visibility = ''; dl.disabled = sh.disabled = false; }, 400);
    f.contentDocument.addEventListener('click', () => { zoom = !zoom; fit(); });
  };
  window.addEventListener('resize', () => f.contentDocument && fit());
  async function pdf() {           // load the PDF library into the report frame and render its body
    const w = f.contentWindow, d = f.contentDocument;
    if (!w.ShPdf) await new Promise((ok, no) => { const s = d.createElement('script'); s.src = '/static/pdfdl.js'; s.onload = ok; s.onerror = no; d.head.appendChild(s); });
    return w.ShPdf;
  }
  const opts = () => ({ orientation: page.land ? 'landscape' : 'portrait', width: f.contentDocument.documentElement.scrollWidth });
  const name = M.dataset.name.replace(/\s+/g, '_');
  async function act(btn, label, fn) {
    btn.disabled = true; const t = btn.textContent; btn.textContent = label;
    try { await fn(); } catch (e) { if (e && e.name !== 'AbortError') alert((e && e.message) || 'PDF could not be made.'); }
    btn.disabled = false; btn.textContent = t;
  }
  dl.onclick = () => act(dl, 'Making PDF…', async () => (await pdf()).save(f.contentDocument.body, name, opts()));
  sh.onclick = () => act(sh, 'Preparing…', async () => (await pdf()).share(f.contentDocument.body, name, opts()));
})();
