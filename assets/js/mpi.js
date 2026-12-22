/* PI screen. Values shown while typing are a preview; the server works out and keeps the real ones. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('pi-boot').textContent || '{}');
  var root = document.getElementById('pi-root'), S = B.pi, busy = false;
  var draft = !S.id || S.status_no === 1, ed = B.can_edit && draft;
  var chosen = {}; S.lines.forEach(function (l) { chosen[l.fabric_booking_id] = l.amount; });
  // opened from the procurement chain: that booking starts ticked
  if (B.pre && !S.id && B.open) { var _pb = B.open.filter(function (x) { return String(x.id) === String(B.pre); })[0];
    if (_pb) chosen[_pb.id] = _pb.book_amount; }
  if (!S.charges.length && ed) S.charges = [];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function hin(k, attrs) { return '<input data-h="' + k + '" value="' + esc(S[k] == null ? '' : trim(S[k])) + '"' + (ed ? '' : ' disabled') + (attrs || '') + '>'; }
  function hsel(k, list, empty) { return '<select data-h="' + k + '"' + (ed ? '' : ' disabled') + '>' + (empty != null ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (x) { var v = typeof x === 'object' ? x.id : x, t = typeof x === 'object' ? x.name : x; return '<option value="' + esc(v) + '"' + (String(v) === String(S[k] == null ? '' : S[k]) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; }
  function ro(l, v) { return '<label>' + l + '<div class="pi-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  function total() { var t = 0; Object.keys(chosen).forEach(function (k) { t += n(chosen[k]); }); S.charges.forEach(function (c) { t += n(c.amount); }); return t; }
  function piVal(t) { if (S.legacy_id || !ed) return n(S.pi_value); return String(S.supplier_value == null ? '' : S.supplier_value).trim() !== '' ? n(S.supplier_value) : t; }  /* 13-Dec-2026 */
  /* 16-Dec-2026: what the ticked bookings agree on goes into the EMPTY fields only */
  function terms() {
    var ids = Object.keys(chosen); if (!ed || !ids.length) return;
    fetch('/merch/api/pi-terms?ids=' + ids.join(','), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      var got = 0; Object.keys(j.terms || {}).forEach(function (k) { if (S[k] == null || S[k] === '') { S[k] = j.terms[k]; got++; } });
      if (got) { render(); toast('Pay term, delivery and BDT rate came from the booking. Change them if the supplier\'s PI is different.', 'ok', 'Filled from the booking'); }
    }).catch(function () { /* the fields stay empty */ });
  }
  function rows() {   // bookings shown: on a saved / old PI its lines, while editing the free bookings
    if (!ed) return S.lines.map(function (l) { return { id: l.fabric_booking_id, booking_no: l.booking_no, booking_id: l.booking_id, booking_desc: l.booking_desc, book_date: l.book_date, book_amount: l.book_amount, del_mode_name: l.del_mode_name, del_date: l.del_date, our_ref: l.our_ref, amount: l.amount, on: true }; });
    var sup = null; Object.keys(chosen).forEach(function (k) { var b = B.open.filter(function (x) { return String(x.id) === k; })[0]; if (b) sup = b.supplier_no; });
    return B.open.filter(function (b) { return !sup || b.supplier_no === sup; }).map(function (b) { return Object.assign({}, b, { on: chosen[b.id] != null, amount: chosen[b.id] != null ? chosen[b.id] : b.book_amount }); });
  }
  function render() {
    var R = rows(), t = total(), sup = R.filter(function (r) { return r.on; })[0];
    var acts = '';
    if (B.step) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (S.flow && S.status_no > 1) acts += '<a class="btn" href="/merch/pi-approval?pi=' + S.id + '">Approval steps</a>';   /* 16-Dec-2026 */
    if (B.bblc_ready) acts += '<a class="btn btn-primary" href="/commercial/bblc/new?pi=' + S.id + '">Open BBLC</a>';
    if (ed) acts += '<button type="button" class="btn btn-primary" data-act="save">Save</button>' + (S.id ? '<button type="button" class="btn danger" data-act="remove">Remove</button>' : '');
    root.innerHTML =
      '<div class="card"><div class="card-b pi-top"><div><div class="pi-id">' + (S.pi_no ? 'PI No ' + esc(S.pi_no) : 'New PI') + ' <span class="pill st' + (S.status_no || 0) + '">' + esc(S.approval_status || (S.legacy_id ? 'Old system' : 'New')) + '</span></div>' +
        '<div class="muted small">' + esc(B.company) + (S.entry_no ? ' · Entry No ' + esc(S.entry_no) : '') + (S.sup_name || sup ? ' · ' + esc(S.sup_name || sup.supplier_name) : '') + '</div></div>' +
        '<div class="pi-acts">' + acts + '<a class="btn" href="/merch/pi">Register</a></div></div>' +
        (S.legacy_id ? '<div class="card-b"><div class="flash warn" style="margin:0">This PI came from the old system and is read-only. Its bookings are those that carry its PI number in the old booking list.' + (B.ph_lines ? ' Its ' + B.ph_lines + ' item line(s) are shown below.' : '') + '</div></div>' : '') + '</div>' +
      '<div class="card"><div class="card-b pi-f">' +
        '<label>PI No (supplier) <em>*</em>' + hin('pi_id', ' placeholder="e.g. MARS/FARSEEING/058/2026"') + '</label>' + '<label>PI Date <em>*</em>' + hin('pi_date', ' type="date"') + '</label>' +
        ro('Currency', S.currency || (sup ? sup.currency : '')) + '<label>BDT rate' + hin('exchange_rate', ' inputmode="decimal"') + '</label>' +
        ro('Local Value (BDT)', n(S.exchange_rate) ? f2(piVal(t) * n(S.exchange_rate)) : '') + '<label>USD rate' + hin('exchange_rate_usd', ' inputmode="decimal"') + '</label>' +
        '<label>Pay Mode' + hsel('paymode_no', B.pay_modes, 'Select') + '</label>' + '<label>Pay Term' + hsel('paymentterm_no', B.pay_terms, 'Select') + '</label>' +
        '<label>Del Mode' + hsel('del_mode_no', B.del_modes, 'Select') + '</label>' + '<label>Imp Unit' + hsel('book_unit', B.units, 'Select') + '</label>' +
        '<label>HS Code' + hin('hs_code') + '</label>' + '<label>Del Place' + hin('del_place') + '</label>' +
        '<label>Previous PI' + hin('previous_pi_id') + '</label>' + '<label>Priority' + hsel('priority_level', ['High', 'Normal', 'Low'], 'Select') + '</label>' +
        '<label class="span2">Note' + hin('note') + '</label>' +
        '<label>Supplier\'s PI value' + hin('supplier_value', ' inputmode="decimal" placeholder="empty = bookings + charges"') + '</label>' + '<label class="span2">Why the PI differs from the bookings' + hin('diff_reason') + '</label>' +
        (S.submit_by ? ro('Submitted by', S.submit_by + ' · ' + (S.submit_date || '')) : '') + (S.approve_by ? ro('Approved by', S.approve_by + ' · ' + (S.approve_date || '')) : '') +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Bookings on this PI</h3>' + (ed ? '<span class="hint">Tick Confirmed bookings of one supplier; the PI amount can differ from the booking</span>' : '') + '</div>' +
        '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th></th><th>Booking No</th><th>Link</th><th>Job No</th><th>Booking Desc</th><th>Date</th><th class="num">Booking Amount</th><th>Del Mode</th><th>Del Date</th><th class="num">Amount on PI</th></tr></thead><tbody>' +
        (R.length ? R.map(function (r) {
          return '<tr><td>' + (ed ? '<input type="checkbox" data-b="' + r.id + '"' + (r.on ? ' checked' : '') + (r.budget_step != null && r.budget_step < 4 ? ' disabled title="Budget not Passed"' : '') + '>' : '✓') + '</td>' +
            '<td><a href="/merch/booking/' + r.id + '">' + esc(r.booking_no) + '</a></td><td class="small">' + esc(r.booking_id || '') + '</td><td>' + esc(r.our_ref || '') + '</td><td class="small">' + esc(r.booking_desc || '') + '</td>' +
            '<td>' + esc(r.book_date || '') + '</td><td class="num">' + f2(r.book_amount) + '</td><td>' + esc(r.del_mode_name || '') + '</td><td>' + esc(r.del_date || '') + '</td>' +
            '<td class="num">' + (ed && r.on ? '<input class="num" style="width:110px" data-a="' + r.id + '" value="' + esc(trim(r.amount)) + '" inputmode="decimal">' : (r.on ? f2(r.amount) : '')) + '</td></tr>';
        }).join('') : '<tr><td colspan="10" class="muted">' + (ed ? 'No Confirmed booking of this company is free for a PI. Confirm a booking first.' : 'No booking.') + '</td></tr>') +
        '</tbody></table></div></div></div>' +
      '<div class="card"><div class="card-h"><h3>Additional charges</h3>' + (ed ? '<button type="button" class="btn sm" data-act="charge">Add charge</button>' : '') + '</div><div class="card-b flush"><table class="grid"><thead><tr><th>Charge Term</th><th>Note</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
        (S.charges.length ? S.charges.map(function (c, i) { return '<tr><td><input data-c="' + i + '" data-k="charge_term" value="' + esc(c.charge_term || '') + '"' + (ed ? '' : ' disabled') + '></td><td><input data-c="' + i + '" data-k="note" value="' + esc(c.note || '') + '"' + (ed ? '' : ' disabled') + '></td><td class="num"><input class="num" data-c="' + i + '" data-k="amount" value="' + esc(trim(c.amount)) + '"' + (ed ? '' : ' disabled') + '></td><td>' + (ed ? '<button type="button" class="btn sm" data-act="cdel" data-i="' + i + '">✕</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="muted">No additional charge.</td></tr>') +
        '</tbody></table></div><div class="card-b pi-tot">PI Value <b id="pi-tot">' + f2(piVal(t)) + '</b> ' + esc(S.currency || (sup ? sup.currency : '')) + '</div></div>' +
      (S.id && (S.supplier_value || S.mgmt_value || B.mgmt_adjust || S.attach_path) ? '<div class="card"><div class="card-h"><h3>Supplier\'s PI check</h3>' + (S.attach_path ? '<a class="btn sm" href="/static/' + esc(S.attach_path) + '" target="_blank">Open the supplier\'s PI file</a>' : '') + '</div><div class="card-b pi-chk">' +
        '<div><span>Bookings + charges</span><b>' + (S.book_total ? f2(S.book_total) : '—') + '</b></div>' +
        '<div><span>Supplier\'s PI value</span><b>' + (S.supplier_value ? f2(S.supplier_value) : '—') + '</b></div>' +
        '<div><span>Difference</span><b style="color:' + (n(S.diff_value) > 0 ? '#b91c1c' : n(S.diff_value) < 0 ? '#b45309' : 'inherit') + '">' + (S.diff_value ? (n(S.diff_value) > 0 ? '+' : '') + f2(S.diff_value) : '—') + '</b>' + (S.diff_reason ? '<em>' + esc(S.diff_reason) + '</em>' : '') + '</div>' +
        (S.mgmt_value ? '<div><span>Changed by Management</span><b>' + f2(S.mgmt_value) + '</b><em>' + esc(S.mgmt_note || '') + ' · ' + esc(S.mgmt_by || '') + '</em></div>' : '') +
        (B.over_pct ? '<p class="pi-over">This PI is ' + esc(B.over_pct) + '% above its bookings; the limit is ' + esc(B.limit) + '%. Management writes a note to approve it.</p>' : '') +
        (B.mgmt_adjust ? '<div class="pi-adj"><label>New PI value<input data-adj="value" inputmode="decimal" placeholder="' + esc(trim(S.pi_value)) + '"></label><label class="grow">Why (Management)<input data-adj="note" placeholder="e.g. negotiated with the supplier"></label><button type="button" class="btn" data-act="adjust">Change value</button></div>' : '') +
        '</div></div>' : '') +
      (S.history && S.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b flush"><table class="grid"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Field</th><th>From</th><th>To</th></tr></thead><tbody>' +
        S.history.map(function (h) { return '<tr><td class="small">' + esc(h.at) + '</td><td>' + esc(h.user_id) + '</td><td>' + esc(h.action) + '</td><td>' + esc((h.field || '').replace('our_ref', 'job_no')) + '</td><td>' + esc(h.old_value || '') + '</td><td>' + esc(h.new_value || '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '');
  }
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), a = t.getAttribute('data-a'), c = t.getAttribute('data-c');
    if (h) S[h] = t.value; if (a) chosen[a] = t.value; if (c != null) S.charges[+c][t.getAttribute('data-k')] = t.value;
    var el = document.getElementById('pi-tot'); if (el && !S.legacy_id) el.textContent = f2(piVal(total()));
  });
  root.addEventListener('change', function (e) {
    var t = e.target, b = t.getAttribute('data-b'), h = t.getAttribute('data-h');
    if (h) S[h] = t.value;
    if (b) { if (t.checked) { var r = B.open.filter(function (x) { return String(x.id) === b; })[0]; chosen[b] = r ? r.book_amount : ''; } else delete chosen[b]; render(); if (t.checked) terms(); }
  });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'charge') { S.charges.push({ charge_term: '', note: '', amount: '' }); render(); return; }
    if (act === 'cdel') { S.charges.splice(+a.getAttribute('data-i'), 1); render(); return; }
    var go = function (url, body, done) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok && j.code === 'NOTE_NEEDED' && !body.note) { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { body.note = nt.trim(); go(url, body, done); } return; } if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (done) return done(j); if (j.id && !S.id) location.href = '/merch/pi/' + j.id; else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') { var p = { id: S.id, company_no: S.company_no, charges: S.charges, lines: Object.keys(chosen).map(function (k) { return { fabric_booking_id: k, amount: chosen[k] }; }) }; ['pi_id', 'pi_date', 'exchange_rate', 'exchange_rate_usd', 'paymode_no', 'paymentterm_no', 'del_mode_no', 'book_unit', 'hs_code', 'del_place', 'previous_pi_id', 'priority_level', 'note', 'supplier_value', 'diff_reason'].forEach(function (k) { p[k] = S[k]; }); go('/merch/pi/api/save', p); }
    if (act === 'adjust') { var v = (root.querySelector('[data-adj="value"]') || {}).value, nt = (root.querySelector('[data-adj="note"]') || {}).value; if (!v || !nt) { toast('Write the new value and why.', 'warn'); return; } go('/merch/pi/' + S.id + '/adjust', { value: v, note: nt, seen_status: S.status_no }); return; }
    if (act === 'advance') { var askNote = function (msg) { var nt2 = window.prompt(msg + '\n\nNote:'); if (nt2 && nt2.trim()) go('/merch/pi/' + S.id + '/advance', { seen_status: S.status_no, note: nt2.trim() }); };
      if (B.over_pct && B.step && n(B.over_pct) > n(B.limit) && B.mgmt_adjust) { askNote('This PI is ' + B.over_pct + '% above its bookings (limit ' + B.limit + '%). Write why you approve it.'); return; }
      var q = window.ShConfirm ? window.ShConfirm('Press "' + B.step.label + '" for this PI? It cannot be changed after this.', { title: B.step.label, yes: B.step.label, kind: 'warn' }) : Promise.resolve(confirm('Continue?')); q.then(function (ok) { if (ok) go('/merch/pi/' + S.id + '/advance', { seen_status: S.status_no }); }); }
    if (act === 'remove') { var r = window.ShConfirm ? window.ShConfirm('Remove this draft PI? Its bookings become free for another PI.', { title: 'Remove PI', yes: 'Remove', kind: 'danger' }) : Promise.resolve(confirm('Remove?')); r.then(function (ok) { if (ok) go('/merch/pi/' + S.id + '/remove', {}, function () { location.href = '/merch/pi'; }); }); }
  });
  var st = document.createElement('style');
  st.textContent = '.pi-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.pi-id{font-size:18px;font-weight:700}.pi-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.pi-f{display:grid;grid-template-columns:repeat(6,1fr);gap:8px 12px}.pi-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.pi-f .span2{grid-column:span 2}.pi-f input,.pi-f select{width:100%}' +
    '.pi-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px;color:#0f172a}.pi-tot{text-align:right;font-size:15px}.pi-tot b{font-size:18px;margin:0 4px}' +
    '.pi-chk{display:flex;flex-wrap:wrap;gap:10px 28px;align-items:flex-start}.pi-chk div{display:flex;flex-direction:column;font-size:12px;color:#475569}.pi-chk b{font-size:16px;color:#0f172a}.pi-chk em{font-size:12px;color:#475569}.pi-over{flex-basis:100%;margin:0;padding:8px 10px;border-radius:8px;background:#fef2f2;color:#991b1b;font-size:12.5px}.pi-chk .pi-adj{flex-basis:100%;display:flex;flex-direction:row;gap:8px;align-items:flex-end;flex-wrap:wrap;padding-top:6px;border-top:1px solid #eef2f7}.pi-chk .pi-adj input{height:32px}.pi-adj label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.pi-adj .grow{flex:1;min-width:220px}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#f1f5f9;color:#475569;font-weight:600}.pill.st1{background:#eef2ff;color:#3730a3}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3,.pill.st9{background:#dcfce7;color:#166534}.pill.st4,.pill.st5,.pill.st6{background:#fef9c3;color:#854d0e}.btn.danger{color:#b91c1c}';
  document.head.appendChild(st);
  render();
  if (!S.id) terms();
})();
