/* Supplier price comparison - one popup, used by the Budget grid, the estimations and the approval screens.
 *
 *   ShPrice.show({ code: 'ART.BM044', name: 'ART CARD', unit: 'DZN', onUse: function (row) { ... } })
 *
 * It asks /merch/api/item-price and lists every supplier that has a price for that item: the last paid rate
 * (from the PI history), the lowest and highest seen, how many times and when. Rows marked "paid" are real
 * invoices; "quoted" are estimation rates with no purchase behind them. Nothing is averaged into the item -
 * the merchant sees the spread and decides.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function money(v) {
    var x = n(v);
    if (!x) return '—';
    if (x < 0.01) return x.toFixed(5);
    return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  function toast(m, k) { if (window.ShToast) window.ShToast(m, k); else alert(m); }

  var CSS = ''
    + '.ip-wrap{position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.55)}'
    + '.ip-box{background:#fff;border-radius:12px;box-shadow:0 24px 60px rgba(2,6,23,.35);width:min(920px,96vw);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;font:13px/1.45 system-ui,Segoe UI,sans-serif}'
    + '.ip-hd{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-bottom:1px solid #e5e7eb;background:#f8fafc}'
    + '.ip-hd h3{margin:0;font-size:15px;font-weight:650;color:#0f172a}'
    + '.ip-hd .sub{color:#64748b;font-size:12px;margin-top:3px}'
    + '.ip-x{margin-left:auto;border:0;background:#fff;border:1px solid #cbd5e1;border-radius:8px;width:30px;height:30px;font-size:16px;line-height:1;cursor:pointer;color:#475569}'
    + '.ip-x:hover{background:#f1f5f9}'
    + '.ip-stats{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid #eef2f7;background:#fff}'
    + '.ip-stat{border:1px solid #e2e8f0;border-radius:8px;padding:5px 10px;min-width:96px}'
    + '.ip-stat b{display:block;font-size:14px;color:#0f172a}'
    + '.ip-stat span{font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.03em}'
    + '.ip-body{padding:0 0 4px;overflow:auto}'
    + '.ip-body table{width:100%;border-collapse:collapse}'
    + '.ip-body th{position:sticky;top:0;background:#f1f5f9;font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:#475569;text-align:left;padding:7px 10px;border-bottom:1px solid #e2e8f0;white-space:nowrap}'
    + '.ip-body td{padding:6px 10px;border-bottom:1px solid #f1f5f9;vertical-align:top}'
    + '.ip-body tr:hover td{background:#f8fafc}'
    + '.ip-body td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.ip-body tr.low td{background:#f0fdf4}'
    + '.ip-body tr.low:hover td{background:#dcfce7}'
    + '.ip-tag{display:inline-block;font-size:10px;padding:1px 6px;border-radius:99px;border:1px solid;line-height:1.5}'
    + '.ip-tag.pay{color:#166534;border-color:#86efac;background:#f0fdf4}'
    + '.ip-tag.est{color:#92400e;border-color:#fcd34d;background:#fffbeb}'
    + '.ip-use{border:1px solid #111;background:#111;color:#fff;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer}'
    + '.ip-use:hover{background:#333}'
    + '.ip-ft{padding:10px 16px;border-top:1px solid #e5e7eb;background:#f8fafc;display:flex;gap:10px;align-items:center}'
    + '.ip-ft .muted{color:#64748b;font-size:12px}'
    + '.ip-empty{padding:26px 16px;text-align:center;color:#64748b}'
    + '.ip-cell{display:flex;gap:3px;align-items:center}'
    + '.ip-cell input{flex:1 1 auto;min-width:0}'
    + '.ip-cell .ipbtn,.ip-cell .ipm{padding:1px 5px;line-height:1.3;font-size:11px;flex:0 0 auto}';

  function style() {
    if (document.getElementById('ip-css')) return;
    var st = document.createElement('style');
    st.id = 'ip-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function render(box, opt, data) {
    var rows = data.rows || [];
    var lo = data.lo, hi = data.hi;
    var head = '<div class="ip-hd"><div><h3>Supplier price comparison</h3>'
      + '<div class="sub">' + esc(opt.code || opt.name || 'item')
      + (opt.name && opt.code ? ' · ' + esc(opt.name) : '')
      + (opt.unit ? ' · unit ' + esc(opt.unit) : '') + '</div></div>'
      + '<button class="ip-x" title="Close">×</button></div>';

    var stats = '';
    if (rows.length) {
      stats = '<div class="ip-stats">'
        + '<div class="ip-stat"><span>Lowest</span><b>' + money(lo) + '</b></div>'
        + '<div class="ip-stat"><span>Highest</span><b>' + money(hi) + '</b></div>'
        + '<div class="ip-stat"><span>Average</span><b>' + money(data.avg) + '</b></div>'
        + '<div class="ip-stat"><span>Suppliers</span><b>' + rows.length + '</b></div>'
        + '<div class="ip-stat"><span>Paid / quoted</span><b>'
        + rows.filter(function (r) { return r.source === 'purchase'; }).length + ' / '
        + rows.filter(function (r) { return r.source !== 'purchase'; }).length + '</b></div>'
        + '</div>';
    }

    /* 13-Dec-2026 (user): lowest price first, sort high / low, filter, choose the supplier here, + a new supplier */
    var sortDir = 1, filt = '';
    var tools = rows.length ? '<div class="ip-tools" style="display:flex;gap:8px;align-items:center;padding:8px 16px;border-bottom:1px solid #eef2f7">'
      + '<input class="ip-filter" placeholder="Filter supplier / unit / paid / quoted" style="flex:1;height:30px;border:1px solid #e2e8f0;border-radius:7px;padding:0 9px">'
      + '<button type="button" class="ip-sort" style="height:30px;border:1px solid #111;background:#111;color:#fff;border-radius:7px;padding:0 11px;cursor:pointer">Price: low → high</button>'
      + '</div>' : '';
    function view() {
      var f = filt.toLowerCase();
      return rows.map(function (r, i) { return [r, i]; }).filter(function (x) {
        var r = x[0];
        return !f || ((r.supplier || '') + ' ' + (r.unit || '') + ' ' + (r.source === 'purchase' ? 'paid' : 'quoted') + ' ' + (r.currency || '')).toLowerCase().indexOf(f) >= 0;
      }).sort(function (a, b) { return sortDir * (n(a[0].rate) - n(b[0].rate)) || (a[0].source === 'purchase' ? -1 : 1); });
    }
    function rowsHtml() {
      var v = view();
      if (!v.length) return '<tr><td colspan="9" class="ip-empty">No supplier matches the filter.</td></tr>';
      return v.map(function (x) {
        var r = x[0], i = x[1];
        var isLow = lo != null && Math.abs(n(r.rate) - n(lo)) < 1e-9;
        return '<tr' + (isLow ? ' class="low"' : '') + '>'
          + '<td>' + esc(r.supplier || '—') + '</td>'
          + '<td class="num"><b>' + money(r.rate) + '</b></td>'
          + '<td>' + esc(r.unit || '') + '</td>'
          + '<td class="num">' + money(r.rate_min) + '</td>'
          + '<td class="num">' + money(r.rate_max) + '</td>'
          + '<td class="num">' + (r.n || 1) + '</td>'
          + '<td>' + esc((r.last_date || '').slice(0, 10) || '—') + '</td>'
          + '<td><span class="ip-tag ' + (r.source === 'purchase' ? 'pay' : 'est') + '">'
          + (r.source === 'purchase' ? 'paid' : 'quoted') + '</span></td>'
          + (opt.onUse ? '<td><button class="ip-use" data-i="' + i + '">Select</button></td>' : '')
          + '</tr>';
      }).join('');
    }

    var body;
    if (!rows.length) {
      body = '<div class="ip-empty">No price on record for this item yet.<br>'
        + '<span style="font-size:12px">Nothing is guessed - once a PI or an estimation carries this item, '
        + 'its suppliers show here.' + (opt.onUse ? ' You can add a new supplier below.' : '') + '</span></div>';
    } else {
      body = '<div class="ip-body"><table><thead><tr><th>Supplier</th><th class="num">Rate</th><th>Unit</th>'
        + '<th class="num">Low</th><th class="num">High</th><th class="num">Times</th><th>Last</th>'
        + '<th>Type</th>' + (opt.onUse ? '<th></th>' : '') + '</tr></thead><tbody class="ip-rows">' + rowsHtml() + '</tbody></table></div>';
    }

    var foot = '<div class="ip-ft"><span class="muted">Paid = the last rate actually invoiced for that supplier. '
      + 'Quoted = an estimation rate with no purchase behind it.</span>'
      + '<span style="flex:1"></span>'
      + (opt.onUse ? '<button class="btn ip-new" title="A supplier not in the list">+ New supplier</button>' : '')
      + '<button class="btn ip-close">Close</button></div>';

    box.innerHTML = head + stats + tools + body + foot;
    box.querySelector('.ip-x').onclick = close;
    box.querySelector('.ip-close').onclick = close;
    function bindUse() {
      Array.prototype.forEach.call(box.querySelectorAll('.ip-use'), function (b) {
        b.onclick = function () {
          var r = rows[+b.getAttribute('data-i')];
          if (opt.onUse) opt.onUse(r);
          toast((r.supplier || 'Supplier') + ' selected at ' + money(r.rate) + '.', 'ok');
          close();
        };
      });
    }
    function redraw() { var tb = box.querySelector('.ip-rows'); if (tb) { tb.innerHTML = rowsHtml(); bindUse(); } }
    bindUse();
    var fi = box.querySelector('.ip-filter');
    if (fi) fi.oninput = function () { filt = fi.value || ''; redraw(); };
    var so = box.querySelector('.ip-sort');
    if (so) so.onclick = function () { sortDir = -sortDir; so.textContent = sortDir > 0 ? 'Price: low → high' : 'Price: high → low'; redraw(); };
    var nw = box.querySelector('.ip-new');
    if (nw) nw.onclick = function () {
      var name = (window.prompt('New supplier name') || '').trim();
      if (!name) return;
      var rate = (window.prompt('Rate of ' + name + ' for this item' + (opt.unit ? ' (per ' + opt.unit + ')' : '')) || '').trim();
      if (!(n(rate) > 0)) { toast('Type the rate as a number more than 0.', 'warn'); return; }
      fetch('/order-sheet/merch/api/supplier', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) { toast((d && d.msg) || 'Could not save the supplier.', 'error'); return; }
          if (opt.onUse) opt.onUse({ supplier: d.name || name, supplier_no: d.no, rate: rate, unit: opt.unit || '', source: 'new' });
          toast(d.msg + ' Selected at ' + money(rate) + '.', 'ok');
          close();
        })
        .catch(function () { toast('Could not reach the server.', 'error'); });
    };
  }

  var wrap = null;
  function close() {
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    wrap = null;
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function show(opt) {
    opt = opt || {};
    style();
    close();
    wrap = document.createElement('div');
    wrap.className = 'ip-wrap';
    var box = document.createElement('div');
    box.className = 'ip-box';
    box.innerHTML = '<div class="ip-hd"><div><h3>Supplier price comparison</h3>'
      + '<div class="sub">' + esc(opt.code || opt.name || '') + '</div></div>'
      + '<button class="ip-x">×</button></div><div class="ip-empty">Reading prices…</div>';
    wrap.appendChild(box);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onKey);

    var qs = '?item=' + encodeURIComponent(opt.code || '') + '&name=' + encodeURIComponent(opt.name || '');
    fetch('/merch/api/item-price' + qs, { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error('bad answer');
        render(box, opt, j);
      })
      .catch(function () {
        box.querySelectorAll('.ip-empty').forEach(function (d) {
          d.textContent = 'Could not read prices. Reload the page and try again.';
        });
      });
  }

  window.ShPrice = { show: show, close: close };
})();
