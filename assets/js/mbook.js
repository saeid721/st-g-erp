/* Fabric Booking screen. Amounts shown while typing are a preview; the server works out and keeps the real ones. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('bk-boot').textContent || '{}');
  var root = document.getElementById('bk-root'), S = B.booking, busy = false;
  var draft = !S.id || S.status_no === 1, adjusting = false, ACC = S.item_type === 'A';
  var WHAT = ACC ? 'accessories' : 'fabric';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  var canHead = B.can_edit && draft, canLine = function (k) { return B.can_edit && (draft || (adjusting && (k === 'booking_qty' || k === 'rate'))); };
  function hin(k, attrs) { return '<input data-h="' + k + '" value="' + esc(S[k] == null ? '' : S[k]) + '"' + (canHead ? '' : ' disabled') + (attrs || '') + '>'; }
  function hsel(k, list, empty) { return '<select data-h="' + k + '"' + (canHead ? '' : ' disabled') + '>' + (empty != null ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (x) { var v = typeof x === 'object' ? x.id : x, t = typeof x === 'object' ? x.name : x; return '<option value="' + esc(v) + '"' + (String(v) === String(S[k] == null ? '' : S[k]) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; }
  function ro(l, v) { return '<label>' + l + '<div class="bk-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  function lin(i, k, attrs) { var l = S.lines[i], num = /qty|rate|wastage/.test(k); return '<input data-i="' + i + '" data-k="' + k + '" value="' + esc(num ? trim(l[k]) : (l[k] == null ? '' : l[k])) + '"' + (canLine(k) ? '' : ' disabled') + (attrs || '') + '>'; }

  function render() {
    var tot = 0; S.lines.forEach(function (l) { tot += n(l.booking_qty) * n(l.rate); });
    var bud = B.budget ? '<a href="/merch/budget/' + B.budget.id + '">' + esc(B.budget.doc_no) + '</a> · ' + esc(B.budget.approval_status) + (B.budget.status_no < 4 ? ' <span class="bk-warn">(must be Passed before Confirmed)</span>' : '') : '<span class="bk-warn">No budget — the booking cannot be Confirmed</span>';
    var acts = '';
    if (B.step) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (B.held && !B.step && S.status_no === 1) acts += '<span class="small" style="color:#b91c1c;font-weight:600">A rate is above its estimation rate by more than the limit: only Management can confirm this booking.</span>';
    if (B.can_edit && draft) acts += '<button type="button" class="btn" data-act="populate" title="Copy the ' + WHAT + ' estimation lines not yet booked">Populate All Item</button><button type="button" class="btn" data-act="add">Add Row</button><button type="button" class="btn btn-primary" data-act="save">Save</button>' + (S.id ? '<button type="button" class="btn danger" data-act="remove">Remove</button>' : '');
    if (B.can_edit && S.status_no === 2 && !S.pi_id) acts += adjusting ? '<button type="button" class="btn btn-primary" data-act="adjust-save">Save Adjust</button><button type="button" class="btn" data-act="adjust-cancel">Cancel</button>' : '<button type="button" class="btn" data-act="adjust" title="Change quantity or rate of the booking lines (the estimation stays as it is)">Adjust</button>';
    root.innerHTML =
      '<div class="card"><div class="card-b bk-top"><div><div class="bk-id">' + (S.booking_no ? 'Booking No ' + esc(S.booking_no) : 'New booking') +
        ' <span class="pill st' + (S.status_no || 0) + '">' + esc(S.approval_status || (S.legacy_id ? 'Old system' : 'New')) + '</span>' + (S.estimation_missing ? ' <span class="pill">without estimation</span>' : '') + '</div>' +
        '<div class="muted small">' + esc(B.company) + ' · Job No ' + esc(S.our_ref || '') + (S.booking_id ? ' · ' + esc(S.booking_id) : '') + ' · ' + esc(S.buyer_name || '') + ' · Budget: ' + bud + '</div></div>' +
        '<div class="bk-acts">' + acts + '<a class="btn" href="/merch/booking">Register</a></div></div>' +
        (S.warnings && S.warnings.length ? '<div class="card-b"><div class="flash warn" style="margin:0">' + S.warnings.map(esc).join('<br>') + '</div></div>' : '') +
        (S.legacy_id ? '<div class="card-b"><div class="flash warn" style="margin:0">' + (B.ph_lines ? 'This booking came from the old system and is read-only. Its PI item lines (what was bought, qty, rate, value, supplier) are shown below.' : 'This booking came from the old system. Its lines were not kept there; the header is shown as it was stored and it is read-only.') + '</div></div>' : '') + '</div>' +
      '<div class="card"><div class="card-b bk-f">' +
        '<label>Supplier Name <em>*</em><input id="bk-sup" list="bk-sups" value="' + esc(S.supplier_name || '') + '" placeholder="type to search"' + (canHead ? '' : ' disabled') + '><datalist id="bk-sups"></datalist></label>' +
        ro('Origin Name', S.origin_name || (B.supplier || {}).origin_name) + '<label>Con. Person' + hin('cp') + '</label>' +
        '<label>Status' + hsel('nominee_status', B.nominee, 'Select') + '</label>' +
        '<label>Book Date <em>*</em>' + hin('book_date', ' type="date"') + '</label>' + '<label>Del. Date <em>*</em>' + hin('del_date', ' type="date"') + '</label>' +
        '<label>Required Date' + hin('required_date', ' type="date"') + '</label>' + '<label>ETD Date' + hin('agreed_del_date', ' type="date"') + '</label>' +
        '<label>ETA Port' + hin('eta_port', ' type="date"') + '</label>' + '<label>Inhouse Date' + hin('eta_factory', ' type="date"') + '</label>' +
        '<label>Del Mode' + hsel('del_mode_no', B.del_modes, 'Select') + '</label>' +
        '<label>Load Port' + hin('load_port', ' list="bk-ports"') + '</label>' + '<label>Destination' + hin('destination', ' list="bk-ports"') + '</label>' +
        '<label>Del Place' + hin('delivery_place') + '</label>' + ro('Booking Unit', S.booked_unit) +
        '<label>Currency' + hsel('currency', B.currencies) + '</label>' + '<label>Exch. Rate (Taka / US$)' + hin('exchange_rate_usd', ' inputmode="decimal" placeholder="needed for a Taka booking"') + '</label>' +
        '<label>Pay Term' + hsel('paymentterm_no', B.pay_terms, 'Select') + '</label>' +
        '<label class="span2">Booking Desc' + hin('booking_desc') + '</label>' + '<label class="span2">Note' + hin('note') + '</label>' +
        (S.pi_no ? ro('PI NO', S.pi_no + (S.pi_date ? ' · ' + S.pi_date : '')) : '') + (S.rcv_status ? ro('Receive', S.rcv_status + (S.rcv_no ? ' · ' + S.rcv_no : '')) : '') +
        (S.confirm_by ? ro('Confirmed by', S.confirm_by + ' · ' + (S.confirm_date || '')) : '') +
      '</div><datalist id="bk-ports">' + B.ports.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist></div>' +
      '<div class="card"><div class="card-h"><h3>Booking lines</h3>' + (adjusting ? '<span class="hint">Adjust: change Booking Qty or Rate only</span>' : '') + '</div>' +
        '<div class="card-b flush"><div class="tablewrap"><table class="grid bk-grid"><colgroup>' + (ACC ? '<col style="width:34px"><col style="width:100px"><col style="width:120px"><col><col style="width:80px"><col style="width:60px"><col style="width:70px"><col style="width:80px"><col style="width:70px"><col style="width:84px"><col style="width:84px"><col style="width:52px"><col style="width:52px"><col style="width:90px"><col style="width:70px"><col style="width:90px"><col style="width:30px">' : '<col style="width:34px"><col style="width:110px"><col style="width:90px"><col style="width:120px"><col><col style="width:70px"><col style="width:80px"><col style="width:80px"><col style="width:90px"><col style="width:84px"><col style="width:56px"><col style="width:56px"><col style="width:96px"><col style="width:76px"><col style="width:100px"><col style="width:30px">') + '</colgroup>' +
        '<thead><tr><th>SL</th><th>PO/Lot</th>' + (ACC ? '<th>Item Name</th><th>Desc</th><th>GMT Color</th><th>GMT Size</th><th>Item Size</th><th>Code Spec</th>' : '<th>Used Place</th><th>Fab Code</th><th>Fabric Desc</th><th>Width</th><th>Color</th>') + '<th class="num">GMT Qty</th><th class="num">Req Qty</th><th class="num">Excess Book Qty</th><th>Unit</th><th class="num">W(%)</th><th class="num">Booking Qty</th><th class="num">Rate</th><th class="num">Total Amount</th><th></th></tr></thead><tbody>' +
        (S.lines.length ? S.lines.map(function (l, i) {
          return '<tr><td>' + (i + 1) + ((ACC ? l.orderacc_no : l.orderfab_no) ? '' : ' <span title="Not from the estimation" class="bk-warn">*</span>') + '</td><td>' + lin(i, 'po_lot') + '</td>' +
            (ACC ? '<td>' + lin(i, 'item_name') + '</td><td>' + lin(i, 'fab_detail') + '</td><td>' + lin(i, 'color') + '</td><td>' + lin(i, 'gmt_size') + '</td><td>' + lin(i, 'item_size') + '</td><td>' + lin(i, 'code_spec') + '</td>'
                 : '<td>' + lin(i, 'usedplace_name') + '</td><td>' + lin(i, 'fab_code') + '</td><td>' + lin(i, 'fab_detail') + '</td><td>' + lin(i, 'width') + '</td><td>' + lin(i, 'color') + '</td>') +
            '<td>' + lin(i, 'gmt_qty', ' class="num"') + '</td><td>' + lin(i, 'req_qty', ' class="num"') + '</td>' +
            '<td class="num" data-c="x' + i + '">' + f2(n(l.booking_qty) - n(l.req_qty)) + '</td><td>' + lin(i, 'uom') + '</td><td>' + lin(i, 'wastage_pct', ' class="num"') + '</td>' +
            '<td>' + lin(i, 'booking_qty', ' class="num" inputmode="decimal"') + '</td><td>' + lin(i, 'rate', ' class="num" inputmode="decimal"') + (l.est_rate ? '<div class="small" style="color:' + (l.over_limit ? '#b91c1c;font-weight:700' : '#64748b') + '">est ' + esc(trim(l.est_rate)) + (l.over_pct ? ' · +' + esc(l.over_pct) + '%' : '') + '</div>' : '') + (B.mgmt_rate && l.id ? '<button type="button" class="btn sm" data-act="mrate" data-i="' + i + '">Change rate</button>' : '') + '</td><td class="num" data-c="t' + i + '">' + f2(n(l.booking_qty) * n(l.rate)) + '</td>' +
            '<td>' + (B.can_edit && draft ? '<button type="button" class="btn sm" data-act="del" data-i="' + i + '">✕</button>' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="' + (ACC ? 17 : 16) + '" class="muted">' + (S.legacy_id ? (B.ph_lines ? 'See the ' + B.ph_lines + ' PI item line(s) below.' : 'The old system did not keep booking lines.') : 'Press <b>Populate All Item</b> to copy the ' + WHAT + ' estimation, or <b>Add Row</b>.') + '</td></tr>') +
        '</tbody><tfoot><tr><td colspan="14"><b>Book Amount</b></td><td class="num"><b id="bk-tot">' + f2(S.lines.length ? tot : S.book_amount) + '</b></td><td></td></tr></tfoot></table></div></div>' +
        '<div class="card-b muted small">Total Amount = Booking Qty × Rate · Excess = Booking Qty − Req Qty · * line not from the ' + WHAT + ' estimation</div></div>' +
      (S.history && S.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b flush"><table class="grid"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Field</th><th>From</th><th>To</th></tr></thead><tbody>' +
        S.history.map(function (h) { return '<tr><td class="small">' + esc(h.at) + '</td><td>' + esc(h.user_id) + '</td><td>' + esc(h.action) + '</td><td>' + esc((h.field || '').replace('our_ref', 'job_no')) + '</td><td>' + esc(h.old_value || '') + '</td><td>' + esc(h.new_value || '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '');
  }
  function refresh() {
    var tot = 0;
    S.lines.forEach(function (l, i) { var t = n(l.booking_qty) * n(l.rate); tot += t; var a = root.querySelector('[data-c="t' + i + '"]'), x = root.querySelector('[data-c="x' + i + '"]'); if (a) a.textContent = f2(t); if (x) x.textContent = f2(n(l.booking_qty) - n(l.req_qty)); });
    var e = document.getElementById('bk-tot'); if (e) e.textContent = f2(tot);
  }
  function post(url, body) { return fetch(url, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  /* 16-Dec-2026: values the order / the last booking of this supplier already have go into the EMPTY fields only */
  function terms(t) {
    if (!t) return; var got = [];
    [['paymentterm_no', 'pay term'], ['del_mode_no', 'delivery mode'], ['nominee_status', 'status']].forEach(function (k) { if (t[k[0]] && !S[k[0]]) { S[k[0]] = t[k[0]]; got.push(k[1]); } });
    if (t.currency && !S.id && !S._cur) S.currency = t.currency;
    if (got.length) { render(); toast(got.join(', ') + ' taken from the last booking with this supplier' + (t.from_booking ? ' (' + t.from_booking + ')' : '') + '. Change it if this order is different.', 'ok', 'Filled from the last booking'); }
  }
  function supTerms() { if (B.can_edit && draft && S.auto && S.supplier_no) post('/merch/api/supplier-terms?supplier_no=' + encodeURIComponent(S.supplier_no)).then(function (j) { if (j.ok) terms(j.terms); }); }
  function populate(auto) {   /* 13-Dec-2026: one booking = one supplier - only the lines the estimation gave to this supplier */
    post('/merch/booking/' + S.our_ref_no + '/populate?type=' + (ACC ? 'A' : 'F') + (auto ? '&auto=1' : '') + (S.supplier_no ? '&supplier_no=' + encodeURIComponent(S.supplier_no) : '')).then(function (j) {
      if (!j.ok) return auto ? null : toast(j.msg, 'error');
      var others = (j.others || []).filter(Boolean);
      if (!j.lines.length) return auto ? null : toast(others.length ? 'No ' + WHAT + ' line of this Job No is estimated with this supplier. Estimated with: ' + others.join(', ') + '.' : 'Nothing left to book on the ' + WHAT + ' estimation of this Job No.', 'warn');
      if (auto && S.lines.length) return;
      j.lines.forEach(function (x) { S.lines.push(x); });
      if (!S.supplier_no && j.supplier_no) { S.supplier_no = j.supplier_no; S.supplier_name = j.supplier_name; }
      render();
      toast(j.lines.length + ' line(s) copied for ' + (S.supplier_name || j.supplier_name || 'this supplier') + '. Check the quantities and press Save.' +
        (others.length ? ' Still to book with other suppliers (make a booking for each): ' + others.join(', ') + '.' : ''), 'ok');
      terms(j.terms);
    });
  }
  var supT;
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'bk-sup') {
      clearTimeout(supT); var q = t.value;
      var hit = (B._sups || []).filter(function (s) { return s.supplier_name === q; })[0];
      if (hit) { S.supplier_no = hit.supplier_no; S.supplier_name = hit.supplier_name; S.origin_name = hit.origin_name; supTerms(); return; }
      S.supplier_no = null;
      supT = setTimeout(function () { post('/merch/api/suppliers?q=' + encodeURIComponent(q)).then(function (j) { B._sups = j.rows; document.getElementById('bk-sups').innerHTML = j.rows.map(function (s) { return '<option value="' + esc(s.supplier_name) + '">' + esc(s.origin_name || '') + '</option>'; }).join(''); }); }, 250);
      return;
    }
    var h = t.getAttribute('data-h'); if (h) { S[h] = t.value; return; }
    var i = t.getAttribute('data-i'); if (i != null) { S.lines[+i][t.getAttribute('data-k')] = t.value; refresh(); }
  });
  root.addEventListener('change', function (e) { var t = e.target, h = t.getAttribute('data-h'); if (h) S[h] = t.value; if (h === 'currency') S._cur = 1; if (t.id === 'bk-sup') { var hit = (B._sups || []).filter(function (s) { return s.supplier_name === t.value; })[0]; if (hit) { S.supplier_no = hit.supplier_no; S.origin_name = hit.origin_name; render(); supTerms(); } } });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { S.lines.push({ our_ref: S.our_ref, booking_qty: '', rate: '' }); render(); return; }
    if (act === 'del') { S.lines.splice(+a.getAttribute('data-i'), 1); render(); return; }
    if (act === 'adjust') { adjusting = true; render(); return; }
    if (act === 'adjust-cancel') { location.reload(); return; }
    if (act === 'populate') { populate(false); return; }
    var go = function (url, body, done) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok && j.code === 'NOTE_NEEDED' && !body.note) { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { body.note = nt.trim(); go(url, body, done); } return; } if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (done) return done(j); if (j.id && !S.id) location.href = '/merch/booking/' + j.id; else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') { var p = { id: S.id, ref: S.our_ref_no, item_type: S.item_type || 'F', lines: S.lines }; ['supplier_no', 'cp', 'nominee_status', 'book_date', 'del_date', 'required_date', 'agreed_del_date', 'eta_port', 'eta_factory', 'del_mode_no', 'load_port', 'destination', 'delivery_place', 'currency', 'exchange_rate_usd', 'paymentterm_no', 'booking_desc', 'note'].forEach(function (k) { p[k] = S[k]; }); go('/merch/booking/api/save', p); }
    if (act === 'mrate') { var ml = S.lines[+a.getAttribute('data-i')], nr = window.prompt('New rate (now ' + trim(ml.rate) + (ml.est_rate ? ', estimation ' + trim(ml.est_rate) : '') + '):'); if (!nr) return; var why = window.prompt('Why does the rate change?'); if (!why || !why.trim()) return; go('/merch/booking/' + S.id + '/rate', { id: ml.id, rate: nr, note: why.trim() }); return; }
    if (act === 'adjust-save') go('/merch/booking/' + S.id + '/adjust', { lines: S.lines.map(function (l) { return { id: l.id, booking_qty: l.booking_qty, rate: l.rate }; }) });
    if (act === 'advance') { var q = window.ShConfirm ? window.ShConfirm('Confirm this booking? The booked quantities are written on the fabric estimation, and the lines can then only be changed with Adjust.', { title: B.step.label, yes: B.step.label, kind: 'warn' }) : Promise.resolve(confirm('Continue?')); q.then(function (ok) { if (ok) go('/merch/booking/' + S.id + '/advance', { seen_status: S.status_no }); }); }
    if (act === 'remove') { var r = window.ShConfirm ? window.ShConfirm('Remove this draft booking? It is kept as inactive.', { title: 'Remove booking', yes: 'Remove', kind: 'danger' }) : Promise.resolve(confirm('Remove?')); r.then(function (ok) { if (ok) go('/merch/booking/' + S.id + '/remove', {}, function () { location.href = '/merch/booking'; }); }); }
  });
  var st = document.createElement('style');
  st.textContent = '.bk-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.bk-id{font-size:18px;font-weight:700}.bk-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.bk-f{display:grid;grid-template-columns:repeat(6,1fr);gap:8px 12px}.bk-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.bk-f .span2{grid-column:span 2}.bk-f input,.bk-f select{width:100%}' +
    '.bk-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px;color:#0f172a}.bk-warn{color:#b45309;font-weight:600}' +
    '.bk-grid{table-layout:fixed;width:100%;min-width:1350px}.bk-grid input{width:100% !important;min-width:0 !important;font-size:12px;padding:4px !important;box-sizing:border-box}.bk-grid td{padding:3px}.bk-grid th{font-size:10.5px;white-space:normal;line-height:1.2}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#f1f5f9;color:#475569;font-weight:600}.pill.st1{background:#eef2ff;color:#3730a3}.pill.st2{background:#dcfce7;color:#166534}.btn.danger{color:#b91c1c}';
  document.head.appendChild(st);
  render();
  if (!S.id && S.auto && B.can_edit && !S.lines.length) populate(true);
})();
