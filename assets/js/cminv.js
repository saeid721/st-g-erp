/* Export commercial invoice: LC, Job No lines (shipped qty x price), discounts, EXP / B/L, documents; ladder Draft -> Submitted -> Approved.
   Rules are on the server (erp/expdoc.py). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('ci-boot').textContent || '{}');
  var root = document.getElementById('ci-root'), D = B.doc, NEW = !D, busy = false;
  var ED = B.can_edit && (NEW || D.status_no === 1);
  var SHIP = !NEW && D.status_no === 3 && !D.legacy_ref && !B.with_bank && ['commercial', 'management', 'admin'].indexOf(B.role) >= 0;
  var DOCS = B.can_edit && !NEW && D.status_no >= 1 && D.status_no <= 3 && !B.with_bank;
  var KS = ['lc_master_id', 'invoice_date', 'del_mode_no', 'load_port', 'dest_port', 'hs_code', 'exp_no', 'exp_date', 'bl_no', 'bl_date', 'variance_reason', 'remarks'];
  var H = { company_no: 3 }; KS.forEach(function (k) { H[k] = NEW ? '' : (D[k] || ''); });
  if (NEW) { H.invoice_date = B.today; H.load_port = 'CHITTAGONG'; H.del_mode_no = '2'; } else H.company_no = D.company_no;
  var LC = NEW ? null : { id: D.lc_master_id, lc_no: D.lc_no, buyer_name: D.buyer_name, currency: D.currency, lc_file_no: D.lc_file_no };
  var LL = NEW ? [] : D.lc_lines.map(function (b) { var l = D.lines.filter(function (x) { return x.lc_breakup_id === b.lc_breakup_id; })[0];
    return Object.assign({}, b, { ship_qty: l ? trim(l.ship_qty) : '', unit_price: l ? trim(l.unit_price) : trim(b.lc_price) }); });
  var DI = NEW ? [] : D.discounts.map(function (x) { return { invoicediscounthead_no: x.invoicediscounthead_no, amount: trim(x.amount) }; });
  var DC = {}; (NEW ? [] : D.docs).forEach(function (x) { DC[x.doc_type] = { doc_no: x.doc_no, doc_date: x.doc_date }; });
  /* invoices made from 18-Dec-2026: qty from the Store's shipment challans (erp/invship.py) */
  var RULE = NEW || !!D.ship_rule, SH = NEW ? [] : (D.ships || []), ERPJ = NEW ? [] : (D.erp_jobs || []), SR = {};
  (NEW ? [] : D.lines).forEach(function (x) { if (x.short_reason) SR[x.our_ref] = x.short_reason; });
  function store(job) { var s = 0; SH.forEach(function (c) { c.lists.forEach(function (x) { if (x.job === job) s += n(x.qty); }); }); return s; }
  function first(job) { for (var i = 0; i < LL.length; i++) if (LL[i].our_ref === job) return i; return -1; }
  function viaErp(job) { return ERPJ.indexOf(job) >= 0 || store(job) > 0; }
  function shTot() { var t = { c: 0, q: 0, g: 0, w: 0, v: 0 }; SH.forEach(function (c) { t.c += n(c.cartons); t.q += n(c.qty); t.g += n(c.gross_wt); t.w += n(c.net_wt); t.v += n(c.cbm); }); return t; }
  function applyStore() { LL.forEach(function (l, i) { if (!viaErp(l.our_ref)) return; var s = store(l.our_ref); l.ship_qty = first(l.our_ref) === i && s ? String(s) : ''; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function money(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function qty(v) { return n(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function fld(label, html, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span>' + html + '</label>'; }
  function can(k) { return ED || (SHIP && ['exp_no', 'exp_date', 'bl_no', 'bl_date'].indexOf(k) >= 0); }
  function inp(k, type, extra) { return '<input data-h="' + k + '" type="' + (type || 'text') + '" value="' + esc(H[k]) + '"' + (can(k) ? '' : ' disabled') + (extra || '') + '>'; }
  function tot() { var q = 0, g = 0, d = 0; LL.forEach(function (l) { q += n(l.ship_qty); g += n(l.ship_qty) * n(l.unit_price); }); DI.forEach(function (x) { d += n(x.amount); }); return { q: q, g: g, d: d, n: g - d }; }
  function totHtml() { var t = tot(); return '<div class="cm-k"><div><span>Shipped qty</span><b>' + qty(t.q) + '</b></div><div><span>Invoice value</span><b>' + money(t.g) + '</b></div><div><span>Discount / penalty</span><b>' + money(t.d) + '</b></div><div class="ok"><span>Net invoice value' + (LC && LC.currency ? ' (' + esc(LC.currency) + ')' : '') + '</span><b>' + money(t.n) + '</b></div></div>'; }
  function lineRow(l, i) {
    var left = n(l.lc_qty) - n(l.shipped), off = l.lc_price && n(l.unit_price) && Math.abs(n(l.unit_price) - n(l.lc_price)) > 0.00001;
    var erp = RULE && viaErp(l.our_ref), s = RULE ? store(l.our_ref) : 0, one = first(l.our_ref) === i, lock = erp && (!one || !s);
    var tag = !RULE ? '' : erp ? (s ? '' : '<div class="small ci-warn">shipped through the ERP: add its shipment challan</div>') + (one ? '' : '<div class="small muted">same Job No as above</div>') : '<div class="small muted">not shipped through the ERP</div>';
    return '<tr><td><b>' + esc(l.our_ref) + '</b><div class="small muted">' + esc(l.style || '') + '</div>' + tag + '</td><td class="num">' + qty(l.lc_qty) + '</td><td class="num">' + qty(l.shipped) + '</td><td class="num">' + qty(left) + '</td>' +
      (RULE ? '<td class="num ci-st">' + (erp && one ? '<b>' + qty(s) + '</b>' : erp ? '' : '—') + '</td>' : '') +
      '<td class="num">' + esc(trim(l.lc_price)) + '</td>' +
      '<td class="num">' + (ED && !lock ? '<input class="num" data-i="' + i + '" data-k="ship_qty" value="' + esc(l.ship_qty) + '" inputmode="decimal" aria-label="Ship qty ' + esc(l.our_ref) + '">' : qty(l.ship_qty)) +
      (RULE && erp && one && s ? (ED ? '<input class="ci-why" data-r="' + esc(l.our_ref) + '" value="' + esc(SR[l.our_ref] || '') + '" placeholder="short-shipment reason (if less)" aria-label="Short-shipment reason ' + esc(l.our_ref) + '">' : (SR[l.our_ref] ? '<div class="small muted">short: ' + esc(SR[l.our_ref]) + '</div>' : '')) : '') + '</td>' +
      '<td class="num">' + (ED ? '<input class="num' + (off ? ' off' : '') + '" data-i="' + i + '" data-k="unit_price" value="' + esc(l.unit_price) + '" inputmode="decimal" aria-label="Price ' + esc(l.our_ref) + '">' : esc(trim(l.unit_price))) + '</td>' +
      '<td class="num" data-amt="' + i + '">' + money(n(l.ship_qty) * n(l.unit_price)) + '</td></tr>';
  }
  function shipBox() {
    if (!RULE || (D && D.legacy_ref)) return '';
    var t = shTot();
    return '<div class="card ci-ship"><div class="card-h"><h3>Shipments in this invoice</h3><span class="small muted">Shipment challans that went out (Goods out); qty, cartons, weight and CBM come from them</span></div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Challan No</th><th>Goods out</th><th>Gate pass</th><th>Packing lists</th><th>Job No</th><th class="num">Cartons</th><th class="num">Qty (pcs)</th><th class="num">G.W. kg</th><th class="num">CBM</th><th></th></tr></thead><tbody>' +
      (SH.length ? SH.map(function (c, k) { return '<tr><td><a href="/store/shipment-challan?id=' + c.id + '"><b>' + esc(c.no) + '</b></a></td><td>' + esc(c.date) + '</td><td>' + (c.gatepass ? '<a href="/store/shipment-challan-gatepass/' + c.id + '">' + esc(c.gatepass) + '</a>' : '<span class="muted">—</span>') + '</td>' +
        '<td>' + esc(c.lists.map(function (x) { return x.pl_no; }).join(', ')) + '</td><td>' + esc(c.jobs.join(', ')) + (c.other_jobs && c.other_jobs.length ? '<div class="small muted">also on it, other LC: ' + esc(c.other_jobs.join(', ')) + '</div>' : '') + '</td>' +
        '<td class="num">' + qty(c.cartons) + '</td><td class="num">' + qty(c.qty) + '</td><td class="num">' + money(c.gross_wt) + '</td><td class="num">' + n(c.cbm).toFixed(3) + '</td><td>' + (ED ? '<button type="button" class="btn sm" data-shdel="' + k + '" aria-label="Remove challan ' + esc(c.no) + '">✕</button>' : '') + '</td></tr>'; }).join('') +
        '<tr class="ci-tot"><td colspan="5">Total</td><td class="num">' + qty(t.c) + '</td><td class="num">' + qty(t.q) + '</td><td class="num">' + money(t.g) + '</td><td class="num">' + t.v.toFixed(3) + '</td><td></td></tr>'
        : '<tr><td colspan="10" class="muted">No shipment challan on this invoice.' + (ED ? ' A Job No that went out through the ERP is invoiced from its challan; an old order not shipped through the ERP is typed below as before.' : '') + '</td></tr>') +
      '</tbody></table></div></div>' + (ED ? '<div class="card-b rel"><button type="button" class="btn btn-primary" data-act="addship"' + (LC ? '' : ' disabled') + '>+ Add shipment challan</button> <span class="small muted">' + (LC ? 'only challans that went out, with this LC\'s Job Nos, not on another invoice' : 'pick the LC first') + '</span><div id="ci-shres" class="cm-res"></div></div>' : '') + '</div>';
  }
  function render() {
    var acts = '';
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">Save draft</button>';
    if (!NEW && B.step) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (SHIP) acts += '<button type="button" class="btn btn-primary" data-act="ship">Save EXP / B/L</button>';
    if (DOCS && !ED) acts += '<button type="button" class="btn" data-act="docs">Save documents</button>';
    if (!NEW && !D.legacy_ref && [1, 2, 3].indexOf(D.status_no) >= 0 && !B.with_bank && ['commercial', 'management', 'admin'].indexOf(B.role) >= 0) acts += '<button type="button" class="btn danger" data-act="cancel">Cancel invoice</button>';
    if (!NEW && SH.length) acts += '<a class="btn" href="/commercial/invoice/' + D.id + '/packing-list" target="_blank">Packing List (bank)</a>';
    acts += '<a class="btn" href="/commercial/invoice">Register</a>';
    var steps = !NEW && !D.legacy_ref ? '<div class="cm-steps">' + [['Draft', D.ent_user], ['Submitted', D.submit_by], ['Approved', D.approve_by], ['With the bank', B.with_bank ? D.submission[0].bank_ref_no : ''], ['Realised', D.realisation.length ? D.realisation[0].realisation_date : '']].map(function (s, i) {
      var done = (i < 3 && (D.status_no > i + 1 || (D.status_no === 3 && i === 2))) || (i === 3 && B.with_bank) || (i === 4 && D.realisation.length);
      return '<span class="' + (done ? 'done' : D.status_no === i + 1 ? 'now' : '') + '">' + s[0] + (s[1] ? ' · ' + esc(s[1]) : '') + '</span>'; }).join('') + '</div>' : '';
    var title = NEW ? 'New export invoice' : esc(D.invoice_id) + ' <span class="pill st' + D.status_no + '">' + esc(D.approval_status) + '</span>';
    var sub = NEW ? '<div class="muted small">Pick the approved LC; its Job Nos come with their LC qty and price. Value = shipped qty × price.</div>' :
      '<div class="muted small">' + esc(B.companies[D.company_no] || '') + ' · LC ' + esc(D.lc_no || '') + ' · file ' + esc(D.lc_file_no || '') + ' · ' + esc(D.buyer_name || '') + '</div>' + steps;
    var lcBox = NEW ? fld('Export LC / SC *', '<input id="ci-lcq" placeholder="type LC no, buyer or file" value="' + esc(LC ? LC.lc_no + ' · ' + LC.buyer_name : '') + '" autocomplete="off"><div id="ci-lcres" class="cm-res"></div>', 'span2 rel') :
      fld('Export LC / SC', '<div class="ro"><a href="/commercial/lc/' + D.lc_master_id + '">' + esc(D.lc_no || '') + '</a></div>', 'span2');
    root.innerHTML = '<div class="card"><div class="card-b cm-top"><div><div class="cm-id">' + title + '</div>' + sub + '</div><div class="cm-acts">' + acts + '</div></div>' +
      (!NEW && D.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled ' + esc(D.cancel_date || '') + ' by ' + esc(D.cancel_by || '') + ': ' + esc(D.cancel_note || '') + '</div></div>' : '') +
      (!NEW && D.legacy_ref ? '<div class="card-b small muted">Old-system invoice: number, date, LC, EXP and values come from the old lists (no Job No lines were kept).</div>' : '') +
      '<div class="card-b cm-f">' + (NEW ? fld('Company *', '<select data-h="company_no">' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (String(H.company_no) === k ? ' selected' : '') + '>' + B.companies[k] + '</option>'; }).join('') + '</select>') : '') +
      lcBox + fld('Invoice date *', inp('invoice_date', 'date')) +
      fld('Ship mode', '<select data-h="del_mode_no"' + (ED ? '' : ' disabled') + '><option value="">—</option>' + B.del_modes.map(function (x) { return '<option value="' + esc(x.no) + '"' + (String(x.no) === String(H.del_mode_no) ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>') +
      fld('HS code *', '<select data-h="hs_code"' + (ED ? '' : ' disabled') + '><option value="">—</option>' + B.hs_codes.map(function (x) { return '<option' + (x === H.hs_code ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>') +
      fld('Port of loading', '<input data-h="load_port" list="ci-ports" value="' + esc(H.load_port) + '"' + (ED ? '' : ' disabled') + '>') +
      fld('Destination', '<input data-h="dest_port" list="ci-ports" value="' + esc(H.dest_port) + '"' + (ED ? '' : ' disabled') + '>') +
      (RULE && !(D && D.legacy_ref) ? (function () { var t = shTot(); return fld('Cartons', '<div class="ro">' + (SH.length ? qty(t.c) : '—') + '</div>') + fld('Gross / Net wt (kg)', '<div class="ro">' + (SH.length ? money(t.g) + ' / ' + money(t.w) : '—') + '</div>') + fld('CBM', '<div class="ro">' + (SH.length ? t.v.toFixed(3) : '—') + '</div>'); })() :
        (D && D.cartons != null ? fld('Cartons', '<div class="ro">' + qty(D.cartons) + '</div>') : '')) +
      fld('EXP no', inp('exp_no')) + fld('EXP date', inp('exp_date', 'date')) + fld('B/L / AWB no', inp('bl_no')) + fld('B/L date', inp('bl_date', 'date')) +
      fld('Price variance reason', inp('variance_reason', 'text', ' placeholder="only if a price differs from the LC"'), 'span2') + fld('Remarks', inp('remarks'), 'span2') + '</div></div>' + shipBox() +
      (D && D.legacy_ref ? '<div class="card"><div class="card-b">' + '<div class="cm-k"><div><span>Qty</span><b>' + qty(D.gmt_qty) + '</b></div><div><span>Invoice value</span><b>' + money(D.invoice_val) + '</b></div><div><span>Discount</span><b>' + money(D.discount_val) + '</b></div><div class="ok"><span>Net</span><b>' + money(D.net_inv_val) + '</b></div></div></div></div>' :
      '<div class="card"><div class="card-h"><h3>Job Nos shipped</h3><span class="small muted">LC qty, what other invoices already shipped, and what is left (+ the LC tolerance)</span></div><div class="card-b flush"><div class="tablewrap"><table class="grid ci-grid"><thead><tr><th>Job No · style</th><th class="num">LC qty</th><th class="num">Shipped before</th><th class="num">Left</th>' + (RULE ? '<th class="num">Shipped by Store</th>' : '') + '<th class="num">LC price</th><th class="num">Ship qty</th><th class="num">Unit price</th><th class="num">Value</th></tr></thead><tbody>' +
      (LL.length ? LL.map(lineRow).join('') : '<tr><td colspan="9" class="muted">' + (LC ? 'This LC has no Job No.' : 'Pick the LC first.') + '</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card-b"><div class="small" style="color:#475569;margin-bottom:4px">Discount / penalty</div><table class="grid ci-disc"><tbody>' +
      DI.map(function (x, i) { return '<tr><td>' + (ED ? '<select data-d="' + i + '" data-k="invoicediscounthead_no"><option value="">—</option>' + B.disc_heads.map(function (h) { return '<option value="' + esc(h.no) + '"' + (String(h.no) === String(x.invoicediscounthead_no) ? ' selected' : '') + '>' + esc(h.name) + ' (' + esc(h.type) + ')</option>'; }).join('') + '</select>' :
        esc((B.disc_heads.filter(function (h) { return String(h.no) === String(x.invoicediscounthead_no); })[0] || {}).name || '')) + '</td><td class="num">' + (ED ? '<input class="num" data-d="' + i + '" data-k="amount" value="' + esc(x.amount) + '" inputmode="decimal" aria-label="Discount amount">' : money(x.amount)) + '</td><td>' +
        (ED ? '<button type="button" class="btn sm" data-ddel="' + i + '" aria-label="Remove discount">✕</button>' : '') + '</td></tr>'; }).join('') +
      (ED ? '<tr><td colspan="3"><button type="button" class="btn sm" data-act="adddisc">Add discount / penalty</button></td></tr>' : (DI.length ? '' : '<tr><td class="muted small">None</td></tr>')) + '</tbody></table></div>' +
      '<div class="card-b" id="ci-tot">' + totHtml() + '</div></div>') +
      (!NEW ? '<div class="card"><div class="card-h"><h3>Documents</h3><span class="small muted">Document no and date for each document the buyer asks for; frozen when the invoice goes to the bank.</span></div><div class="card-b ci-docs">' +
        B.export_docs.filter(function (x) { return x.code !== 'CI' && x.code !== 'EXP'; }).map(function (x) { var v = DC[x.code] || {}; var e = DOCS ? '' : ' disabled';
          return '<div class="dc"><b>' + esc(x.name) + '</b><input data-doc="' + esc(x.code) + '" data-k="doc_no" value="' + esc(v.doc_no || '') + '" placeholder="no"' + e + ' aria-label="' + esc(x.name) + ' no"><input type="date" data-doc="' + esc(x.code) + '" data-k="doc_date" value="' + esc(v.doc_date || '') + '"' + e + ' aria-label="' + esc(x.name) + ' date"></div>'; }).join('') + '</div></div>' : '') +
      (!NEW && (D.submission.length || D.realisation.length) ? '<div class="card"><div class="card-h"><h3>Bank</h3></div><div class="card-b small">' +
        D.submission.map(function (s) { return '<div>Submitted ' + esc(s.submit_date) + ' · ' + esc(s.bank_ref_type || '') + ' ' + esc(s.bank_ref_no) + ' · ' + esc(s.approval_status) + '</div>'; }).join('') +
        D.realisation.map(function (r) { return '<div>Realised ' + esc(r.realisation_date) + ' · ' + money(r.realised_value) + (n(r.short_value) ? ' · short ' + money(r.short_value) + ' (' + esc(r.short_reason || '') + ')' : '') + ' · <a href="/commercial/realisation/' + r.id + '">advice</a></div>'; }).join('') + '</div></div>' : '') +
      (!NEW && D.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b small">' + D.history.map(function (h) { return '<div>' + esc(h.at) + ' · ' + esc(h.user_id) + ' · ' + esc(h.action) + (h.field && h.field !== 'status_no' ? ' (' + esc((h.field || '').replace('our_ref', 'job_no')) + ': ' + esc(h.old_value || '—') + ' → ' + esc(h.new_value || '—') + ')' : '') + '</div>'; }).join('') + '</div></div>' : '') +
      '<datalist id="ci-ports">' + B.ports.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist>';
  }
  function redraw() { var t = document.getElementById('ci-tot'); if (t) t.innerHTML = totHtml(); }
  function post(u, b) { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function pickLc(l) {
    LC = l; H.lc_master_id = l.id;
    fetch('/commercial/api/lc-lines?lc=' + l.id, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      LL = j.rows.map(function (b) { return Object.assign({}, b, { ship_qty: '', unit_price: trim(b.lc_price) }); }); ERPJ = j.erp || []; SH = []; render(); });
  }
  function docsBody() { var out = []; root.querySelectorAll('[data-doc][data-k=doc_no]').forEach(function (i) { var c = i.getAttribute('data-doc'); var d = root.querySelector('[data-doc="' + c + '"][data-k=doc_date]');
    if (i.value.trim()) out.push({ doc_type: c, doc_no: i.value.trim(), doc_date: d ? d.value : '' }); }); return out; }
  var timer;
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i'), d = t.getAttribute('data-d');
    if (t.id === 'ci-lcq') { clearTimeout(timer); timer = setTimeout(function () { var res = document.getElementById('ci-lcres');
      fetch('/commercial/api/lcs?company=' + H.company_no + '&q=' + encodeURIComponent(t.value.trim()), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
        res._rows = j.rows; res.innerHTML = j.rows.map(function (l, k) { return '<button type="button" data-lc="' + k + '"><b>' + esc(l.lc_no) + '</b> <span class="muted">· ' + esc(l.buyer_name || '') + ' · ' + esc(l.lc_file_no || '') + ' · ' + money(l.lc_value) + '</span></button>'; }).join('') || '<div class="muted small" style="padding:6px">No approved LC with Job Nos.</div>'; }); }, 250); return; }
    if (h) { H[h] = t.value; return; }
    var r = t.getAttribute('data-r'); if (r != null) { SR[r] = t.value; return; }
    if (i != null) { var k = t.getAttribute('data-k'); LL[+i][k] = t.value; var c = root.querySelector('[data-amt="' + i + '"]'); if (c) c.textContent = money(n(LL[+i].ship_qty) * n(LL[+i].unit_price)); redraw(); return; }
    if (d != null) { DI[+d][t.getAttribute('data-k')] = t.value; redraw(); }
  });
  root.addEventListener('change', function (e) { var t = e.target, h = t.getAttribute('data-h'), d = t.getAttribute('data-d');
    if (h) { H[h] = t.value; if (h === 'company_no') { LC = null; LL = []; SH = []; ERPJ = []; H.lc_master_id = ''; render(); } }
    if (d != null) DI[+d][t.getAttribute('data-k')] = t.value; });
  root.addEventListener('click', function (e) {
    var l = e.target.closest('[data-lc]'); if (l) { pickLc(document.getElementById('ci-lcres')._rows[+l.getAttribute('data-lc')]); return; }
    var dd = e.target.closest('[data-ddel]'); if (dd) { DI.splice(+dd.getAttribute('data-ddel'), 1); render(); return; }
    var sd = e.target.closest('[data-shdel]'); if (sd) { SH.splice(+sd.getAttribute('data-shdel'), 1); applyStore(); render(); return; }
    var sp = e.target.closest('[data-sh]'); if (sp) { var c = document.getElementById('ci-shres')._rows[+sp.getAttribute('data-sh')]; SH.push(c); applyStore();
      fetch('/commercial/api/ship-mode?' + SH.map(function (x) { return 'm=' + encodeURIComponent(x.ship_mode || ''); }).join('&'), { credentials: 'same-origin' }).then(function (r) { return r.json(); })
        .then(function (j) { if (j.mode) H.del_mode_no = j.mode; render(); }).catch(function () { render(); }); return; }
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'adddisc') { DI.push({ invoicediscounthead_no: '', amount: '' }); render(); return; }
    if (act === 'addship') { var res = document.getElementById('ci-shres'); if (!LC) return;
      fetch('/commercial/api/ship-challans?company=' + (NEW ? H.company_no : D.company_no) + '&lc=' + LC.id + '&inv=' + (NEW ? 0 : D.id), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
        var have = SH.map(function (c) { return c.id; }); res._rows = j.rows.filter(function (c) { return have.indexOf(c.id) < 0; });
        res.innerHTML = res._rows.map(function (c, k) { return '<button type="button" data-sh="' + k + '"><b>' + esc(c.no) + '</b> <span class="muted">· ' + esc(c.date) + ' · Job ' + esc(c.jobs.join(', ')) + ' · ' + qty(c.qty) + ' pcs · ' + qty(c.cartons) + ' ctn' + (c.ship_mode ? ' · ' + esc(c.ship_mode) : '') + '</span></button>'; }).join('') ||
          '<div class="muted small" style="padding:8px">No shipment challan is waiting for an invoice for this LC (it must have gone out, carry a Job No of this LC and not be on another invoice).</div>'; }); return; }
    var go = function (u, b, after) { busy = true; post(u, b).then(function (j) { busy = false; if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
      (j.warn || []).forEach(function (w) { toast(w, 'warn', 'Check'); }); toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, (j.warn || []).length ? 2200 : 700); })
      .catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/commercial/api/invoice/save', Object.assign({}, H, { id: NEW ? 0 : D.id, lines: LL.filter(function (x) { return n(x.ship_qty) > 0; }).map(function (x) { return { lc_breakup_id: x.lc_breakup_id, ship_qty: x.ship_qty, unit_price: x.unit_price }; }),
      challans: SH.map(function (c) { return c.id; }), short_reasons: SR,
      discounts: DI, docs: NEW ? undefined : docsBody() }), function (j) { location.href = '/commercial/invoice/' + j.id; });
    if (act === 'advance') { var q = window.ShConfirm ? window.ShConfirm(B.step.label + ' this invoice?', { title: B.step.label, yes: B.step.label }) : Promise.resolve(confirm(B.step.label + '?')); q.then(function (ok) { if (ok) go('/commercial/invoice/' + D.id + '/advance', { seen_status: D.status_no }); }); }
    if (act === 'ship') go('/commercial/invoice/' + D.id + '/shipping', { exp_no: H.exp_no, exp_date: H.exp_date, bl_no: H.bl_no, bl_date: H.bl_date });
    if (act === 'docs') go('/commercial/invoice/' + D.id + '/docs', { docs: docsBody() });
    if (act === 'cancel') { var note = prompt('Why is this invoice cancelled?'); if (note) go('/commercial/invoice/' + D.id + '/cancel', { note: note }); }
  });
  var st = document.createElement('style');
  st.textContent = '.cm-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.cm-id{font-size:18px;font-weight:700}.cm-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.cm-f{display:grid;grid-template-columns:repeat(6,1fr);gap:10px 12px;align-items:end}.cm-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.cm-f .span2{grid-column:span 2}.cm-f .rel{position:relative}.cm-f input,.cm-f select{width:100%}.ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;font-size:13px}' +
    '.cm-res{position:absolute;left:0;top:100%;z-index:20;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,.12);max-height:300px;overflow:auto;min-width:100%}.cm-res:empty{display:none}' +
    '.cm-res button{display:block;width:100%;text-align:left;padding:7px 10px;border:0;background:none;font-size:13px;cursor:pointer}.cm-res button:hover{background:#eef2ff}' +
    '.cm-k{display:flex;gap:10px;flex-wrap:wrap}.cm-k>div{background:#eef2ff;border-radius:8px;padding:8px 14px;min-width:150px}.cm-k span{display:block;font-size:12px;color:#64748b}.cm-k b{font-size:18px}.cm-k .ok{background:#dcfce7}' +
    '.ci-grid input{max-width:110px;text-align:right;padding:4px 6px}.ci-grid input.off{background:#fff7ed;border-color:#f59e0b}.ci-disc{max-width:620px}.ci-disc select{min-width:300px}.ci-disc input{max-width:120px;text-align:right}' +
    '.ci-docs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 14px}.dc{display:grid;grid-template-columns:1fr 120px 140px;gap:6px;align-items:center;font-size:12px}.dc b{font-weight:500}' +
    '.cm-steps{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.cm-steps span{font-size:12px;padding:3px 10px;border-radius:12px;background:#f1f5f9;color:#64748b}.cm-steps .done{background:#dcfce7;color:#166534}.cm-steps .now{background:#eef2ff;color:#3730a3;font-weight:600}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3{background:#dcfce7;color:#166534}.pill.st0{background:#f1f5f9;color:#64748b}.btn.danger{color:#b91c1c}' +
    '.ci-ship{border:1px solid #111}.ci-ship .rel{position:relative}.ci-ship .cm-res{max-width:760px}.ci-tot td{font-weight:700;background:#f8fafc}.ci-st{background:#f1f5f9}.ci-warn{color:#b45309}.ci-why{display:block;margin-top:4px;max-width:none!important;width:100%;text-align:left!important;font-size:12px}' +
    '@media(max-width:1000px){.cm-f{grid-template-columns:1fr 1fr}.ci-docs{grid-template-columns:1fr}}';
  document.head.appendChild(st);
  render();
})();
