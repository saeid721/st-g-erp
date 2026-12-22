/* Budget Amendment (16-Dec-2026). The approved budget changes only when Management approves (erp/budamend.py). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('ba-boot').textContent || '{}');
  var root = document.getElementById('ba-root'), V = B.data && B.data.budget ? B.data : null, busy = false, dirty = false, hist = false;
  var A = V && V.amendment, G = V && V.budget, L = V ? V.lines : [], reason = A ? A.reason : '';
  var ED = !!(V && B.can_edit && G.status_no === 5 && (!A || A.status_no === 1));
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function has(v) { return v != null && v !== ''; }
  function f2(v) { return has(v) ? n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'; }
  function f3(v) { return has(v) ? n(v).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 }) : '—'; }
  function trim(v) { var t = String(v == null ? '' : v); return t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function post(u, b, done) {
    if (busy) return; busy = true;
    fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      busy = false;
      if (!j.ok && j.code === 'NOTE_NEEDED') { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { b.note = nt.trim(); post(u, b, done); } return; }
      if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
      dirty = false; done(j);
    }).catch(function () { busy = false; toast('No connection to the ERP.', 'error'); });
  }
  function isNew(l) { return !l.order_budget_dtl_id; }
  function val(l) {
    if (isNew(l)) { l.actual_qty = n(l.eff_qty || G.gmt_qty) / (G.consum_type === 'Per Pcs' ? 1 : 12) * n(l.unit_consum) * (1 + n(l.wastage_pct) / 100); return l.actual_qty * n(l.rate); }
    return n(l.rate) === n(l.old_rate) ? n(l.old_value) : n(l.actual_qty) * n(l.rate);
  }
  function chg(l) { return val(l) - n(l.old_value); }
  function sign(x) { var r = Math.round(x * 100) / 100; return r > 0 ? '+' + f2(r) : r < 0 ? '−' + f2(-r) : '0.00'; }
  function cls(x) { return x > 0.004 ? ' bad' : x < -0.004 ? ' ok' : ''; }
  function bar() {
    var job = G ? G.our_ref : (B.data && B.data.job) || '';
    return '<div class="card-b bar"><input id="ba-job" style="width:150px" placeholder="Job No" aria-label="Job No" value="' + esc(job) + '"><button type="button" class="btn" data-act="open">Open budget</button>' +
      (G ? '<span class="chip ' + (G.status_no === 5 ? 'g' : 'y') + '">' + esc(G.approval_status) + '</span><span class="chip ' + (A && A.status_no === 3 ? 'g' : 'y') + '">' + (A ? 'Amendment ' + A.amendment_no + ' · ' + esc(A.approval_status) : 'New amendment') + '</span>' : '') +
      '<span class="sp"></span>' + (G ? '<button type="button" class="btn" data-act="hist">Amendment history</button><a class="btn" href="/merch/budget/' + G.id + '/report" target="_blank">Report</a>' : '') + '</div>';
  }
  function ro(l, v) { return '<div><label>' + l + '</label><input readonly value="' + esc(v) + '"></div>'; }
  function recent() {
    return '<div class="card"><div class="card-h">Amendments</div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Job No</th><th>Amendment</th><th>Date</th><th>Why</th><th class="num">Approved total</th><th class="num">New total</th><th class="num">New margin</th><th>Status</th></tr></thead><tbody>' +
      (B.recent.length ? B.recent.map(function (r) { return '<tr><td><a href="/merch/budget-amendment/' + r.id + '"><b>' + esc(r.our_ref) + '</b></a></td><td>' + r.amendment_no + '</td><td>' + esc(r.amend_date) + '</td><td>' + esc(r.reason) + '</td><td class="num">' + f2(r.old_total) + '</td><td class="num">' + f2(r.new_total) + '</td><td class="num">' + esc(r.new_margin_pct || '—') + '%</td><td>' + esc(r.approval_status) + '</td></tr>'; }).join('')
        : '<tr><td colspan="8" class="muted">No amendment yet. Write a Job No above and open its approved budget.</td></tr>') + '</tbody></table></div></div></div>';
  }
  function table() {
    return '<div class="card"><div class="card-h">Budget lines</div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Head</th><th>Item</th><th class="num">Req. qty</th><th class="num">Booked $</th><th class="num">Approved rate</th><th class="num">New rate</th><th class="num">Approved $</th><th class="num">New $</th><th class="num">Change</th></tr></thead><tbody>' + L.map(function (l, i) {
      var c = chg(l), low = has(l.booked) && val(l) < n(l.booked) - 0.005 && c < 0, nw = isNew(l) && ED, v = val(l);
      return '<tr>' + (nw ? '<td><select data-l="' + i + '" data-k="costhead_no" style="width:140px" aria-label="Head"><option value="">Head</option>' + B.heads.map(function (h) { return '<option value="' + h.id + '"' + (String(h.id) === String(l.costhead_no) ? ' selected' : '') + '>' + esc(h.name) + '</option>'; }).join('') + '</select></td><td class="cell"><input data-l="' + i + '" data-k="item_name" placeholder="Item" style="text-align:left;width:150px" value="' + esc(l.item_name) + '"> <input data-l="' + i + '" data-k="unit_consum" inputmode="decimal" placeholder="' + (G.consum_type === 'Per Pcs' ? 'Cons/pcs' : 'Cons/dz') + '" style="width:70px" value="' + esc(trim(l.unit_consum)) + '"> <input data-l="' + i + '" data-k="wastage_pct" inputmode="decimal" placeholder="W%" style="width:46px" value="' + esc(trim(l.wastage_pct)) + '"> <input data-l="' + i + '" data-k="uom" placeholder="Unit" style="width:52px;text-align:left" value="' + esc(l.uom) + '"> <button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove line">×</button></td>'
        : '<td>' + esc(l.costhead_name) + '</td><td title="' + esc([l.usedplace_name, l.color].filter(Boolean).join(' · ')) + '">' + esc(l.item_name || l.fab_code || '') + '</td>') +
        '<td class="num" data-q="' + i + '">' + f2(l.actual_qty) + '</td><td class="num">' + f2(l.booked) + '</td><td class="num">' + f3(l.old_rate) + '</td>' + (ED ? '<td class="cell" style="width:90px"><input data-l="' + i + '" data-k="rate" inputmode="decimal" aria-label="New rate" value="' + esc(trim(l.rate)) + '"></td>' : '<td class="num">' + f3(l.rate) + '</td>') +
        '<td class="num">' + f2(l.old_value) + '</td><td class="num' + (low ? ' bad' : '') + '" data-v="' + i + '">' + f2(v) + '</td><td class="num' + cls(c) + '" data-c="' + i + '">' + sign(c) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="card-b bar">' + (ED ? '<button type="button" class="btn" data-act="add">Add line</button>' : '') + '<span class="sp"></span><span class="muted small">A line cannot go below what is already booked.</span></div>' +
      (V.not_compared.length ? '<div class="card-b"><span class="small bad">Not counted in Booked $ (no matching budget line or no USD rate): ' + esc(V.not_compared.join(', ')) + '</span></div>' : '') + '</div>';
  }
  function effect() {
    var done = A && A.status_no === 3, gv = n(G.gmt_value), o = done ? n(A.old_total) : n(G.total_cost), t = done ? n(A.new_total) : o, so = gv - o;
    if (!done) L.forEach(function (l) { t += chg(l); });
    var s = gv - t, mo = gv ? so / gv * 100 : 0, m = gv ? s / gv * 100 : 0, low = gv && m < n(B.limit);
    function kv(a, b, c, tt) { return '<div class="kv' + (tt ? ' t' : '') + '"><span>' + a + '</span><span>' + b + ' → <span' + (c ? ' class="' + c + '"' : '') + '>' + c2(b, c, tt, a) + '</span></span></div>'; }
    function c2(b, c, tt, a) { return a === 'GMT value' ? f2(gv) : a === 'Total cost' ? f2(t) : a === 'Surplus' ? f2(s) : m.toFixed(2) + '%'; }
    return '<div class="kv"><span></span><span><b>Approved</b> → <b>New</b></span></div>' + kv('GMT value', f2(gv)) + kv('Total cost', f2(o)) + kv('Surplus', f2(so), s < so - 0.004 ? 'bad' : '', 1) + kv('Margin', mo.toFixed(2) + '%', low ? 'bad' : '', 1) + (low ? '<p class="small bad">Margin is below the ' + esc(B.limit) + '% limit: Management must write a note.</p>' : '');
  }
  function acts() {
    var h = '';
    if (ED) h += '<button type="button" class="btn" data-act="save">Save draft</button><button type="button" class="btn" data-act="submit">Submit to Management</button>';
    if (A && A.status_no === 2 && B.step) h += '<button type="button" class="btn" data-act="step">Approve</button><button type="button" class="btn" data-act="back">Send back</button>';
    if (A && A.status_no === 2 && B.maker_wait) h += '<span class="muted">You made this amendment, so another person must approve it.</span>';
    if (A && A.status_no === 3) h += '<a class="btn" href="/merch/budget-amendment?budget=' + G.id + '">New amendment</a>';
    return '<div class="bar">' + h + '</div>' + (A && A.mgmt_note ? '<p class="small">Management note: ' + esc(A.mgmt_note) + '</p>' : '') + '<p class="muted small">The approved budget stays in force until Management approves the amendment. Every version is kept.</p>';
  }
  function history() {
    return '<div class="card"><div class="card-h">Amendment history</div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>No</th><th>Date</th><th>Why</th><th class="num">Total before</th><th class="num">Total after</th><th class="num">Margin</th><th>Status</th><th>Made by</th><th>Approved by</th><th>Note</th></tr></thead><tbody>' +
      (V.history.length ? V.history.map(function (r) { return '<tr><td><a href="/merch/budget-amendment/' + r.id + '">' + r.amendment_no + '</a></td><td>' + esc(r.amend_date) + '</td><td>' + esc(r.reason) + '</td><td class="num">' + f2(r.old_total) + '</td><td class="num">' + f2(r.new_total) + '</td><td class="num">' + esc(r.old_margin_pct || '—') + '% → ' + esc(r.new_margin_pct || '—') + '%</td><td>' + esc(r.approval_status) + '</td><td>' + esc(r.ent_user || '') + '</td><td>' + esc(r.approve_by || '—') + '</td><td>' + esc(r.mgmt_note || '') + '</td></tr>'; }).join('') : '<tr><td colspan="10" class="muted">This budget has never been amended.</td></tr>') + '</tbody></table></div></div>' +
      (A && A.history.length ? '<div class="card-b">' + A.history.map(function (h) { return '<div class="kv"><span>' + esc(h.user_id) + ' · ' + esc(h.action) + '</span><span class="muted">' + esc(String(h.at || '').slice(0, 16)) + '</span></div>'; }).join('') + '</div>' : '') + '</div>';
  }
  function render() {
    if (!G) { root.innerHTML = (B.data && B.data.error ? '<div class="flash warn">' + esc(B.data.error) + '</div>' : '') + '<div class="card">' + bar() + '</div>' + recent(); return; }
    root.innerHTML = '<div class="card">' + bar() + '<div class="card-b g5">' + ro('Job No', G.our_ref) + ro('Buyer', G.buyer_name) + ro('Style', G.style) + ro('GMT Qty', n(G.gmt_qty).toLocaleString('en-US')) + ro('FOB', f3(G.order_rate)) +
      '<div style="grid-column:span 5"><label for="ba-why">Why is it changing? <b>*</b></label><input id="ba-why" value="' + esc(reason) + '"' + (ED ? '' : ' readonly') + '></div></div></div>' + (hist ? history() : '') +
      '<div class="two">' + table() + '<div class="card"><div class="card-h">Effect on the order</div><div class="card-b"><div id="ba-eff">' + effect() + '</div>' + acts() + '</div></div></div>';
  }
  root.addEventListener('input', function (e) {
    var t = e.target, i = t.getAttribute('data-l'); if (t.id === 'ba-why') { reason = t.value; dirty = true; return; } if (i == null) return;
    var l = L[i]; l[t.getAttribute('data-k')] = t.value; dirty = true;
    var v = val(l), c = chg(l), q = root.querySelector('[data-q="' + i + '"]'), a = root.querySelector('[data-v="' + i + '"]'), d = root.querySelector('[data-c="' + i + '"]');
    q.textContent = f2(l.actual_qty); a.textContent = f2(v); a.className = 'num' + (has(l.booked) && v < n(l.booked) - 0.005 && c < 0 ? ' bad' : ''); d.textContent = sign(c); d.className = 'num' + cls(c); document.getElementById('ba-eff').innerHTML = effect();
  });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'ba-job') open(); });
  function open() { var j = document.getElementById('ba-job').value.trim(); if (j) location.href = '/merch/budget-amendment?job=' + encodeURIComponent(j); else toast('Write the Job No.', 'warn'); }
  function save(then) {
    post('/merch/budget-amendment/api/save', { id: A ? A.id : null, order_budget_id: G.id, reason: reason, lines: L.map(function (l) { return { order_budget_dtl_id: l.order_budget_dtl_id, costhead_no: l.costhead_no, item_name: l.item_name, eff_qty: l.eff_qty, unit_consum: l.unit_consum, wastage_pct: l.wastage_pct, uom: l.uom, rate: l.rate }; }) }, then);
  }
  function go(id) { return function (j) { toast(j.msg, 'ok'); setTimeout(function () { location.href = '/merch/budget-amendment/' + id; }, 500); }; }
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a) return; var act = a.getAttribute('data-act'), v;
    if (act === 'open') open();
    if (act === 'hist') { hist = !hist; render(); }
    if (act === 'add') { L.push({ order_budget_dtl_id: null, costhead_no: '', item_name: '', unit_consum: '', wastage_pct: '', uom: '', rate: '', old_rate: null, old_value: null, booked: null }); render(); }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); dirty = true; render(); }
    if (act === 'save') save(function (j) { go(j.id)(j); });
    if (act === 'submit') save(function (j) { A = A || { id: j.id }; window.history.replaceState(null, '', '/merch/budget-amendment/' + j.id); post('/merch/budget-amendment/' + j.id + '/advance', { seen_status: 1 }, go(j.id)); });
    if (act === 'step') post('/merch/budget-amendment/' + A.id + '/advance', { seen_status: 2 }, go(A.id));
    if (act === 'back') { v = window.prompt('Why does it go back?'); if (v && v.trim()) post('/merch/budget-amendment/' + A.id + '/send-back', { seen_status: 2, note: v.trim() }, go(A.id)); }
  });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  render();
})();
