/* Gate Pass: raise (new) and view (approve / print / cancel). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('gp-boot').textContent || '{}');
  var root = document.getElementById('gp-root'), D = B.doc, NEW = !D, busy = false;
  var PARTY = ['BUYER', 'BUYING HOUSE', 'SUPPLIER', 'SUB-CONTRACTOR', 'WORKER', 'OTHER'];
  var H, L;
  if (NEW) {
    var t0;
    if (B.pre && B.pre.ship) {   // opened from a Shipment Challan: filled from it, the rest is typed here
      H = Object.assign({ gatepass_date: B.today }, B.pre.head); t0 = H.gatepass_type_no;
    } else {
    t0 = B.pre ? 2 : (B.type || '');
    H = { company_no: B.pre ? B.pre.issue.company_no : 3, gatepass_type_no: t0, returnable: 0, gatepass_date: B.today, company_type: 'EXTERNAL',
          from_bu: B.pre ? B.pre.issue.store_name : '', our_ref: B.pre ? (B.pre.issue.our_ref || '') : '', store_issue_id: B.pre ? B.pre.issue.id : null,
          description: B.pre ? 'Against issue ' + B.pre.issue.issue_no : '' };
    }
    L = B.pre ? B.pre.lines.map(function (l) { return Object.assign({}, l); }) : [{}];
    var tt = typ(t0); if (tt) H.returnable = tt.returnable;
  } else { H = D; L = D.lines; }
  function typ(no) { return B.types.filter(function (t) { return String(t.gatepass_type_no) === String(no); })[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function ro(l, v, cls) { return '<label' + (cls ? ' class="' + cls + '"' : '') + '>' + l + '<div class="gp-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  function inp(l, k, o) { o = o || {}; return '<label' + (o.cls ? ' class="' + o.cls + '"' : '') + '><span>' + l + (o.req ? ' <em>*</em>' : '') + '</span><input data-h="' + k + '" value="' + esc(H[k] || '') + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.list ? ' list="' + o.list + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.ro ? ' readonly' : '') + '></label>'; }
  function sel(l, k, list, o) { o = o || {}; return '<label' + (o.cls ? ' class="' + o.cls + '"' : '') + '><span>' + l + (o.req ? ' <em>*</em>' : '') + '</span><select data-h="' + k + '"' + (o.dis ? ' disabled' : '') + '>' + (o.empty != null ? '<option value="">' + esc(o.empty) + '</option>' : '') +
    list.map(function (x) { var v = x.v != null ? x.v : x, t = x.t != null ? x.t : x; return '<option value="' + esc(v) + '"' + (String(v) === String(H[k] == null ? '' : H[k]) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>'; }
  var comps = Object.keys(B.companies).map(function (k) { return { v: k, t: B.companies[k] }; });
  function isSample() { var t = typ(H.gatepass_type_no); return !!(t && t.sample_flag) || !!H.smptype_name; }
  function jobInfo() { var j = H.job; return j ? ro('Buyer (Job)', j.buyer_name) + ro('Style (Job)', j.style_no) + ro('GMT Item (Job)', j.gmt_item) : ''; }
  function newForm() {
    var t = typ(H.gatepass_type_no), FROMISSUE = !!B.pre;
    var h = sel('Company', 'company_no', comps, { req: 1, dis: FROMISSUE }) +
      sel('Gate pass type', 'gatepass_type_no', B.types.map(function (x) { return { v: x.gatepass_type_no, t: x.gatepass_type_name }; }), { req: 1, empty: 'Choose', dis: FROMISSUE }) +
      '<label><span>Returnable? <em>*</em></span><div class="gp-rad" role="radiogroup">' + [[0, 'Non-Returnable'], [1, 'Returnable']].map(function (o) {
        return '<label class="r"><input type="radio" name="ret" data-ret="' + o[0] + '"' + (+H.returnable === o[0] ? ' checked' : '') + (FROMISSUE && o[0] ? ' disabled' : '') + '> ' + o[1] + '</label>'; }).join('') + '</div></label>' +
      inp('Gate pass date', 'gatepass_date', { type: 'date', req: 1 }) +
      (+H.returnable ? inp('Return date', 'expected_return_date', { type: 'date', req: 1 }) : '') +
      '<label><span>Company</span><div class="gp-rad">' + [['INTERNAL', 'Internal'], ['EXTERNAL', 'External']].map(function (o) {
        return '<label class="r"><input type="radio" name="ct" data-ct="' + o[0] + '"' + (H.company_type === o[0] ? ' checked' : '') + '> ' + o[1] + '</label>'; }).join('') + '</div></label>' +
      sel('Party type', 'party_type', PARTY, { empty: 'Choose' }) +
      inp(isSample() ? 'Buying house / party' : 'To (company / party)', 'to_company_name', { req: 1, list: 'gp-bh', cls: 'span2', ph: isSample() ? 'buying house the sample goes to' : 'where the goods go' }) +
      inp('Address', 'to_company_add', { cls: 'span2' }) +
      inp(isSample() ? 'To whom (contact person)' : 'Contact person', 'contact_person', { req: isSample() }) +
      inp('Bearer (carries it out)', 'bearer', { req: 1 }) +
      sel('Vehicle', 'vehicle_type', B.vehicle_types, { empty: 'Choose' }) + inp('Vehicle no', 'vehicle_no') +
      inp('From dept / store', 'from_bu', { list: 'gp-bu' }) +
      inp('Job No', 'our_ref', { ph: 'optional', ro: FROMISSUE }) + jobInfo() +
      inp('Purpose', 'purpose', { cls: 'span2' }) + inp('Challan no', 'challan_no') + inp('Work order no', 'workorder_no') +
      inp('Description', 'description', { cls: 'span4' });
    var s = isSample() ? '<div class="card"><div class="card-h"><h3>Sample</h3></div><div class="card-b gp-f">' +
      '<label class="span2"><span>Find sample (SMP ID, buyer, style, Job No)</span><input id="gp-smp" list="gp-smps" placeholder="type to search"><datalist id="gp-smps"></datalist></label>' +
      sel('Sample type', 'smptype_name', B.sample_types, { req: 1, empty: 'Choose' }) + inp('SMP ID', 'smp_id') +
      inp('Buyer', 'buyer_name', { req: 1 }) + inp('Style', 'style') + inp('GMT Item', 'item_name') + inp('Merchandiser (A/C holder)', 'acc_holder_name') +
      '</div></div>' : '';
    return { head: h, sample: s, note: t ? (t.returnable ? 'This type usually comes back - set the return date.' : '') : '' };
  }
  function viewHead() {
    var d = H;
    return ro('Gate pass no', d.gatepass_no) + ro('Date', d.gatepass_date) + ro('Type', d.gatepass_type_name || (d.gp_type === 'RETURN_IN' ? 'Return in' : '')) +
      ro('Returnable', d.gp_type === 'RETURN_IN' ? '' : (d.returnable ? 'Returnable · back by ' + (d.expected_return_date || '') : 'Non-Returnable')) +
      ro('To (party / buying house)', d.to_company_name, 'span2') + ro('Address', d.to_company_add, 'span2') + ro('Party type', d.party_type) + ro('Contact person', d.contact_person) +
      ro('Bearer', d.bearer) + ro('Vehicle', [d.vehicle_type, d.vehicle_no].filter(Boolean).join(' · ')) + ro('From', d.from_bu) + ro('Job No', d.our_ref) + jobInfo() +
      (d.shipment ? '<label>Shipment challan<div class="gp-ro"><a href="/store/shipment-challan?id=' + d.shipment.id + '">' + esc(d.shipment.no) + '</a></div></label>' : '') + ro('Purpose', d.purpose, 'span2') + ro('Challan / WO', [d.challan_no, d.workorder_no].filter(Boolean).join(' · ')) + ro('Description', d.description, 'span2') +
      (d.smptype_name || d.smp_id ? ro('Sample type', d.smptype_name) + ro('SMP ID', d.smp_id) + ro('Buyer', d.buyer_name) + ro('Style', d.style) + ro('GMT Item', d.item_name) + ro('Merchandiser', d.acc_holder_name) : '') +
      ro('Raised by', d.ent_user + ' · ' + (d.ent_date || '')) + ro('Approved by', d.approve_by ? d.approve_by + ' · ' + d.approve_date : '') +
      ro('Security out', d.security_out_by ? d.security_out_by + ' · ' + d.security_out_date : '') + ro('Security in', d.security_in_by ? d.security_in_by + ' · ' + d.security_in_date : '');
  }
  function render() {
    var acts = '', title, F = NEW ? newForm() : null;
    if (NEW) { title = 'New gate pass'; if (B.can_edit && !B.error) acts += '<button type="button" class="btn btn-primary" data-act="save">Save gate pass</button>'; }
    else {
      title = 'Gate Pass ' + H.gatepass_no;
      if (B.step && H.status_no === 1) acts += '<button type="button" class="btn btn-primary" data-act="approve">Approve</button>';
      if (H.gp_type === 'OUT' && H.status_no >= 1) acts += '<a class="btn' + (H.status_no === 2 ? ' btn-primary' : '') + '" href="/gatepass/' + H.id + '/print" target="_blank" rel="noopener">Print (QR)</a>';
      if (B.can_edit && (H.status_no === 1 || H.status_no === 2) && H.gp_type === 'OUT') acts += '<button type="button" class="btn danger" data-act="cancel">Cancel</button>';
    }
    acts += '<a class="btn" href="/gatepass">Register</a>';
    var pills = NEW ? '' : ' <span class="pill st' + H.status_no + '">' + esc(H.approval_status) + '</span>' + (H.return_state ? ' <span class="pill r">' + esc(H.return_state) + '</span>' : '');
    var showRet = !NEW && H.returnable && H.gp_type === 'OUT';
    root.innerHTML =
      '<div class="card"><div class="card-b gp-top"><div><div class="gp-id">' + esc(title) + pills + '</div><div class="muted small">' +
        (NEW ? 'Approved by Management, printed with a QR code; Security scans it at the gate to let the goods out.' + (F.note ? ' ' + F.note : '') :
          (H.status_no === 2 ? 'Approved - print it and hand it to the bearer. Security scans the QR code at the gate.' : H.status_no === 1 ? 'Waiting for Management approval.' : '')) +
        '</div></div><div class="gp-acts">' + acts + '</div></div>' +
        (B.error ? '<div class="card-b"><div class="flash error" style="margin:0">' + esc(B.error) + '</div></div>' : '') +
        (!NEW && H.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled by ' + esc(H.cancel_by) + ': ' + esc(H.cancel_note) + '</div></div>' : '') +
        (!NEW && H.issue ? '<div class="card-b small">Made from store issue <a href="/store/issue/' + H.issue.id + '">' + esc(H.issue.issue_no) + '</a> (stock already taken out there).</div>' : '') +
        (!NEW && H.return_of ? '<div class="card-b small">Return of <a href="/gatepass/' + H.return_of.id + '">' + esc(H.return_of.gatepass_no) + '</a>.</div>' : '') + '</div>' +
      '<div class="card"><div class="card-b gp-f">' + (NEW ? F.head : viewHead()) + '</div></div>' + (NEW ? F.sample : '') +
      '<div class="card"><div class="card-h"><h3>What goes out</h3>' + (NEW && !B.pre ? '<button type="button" class="btn sm" data-act="add">Add line</button>' : '') + '</div><div class="card-b flush"><div class="tablewrap"><table class="grid gp-grid"><thead><tr><th>SL</th><th>Description</th><th class="num">Qty</th><th>Unit</th>' +
        (showRet ? '<th class="num">Back</th><th>Back on</th>' : '') + '<th>Remarks</th><th></th></tr></thead><tbody>' +
        L.map(function (l, i) {
          var ed = NEW && !B.pre;
          return '<tr><td>' + (i + 1) + '</td><td>' + (ed ? '<input data-i="' + i + '" data-k="description" value="' + esc(l.description || '') + '" aria-label="Description line ' + (i + 1) + '">' : esc((l.item_code ? l.item_code + ' · ' : '') + (l.description || ''))) + '</td>' +
            '<td class="num">' + (ed ? '<input class="num" data-i="' + i + '" data-k="qty" value="' + esc(trim(l.qty)) + '" inputmode="decimal" aria-label="Qty line ' + (i + 1) + '">' : f2(l.qty)) + '</td>' +
            '<td>' + (ed ? '<input data-i="' + i + '" data-k="uom" value="' + esc(l.uom || '') + '" list="gp-uom" style="max-width:90px" aria-label="Unit line ' + (i + 1) + '">' : esc(l.uom || '')) + '</td>' +
            (showRet ? '<td class="num">' + f2(l.return_qty) + '</td><td>' + esc(l.return_date || '') + '</td>' : '') +
            '<td>' + (ed ? '<input data-i="' + i + '" data-k="remarks" value="' + esc(l.remarks || '') + '" aria-label="Remarks line ' + (i + 1) + '">' : esc(l.remarks || '')) + '</td>' +
            '<td>' + (ed ? '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove line ' + (i + 1) + '">✕</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>' +
      (!NEW && H.returns && H.returns.length ? '<div class="card"><div class="card-h"><h3>Came back</h3></div><div class="card-b">' + H.returns.map(function (x) { return '<a class="btn sm" href="/gatepass/' + x.id + '">' + esc(x.gatepass_no) + ' · ' + esc(x.gatepass_date) + ' · ' + esc(x.security_in_by) + '</a>'; }).join(' ') + '</div></div>' : '') +
      '<datalist id="gp-bh">' + B.buying_houses.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
      '<datalist id="gp-bu">' + B.units.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
      '<datalist id="gp-uom"><option value="Pcs"><option value="Set"><option value="Yds"><option value="Kg"><option value="Box"><option value="Ctn"><option value="Dzn"></datalist>';
  }
  function get(url) { return fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  var T = {}, SMP = [];
  function loadJob() {
    var ref = String(H.our_ref || '').trim(); if (!ref) { H.job = null; render(); return; }
    get('/store/api/job?ref=' + encodeURIComponent(ref)).then(function (j) { H.job = j.ok ? j.job : null; if (!j.ok) toast(j.msg, 'error', 'Job No'); render(); });
  }
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i');
    if (h) { H[h] = t.value; return; }
    if (i != null) { L[+i][t.getAttribute('data-k')] = t.value; return; }
    if (t.id === 'gp-smp') {
      var hit = SMP.filter(function (s) { return lbl(s) === t.value; })[0];
      if (hit) { ['smp_no', 'smp_id', 'buyer_name', 'style', 'item_name', 'acc_holder_name'].forEach(function (k) { H[k] = hit[k] || ''; }); if (hit.our_ref && hit.our_ref.indexOf(',') < 0) { H.our_ref = hit.our_ref; loadJob(); } else render(); return; }
      clearTimeout(T.s); T.s = setTimeout(function () { get('/gatepass/api/samples?q=' + encodeURIComponent(t.value)).then(function (j) { SMP = j.rows; var dl = document.getElementById('gp-smps'); if (dl) dl.innerHTML = SMP.map(function (s) { return '<option value="' + esc(lbl(s)) + '">'; }).join(''); }); }, 250);
    }
  });
  function lbl(s) { return s.smp_id + ' · ' + (s.buyer_name || '') + ' · ' + (s.style || ''); }
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h');
    if (t.hasAttribute('data-ret')) { H.returnable = +t.getAttribute('data-ret'); render(); return; }
    if (t.hasAttribute('data-ct')) { H.company_type = t.getAttribute('data-ct'); return; }
    if (!h) return;
    H[h] = t.value;
    if (h === 'gatepass_type_no') { var ty = typ(t.value); if (ty) H.returnable = ty.returnable; if (ty && ty.sample_flag) H.party_type = H.party_type || 'BUYING HOUSE'; render(); }
    if (h === 'our_ref') loadJob();
  });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { L.push({}); render(); return; }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); if (!L.length) L.push({}); render(); return; }
    var go = function (url, body, after) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/gatepass/api/save', Object.assign({}, H, { job: undefined, lines: L }), function (j) { location.href = '/gatepass/' + j.id; });
    if (act === 'approve') { var q = window.ShConfirm ? window.ShConfirm('Approve this gate pass? It can then be printed and taken out.', { title: 'Approve', yes: 'Approve' }) : Promise.resolve(confirm('Approve?')); q.then(function (ok) { if (ok) go('/gatepass/' + H.id + '/approve', { seen_status: H.status_no }); }); }
    if (act === 'cancel') { var note = prompt('Why is this gate pass cancelled?'); if (note) go('/gatepass/' + H.id + '/cancel', { note: note }); }
  });
  var st = document.createElement('style');
  st.textContent = '.gp-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.gp-id{font-size:18px;font-weight:700}.gp-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.gp-f{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 12px}.gp-f>label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.gp-f .span2{grid-column:span 2}.gp-f .span4{grid-column:1/-1}.gp-f input,.gp-f select{width:100%}' +
    '.gp-rad{display:flex;gap:14px;padding:6px 0;font-size:13px;color:#0f172a}.gp-rad .r{display:flex;gap:5px;align-items:center}.gp-rad input{width:auto}' +
    '.gp-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px}.gp-grid input{width:100%;padding:4px;font-size:13px}.gp-grid input.num{max-width:120px}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3{background:#dcfce7;color:#166534}.pill.st4{background:#e0f2fe;color:#075985}.pill.st0{background:#fee2e2;color:#991b1b}.pill.r{background:#ffedd5;color:#9a3412}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.gp-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
})();
