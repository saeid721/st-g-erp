/* Fabric Estimation screen. Quantities shown while typing are a preview; the server works out and keeps the real ones. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('es-boot').textContent || '{}');
  var root = document.getElementById('es-root'), O = B.order, L = B.lines, busy = false, sel = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function blank() { return { id: null, status_no: 1, approval_status: 'New', fab_code: '', fab_detail: '', usedplace_name: 'Shell', gsm: '', fabric_width: '', color: '', order_qty: O.qty, consump_unit: 'DZ', unit_consum: '', consumption_unit: 'Yds', wastage_pct: '', est_rate: '', supplier: '', market_status: 'Yds', currency: '$' }; }
  function req(l) { return n(l.order_qty) / (l.consump_unit === 'PC' ? 1 : 12) * n(l.unit_consum) * (1 + n(l.wastage_pct) / 100); }
  function locked(l) { return !B.can_edit || (l.id && l.status_no !== 1); }
  function inp(i, k, attrs) { var l = L[i], num = /order_qty|unit_consum|wastage_pct|est_rate/.test(k); return '<input data-i="' + i + '" data-k="' + k + '" value="' + esc(num ? trim(l[k]) : (l[k] == null ? '' : l[k])) + '"' + (locked(l) ? ' disabled' : '') + (attrs || '') + '>'; }
  function sel_(i, k, list) { var l = L[i]; if (l[k] && list.indexOf(l[k]) < 0) list = [l[k]].concat(list); return '<select data-i="' + i + '" data-k="' + k + '"' + (locked(l) ? ' disabled' : '') + '>' + list.map(function (x) { return '<option' + (x === l[k] ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'; }
  function ro(l, v) { return '<label>' + l + '<div class="es-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }

  function render() {
    var tq = 0, tv = 0;
    L.forEach(function (l) { var r = req(l); tq += r; tv += Math.round(r * 10000) / 10000 * n(l.est_rate); });
    var steps = Object.keys(B.steps || {}).map(function (s) { var st = B.steps[s], cnt = L.filter(function (l) { return l.id && String(l.status_no) === s; }).length;
      return cnt ? '<button type="button" class="btn btn-primary" data-act="advance" data-s="' + s + '">' + esc(st.label) + ' (' + cnt + ')</button>' : ''; }).join('');
    var bud = O.budget ? '<a href="/merch/budget/' + O.budget.id + '">' + esc(O.budget.doc_no) + '</a> · ' + esc(O.budget.approval_status) : '<span class="es-warn">No budget for this Job No yet</span>';
    root.innerHTML =
      '<div class="card"><div class="card-b es-top"><div><div class="es-id">Job No ' + esc(O.our_ref) + '</div>' +
        '<div class="muted small">' + esc(B.company) + ' · ' + esc(O.buyer || '') + ' · ' + esc(O.style_no || '') + ' · Budget: ' + bud + '</div></div>' +
        '<div class="es-acts">' + steps +
          (B.can_edit && O.budget ? '<button type="button" class="btn" data-act="fill" title="Add the fabric lines of the budget">Fill from Budget</button>' : '') +
          (B.can_edit ? '<button type="button" class="btn" data-act="add">Add Fabric Item</button><button type="button" class="btn btn-primary" data-act="save">Save</button>' : '') +
          '<a class="btn" href="/merch/estimation">Register</a></div></div></div>' +
      '<div class="card"><div class="card-b es-f">' +
        ro('Job No', O.our_ref) + ro('Style', O.style_no) + ro('Item Name', O.gmt_item) + ro('Order Date', O.order_date) + ro('Buyer', O.buyer) +
        ro('LC Basis', O.lc_basis) + ro('Packing Type', O.pack) + ro('Quantity', f2(O.qty).replace('.00', '')) + ro('Rate', O.fob) + ro('Unit', O.qty_unit || 'Pcs') + ro('Note', O.remarks) +
        ro('Colours', (O.colors || []).join(', ')) + '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Fabric lines</h3><span class="hint">Each line has its own approval step</span></div>' +
        '<div class="card-b flush"><div class="tablewrap"><table class="grid es-grid"><colgroup><col style="width:30px"><col style="width:34px"><col style="width:130px"><col><col style="width:96px"><col style="width:56px"><col style="width:64px"><col style="width:80px"><col style="width:76px"><col style="width:60px"><col style="width:66px"><col style="width:66px"><col style="width:54px"><col style="width:90px"><col style="width:66px"><col style="width:90px"><col style="width:110px"><col style="width:150px"><col style="width:30px"></colgroup>' +
        '<thead><tr><th><input type="checkbox" data-act="all" title="Tick all"></th><th>SL</th><th>Fabric Code</th><th>Fabric Description</th><th>Used Place</th><th>GSM</th><th>Width</th><th>Color</th><th class="num">Order Qty</th><th>Cons. per</th><th class="num">Cons.</th><th>Unit</th><th class="num">W%</th><th class="num">Required Qty</th><th class="num">Rate</th><th class="num">Value</th><th>Supplier</th><th>Approved Status</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (l, i) {
          var r = req(l);
          return '<tr class="' + (locked(l) && l.id ? 'lk' : '') + '"><td>' + (l.id ? '<input type="checkbox" data-sel="' + l.id + '"' + (sel[l.id] ? ' checked' : '') + '>' : '') + '</td><td>' + (i + 1) + '</td>' +
            '<td>' + inp(i, 'fab_code') + '</td><td>' + inp(i, 'fab_detail') + '</td><td>' + sel_(i, 'usedplace_name', B.places) + '</td><td>' + inp(i, 'gsm') + '</td><td>' + inp(i, 'fabric_width') + '</td><td>' + inp(i, 'color', ' list="es-colors"') + '</td>' +
            '<td>' + inp(i, 'order_qty', ' class="num" inputmode="decimal"') + '</td><td>' + sel_(i, 'consump_unit', ['DZ', 'PC']) + '</td><td>' + inp(i, 'unit_consum', ' class="num" inputmode="decimal"') + '</td>' +
            '<td>' + sel_(i, 'consumption_unit', B.units) + '</td><td>' + inp(i, 'wastage_pct', ' class="num" inputmode="decimal"') + '</td>' +
            '<td class="num" data-c="q' + i + '">' + f2(r) + '</td><td><div class="ip-cell">' + inp(i, 'est_rate', ' class="num" inputmode="decimal"') +
              '<button type="button" class="btn sm ipbtn2" data-i="' + i + '" title="Compare supplier prices for this fabric">🔍</button></div></td>' +
            '<td class="num" data-c="v' + i + '">' + f2(Math.round(r * 10000) / 10000 * n(l.est_rate)) + '</td>' +
            '<td>' + inp(i, 'supplier', ' readonly class="ipbtn2" placeholder="choose from price list" title="Choose the supplier from the price list (13-Dec-2026: not typed)" style="cursor:pointer"') + '</td><td><span class="pill st' + l.status_no + '">' + esc(l.approval_status || 'New') + '</span>' + (l.booking_no ? '<div class="small muted">Booked ' + esc(l.booking_no) + '</div>' : '') + '</td>' +
            '<td>' + (locked(l) ? '' : '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" title="Take this line off">✕</button>') + '</td></tr>';
        }).join('') : '<tr><td colspan="19" class="muted">No fabric line yet. Press <b>Fill from Budget</b> or <b>Add Fabric Item</b>.</td></tr>') +
        '</tbody><tfoot><tr><td colspan="13"><b>Total</b></td><td class="num"><b id="es-tq">' + f2(tq) + '</b></td><td></td><td class="num"><b id="es-tv">' + f2(tv) + '</b></td><td colspan="3"></td></tr></tfoot></table></div></div>' +
        '<div class="card-b muted small">Required Qty = Order Qty ÷ 12 (per DZ) or ÷ 1 (per PC) × Consumption × (1 + W%) · Value = Required Qty × Rate. Lines past the first step are locked.</div></div>' +
      '<datalist id="es-colors">' + (O.colors || []).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
  }
  function refresh() {
    var tq = 0, tv = 0;
    L.forEach(function (l, i) { var r = req(l), v = Math.round(r * 10000) / 10000 * n(l.est_rate); tq += r; tv += v;
      var a = root.querySelector('[data-c="q' + i + '"]'), b = root.querySelector('[data-c="v' + i + '"]'); if (a) a.textContent = f2(r); if (b) b.textContent = f2(v); });
    document.getElementById('es-tq').textContent = f2(tq); document.getElementById('es-tv').textContent = f2(tv);
  }
  function post(url, body) {
    return fetch(url, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json(); });
  }
  root.addEventListener('input', function (e) { var t = e.target, i = t.getAttribute('data-i'); if (i == null) return; L[+i][t.getAttribute('data-k')] = t.value; refresh(); });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-sel')) { sel[t.getAttribute('data-sel')] = t.checked; return; }
    if (t.getAttribute('data-act') === 'all') { L.forEach(function (l) { if (l.id) sel[l.id] = t.checked; }); render(); return; }
    var i = t.getAttribute('data-i'); if (i != null) { L[+i][t.getAttribute('data-k')] = t.value; refresh(); }
  });
  root.addEventListener('click', function (e) {
    var pb = e.target.closest && e.target.closest('.ipbtn2');
    if (pb) {
      if (!window.ShPrice) { toast('The price panel did not load - reload the page.', 'warn'); return; }
      var li = +pb.getAttribute('data-i'), l = L[li];
      window.ShPrice.show({ code: l['fab_code'] || '', name: l['fab_detail'] || '', unit: l['market_status'] || '',
        onUse: function (row) { l.supplier = row.supplier || ''; l.est_rate = row.rate; render(); } });
      return;
    }
    var a = e.target.closest('[data-act]'); if (!a || busy || a.type === 'checkbox') return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { L.push(blank()); render(); return; }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); render(); return; }
    if (act === 'fill') { post('/merch/estimation/' + O.our_ref_no + '/from-budget').then(function (j) { if (!j.ok) return toast(j.msg, 'error'); if (!j.lines.length) return toast('The budget has no fabric line.', 'warn'); j.lines.forEach(function (x) { x.id = null; x.status_no = 1; x.approval_status = 'New'; L.push(x); }); render(); toast(j.lines.length + ' fabric line(s) added from the budget. Check them and press Save.', 'ok'); }); return; }
    var go = function (url, body) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok && j.code === 'NOTE_NEEDED' && !body.note) { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { body.note = nt.trim(); go(url, body); } return; } if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); L = j.lines; sel = {}; setTimeout(function () { location.reload(); }, 600); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/merch/estimation/' + O.our_ref_no + '/save', { lines: L });
    if (act === 'advance') {
      var s = a.getAttribute('data-s'), ids = L.filter(function (l) { return l.id && String(l.status_no) === s && sel[l.id]; }).map(function (l) { return l.id; });
      if (!ids.length) { toast('Tick the lines at this step first.', 'warn'); return; }
      var seen = {}; L.forEach(function (l) { if (l.id) seen[l.id] = l.status_no; });
      var lab = B.steps[s].label, q = window.ShConfirm ? window.ShConfirm('Press "' + lab + '" for ' + ids.length + ' line(s)? They cannot be changed after this.', { title: lab, yes: lab, kind: 'warn' }) : Promise.resolve(confirm('Continue?'));
      q.then(function (ok) { if (ok) go('/merch/estimation/' + O.our_ref_no + '/advance', { ids: ids, seen: seen }); });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.es-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.es-id{font-size:18px;font-weight:700}.es-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.es-f{display:grid;grid-template-columns:repeat(6,1fr);gap:8px 12px}.es-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.es-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px;color:#0f172a}' +
    '.es-grid{table-layout:fixed;width:100%;min-width:1500px}.es-grid input,.es-grid select{width:100% !important;min-width:0 !important;font-size:12px;padding:4px !important;box-sizing:border-box}.es-grid input[type=checkbox]{width:16px !important;height:16px}' +
    '.es-grid td{padding:3px}.es-grid th{font-size:10.5px;white-space:normal;line-height:1.2}.es-grid tr.lk td{background:#f8fafc}.es-warn{color:#b45309;font-weight:600}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:11px;background:#eef2ff;color:#3730a3;font-weight:600;white-space:nowrap}.pill.st4,.pill.st6{background:#dcfce7;color:#166534}.pill.st2{background:#fef9c3;color:#854d0e}';
  document.head.appendChild(st);
  render();
  if ((B.autofill || []).length && B.can_edit && !L.length) {   /* 16-Dec-2026: an empty page opens with the approved budget's lines */
    B.autofill.forEach(function (x) { x.id = null; x.status_no = 1; x.approval_status = 'New'; L.push(x); });
    render(); toast(L.length + ' line(s) came from the approved budget. Choose each supplier and press Save.', 'ok', 'Filled from the budget');
  }
})();
