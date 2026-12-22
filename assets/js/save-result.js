/* ============================================================
   Save result pop-up (Cutting / Input / Sewing / Finishing sheets)
   After every Save the page shows what happened:
     ✓ how many rows were saved
     ✕ every row that was NOT saved, with the reason
   Rows that were not saved are put back on the sheet (red) with the
   values that were typed, so nothing silently disappears.
   ============================================================ */
(function () {
  'use strict';
  var form = document.querySelector('form[data-grid]');
  if (!form) return;
  var grid = form.dataset.grid;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (v) { return Math.round(+v || 0).toLocaleString('en-US'); };

  function css() {
    if (document.getElementById('sr-style')) return;
    var s = document.createElement('style'); s.id = 'sr-style';
    s.textContent =
      '#sr-ov{position:fixed;inset:0;background:rgba(10,15,35,.5);backdrop-filter:blur(4px);z-index:5000;display:flex;align-items:center;justify-content:center;padding:18px}' +
      '#sr-md{background:#fff;border-radius:16px;width:720px;max-width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.3);font-size:13px}' +
      '.sr-h{padding:16px 20px;color:#fff;display:flex;gap:12px;align-items:center}.sr-h.ok{background:linear-gradient(135deg,#047857,#10b981)}.sr-h.part{background:linear-gradient(135deg,#b45309,#f59e0b)}.sr-h.bad{background:linear-gradient(135deg,#b91c1c,#ef4444)}' +
      '.sr-h .ic{font-size:26px;line-height:1}.sr-h b{display:block;font-size:17px}.sr-h small{opacity:.9}' +
      '.sr-b{padding:14px 20px;overflow:auto}.sr-sum{display:flex;gap:10px;margin-bottom:12px}.sr-sum div{flex:1;border-radius:10px;padding:10px 12px;border:1px solid #e5e7eb}' +
      '.sr-sum .g{background:#ecfdf5;border-color:#a7f3d0;color:#065f46}.sr-sum .r{background:#fef2f2;border-color:#fecaca;color:#991b1b}.sr-sum b{display:block;font-size:22px}' +
      '.sr-t{width:100%;border-collapse:collapse}.sr-t th{background:#f8fafc;text-align:left;font-size:11px;text-transform:uppercase;color:#475569;padding:7px 8px;border-bottom:1px solid #e5e7eb}' +
      '.sr-t td{padding:7px 8px;border-bottom:1px solid #f1f5f9;vertical-align:top}.sr-t td.n{text-align:right;font-weight:700;white-space:nowrap}.sr-t td.w{color:#b91c1c}' +
      '.sr-note{margin-top:10px;padding:9px 12px;border-radius:9px;background:#fffbeb;border:1px solid #fde68a;color:#92400e}' +
      '.sr-f{padding:12px 20px;border-top:1px solid #eef2f7;display:flex;justify-content:flex-end;gap:8px}' +
      'tr.sr-bad td{background:#fef2f2 !important}tr.sr-bad td:first-child{box-shadow:inset 4px 0 0 #ef4444}' +
      '.sr-why{display:block;margin-top:3px;font-size:11px;color:#b91c1c;font-weight:600;white-space:normal;line-height:1.3}';
    document.head.appendChild(s);
  }

  function setVal(tr, k, v) {
    var el = tr.querySelector('[data-field="' + k + '"]');
    if (!el || v == null) return;
    el.value = v;
  }

  /* put a row that was not saved back on the sheet */
  function putBack(u) {
    var table = document.querySelector('table[data-grid="' + grid + '"]');
    if (!table) return;
    var r = u.row, tr = null;
    if (r._id) tr = table.querySelector('tbody tr[data-id="' + r._id + '"]');
    if (!tr) {
      var tpl = document.querySelector('template[data-row-for="' + grid + '"]');
      if (!tpl) return;
      var tbody = table.tBodies[0];
      var empty = tbody.querySelector('tr.pu-empty'); if (empty) empty.remove();
      tbody.insertBefore(tpl.content.cloneNode(true), tbody.rows[0] || null);
      tr = tbody.rows[0];
      tr.dataset.copy = '1';
      if (r.date) tr.dataset.date = r.date;
      var st = tr.querySelector('[data-role="style"]');
      if (st) {
        st.value = String(r.order_id || '');
        var o = st.selectedOptions[0], bs = tr.querySelector('[data-role="buyer"]');
        if (bs && o && o.dataset.buyer) bs.value = o.dataset.buyer;
        st.dispatchEvent(new Event('change', { bubbles: true }));      // item / SMV / CM from the Order Sheet
      }
      tr.dataset.orderId = String(r.order_id || '');
      tr.dataset.orig = '0';
    }
    Object.keys(r).forEach(function (k) { if (k !== '_id' && k !== '_del' && k !== 'date' && k !== 'order_id') setVal(tr, k, r[k]); });
    tr.classList.add('sr-bad', 'pu-changed');
    tr.title = 'Not saved: ' + u.why;
    var cell = tr.querySelector('[data-role="style"]'); cell = cell && cell.closest('td');
    if (cell && !cell.querySelector('.sr-why')) {
      var mx = /(?:Maximum you can enter now is|Max now:?)\s*([\d,]+)/i.exec(u.why || '');
      var w = document.createElement('span'); w.className = 'sr-why';
      w.textContent = '✕ Not saved' + (mx ? ' — max now ' + mx[1] + ' pcs' : ': ' + String(u.why || '').slice(0, 70));
      cell.appendChild(w);
    }
    var q = tr.querySelector('[data-role="qty"]') || tr.querySelector('input.num');
    if (q) q.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function show(res) {
    css();
    // the pop-up says it all: drop the separate save toasts / red flash lines of this save
    document.querySelectorAll('.pu-toasts .pu-toast').forEach(function (t) { t.remove(); });
    document.querySelectorAll('.content > .flash.error, main > .flash.error').forEach(function (t) { t.remove(); });
    var un = res.unsaved || [], saved = res.saved || 0;
    var kind = un.length && saved ? 'part' : un.length ? 'bad' : saved ? 'ok' : 'part';
    var head = kind === 'ok' ? 'Saved' : kind === 'bad' ? 'Not saved' : (saved ? 'Partly saved' : 'Nothing saved');
    var sub = res.kind + (res.date ? ' · ' + res.date.split('-').reverse().join('-') : '');
    var h = '<div id="sr-md" role="dialog" aria-modal="true"><div class="sr-h ' + kind + '"><span class="ic">' + (kind === 'ok' ? '✓' : kind === 'bad' ? '✕' : '!') + '</span><div><b>' + head + '</b><small>' + esc(sub) + '</small></div></div><div class="sr-b">' +
      '<div class="sr-sum"><div class="g"><b>' + fmt(saved) + '</b>row(s) saved</div><div class="' + (un.length ? 'r' : 'g') + '"><b>' + fmt(un.length) + '</b>row(s) NOT saved</div></div>';
    if (un.length) {
      h += '<table class="sr-t"><thead><tr><th>Style</th>' + (un.some(function (u) { return u.line; }) ? '<th>Line</th>' : '') + '<th style="text-align:right">Qty</th><th>Why not saved</th></tr></thead><tbody>' +
        un.map(function (u) {
          return '<tr><td>' + esc(u.label) + '</td>' + (un.some(function (x) { return x.line; }) ? '<td>' + esc(u.line || '') + '</td>' : '') +
            '<td class="n">' + fmt(u.qty) + '</td><td class="w">' + esc(u.why) + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="sr-note">These rows are back on the sheet in <b>red</b> with the numbers you typed. Correct the quantity and press <b>Save</b> again — or remove the row with ✕.</div>';
    } else if (!saved) {
      h += '<div class="sr-note">Nothing was saved — enter at least one quantity.</div>';
    }
    h += '</div><div class="sr-f"><button type="button" class="btn btn-primary" id="sr-ok">OK</button></div></div>';
    var ov = document.createElement('div'); ov.id = 'sr-ov'; ov.innerHTML = h;
    document.body.appendChild(ov);
    var close = function () { ov.remove(); var f = document.querySelector('tr.sr-bad'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    ov.querySelector('#sr-ok').onclick = close;
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape' || e.key === 'Enter') { document.removeEventListener('keydown', k); if (document.body.contains(ov)) { e.preventDefault(); close(); } } });
    setTimeout(function () { var b = ov.querySelector('#sr-ok'); if (b) b.focus(); }, 30);
  }

  function run() {
    fetch('/production/save-result', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var res = j && j.result; if (!res) return;
        (res.unsaved || []).slice().reverse().forEach(function (u) { try { putBack(u); } catch (e) { /* keep going */ } });
        show(res);
      })
      .catch(function () { /* the pop-up is only a help */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();

  /* ---------- Save stopped on the page (red rows over the limit): say so in a pop-up ----------
     Nothing has been saved at that point. The user can fix the red rows, or save all the other rows now:
     the red rows are then refused by the server too and come back red (see putBack). */
  var leaving = false;
  window.addEventListener('beforeunload', function () { leaving = true; });
  window.addEventListener('submit', function (e) {
    if (e.target !== form) return;
    setTimeout(function () {
      if (leaving || document.getElementById('sr-ov')) return;
      var table = document.querySelector('table[data-grid="' + grid + '"]');
      var bad = table ? Array.prototype.filter.call(table.querySelectorAll('tbody tr.bad-row'), function (tr) { return tr.style.display !== 'none'; }) : [];
      if (!bad.length) return;
      document.querySelectorAll('.pu-toasts .pu-toast').forEach(function (t) { t.remove(); });
      var all = Array.prototype.filter.call(table.tBodies[0].rows, function (tr) {
        if (tr.classList.contains('pu-empty') || tr.dataset.deleted === '1') return false;
        var q = tr.querySelector('[data-role="qty"]'); return q && +q.value > 0;
      });
      var good = all.length - bad.length;
      css();
      var name = function (tr) {
        var st = tr.querySelector('[data-role="style"]'), ln = tr.querySelector('[data-role="line"]');
        var o = st && st.selectedOptions[0], l = ln && ln.selectedOptions[0];
        return [o ? o.textContent.trim() : '', l ? l.textContent.trim() : ''].filter(Boolean).join(' · ');
      };
      var h = '<div id="sr-md" role="dialog" aria-modal="true"><div class="sr-h bad"><span class="ic">✕</span><div><b>Not saved yet</b><small>' +
        bad.length + ' row(s) are over the limit — nothing has been saved</small></div></div><div class="sr-b">' +
        '<div class="sr-sum"><div class="g"><b>' + good + '</b>row(s) are correct</div><div class="r"><b>' + bad.length + '</b>row(s) over the limit (red)</div></div>' +
        '<table class="sr-t"><thead><tr><th>Row</th><th style="text-align:right">Qty</th><th>Problem</th></tr></thead><tbody>' +
        bad.map(function (tr) {
          var q = tr.querySelector('[data-role="qty"]');
          return '<tr><td>' + esc(name(tr)) + '</td><td class="n">' + fmt(q && q.value) + '</td><td class="w">' + esc(tr.dataset.err || '') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="sr-note">Fix the red rows (or remove them with ✕) and Save again — or save the ' + good + ' correct row(s) now; the red rows stay on the sheet for you to fix.</div>' +
        '</div><div class="sr-f"><button type="button" class="btn" id="sr-fix">Fix them first</button>' +
        (good ? '<button type="button" class="btn btn-primary" id="sr-go">✓ Save the ' + good + ' correct row(s) now</button>' : '') + '</div></div>';
      var ov = document.createElement('div'); ov.id = 'sr-ov'; ov.innerHTML = h;
      document.body.appendChild(ov);
      var close = function () { ov.remove(); bad[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      ov.querySelector('#sr-fix').onclick = close;
      ov.addEventListener('click', function (ev) { if (ev.target === ov) close(); });
      var go = ov.querySelector('#sr-go');
      if (go) go.onclick = function () {
        // let the page check pass for the red rows; the server still checks them, refuses them and they come back red
        bad.forEach(function (tr) { var q = tr.querySelector('[data-role="qty"]'); tr.dataset.orig = q ? q.value : tr.dataset.orig; });
        ov.remove();
        var b = form.querySelector('[type=submit]');
        if (form.requestSubmit) form.requestSubmit(b || undefined); else form.submit();
      };
      setTimeout(function () { var b = go || ov.querySelector('#sr-fix'); if (b) b.focus(); }, 30);
    }, 80);
  }, true);           // capture: the page check stops the event before it bubbles
})();
