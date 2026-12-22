/* Purchase Receive (MRR). Rcv Same as Pending fills the grid; Qty & Save posts it to stock in one action. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('sr-boot').textContent || '{}');
  var root = document.getElementById('sr-root'), busy = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function ro(l, v) { return '<label>' + l + '<div class="sr-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  var NEW = B.mode === 'new';
  var H = NEW ? { store_id: (B.stores[0] || {}).id, receive_date: B.today } : B.receive;
  var BK = NEW ? B.pending.booking : { booking_no: H.booking_no, supplier_name: H.supplier_name, our_ref: H.our_ref };
  var L = NEW ? B.pending.lines.map(function (l) { return Object.assign({}, l); }) : H.lines;
  var free = NEW && !B.pending.lines.length && BK.legacy_id;
  if (free) L = [{ item_code: '', item_name: '', uom: '', rcv_qty: '', rate: '' }];
  function inp(k, attrs) { return '<input data-h="' + k + '" value="' + esc(H[k] == null ? '' : H[k]) + '"' + (NEW ? '' : ' disabled') + (attrs || '') + '>'; }
  function lin(i, k, attrs) { return '<input data-i="' + i + '" data-k="' + k + '" value="' + esc(trim(L[i][k])) + '"' + (NEW ? '' : ' disabled') + (attrs || '') + '>'; }
  function render() {
    var tq = 0, tv = 0; L.forEach(function (l) { tq += n(l.rcv_qty); tv += n(l.rcv_qty) * n(l.rate); });
    var acts = NEW ? '<button type="button" class="btn" data-act="zero">Clear Zero Qty</button><button type="button" class="btn btn-primary" data-act="save">Qty &amp; Save</button>'
      : (B.can_edit && H.status_no === 1 ? '<button type="button" class="btn danger" data-act="cancel">Cancel receive</button>' : '');
    root.innerHTML =
      '<div class="card"><div class="card-b sr-top"><div><div class="sr-id">' + (NEW ? 'New receive' : 'MRR ' + esc(H.receive_no)) +
        (NEW ? '' : ' <span class="pill st' + H.status_no + '">' + esc(H.approval_status) + '</span>') + '</div>' +
        '<div class="muted small">' + esc(B.company) + (H.work_order_id ? ' · Work Order <a href="/merch/m/work-order/' + H.work_order_id + '">' + esc(H.wo_no) + '</a> · ' + esc(BK.supplier_name || '') + ' · ' + esc(H.currency || '') : ' · Booking ' + esc(BK.booking_no) + ' · ' + esc(BK.supplier_name || '') + ' · Job No ' + esc(BK.our_ref || '')) +
        (B.chain && B.chain.pi !== undefined ? ' · PI ' + esc(B.chain.pi || '—') + ' · BBLC ' + esc(B.chain.bblc || '—') + (B.chain.warn ? ' <b style="color:#b45309">' + esc(B.chain.warn) + '</b>' : '') : '') +
        (NEW && BK.rcv_status ? ' · Booking receive: ' + esc(BK.rcv_status) : '') + '</div></div><div class="sr-acts">' + acts + '<a class="btn" href="/store/receive">Register</a></div></div>' +
        (NEW && B.pending.note ? '<div class="card-b"><div class="flash warn" style="margin:0">' + esc(B.pending.note) + '</div></div>' : '') +
        (!NEW && H.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled by ' + esc(H.cancel_by) + ' on ' + esc(H.cancel_date) + ': ' + esc(H.cancel_note) + '</div></div>' : '') + '</div>' +
      '<div class="card"><div class="card-b sr-f">' +
        (NEW ? '<label>Store <em>*</em><select data-h="store_id">' + B.stores.map(function (s) { return '<option value="' + s.id + '"' + (String(s.id) === String(H.store_id) ? ' selected' : '') + '>' + esc(s.store_name) + '</option>'; }).join('') + '</select></label>' : ro('Store', H.store_name)) +
        '<label>Date <em>*</em>' + inp('receive_date', ' type="date"') + '</label>' + '<label>Challan No' + inp('challan_no') + '</label>' + '<label>Gate Pass No' + inp('gatepass_no') + '</label>' +
        '<label>Receipt No' + inp('supp_rcpt_no') + '</label>' + '<label>Bill No' + inp('bill_id') + '</label>' + '<label>Supp. Inv. Date' + inp('bill_date', ' type="date"') + '</label>' +
        '<label>WO Date' + inp('wo_date', ' type="date"') + '</label>' + '<label class="span2">Note' + inp('note') + '</label>' +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Items</h3>' + (free ? '<button type="button" class="btn sm" data-act="add">Add item</button>' : '') + '</div><div class="card-b flush"><div class="tablewrap"><table class="grid sr-grid"><thead><tr><th>SL</th><th>Item Code</th><th>Item Name</th><th>Color</th><th>Unit</th>' +
        (free ? '' : '<th class="num">Booked</th><th class="num">' + (NEW ? 'Received before' : 'Pending then') + '</th>' + (NEW ? '<th class="num">Pending</th>' : '')) + '<th class="num">Rcv Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
        L.map(function (l, i) {
          var codeCell = free ? '<td>' + lin(i, 'item_code') + '</td><td>' + lin(i, 'item_name') + '</td><td>' + lin(i, 'color') + '</td><td>' + lin(i, 'uom') + '</td>'
            : '<td><b>' + esc(l.item_code) + '</b></td><td class="small">' + esc(l.item_name || '') + '</td><td>' + esc(l.color || '') + '</td><td>' + esc(l.uom || '') + '</td>';
          var bookCells = free ? '' : '<td class="num">' + f2(l.book_qty) + '</td><td class="num">' + f2(NEW ? l.received : l.pending_qty) + '</td>' + (NEW ? '<td class="num">' + f2(l.pending_qty) + '</td>' : '');
          return '<tr><td>' + (i + 1) + '</td>' + codeCell + bookCells + '<td>' + lin(i, 'rcv_qty', ' class="num" inputmode="decimal"') + '</td><td>' + (free ? lin(i, 'rate', ' class="num" inputmode="decimal"') : '<span class="num">' + esc(trim(l.rate)) + '</span>') + '</td><td class="num" data-c="' + i + '">' + f2(n(l.rcv_qty) * n(l.rate)) + '</td></tr>';
        }).join('') +
        '</tbody><tfoot><tr><td colspan="' + (free ? 5 : (NEW ? 8 : 7)) + '"><b>Total</b></td><td class="num"><b id="sr-q">' + f2(tq) + '</b></td><td></td><td class="num"><b id="sr-v">' + f2(tv) + '</b></td></tr></tfoot></table></div></div>' +
        '<div class="card-b muted small">' + (NEW ? 'Rcv Qty starts at the pending quantity. Change it to what arrived; lines left at 0 are not saved. Qty &amp; Save takes the goods into stock at once.' : 'A receive is never changed. Cancel takes the same quantities back out of stock.') + '</div></div>';
  }
  function refresh() { var tq = 0, tv = 0; L.forEach(function (l, i) { var v = n(l.rcv_qty) * n(l.rate); tq += n(l.rcv_qty); tv += v; var c = root.querySelector('[data-c="' + i + '"]'); if (c) c.textContent = f2(v); }); document.getElementById('sr-q').textContent = f2(tq); document.getElementById('sr-v').textContent = f2(tv); }
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  root.addEventListener('input', function (e) { var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i'); if (h) H[h] = t.value; if (i != null) { L[+i][t.getAttribute('data-k')] = t.value; refresh(); } });
  root.addEventListener('change', function (e) { var t = e.target, h = t.getAttribute('data-h'); if (h) H[h] = t.value; });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { L.push({ item_code: '', item_name: '', uom: '', rcv_qty: '', rate: '' }); render(); return; }
    if (act === 'zero') { L = L.filter(function (l) { return n(l.rcv_qty) !== 0; }); render(); return; }
    if (act === 'save') {
      busy = true;
      var body = { booking_no: BK.booking_no, lines: L }; ['store_id', 'receive_date', 'challan_no', 'gatepass_no', 'supp_rcpt_no', 'bill_id', 'bill_date', 'wo_date', 'note'].forEach(function (k) { body[k] = H[k]; });
      post('/store/receive/api/save', body).then(function (j) { busy = false; if (!j.ok) { toast(j.msg, 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { location.href = '/store/receive/' + j.id; }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); });
    }
    if (act === 'cancel') {
      var note = prompt('Why is this receive cancelled?'); if (!note) return;
      busy = true; post('/store/receive/' + H.id + '/cancel', { note: note }).then(function (j) { busy = false; toast(j.msg, j.ok ? 'ok' : 'error'); if (j.ok) setTimeout(function () { location.reload(); }, 700); });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.sr-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.sr-id{font-size:18px;font-weight:700}.sr-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.sr-f{display:grid;grid-template-columns:repeat(5,1fr);gap:8px 12px}.sr-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.sr-f .span2{grid-column:span 2}.sr-f input,.sr-f select{width:100%}' +
    '.sr-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px}.sr-grid input{width:100%;min-width:60px;font-size:13px;padding:4px}.sr-grid input.num{max-width:120px}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#dcfce7;color:#166534;font-weight:600}.pill.st0{background:#fee2e2;color:#991b1b}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.sr-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
})();
