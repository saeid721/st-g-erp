/* Export LC / Sales Contract entry: header, export file, Job No lines (LC breakup), ladder Draft -> Submitted -> Approved,
   amendment of an approved LC. Rules are checked on the server (erp/commercial.py); this page only shows and sends. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('cm-boot').textContent || '{}');
  var root = document.getElementById('cm-root'), D = B.doc, NEW = !D, busy = false, AMEND = false;
  var qs = new URLSearchParams(location.search);
  var ED = B.can_edit && (NEW || D.status_no === 1);
  var co0 = +(qs.get('company') || 3);
  var H = NEW ? { company_no: co0, lc_no: '', lc_date: B.today, doctype_no: '5', buyer_no: '', pid: (B.own_banks[0] || {}).no || '', cur_no: '2',
    lc_value: '', tolerance_pct: trim((B.defaults[co0] || {}).tolerance_pct), paymentterm_no: '', paymode_no: '1', latest_shipment_date: '', expiry_date: '',
    customers_bank: '', customers_nago_bank: '', remarks: '', lc_file_id: qs.get('file') || '', new_file: !qs.get('file'), new_file_no: '' } : pick(D);
  var L = NEW ? [] : D.lines.map(function (l) { return { merch_order_id: l.merch_order_id, our_ref: l.our_ref, style: l.style, gmt_item: l.gmt_item,
    job_order_qty: l.job_order_qty, order_qty: trim(l.order_qty), unit_price: trim(l.unit_price), min_del_date: l.min_del_date || '' }; });
  var BUY = {}; B.buyers.forEach(function (b) { BUY[b.no] = b.name; });
  function pick(d) { var o = {}; ['company_no', 'lc_no', 'lc_date', 'doctype_no', 'buyer_no', 'pid', 'cur_no', 'lc_value', 'tolerance_pct', 'paymentterm_no', 'paymode_no',
    'latest_shipment_date', 'expiry_date', 'customers_bank', 'customers_nago_bank', 'remarks', 'lc_file_id'].forEach(function (k) { o[k] = d[k] == null ? '' : (/value|pct/.test(k) ? trim(d[k]) : d[k]); }); o.id = d.id; return o; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function money(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function qty(v) { return n(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function opts(list, val, blank) { return (blank ? '<option value="">' + blank + '</option>' : '') + list.map(function (x) { return '<option value="' + esc(x.no) + '"' + (String(x.no) === String(val) ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join(''); }
  function can(k) { return ED || (AMEND && ['lc_value', 'tolerance_pct', 'latest_shipment_date', 'expiry_date', 'paymentterm_no', 'paymode_no', 'customers_nago_bank', 'remarks'].indexOf(k) >= 0) ||
    (AMEND && D.legacy_ref && !D[k] && ['doctype_no', 'buyer_no', 'pid', 'cur_no'].indexOf(k) >= 0); }
  function fld(label, k, html, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span>' + html + '</label>'; }
  function inp(k, type, extra) { return '<input data-h="' + k + '" type="' + (type || 'text') + '" value="' + esc(H[k]) + '"' + (can(k) ? '' : ' disabled') + (extra || '') + '>'; }
  function sel(k, list, blank) { return '<select data-h="' + k + '"' + (can(k) ? '' : ' disabled') + '>' + opts(list, H[k], blank) + '</select>'; }
  function tot() { var q = 0, f = 0; L.forEach(function (l) { q += n(l.order_qty); f += n(l.order_qty) * n(l.unit_price); }); return { q: q, f: f }; }
  function lineRow(l, i) {
    var edit = ED || AMEND, fob = n(l.order_qty) * n(l.unit_price);
    var other = l.on_lc != null ? '<div class="small muted">other LCs ' + qty(l.on_lc) + '</div>' : '';
    return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(l.our_ref) + '</b><div class="small muted">' + esc(l.style || '') + (l.gmt_item ? ' · ' + esc(l.gmt_item) : '') + '</div></td>' +
      '<td class="num">' + (l.job_order_qty != null && l.job_order_qty !== '' ? qty(l.job_order_qty) : '<span class="muted small">—</span>') + other + '</td>' +
      '<td class="num">' + (edit ? '<input class="num" data-i="' + i + '" data-k="order_qty" value="' + esc(l.order_qty) + '" inputmode="decimal" aria-label="LC qty ' + esc(l.our_ref) + '">' : qty(l.order_qty)) + '</td>' +
      '<td class="num">' + (edit ? '<input class="num" data-i="' + i + '" data-k="unit_price" value="' + esc(l.unit_price) + '" inputmode="decimal" aria-label="Unit price ' + esc(l.our_ref) + '">' : esc(trim(l.unit_price))) + '</td>' +
      '<td class="num" data-fob="' + i + '">' + money(fob) + '</td>' +
      '<td>' + (edit ? '<input type="date" data-i="' + i + '" data-k="min_del_date" value="' + esc(l.min_del_date) + '" aria-label="Delivery ' + esc(l.our_ref) + '">' : esc(l.min_del_date || '')) + '</td>' +
      '<td>' + (edit ? '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove ' + esc(l.our_ref) + '">✕</button>' : '') + '</td></tr>';
  }
  function diffHtml() {
    var t = tot(), v = n(H.lc_value), tol = n(H.tolerance_pct), d = t.f - v, ok = Math.abs(d) <= v * tol / 100;
    return '<div class="cm-k"><div><span>Lines qty</span><b>' + qty(t.q) + '</b></div><div><span>Lines FOB</span><b>' + money(t.f) + '</b></div>' +
      '<div><span>LC value</span><b>' + money(v) + '</b></div><div class="' + (L.length ? (ok ? 'ok' : 'bad') : '') + '"><span>Difference (tolerance ' + trim(tol) + '%)</span><b>' + money(d) + '</b></div></div>';
  }
  function fileBox() {
    var co = H.company_no, files = (B.defaults[co] || {}).files || [];
    if (!NEW && !(ED && H.new_file !== undefined)) {
      var f = D.file;
      if (!f) return '';
      return '<div class="card"><div class="card-h"><h3>Export file <a href="/commercial/files/' + f.id + '">' + esc(f.lc_file_no) + '</a></h3><span class="pill ' + (f.file_status === 'Open' ? 'st3' : 'st0') + '">' + esc(f.file_status) + '</span></div>' +
        '<div class="card-b cm-k"><div><span>Approved LC value</span><b>' + money(f.file_value) + '</b></div><div><span>BTB limit (' + trim(f.btb_limit_pct) + '%)</span><b>' + money(f.btb_limit) + '</b></div>' +
        '<div><span>BBLC opened (' + f.bblc_count + ')</span><b>' + money(f.bblc_opened) + '</b></div><div class="' + (n(f.available) < 0 ? 'bad' : '') + '"><span>Available for BBLC</span><b>' + money(f.available) + '</b></div></div></div>';
    }
    return '<div class="cm-file"><label class="chk"><input type="checkbox" data-h="new_file"' + (H.new_file ? ' checked' : '') + '> Open a new file</label>' +
      (H.new_file ? '<span class="small muted">Next number: <b id="cm-nextno">…</b></span><input data-h="new_file_no" value="' + esc(H.new_file_no) + '" placeholder="or type the bank\'s file no" style="max-width:200px">' :
        '<select data-h="lc_file_id" aria-label="Export file"><option value="">— choose the file —</option>' + files.map(function (f) { return '<option value="' + f.id + '"' + (String(f.id) === String(H.lc_file_id) ? ' selected' : '') + '>' + esc(f.lc_file_no) + ' · ' + esc(f.buyer_name || '') + '</option>'; }).join('') + '</select>') + '</div>';
  }
  function render() {
    var acts = '';
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">Save draft</button>';
    if (!NEW && B.step && !AMEND) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (!NEW && B.can_edit && D.status_no === 3 && !AMEND && ['commercial', 'management', 'admin'].indexOf(B.role) >= 0) acts += '<button type="button" class="btn" data-act="amend">Amendment</button>';
    if (AMEND) acts += '<button type="button" class="btn btn-primary" data-act="amend-save">Save amendment</button><button type="button" class="btn" data-act="amend-off">Close without saving</button>';
    if (!NEW && (D.status_no === 1 || D.status_no === 2) && ['commercial', 'management', 'admin'].indexOf(B.role) >= 0) acts += '<button type="button" class="btn danger" data-act="cancel">Cancel LC</button>';
    acts += '<a class="btn" href="/commercial/lc">Register</a>';
    var steps = !NEW ? '<div class="cm-steps">' + [['Draft', D.ent_user], ['Submitted', D.submit_by], ['Approved', D.approve_by]].map(function (s, i) {
      return '<span class="' + (D.status_no > i + 1 || (D.status_no === 3 && i === 2) ? 'done' : D.status_no === i + 1 ? 'now' : '') + '">' + s[0] + (s[1] ? ' · ' + esc(s[1]) : '') + '</span>'; }).join('') + '</div>' : '';
    var title = NEW ? 'New export LC / sales contract' : esc(D.lc_no) + ' <span class="pill st' + D.status_no + '">' + esc(D.approval_status) + '</span>' + (D.legacy_ref ? ' <span class="pill st0">old system</span>' : '') +
      (D.last_amendmend_no ? ' <span class="pill">amendment ' + D.last_amendmend_no + '</span>' : '');
    var sub = NEW ? '<div class="muted small">Buyer\'s LC or sales contract. Put every Job No it covers; the file\'s BTB limit grows when it is approved.</div>' :
      '<div class="muted small">' + esc(D.doc_no) + ' · ' + esc(B.companies[D.company_no] || '') + ' · file ' + esc(D.lc_file_no || '') + '</div>' + steps;
    root.innerHTML = '<div class="card"><div class="card-b cm-top"><div><div class="cm-id">' + title + '</div>' + sub + '</div><div class="cm-acts">' + acts + '</div></div>' +
      (!NEW && D.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled ' + esc(D.cancel_date || '') + ' by ' + esc(D.cancel_by || '') + ': ' + esc(D.cancel_note || '') + '</div></div>' : '') +
      (AMEND ? '<div class="card-b cm-amend"><b>Amendment ' + ((D.last_amendmend_no || 0) + 1) + '</b>' + fld('Amendment date *', '', '<input id="am-date" type="date" value="' + B.today + '">') +
        fld('Bank reference / reason *', '', '<input id="am-why" placeholder="e.g. Amendment 02 dated … extends expiry">', 'span2') + '<span class="small muted">Only the fields and lines that change are kept in the amendment history.</span></div>' : '') +
      '<div class="card-b cm-f">' +
      (NEW ? fld('Company *', '', '<select data-h="company_no">' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (String(H.company_no) === k ? ' selected' : '') + '>' + B.companies[k] + '</option>'; }).join('') + '</select>') : '') +
      fld('LC / SC no *', 'lc_no', inp('lc_no')) + fld('LC date *', 'lc_date', inp('lc_date', 'date')) + fld('Type *', 'doctype_no', sel('doctype_no', B.doc_types, '—')) +
      fld('Buyer (LC opener) *', 'buyer_no', '<input data-h="buyer_txt" list="cm-buyers" value="' + esc(BUY[H.buyer_no] || '') + '"' + (can('buyer_no') ? '' : ' disabled') + ' placeholder="type to search">', 'span2') +
      fld('Our lien bank *', 'pid', sel('pid', B.own_banks, '—'), 'span2') + fld('Currency *', 'cur_no', sel('cur_no', B.currencies)) +
      fld('LC value *', 'lc_value', inp('lc_value', 'text', ' inputmode="decimal"')) + fld('Tolerance ±%', 'tolerance_pct', inp('tolerance_pct', 'text', ' inputmode="decimal"')) +
      fld('Pay term', 'paymentterm_no', sel('paymentterm_no', B.pay_terms, '—')) + fld('Incoterm', 'paymode_no', sel('paymode_no', B.pay_modes, '—')) +
      fld('Last shipment', 'latest_shipment_date', inp('latest_shipment_date', 'date')) + fld('Expiry', 'expiry_date', inp('expiry_date', 'date')) +
      fld("Buyer's bank (opening)", 'customers_bank', '<input data-h="customers_bank" list="cm-bb" value="' + esc(H.customers_bank) + '"' + (can('customers_bank') ? '' : ' disabled') + '>', 'span2') +
      fld('Negotiating bank', 'customers_nago_bank', '<input data-h="customers_nago_bank" list="cm-nb" value="' + esc(H.customers_nago_bank) + '"' + (can('customers_nago_bank') ? '' : ' disabled') + '>', 'span2') +
      fld('Remarks', 'remarks', inp('remarks'), 'span3') +
      (NEW || ED ? '<div class="span5"><div class="small" style="color:#475569;margin-bottom:3px">Export file *</div>' + fileBox() + '</div>' : '') + '</div></div>' +
      (!NEW && !ED ? fileBox() : '') +
      '<div class="card"><div class="card-h"><h3>Job Nos on this LC</h3>' + (ED || AMEND ? '<div class="cm-find"><input id="cm-q" placeholder="Job No or style — buyer\'s orders first" aria-label="Find Job No"><div id="cm-res" class="cm-res"></div></div>' : '') + '</div>' +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid cm-grid"><thead><tr><th>SL</th><th>Job No · style</th><th class="num">Order qty</th><th class="num">LC qty</th><th class="num">Unit price</th><th class="num">FOB</th><th>Delivery</th><th></th></tr></thead><tbody>' +
      (L.length ? L.map(lineRow).join('') : '<tr><td colspan="8" class="muted">No Job No yet. Find the buyer\'s orders above.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card-b" id="cm-diff">' + diffHtml() + '</div></div>' +
      (!NEW && D.amendments.length ? '<div class="card"><div class="card-h"><h3>Amendment history</h3></div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>No</th><th>Date</th><th>Field</th><th>Was</th><th>Now</th><th class="num">Value change</th><th>Reference</th><th>By</th></tr></thead><tbody>' +
        D.amendments.map(function (a) { return '<tr><td>' + a.amend_no + '</td><td>' + esc(a.amend_date) + '</td><td>' + esc(a.field) + '</td><td class="small">' + esc(trim(a.old_value)) + '</td><td class="small">' + esc(trim(a.new_value)) + '</td><td class="num">' + (a.value_change ? money(a.value_change) : '') + '</td><td class="small">' + esc(a.remarks) + '</td><td class="small">' + esc(a.ent_user) + '</td></tr>'; }).join('') +
        '</tbody></table></div></div></div>' : '') +
      (!NEW && D.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b small">' + D.history.map(function (h) { return '<div>' + esc(h.at) + ' · ' + esc(h.user_id) + ' · ' + esc(h.action) + (h.field && h.field !== 'status_no' ? ' (' + esc((h.field || '').replace('our_ref', 'job_no')) + ': ' + esc(h.old_value || '—') + ' → ' + esc(h.new_value || '—') + ')' : '') + '</div>'; }).join('') + '</div></div>' : '') +
      '<datalist id="cm-buyers">' + B.buyers.map(function (b) { return '<option value="' + esc(b.name) + '">'; }).join('') + '</datalist>' +
      '<datalist id="cm-bb">' + B.buyer_banks.map(function (b) { return '<option value="' + esc(b.name) + '">'; }).join('') + '</datalist>' +
      '<datalist id="cm-nb">' + B.nego_banks.map(function (b) { return '<option value="' + esc(b.name) + '">'; }).join('') + '</datalist>';
    if (H.new_file && (NEW || ED)) nextNo();
  }
  function nextNo() {
    fetch('/commercial/api/file-no?company=' + H.company_no + '&pid=' + encodeURIComponent(H.pid || ''), { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { var e = document.getElementById('cm-nextno'); if (e) e.textContent = j.next; });
  }
  function redraw() { var d = document.getElementById('cm-diff'); if (d) d.innerHTML = diffHtml(); }
  function post(u, b) { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  var timer;
  function search(q) {
    var res = document.getElementById('cm-res'); if (!res) return;
    if (!q || q.length < 2) { res.innerHTML = ''; return; }
    var co = NEW ? H.company_no : D.company_no;
    fetch('/commercial/api/orders?company=' + co + '&q=' + encodeURIComponent(q) + '&buyer=' + encodeURIComponent(H.buyer_no || '') + '&lc=' + (NEW ? 0 : D.id), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j.rows.length && H.buyer_no) {               // nothing for this buyer: look at all buyers
          return fetch('/commercial/api/orders?company=' + co + '&q=' + encodeURIComponent(q) + '&lc=' + (NEW ? 0 : D.id), { credentials: 'same-origin' }).then(function (r) { return r.json(); });
        }
        return j;
      }).then(function (j) {
        res.innerHTML = j.rows.length ? j.rows.map(function (o, i) { return '<button type="button" data-pick="' + i + '"><b>' + esc(o.our_ref) + '</b> ' + esc(o.style_no || o.style_name || '') +
          ' <span class="muted">· ' + esc(o.buyer_name || '') + ' · qty ' + (o.order_qty ? qty(o.order_qty) : '—') + (n(o.on_lc) ? ' · on LCs ' + qty(o.on_lc) : '') + '</span></button>'; }).join('') : '<div class="muted small" style="padding:6px">No Job No found.</div>';
        res._rows = j.rows;
      });
  }
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i');
    if (t.id === 'cm-q') { clearTimeout(timer); timer = setTimeout(function () { search(t.value.trim()); }, 250); return; }
    if (h === 'buyer_txt') { var no = ''; Object.keys(BUY).some(function (k) { if (BUY[k] === t.value) { no = k; return true; } return false; }); H.buyer_no = no; return; }
    if (h) { H[h] = t.type === 'checkbox' ? t.checked : t.value; if (h === 'lc_value' || h === 'tolerance_pct') redraw(); return; }
    if (i == null) return;
    var k = t.getAttribute('data-k'); L[+i][k] = t.value;
    if (k === 'order_qty' || k === 'unit_price') { var c = root.querySelector('[data-fob="' + i + '"]'); if (c) c.textContent = money(n(L[+i].order_qty) * n(L[+i].unit_price)); redraw(); }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h');
    if (!h) return;
    H[h] = t.type === 'checkbox' ? t.checked : t.value;
    if (h === 'company_no') { H.lc_file_id = ''; H.tolerance_pct = trim((B.defaults[H.company_no] || {}).tolerance_pct); render(); }
    if (h === 'new_file') render();
    if (h === 'pid' && H.new_file) nextNo();
  });
  root.addEventListener('click', function (e) {
    var p = e.target.closest('[data-pick]');
    if (p) {
      var o = document.getElementById('cm-res')._rows[+p.getAttribute('data-pick')];
      if (L.some(function (l) { return String(l.merch_order_id) === String(o.id); })) { toast('Job No ' + o.our_ref + ' is already on this LC.', 'error'); return; }
      if (!H.buyer_no && o.buyer_no && BUY[o.buyer_no]) H.buyer_no = o.buyer_no;
      var left = o.order_qty ? Math.max(n(o.order_qty) - n(o.on_lc), 0) : '';
      L.push({ merch_order_id: o.id, our_ref: o.our_ref, style: o.style_no || o.style_name, gmt_item: o.gmt_item, job_order_qty: o.order_qty, on_lc: o.on_lc,
        order_qty: left === '' ? '' : String(left), unit_price: o.fob ? trim(o.fob) : '', min_del_date: o.ship_end || '' });
      render(); return;
    }
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); render(); return; }
    if (act === 'amend') { AMEND = true; render(); return; }
    if (act === 'amend-off') { location.reload(); return; }
    var go = function (u, b, after) {
      busy = true;
      post(u, b).then(function (j) {
        busy = false;
        if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
        (j.warn || []).forEach(function (w) { toast(w, 'warn', 'Check'); });
        toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, (j.warn || []).length ? 2200 : 700);
      }).catch(function () { busy = false; toast('No connection to the server.', 'error'); });
    };
    if (act === 'save') go('/commercial/api/lc/save', Object.assign({}, H, { lines: L }), function (j) { location.href = '/commercial/lc/' + j.id; });
    if (act === 'advance') { var q = window.ShConfirm ? window.ShConfirm(B.step.label + ' this LC?', { title: B.step.label, yes: B.step.label }) : Promise.resolve(confirm(B.step.label + '?')); q.then(function (ok) { if (ok) go('/commercial/lc/' + D.id + '/advance', { seen_status: D.status_no }); }); }
    if (act === 'cancel') { var note = prompt('Why is this LC cancelled?'); if (note) go('/commercial/lc/' + D.id + '/cancel', { note: note }); }
    if (act === 'amend-save') go('/commercial/lc/' + D.id + '/amend', Object.assign({}, H, { lines: L, amend_date: document.getElementById('am-date').value, amend_remarks: document.getElementById('am-why').value }));
  });
  var st = document.createElement('style');
  st.textContent = '.cm-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.cm-id{font-size:18px;font-weight:700}.cm-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.cm-f{display:grid;grid-template-columns:repeat(5,1fr);gap:10px 12px;align-items:end}.cm-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.cm-f .span2{grid-column:span 2}.cm-f .span3{grid-column:span 3}.cm-f .span5{grid-column:1/-1}' +
    '.cm-f input,.cm-f select{width:100%}.cm-f input[type=checkbox]{width:auto;height:auto}.chk{white-space:nowrap}.cm-file{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.cm-file select{max-width:420px}.chk{display:flex!important;flex-direction:row!important;gap:6px;align-items:center;font-size:13px!important}' +
    '.cm-amend{display:flex;gap:12px;align-items:end;flex-wrap:wrap;background:#fffbeb}.cm-amend label{display:flex;flex-direction:column;font-size:12px;gap:3px}.cm-amend .span2 input{min-width:340px}' +
    '.cm-k{display:flex;gap:10px;flex-wrap:wrap}.cm-k>div{background:#eef2ff;border-radius:8px;padding:8px 14px;min-width:140px}.cm-k span{display:block;font-size:12px;color:#64748b}.cm-k b{font-size:18px}.cm-k .ok{background:#dcfce7}.cm-k .bad{background:#fee2e2}' +
    '.cm-grid input{width:100%;min-width:90px;padding:4px 6px;font-size:13px}.cm-grid input.num{max-width:110px;text-align:right}' +
    '.cm-find{position:relative;margin-left:auto}.cm-find input{min-width:320px}.cm-res{position:absolute;right:0;top:100%;z-index:20;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,.12);max-height:320px;overflow:auto;min-width:460px}' +
    '.cm-res:empty{display:none}.cm-res button{display:block;width:100%;text-align:left;padding:7px 10px;border:0;background:none;font-size:13px;cursor:pointer}.cm-res button:hover,.cm-res button:focus{background:#eef2ff}' +
    '.cm-steps{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.cm-steps span{font-size:12px;padding:3px 10px;border-radius:12px;background:#f1f5f9;color:#64748b}.cm-steps .done{background:#dcfce7;color:#166534}.cm-steps .now{background:#eef2ff;color:#3730a3;font-weight:600}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3{background:#dcfce7;color:#166534}.pill.st0{background:#f1f5f9;color:#64748b}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.cm-f{grid-template-columns:1fr 1fr}.cm-find input{min-width:200px}.cm-res{min-width:280px}}';
  document.head.appendChild(st);
  render();
})();
