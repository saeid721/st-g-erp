/* BBLC entry: file + export LC, supplier, PIs (value = sum of PIs), terms; ladder Draft -> Submitted -> Approved -> Opened at bank;
   acceptances with maturity and payment. Rules are on the server (erp/bblc.py). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('bb-boot').textContent || '{}');
  var root = document.getElementById('bb-root'), D = B.doc, NEW = !D, busy = false;
  var qs = new URLSearchParams(location.search);
  var ED = B.can_edit && (NEW || D.status_no === 1);
  var co0 = +(qs.get('company') || 3);
  var K = ['company_no', 'lc_file_id', 'lc_master_id', 'supplier_no', 'sup_name', 'lc_type', 'cur_no', 'tenor_no', 'pid', 'margin_pct', 'fund_type', 'last_ship_date',
    'expiry_date', 'lcaf_no', 'hs_code', 'desc_of_goods', 'load_port', 'dest_port', 'remarks'];
  var H = {};
  if (NEW) H = { company_no: co0, lc_file_id: qs.get('file') || '', lc_master_id: '', supplier_no: '', sup_name: '', lc_type: 'Local', cur_no: '2', tenor_no: '',
    pid: (B.own_banks[0] || {}).no || '', margin_pct: trim((B.defaults[co0] || {}).margin_pct), fund_type: 'Own', last_ship_date: '', expiry_date: '', lcaf_no: '', hs_code: '',
    desc_of_goods: B.goods[0] || '', load_port: '', dest_port: '', remarks: '' };
  if (NEW && B.pre) Object.keys(B.pre.head).forEach(function (k) { if (B.pre.head[k]) H[k] = B.pre.head[k]; });   /* 16-Dec-2026 */
  if (NEW && B.pre) H.margin_pct = trim((B.defaults[H.company_no] || {}).margin_pct);
  if (!NEW) K.forEach(function (k) { H[k] = D[k] == null ? '' : (k === 'margin_pct' ? trim(D[k]) : D[k]); });
  if (!H.cur_no && D && D.currency) { (B.currencies || []).forEach(function (c) { if (c.name.indexOf(D.currency) === 0) H.cur_no = c.no; }); }
  var P = NEW ? (B.pre ? [B.pre.pi] : []) : D.pis.map(function (p) { return { id: p.proforma_invoice_id, pi_no: p.pi_no, pi_id: p.pi_id, pi_date: p.pi_date, pi_value: p.pi_value, currency: p.currency, job_nos: p.job_nos }; });
  var FREE = [], ROOM = null, LCS = [];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function money(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function opts(list, val, blank, key, lab) { key = key || 'no'; lab = lab || 'name'; return (blank ? '<option value="">' + blank + '</option>' : '') + list.map(function (x) { var v = typeof x === 'string' ? x : x[key], t = typeof x === 'string' ? x : x[lab]; return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function dis() { return ED ? '' : ' disabled'; }
  function fld(label, html, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span>' + html + '</label>'; }
  function inp(k, type, extra) { return '<input data-h="' + k + '" type="' + (type || 'text') + '" value="' + esc(H[k]) + '"' + dis() + (extra || '') + '>'; }
  function sel(k, list, blank, key, lab) { return '<select data-h="' + k + '"' + dis() + '>' + opts(list, H[k], blank, key, lab) + '</select>'; }
  function total() { return P.reduce(function (s, p) { return s + n(p.pi_value); }, 0); }
  function roomHtml() {
    if (!ROOM) return '';
    var t = total(), after = n(ROOM.used) + (D && D.status_no >= 3 ? 0 : t), over = after > n(ROOM.limit);
    return '<div class="cm-k"><div><span>File BTB limit</span><b>' + money(ROOM.limit) + '</b></div><div><span>Approved / opened BBLC</span><b>' + money(ROOM.used) + '</b></div>' +
      '<div><span>This BBLC</span><b>' + money(t) + '</b><em>margin ' + money(t * n(H.margin_pct) / 100) + '</em></div><div class="' + (over ? 'bad' : 'ok') + '"><span>Left after this BBLC</span><b>' + money(n(ROOM.limit) - after) + '</b></div></div>';
  }
  function loadFile() {
    if (!H.lc_file_id) { ROOM = null; LCS = []; render(); return; }
    fetch('/commercial/api/file-lcs?file=' + H.lc_file_id, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      LCS = j.lcs; ROOM = { limit: j.limit, used: j.used }; render(); });
  }
  function loadPis(q) {
    if (!H.supplier_no) { FREE = []; return; }
    fetch('/commercial/api/pis?company=' + H.company_no + '&supplier=' + encodeURIComponent(H.supplier_no) + '&bblc=' + (NEW ? 0 : D.id) + '&q=' + encodeURIComponent(q || ''), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (j) { FREE = j.rows; var e = document.getElementById('bb-free'); if (e) e.innerHTML = freeHtml(); });
  }
  function freeHtml() {
    var have = {}; P.forEach(function (p) { have[p.id] = 1; });
    var rows = FREE.filter(function (p) { return !have[p.id]; });
    if (!H.supplier_no) return '<div class="muted small">Choose the supplier first; its approved PIs that are on no BBLC show here.</div>';
    if (!rows.length) return '<div class="muted small">No free approved PI of this supplier.</div>';
    return '<table class="grid bb-free"><thead><tr><th></th><th>PI no</th><th>Supplier PI</th><th>Date</th><th>Job No</th><th>Cur.</th><th class="num">Value</th></tr></thead><tbody>' +
      rows.slice(0, 60).map(function (p) { return '<tr><td><button type="button" class="btn sm" data-add="' + p.id + '">Add</button></td><td>' + esc(p.pi_no) + (p.legacy_id ? ' <span class="pill st0">old</span>' : '') + '</td><td>' + esc(p.pi_id || '') + '</td><td>' + esc(p.pi_date || '') +
        '</td><td class="small">' + esc(p.job_nos || '') + '</td><td class="small">' + esc(p.currency || '') + '</td><td class="num">' + money(p.pi_value) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function accHtml() {
    if (NEW || D.status_no !== 4) return '';
    var can = ['commercial', 'management', 'admin'].indexOf(B.role) >= 0;
    var days = D.tenor_days;
    return '<div class="card"><div class="card-h"><h3>Accepted bills · maturity</h3><span class="small muted">Accepted ' + money(D.accepted) + (D.bblc_val ? ' of ' + money(D.bblc_val) + ' · not yet accepted ' + money(D.unaccepted) : '') + '</span></div>' +
      (can && !D.legacy_ref ? '<div class="card-b bb-acc">' + fld('Supplier bill / invoice no *', '<input id="ac-ref">') + fld('Bill date', '<input id="ac-dd" type="date">') +
        fld('Accepted value *', '<input id="ac-val" inputmode="decimal" value="' + esc(trim(D.unaccepted)) + '">') + fld('Acceptance date *', '<input id="ac-date" type="date" value="' + B.today + '">') +
        (days === null || days === '' ? fld('Maturity date *', '<input id="ac-mat" type="date">') : '<div class="small muted">Maturity = acceptance + ' + esc(days) + ' days</div>') +
        fld('Fund', '<select id="ac-fund">' + opts(B.fund_types, D.fund_type || 'Own') + '</select>') + '<button type="button" class="btn btn-primary" data-act="accept">Accept bill</button></div>' : '') +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Bill</th><th>Bill date</th><th>Accepted on</th><th>Maturity</th><th>Fund</th><th class="num">Value</th><th>Paid</th><th></th></tr></thead><tbody>' +
      (D.acceptances.length ? D.acceptances.map(function (a) { var late = a.acc_status !== 'Paid' && a.maturity_date < B.today;
        return '<tr><td>' + esc(a.doc_ref) + '</td><td>' + esc(a.doc_date || '') + '</td><td>' + esc(a.acceptance_date) + '</td><td class="' + (late ? 'bad' : '') + '"><b>' + esc(a.maturity_date) + '</b></td><td class="small">' + esc(a.fund_type || '') +
          '</td><td class="num">' + money(a.accept_value) + '</td><td class="small">' + (a.acc_status === 'Paid' ? esc(a.paid_date) + ' · ' + esc(a.pay_ref) : '<span class="pill st2">unpaid</span>') + '</td><td>' +
          (a.acc_status !== 'Paid' && can ? '<button type="button" class="btn sm" data-pay="' + a.id + '">Paid</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="muted">No bill accepted yet.</td></tr>') +
      '</tbody></table></div></div></div>';
  }
  function render() {
    var acts = '';
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">Save draft</button>';
    if (!NEW && B.step) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (!NEW && !D.legacy_ref && [1, 2, 3].indexOf(D.status_no) >= 0 && ['commercial', 'management', 'admin'].indexOf(B.role) >= 0) acts += '<button type="button" class="btn danger" data-act="cancel">Cancel BBLC</button>';
    acts += '<a class="btn" href="/commercial/bblc">Register</a>';
    var steps = !NEW && !D.legacy_ref ? '<div class="cm-steps">' + [['Draft', D.ent_user], ['Submitted', D.submit_by], ['Approved', D.approve_by], ['Opened', D.open_by]].map(function (s, i) {
      return '<span class="' + (D.status_no > i + 1 || (D.status_no === 4 && i === 3) ? 'done' : D.status_no === i + 1 ? 'now' : '') + '">' + s[0] + (s[1] ? ' · ' + esc(s[1]) : '') + '</span>'; }).join('') + '</div>' : '';
    var title = NEW ? 'New BBLC' : esc(D.bblc_id || D.doc_no) + ' <span class="pill st' + D.status_no + '">' + esc(D.approval_status) + '</span>';
    var sub = NEW ? '<div class="muted small">Back-to-back LC to a supplier, against an export file. Its value is the sum of the PIs on it.</div>' :
      '<div class="muted small">' + esc(D.doc_no || '') + (D.bblc_no ? ' · no ' + esc(D.bblc_no) : '') + ' · ' + esc(B.companies[D.company_no] || '') + ' · file ' + esc(D.lc_file_no || '—') + (D.bblc_dt ? ' · opened ' + esc(D.bblc_dt) : '') + '</div>' + steps;
    var files = (B.defaults[H.company_no] || {}).files || [];
    if (D && D.lc_file_id && !files.some(function (f) { return String(f.id) === String(D.lc_file_id); })) files = [{ id: D.lc_file_id, lc_file_no: D.lc_file_no, buyer_name: '' }].concat(files);
    var openBox = !NEW && D.status_no === 3 && B.step ? '<div class="card-b bb-open"><b>Opened at the bank:</b>' + fld("Bank's BBLC no *", '<input id="op-no" placeholder="e.g. 2969260405424">') +
      fld('Opening date *', '<input id="op-dt" type="date" value="' + B.today + '">') + '</div>' : '';
    root.innerHTML = '<div class="card"><div class="card-b cm-top"><div><div class="cm-id">' + title + '</div>' + sub + '</div><div class="cm-acts">' + acts + '</div></div>' +
      (!NEW && D.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled ' + esc(D.cancel_date || '') + ' by ' + esc(D.cancel_by || '') + ': ' + esc(D.cancel_note || '') + '</div></div>' : '') +
      (!NEW && D.legacy_ref ? '<div class="card-b small muted">Old-system BBLC: number, date, supplier, value and its PIs come from the old lists; the old system kept no terms. Bills can be accepted on it.</div>' : '') + openBox +
      '<div class="card-b cm-f">' +
      (NEW ? fld('Company *', '<select data-h="company_no">' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (String(H.company_no) === k ? ' selected' : '') + '>' + B.companies[k] + '</option>'; }).join('') + '</select>') : '') +
      fld('Export file *', '<select data-h="lc_file_id"' + dis() + '><option value="">— choose —</option>' + files.map(function (f) { return '<option value="' + f.id + '"' + (String(f.id) === String(H.lc_file_id) ? ' selected' : '') + '>' + esc(f.lc_file_no) + (f.buyer_name ? ' · ' + esc(f.buyer_name) : '') + '</option>'; }).join('') + '</select>', 'span2') +
      fld('Export LC', '<select data-h="lc_master_id"' + dis() + '><option value="">— any LC of the file —</option>' + LCS.map(function (l) { return '<option value="' + l.id + '"' + (String(l.id) === String(H.lc_master_id) ? ' selected' : '') + '>' + esc(l.lc_no) + '</option>'; }).join('') + '</select>', 'span2') +
      fld('Supplier (beneficiary) *', '<input id="bb-sup" value="' + esc(H.sup_name) + '"' + dis() + ' placeholder="type 3 letters" autocomplete="off"><div id="bb-sres" class="cm-res"></div>', 'span2 rel') +
      fld('Type *', sel('lc_type', B.lc_types)) + fld('Currency *', sel('cur_no', B.currencies)) + fld('Tenor *', sel('tenor_no', B.tenors, '—')) +
      fld('Issuing bank *', sel('pid', B.own_banks, '—'), 'span2') + fld('Margin %', inp('margin_pct', 'text', ' inputmode="decimal"')) + fld('Fund at maturity', sel('fund_type', B.fund_types)) +
      fld('LCAF no', inp('lcaf_no')) + fld('Last shipment', inp('last_ship_date', 'date')) + fld('Expiry', inp('expiry_date', 'date')) + fld('HS code', inp('hs_code')) +
      fld('Goods', '<input data-h="desc_of_goods" list="bb-goods" value="' + esc(H.desc_of_goods) + '"' + dis() + '>', 'span2') +
      fld('Port of loading', '<input data-h="load_port" list="bb-lp" value="' + esc(H.load_port) + '"' + dis() + '>') + fld('Destination', '<input data-h="dest_port" list="bb-dp" value="' + esc(H.dest_port) + '"' + dis() + '>') +
      fld('Remarks', inp('remarks'), 'span2') + '</div><div class="card-b" id="bb-room">' + roomHtml() + '</div></div>' +
      '<div class="card"><div class="card-h"><h3>PIs on this BBLC</h3><span class="small muted">BBLC value = ' + money(total()) + '</span></div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>PI no</th><th>Supplier PI</th><th>Date</th><th>Job No</th><th>Cur.</th><th class="num">Value</th><th></th></tr></thead><tbody>' +
      (P.length ? P.map(function (p, i) { return '<tr><td><b>' + esc(p.pi_no) + '</b></td><td>' + esc(p.pi_id || '') + '</td><td>' + esc(p.pi_date || '') + '</td><td class="small">' + esc(p.job_nos || '') + '</td><td class="small">' + esc(p.currency || '') + '</td><td class="num">' + money(p.pi_value) + '</td><td>' +
        (ED ? '<button type="button" class="btn sm" data-del="' + i + '" aria-label="Remove PI ' + esc(p.pi_no) + '">✕</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted">No PI yet.</td></tr>') +
      '</tbody></table></div></div>' + (ED ? '<div class="card-b"><div class="small" style="margin-bottom:4px;color:#475569">Free approved PIs of the supplier</div><div id="bb-free">' + freeHtml() + '</div></div>' : '') + '</div>' +
      accHtml() +
      (!NEW && D.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b small">' + D.history.map(function (h) { return '<div>' + esc(h.at) + ' · ' + esc(h.user_id) + ' · ' + esc(h.action) + (h.field && h.field !== 'status_no' ? ' (' + esc((h.field || '').replace('our_ref', 'job_no')) + ': ' + esc(h.old_value || '—') + ' → ' + esc(h.new_value || '—') + ')' : '') + '</div>'; }).join('') + '</div></div>' : '') +
      '<datalist id="bb-goods">' + B.goods.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist><datalist id="bb-lp">' + B.load_ports.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') +
      '</datalist><datalist id="bb-dp">' + B.dest_ports.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>';
  }
  function post(u, b) { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  var timer;
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h');
    if (t.id === 'bb-sup') {
      clearTimeout(timer); H.supplier_no = ''; H.sup_name = t.value;
      timer = setTimeout(function () {
        var res = document.getElementById('bb-sres'); if (t.value.trim().length < 3) { res.innerHTML = ''; return; }
        fetch('/commercial/api/suppliers?q=' + encodeURIComponent(t.value.trim()), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
          res.innerHTML = j.rows.map(function (s) { return '<button type="button" data-sup="' + esc(s.supplier_no) + '" data-name="' + esc(s.supplier_name) + '">' + esc(s.supplier_name) + (s.origin_name ? ' <span class="muted">· ' + esc(s.origin_name) + '</span>' : '') + '</button>'; }).join('') || '<div class="muted small" style="padding:6px">No supplier found.</div>';
        });
      }, 250);
      return;
    }
    if (h) { H[h] = t.value; if (h === 'margin_pct') { var r = document.getElementById('bb-room'); if (r) r.innerHTML = roomHtml(); } }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h'); if (!h) return;
    H[h] = t.value;
    if (h === 'company_no') { H.lc_file_id = ''; H.margin_pct = trim((B.defaults[H.company_no] || {}).margin_pct); P = []; loadFile(); }
    if (h === 'lc_file_id') { H.lc_master_id = ''; loadFile(); }
    if (h === 'lc_type' && H.lc_type === 'Local' && H.fund_type !== 'Own') { H.fund_type = 'Own'; render(); }
  });
  root.addEventListener('click', function (e) {
    var s = e.target.closest('[data-sup]');
    if (s) { H.supplier_no = s.getAttribute('data-sup'); H.sup_name = s.getAttribute('data-name'); P = []; render(); loadPis(); return; }
    var ad = e.target.closest('[data-add]');
    if (ad) { var p = FREE.filter(function (x) { return String(x.id) === ad.getAttribute('data-add'); })[0]; if (p) { P.push(p); render(); var f = document.getElementById('bb-free'); if (f) f.innerHTML = freeHtml(); } return; }
    var dl = e.target.closest('[data-del]');
    if (dl) { P.splice(+dl.getAttribute('data-del'), 1); render(); var f2 = document.getElementById('bb-free'); if (f2) f2.innerHTML = freeHtml(); return; }
    var pay = e.target.closest('[data-pay]');
    var a = e.target.closest('[data-act]');
    if ((!a && !pay) || busy) return;
    var go = function (u, b, after) {
      busy = true;
      post(u, b).then(function (j) {
        busy = false;
        if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
        (j.warn || []).forEach(function (w) { toast(w, 'warn', 'Check'); });
        toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, (j.warn || []).length ? 2200 : 700);
      }).catch(function () { busy = false; toast('No connection to the server.', 'error'); });
    };
    if (pay) { var d = prompt('Payment date (yyyy-mm-dd):', B.today); if (!d) return; var r = prompt('Bank debit / payment advice reference:'); if (r) go('/commercial/acceptance/' + pay.getAttribute('data-pay') + '/pay', { paid_date: d, pay_ref: r }); return; }
    var act = a.getAttribute('data-act');
    if (act === 'save') go('/commercial/api/bblc/save', Object.assign({}, H, { id: NEW ? 0 : D.id, pis: P.map(function (p) { return { proforma_invoice_id: p.id }; }) }), function (j) { location.href = '/commercial/bblc/' + j.id; });
    if (act === 'advance') {
      var body = { seen_status: D.status_no };
      if (D.status_no === 3) { body.bblc_id = (document.getElementById('op-no') || {}).value; body.bblc_dt = (document.getElementById('op-dt') || {}).value; }
      var q = window.ShConfirm ? window.ShConfirm(B.step.label + ' this BBLC?', { title: B.step.label, yes: B.step.label }) : Promise.resolve(confirm(B.step.label + '?'));
      q.then(function (ok) { if (ok) go('/commercial/bblc/' + D.id + '/advance', body); });
    }
    if (act === 'cancel') { var note = prompt('Why is this BBLC cancelled?'); if (note) go('/commercial/bblc/' + D.id + '/cancel', { note: note }); }
    if (act === 'accept') {
      var g = function (id) { var x = document.getElementById(id); return x ? x.value : ''; };
      go('/commercial/bblc/' + D.id + '/accept', { doc_ref: g('ac-ref'), doc_date: g('ac-dd'), accept_value: g('ac-val'), acceptance_date: g('ac-date'), maturity_date: g('ac-mat'), fund_type: g('ac-fund') });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.cm-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.cm-id{font-size:18px;font-weight:700}.cm-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.cm-f{display:grid;grid-template-columns:repeat(6,1fr);gap:10px 12px;align-items:end}.cm-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.cm-f .span2{grid-column:span 2}.cm-f .rel{position:relative}.cm-f input,.cm-f select{width:100%}' +
    '.cm-res{position:absolute;left:0;top:100%;z-index:20;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,.12);max-height:280px;overflow:auto;min-width:100%}.cm-res:empty{display:none}' +
    '.cm-res button{display:block;width:100%;text-align:left;padding:7px 10px;border:0;background:none;font-size:13px;cursor:pointer}.cm-res button:hover,.cm-res button:focus{background:#eef2ff}' +
    '.cm-k{display:flex;gap:10px;flex-wrap:wrap}.cm-k>div{background:#eef2ff;border-radius:8px;padding:8px 14px;min-width:150px}.cm-k span{display:block;font-size:12px;color:#64748b}.cm-k b{font-size:18px}.cm-k em{display:block;font-size:11px;color:#64748b;font-style:normal}.cm-k .ok{background:#dcfce7}.cm-k .bad{background:#fee2e2}' +
    '.bb-open,.bb-acc{display:flex;gap:12px;align-items:end;flex-wrap:wrap;background:#fffbeb}.bb-open label,.bb-acc label{display:flex;flex-direction:column;font-size:12px;gap:3px}.bb-free{font-size:13px}td.bad b{color:#b91c1c}' +
    '.cm-steps{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.cm-steps span{font-size:12px;padding:3px 10px;border-radius:12px;background:#f1f5f9;color:#64748b}.cm-steps .done{background:#dcfce7;color:#166534}.cm-steps .now{background:#eef2ff;color:#3730a3;font-weight:600}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3{background:#ffedd5;color:#9a3412}.pill.st4{background:#dcfce7;color:#166534}.pill.st0{background:#f1f5f9;color:#64748b}.btn.danger{color:#b91c1c}' +
    '@media(max-width:1000px){.cm-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
  if (H.lc_file_id) loadFile();
  if (ED && H.supplier_no) loadPis();
  if (B.pre_missed) toast('This PI cannot go on a BBLC yet: its approval is not finished, or it is already on a BBLC.', 'warn', 'PI not added');
})();
