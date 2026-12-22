/* ST G-ERP - register edit pop-up: locked vs editable fields + live order status.
   registers.js still does the saving; this file only decorates the pop-up. */
(function () {
  'use strict';
  var modal = document.getElementById('edit-modal');
  if (!modal) return;
  var kind = modal.dataset.kind, CAN = modal.dataset.can === '1', UNLOCK = modal.dataset.unlock === '1';
  var QTY = { cutting: 'today_cut', input: 'today_input', sewing: 'day_output', finishing: 'today_poly' }[kind];
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var n = function (v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; };
  var f = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var info = null, row = null;
  var box = document.getElementById('rgStatus');
  var qtyEl = modal.querySelector('[name="' + QTY + '"]');

  function lockAll(why, tip) {
    modal.querySelectorAll('.rg-edit input').forEach(function (i) { i.disabled = true; });
    modal.querySelector('.em-ok').style.display = 'none';
    modal.querySelector('.em-cancel').textContent = 'Close';
    document.getElementById('rgWhy').innerHTML = '<i class="lk">🔒</i> ' + esc(why);
    document.getElementById('rgTip').textContent = tip;
  }
  function unlockAll() {
    modal.querySelectorAll('.rg-edit input').forEach(function (i) { i.disabled = false; });
    modal.querySelector('.em-ok').style.display = '';
    modal.querySelector('.em-cancel').textContent = 'Close';
    document.getElementById('rgWhy').textContent = '';
    document.getElementById('rgTip').textContent = '× / Back = close · changes are saved straight to the register';
  }

  /* auto-save: a changed entry left open is saved by itself after 5 minutes */
  var AUTO_MS = 5 * 60 * 1000, autoAt = 0, autoT = null, lastKey = 0, baseTip = '';
  function autoStop() { autoAt = 0; clearInterval(autoT); autoT = null; }
  function autoStart() {
    if (autoAt || modal.querySelector('.em-ok').style.display === 'none') return;
    autoAt = Date.now() + AUTO_MS;
    autoT = setInterval(function () {
      var tip = document.getElementById('rgTip');
      if (modal.hidden) { autoStop(); return; }
      var left = autoAt - Date.now(), s = Math.max(0, Math.ceil(left / 1000));
      tip.innerHTML = esc(baseTip) + ' · <b class="rg-auto">auto-save in ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '</b>';
      if (left > 0 || Date.now() - lastKey < 15000 || document.querySelector('.dp-pop.on, .pu-dlg')) return;
      autoAt = Date.now() + 60000;
      modal.querySelector('.em-ok').click();
    }, 1000);
  }
  modal.addEventListener('input', function () { lastKey = Date.now(); autoStart(); });
  modal.addEventListener('change', autoStart);

  window.RegModalOpen = function (data) {
    autoStop();
    row = data || {}; info = null;
    document.getElementById('rgDate').textContent = row.date || '—';
    document.getElementById('rgTitle').textContent = (CAN ? 'Edit entry' : 'Entry details');
    var old = false;
    if (row.date) { var d = new Date(row.date + 'T00:00:00'), lim = new Date(); lim.setHours(0, 0, 0, 0); lim.setDate(lim.getDate() - 2); old = d < lim; }
    if (!CAN) lockAll('view only', 'Your role can view this register but not change it.');
    else if (old && !UNLOCK) lockAll('older than 48 hours', 'This entry is locked (older than 48 h). Ask the IE manager to change it.');
    else unlockAll();
    baseTip = document.getElementById('rgTip').textContent;
    box.innerHTML = '<div class="em-empty"><span class="em-spin"></span> Loading order status…</div>';
    if (!row.order_id) { box.innerHTML = '<div class="em-empty">No order information.</div>'; return; }
    fetch('/api/entry-balance?stage=' + kind + '&order=' + row.order_id + '&line=' + (row.line_id || '') + '&date=' + (row.date || ''), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (d) { info = d; render(); })
      .catch(function () { box.innerHTML = '<div class="em-empty bad">Could not load the order status.</div>'; });
  };

  function render() {
    if (!info || !info.ok) return;
    var o = info.order, t = info.t, L = info.line, orig = n(row[QTY]), now = n(qtyEl ? qtyEl.value : orig);
    var cap, done, capL, doneL;
    if (kind === 'cutting') { cap = t.allowed; done = t.cutting; capL = 'Allowed (qty + ' + (o.extra_pct || 0) + '%)'; doneL = 'Total cut'; }
    if (kind === 'input') { cap = t.input_cap != null ? t.input_cap : t.cutting; done = t.input; capL = t.input_src ? t.input_src.charAt(0).toUpperCase() + t.input_src.slice(1) : 'Total cut'; doneL = 'Total input'; }
    if (kind === 'sewing') { cap = L ? (L.cap != null ? L.cap : L.input) : 0; done = L ? L.output : 0; capL = 'Line ' + (L ? L.code : '') + ' input'; doneL = 'Line output'; }
    if (kind === 'finishing') { cap = t.poly_cap != null ? t.poly_cap : t.output; done = t.poly; capL = t.poly_src ? t.poly_src.charAt(0).toUpperCase() + t.poly_src.slice(1) : 'Total sewing output'; doneL = 'Total poly'; }
    var others = done - orig, after = cap - others - now, over = after < 0;
    var p0 = cap ? Math.min(100, Math.max(0, others * 100 / cap)) : 0, p = cap ? Math.min(100, Math.max(0, (others + now) * 100 / cap)) : 0;
    box.innerHTML =
      '<div class="em-ohead"><b>' + esc(o.buyer) + '</b><span>' + esc(o.style_no) + ' · ' + esc(o.item || '') + '</span><em class="' + (o.status === 'running' ? 'run' : 'closed') + '">' + esc(o.status) + '</em></div>' +
      '<div class="em-kv"><div><span>Order Qty</span><b>' + f(o.order_qty) + '</b></div><div><span>Approved extra</span><b>+' + (o.extra_pct || 0) + '%</b></div>' +
        '<div class="strong"><span>Order Qty + ' + (o.extra_pct || 0) + '%</span><b>' + f(t.allowed) + '</b></div></div>' +
      '<div class="em-flow"><div class="em-kv"><div><span>' + esc(capL) + '</span><b>' + f(cap) + '</b></div>' +
        '<div><span>' + esc(doneL) + ' (other rows)</span><b>' + f(others) + '</b></div><div class="strong"><span>This row was</span><b>' + f(orig) + '</b></div></div>' +
        '<div class="em-meter"><i class="done" style="width:' + p0 + '%"></i><i class="now ' + (over ? 'over' : '') + '" style="left:' + p0 + '%;width:' + Math.max(0, p - p0) + '%"></i></div>' +
        '<div class="em-meter-l"><span>' + Math.round(p) + '% used</span><span>' + f(cap) + '</span></div></div>' +
      '<div class="em-after ' + (over ? 'over' : 'ok') + '"><span>This row</span><b>' + f(now) + '</b><span>Balance after</span><b class="big">' + f(after) + '</b></div>' +
      (over ? '<div class="em-warn">⚠ ' + f(-after) + ' pcs over the limit — you will be asked to confirm.</div>' : '');
  }
  if (qtyEl) qtyEl.addEventListener('input', render);
})();
