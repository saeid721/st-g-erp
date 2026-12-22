/* Internal Requisition and Internal Issue screens (one script, two kinds of document).
   Two kinds of requisition / issue: GENERAL (general-store items, no Job No) and ORDER (items booked for a Job No). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('sd-boot').textContent || '{}');
  var root = document.getElementById('sd-root'), busy = false, REQ = B.kind === 'req', D = B.doc, NEW = !D;
  var P = B.populate, H, L, JOBITEMS = [];
  if (NEW) {
    H = P ? { company_no: P.requisition.company_no, store_id: P.requisition.store_id, cost_center: P.requisition.cost_center, cost_name: P.requisition.cost_name,
               our_ref: P.requisition.our_ref, issued_to: P.requisition.issued_to, issue_date: B.today, requisition_id: P.requisition.id,
               type: P.requisition.req_type, job: P.requisition.job }
          : { company_no: 3, store_id: '', issue_date: B.today, req_date: '', type: B.req_type === 'ORDER' ? 'ORDER' : 'GENERAL' };
    if (B.preset) Object.assign(H, B.preset);
    L = P ? P.lines.map(function (l) { return Object.assign({}, l); }) : [{}];
  } else { H = D; H.type = REQ ? D.req_type : D.issue_type; L = D.lines; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function ro(l, v) { return '<label>' + l + '<div class="sd-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  var ED = NEW && B.can_edit, FREE = NEW && !P, ORD = function () { return H.type === 'ORDER'; };
  function sel(k, list, empty) { return '<select data-h="' + k + '">' + (empty != null ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (String(x.id) === String(H[k] == null ? '' : H[k]) ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>'; }
  var stores = B.stores.map(function (s) { return { id: s.id, name: s.store_name, co: s.company_no, t: s.store_type }; });
  var comps = Object.keys(B.companies).map(function (k) { return { id: k, name: B.companies[k] }; });
  var qk = REQ ? 'req_qty' : 'issue_qty';
  var CANQ = !NEW && REQ && !!B.step && n(H.status_no) <= 2;
  var KIND = { GENERAL: 'General', ORDER: 'Order (Job No)' };
  function jobBlock(j) {
    if (!j) return ro('Buyer', '') + ro('Style', '') + ro('GMT Item', '');
    return ro('Buyer', j.buyer_name) + ro('Style', j.style_no) + ro('GMT Item', j.gmt_item);
  }
  function head() {
    var job = H.type === 'ORDER' ? jobBlock(H.job) : '';
    if (!NEW) return ro('Type', KIND[H.type] || H.type) + ro('Store', H.store_name) + ro(REQ ? 'Date' : 'Issue date', REQ ? H.requisition_date : H.issue_date) + (REQ ? ro('Req date', H.req_date) + ro('Expected date', H.expected_date) + ro('Req from', H.req_from_name || H.issued_to) : ro('Requisition', H.requisition_no)) +
      (H.type === 'ORDER' ? ro('Job No', H.our_ref) + job : '') + ro('Section', H.issued_to) + ro('Cost centre', H.cost_name) +
      (REQ ? ro('Style', H.style) + ro('Floor name', H.floor_name) + ro('Line', H.line_no) + ro('Priority', H.priority_level) +
             ro('Reason', H.priority_note) + ro('Required by', H.required_by) + ro('Buyer', H.buyer_name) +
             ro('Sample job no', H.sample_job_no) + ro('QC status', H.qc_status) + ro('Issue status', H.issue_status) : '') +
      ro('Note', H.descr) + (H.approve_by ? ro('Approved by', H.approve_by + ' · ' + H.approve_date) : '');
    if (P) return ro('Type', KIND[H.type]) + ro('Store', (stores.filter(function (s) { return String(s.id) === String(H.store_id); })[0] || {}).name) + '<label>Issue date' + '<input type="date" data-h="issue_date" value="' + esc(H.issue_date) + '"></label>' +
      ro('Requisition', P.requisition.req_id) + (H.type === 'ORDER' ? ro('Job No', H.our_ref) + job : '') + ro('Section', H.issued_to) +
      '<label>Cost centre<input id="sd-cc" list="sd-ccs" value="' + esc(H.cost_name || '') + '"><datalist id="sd-ccs"></datalist></label><label class="span2">Note<input data-h="descr" value=""></label>';
    var st = stores.filter(function (s) { return (!s.co || String(s.co) === String(H.company_no)) && (ORD() ? (s.t === 'FABRIC' || s.t === 'ACCESSORY') : (s.t !== 'FABRIC' && s.t !== 'ACCESSORY')); });
    return '<label><span>Company <em>*</em></span>' + sel('company_no', comps) + '</label><label><span>Store <em>*</em></span>' + sel('store_id', st, 'Choose') + '</label>' +
      (ORD() ? '<label><span>Job No <em>*</em></span><input data-h="our_ref" id="sd-job" value="' + esc(H.our_ref || '') + '" placeholder="type the Job No and press Enter"></label>' + job : '') +
      (REQ ? '<label>Req date<input type="date" data-h="req_date" value="' + esc(H.req_date || '') + '"></label>' +
             '<label>Expected date<input type="date" data-h="expected_date" value="' + esc(H.expected_date || '') + '"></label>' +
             '<label>Req from (section)' + sel('bu_no', B.units, 'Choose') + '</label>'
           : '<label>Issue date<input type="date" data-h="issue_date" value="' + esc(H.issue_date) + '"></label>' + '<label>Issued to<input data-h="issued_to" value="' + esc(H.issued_to || '') + '"></label>') +
      '<label><span>Cost centre <em>*</em></span><input id="sd-cc" list="sd-ccs" value="' + esc(H.cost_name || '') + '" placeholder="type to search"><datalist id="sd-ccs"></datalist></label>' +
      '<label class="span2">Note<input data-h="descr" value="' + esc(H.descr || '') + '"></label>' +
       (REQ ? '<label>Style<input data-h="style" value="' + esc(H.style || '') + '"></label>' +
              '<label>Floor name<input data-h="floor_name" value="' + esc(H.floor_name || '') + '"></label>' +
              '<label>Line<input data-h="line_no" value="' + esc(H.line_no || '') + '"></label>' +
              '<label>Priority level<input data-h="priority_level" list="sd-pri" value="' + esc(H.priority_level || '') + '">'
              + '<datalist id="sd-pri"><option value="High"><option value="Normal"><option value="Low"><option value="Urgent"></datalist></label>' +
              '<label>Reason<input data-h="priority_note" value="' + esc(H.priority_note || '') + '"></label>' +
              '<label>Required by<input data-h="required_by" value="' + esc(H.required_by || '') + '"></label>' +
              '<label>Buyer<input data-h="buyer_name" value="' + esc(H.buyer_name || '') + '"></label>' +
              '<label>Sample job no<input data-h="sample_job_no" value="' + esc(H.sample_job_no || '') + '"></label>' : '');
  }
  function itemCell(l, i) {
    if (!FREE) return '<td><b>' + esc(l.item_code) + '</b></td><td class="small">' + esc(l.item_name || '') + '</td>';
    if (ORD()) {
      if (!JOBITEMS.length) return '<td colspan="2" class="muted small">' + (H.job ? 'Nothing booked for this Job No in this store.' : 'Type the Job No first.') + '</td>';
      return '<td colspan="2"><select data-i="' + i + '" data-k="job_item"><option value="">Choose a booked item</option>' + JOBITEMS.map(function (j) {
        return '<option value="' + esc(j.item_code) + '"' + (j.item_code === l.item_code ? ' selected' : '') + '>' + esc(j.item_code + ' · ' + j.item_name + (j.color ? ' · ' + j.color : '')) + '</option>'; }).join('') + '</select></td>';
    }
    return '<td><input list="sd-items" data-i="' + i + '" data-k="item_find" value="' + esc(l.item_code || '') + '" placeholder="code or name"></td><td class="small">' + esc(l.item_name || '') + '</td>';
  }
  function render() {
    var acts = '';
    if (!NEW && REQ && B.step) acts += '<button type="button" class="btn btn-primary" data-act="approve">' + esc(B.step.label || 'Approve') + '</button>';
    if (!NEW && REQ && (H.status_no === 2 || H.status_no === 3) && H.lines.some(function (l) { return n(l.issued_qty) < n(l.approved_qty || l.req_qty); })) acts += '<a class="btn" href="/store/issue/new?req=' + H.id + '">Issue it</a>';
    if (!NEW && !REQ && H.status_no === 1) acts += H.gatepass_no ? '<a class="btn" href="/gatepass?q=' + encodeURIComponent(H.gatepass_no) + '">Gate pass ' + esc(H.gatepass_no) + '</a>' : '<a class="btn" href="/gatepass/new?issue=' + H.id + '">Gate Pass</a>';
    if (!NEW && !REQ && B.can_edit && H.status_no === 1) acts += '<button type="button" class="btn danger" data-act="cancel">Cancel issue</button>';
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">' + (REQ ? 'Save requisition' : 'Qty &amp; Save') + '</button>';
    var title = NEW ? (REQ ? 'New requisition' : 'New issue') : (REQ ? 'Requisition ' + H.req_id : 'Issue ' + H.issue_no);
    var tabs = FREE ? '<div class="sd-kind" role="tablist">' + ['GENERAL', 'ORDER'].map(function (k) { return '<button type="button" role="tab" aria-selected="' + (H.type === k) + '" class="' + (H.type === k ? 'on' : '') + '" data-act="kind" data-k="' + k + '">' + KIND[k] + '</button>'; }).join('') + '</div>' : '';
    var hint = ORD() ? 'Items the merchandiser booked under this Job No; stock is counted for this Job No only.' : 'General store items (stationery, spares, consumables) - no Job No.';
    var cols = (ORD() && FREE ? '<th class="num">Booked</th><th class="num">Received</th><th class="num">Stock</th>' : '') + (P || (!NEW && REQ) ? '<th class="num">Req Qty</th><th class="num">Issued</th>' : '') +
      (P ? '<th class="num">Left</th><th class="num">Stock</th>' : '') + (FREE && !REQ && !ORD() ? '<th class="num">Stock</th>' : '');
    root.innerHTML =
      '<div class="card"><div class="card-b sd-top"><div><div class="sd-id">' + esc(title) + (NEW ? '' : ' <span class="pill st' + H.status_no + '">' + esc(H.approval_status) + '</span> <span class="pill k">' + esc(KIND[H.type] || H.type || '') + '</span>') + '</div>' +
        '<div class="muted small">' + hint + '</div></div>' + tabs +
        '<div class="sd-acts">' + acts + '<a class="btn" href="/store/' + (REQ ? 'requisition' : 'issue') + '">Register</a></div></div>' +
        (!NEW && H.status_no === 0 ? '<div class="card-b"><div class="flash error" style="margin:0">Cancelled by ' + esc(H.cancel_by) + ': ' + esc(H.cancel_note) + '</div></div>' : '') + '</div>' +
      '<div class="card"><div class="card-b sd-f">' + head() + '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Items</h3>' + (FREE ? '<button type="button" class="btn sm" data-act="add">Add item</button>' : '') + '</div><div class="card-b flush"><div class="tablewrap"><table class="grid sd-grid"><thead><tr><th>SL</th><th>Item</th><th>Item Name</th><th>Unit</th>' +
        cols + (REQ && !NEW ? '<th class="num">Requested</th><th class="num">App Qty</th><th class="num">Issued</th><th class="num">Balance</th>' : '<th class="num">' + (REQ ? 'Req Qty' : 'Issue Qty') + '</th>') + '<th></th></tr></thead><tbody>' +
        L.map(function (l, i) {
          var mid = (ORD() && FREE ? '<td class="num">' + (l.booked != null ? f2(l.booked) : '') + '</td><td class="num">' + (l.received != null ? f2(l.received) : '') + '</td><td class="num">' + (l.stock != null ? f2(l.stock) : '') + '</td>' : '') +
            (P ? '<td class="num">' + f2(l.req_qty) + '</td><td class="num">' + f2(l.issued) + '</td><td class="num">' + f2(l.left) + '</td><td class="num">' + f2(l.stock) + '</td>'
               : (!NEW && REQ ? '<td class="num">' + f2(l.req_qty) + '</td>' +
                    (CANQ ? '<td class="num"><input class="num sd-app" data-app="' + l.id + '" value="' + esc(trim(l.approved_qty || l.req_qty)) + '" inputmode="decimal" aria-label="App Qty line ' + (i + 1) + '"></td>'
                          : '<td class="num">' + f2(l.approved_qty || l.req_qty) + '</td>') +
                    '<td class="num">' + f2(l.issued_qty) + '</td><td class="num"><b>' + f2((n(l.approved_qty || l.req_qty)) - (n(l.issued_qty) || 0)) + '</b></td>' : '')) +
            (FREE && !REQ && !ORD() ? '<td class="num">' + (l.stock != null ? f2(l.stock) : '') + '</td>' : '');
          var q = NEW ? '<input class="num" data-i="' + i + '" data-k="' + qk + '" value="' + esc(trim(l[qk])) + '" inputmode="decimal" aria-label="' + (REQ ? 'Req Qty' : 'Issue Qty') + ' line ' + (i + 1) + '">' : (REQ ? '' : f2(l.issue_qty));
          return '<tr><td>' + (i + 1) + '</td>' + itemCell(l, i) + '<td>' + esc(l.uom || '') + '</td>' + mid + '<td class="num">' + q + '</td><td>' + (FREE ? '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove line ' + (i + 1) + '">✕</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div><datalist id="sd-items"></datalist></div>' +
      (!NEW && REQ && H.issues && H.issues.length ? '<div class="card"><div class="card-h"><h3>Issues</h3></div><div class="card-b">' + H.issues.map(function (x) { return '<a class="btn sm" href="/store/issue/' + x.id + '">' + esc(x.issue_no) + ' · ' + esc(x.issue_date) + ' · ' + esc(x.approval_status) + '</a>'; }).join(' ') + '</div></div>' : '');
  }
  function get(url) { return fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function loadJob() {
    var ref = String(H.our_ref || '').trim();
    if (!ref) { H.job = null; JOBITEMS = []; render(); return; }
    get('/store/api/job?ref=' + encodeURIComponent(ref) + (H.store_id ? '&store=' + H.store_id : '')).then(function (j) {
      if (!j.ok) { H.job = null; JOBITEMS = []; toast(j.msg, 'error', 'Job No'); render(); return; }
      H.job = j.job; JOBITEMS = j.items;
      L = L.filter(function (l) { return JOBITEMS.some(function (x) { return x.item_code === l.item_code; }); }); if (!L.length) L.push({});
      render();
    });
  }
  var T = {}, CC = [], IT = [];
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i');
    if (h) { H[h] = t.value; if (h === 'company_no' || h === 'store_id') render(); return; }
    if (t.id === 'sd-cc') {
      var hit = CC.filter(function (c) { return c.cost_name === t.value; })[0];
      if (hit) { H.cost_center = hit.cost_no; H.cost_name = hit.cost_name; return; }
      H.cost_center = null; clearTimeout(T.cc);
      T.cc = setTimeout(function () { get('/store/api/cost-centers?q=' + encodeURIComponent(t.value)).then(function (j) { CC = j.rows; document.getElementById('sd-ccs').innerHTML = CC.map(function (c) { return '<option value="' + esc(c.cost_name) + '">'; }).join(''); }); }, 250);
      return;
    }
    if (i != null) {
      var k = t.getAttribute('data-k');
      if (k === 'item_find') {
        var it = IT.filter(function (x) { return x.item_code === t.value; })[0];
        if (it) { L[+i] = Object.assign(L[+i], { item_id: it.id, item_code: it.item_code, item_name: it.item_name, uom: it.uom, stock: it.stock }); render(); return; }
        clearTimeout(T.it);
        T.it = setTimeout(function () { get('/store/api/items?q=' + encodeURIComponent(t.value) + (H.store_id ? '&store=' + H.store_id : '')).then(function (j) { IT = j.rows; document.getElementById('sd-items').innerHTML = IT.map(function (x) { return '<option value="' + esc(x.item_code) + '">' + esc(x.item_name) + (x.stock != null ? ' · stock ' + trim(x.stock) : '') + '</option>'; }).join(''); }); }, 250);
        return;
      }
      if (k !== 'job_item') L[+i][k] = t.value;
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h');
    if (t.getAttribute('data-k') === 'job_item') {
      var j = JOBITEMS.filter(function (x) { return x.item_code === t.value; })[0], i = +t.getAttribute('data-i');
      L[i] = j ? Object.assign({}, j, { req_qty: L[i].req_qty, issue_qty: L[i].issue_qty }) : {}; render(); return;
    }
    if (!h) return;
    H[h] = t.value;
    if (h === 'our_ref' || (h === 'store_id' && ORD())) { loadJob(); return; }
    if (h === 'company_no' || h === 'store_id' || h === 'bu_no') render();
  });
  root.addEventListener('keydown', function (e) { if (e.target.id === 'sd-job' && e.key === 'Enter') { e.preventDefault(); H.our_ref = e.target.value; loadJob(); } });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'kind') { var k = a.getAttribute('data-k'); if (k !== H.type) { H.type = k; H.store_id = ''; H.our_ref = ''; H.job = null; JOBITEMS = []; L = [{}]; render(); } return; }
    if (act === 'add') { L.push({}); render(); return; }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); if (!L.length) L.push({}); render(); return; }
    var go = function (url, body, after) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') {
      var body = Object.assign({}, H, { req_type: H.type, issue_type: H.type, job: undefined, lines: L.filter(function (l) { return l.item_id || l.item_code; }) });
      go('/store/' + (REQ ? 'requisition' : 'issue') + '/api/save', body, function (j) { location.href = '/store/' + (REQ ? 'requisition/' : 'issue/') + j.id; });
    }
    if (act === 'approve') {
      var lines = [], els = root.querySelectorAll('input.sd-app');
      for (var x = 0; x < els.length; x++) lines.push({ id: +els[x].getAttribute('data-app'), approved_qty: els[x].value });
      var step = (B.step && B.step.label) || 'Approve';
      var msg = step === 'QC Checked' ? 'Mark this requisition QC checked? The store can issue it after this.'
              : (step === 'Marked Issued' ? 'Mark this requisition as issued?' :
                 'Approve this requisition with the App Qty on screen? The store can issue it after approval.');
      var q = window.ShConfirm ? window.ShConfirm(msg, { title: step, yes: step }) : Promise.resolve(confirm(msg));
      q.then(function (ok) { if (ok) go('/store/requisition/' + H.id + '/approve', { seen_status: H.status_no, lines: lines }); });
    }
    if (act === 'cancel') { var note = prompt('Why is this issue cancelled?'); if (note) go('/store/issue/' + H.id + '/cancel', { note: note }); }
  });
  var st = document.createElement('style');
  st.textContent = '.sd-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.sd-id{font-size:18px;font-weight:700}.sd-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.sd-kind{display:inline-flex;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden}.sd-kind button{border:0;background:#fff;padding:7px 14px;font-size:13px;cursor:pointer;color:#334155}.sd-kind button.on{background:#4f46e5;color:#fff;font-weight:600}.sd-kind button:focus-visible{outline:2px solid #4f46e5;outline-offset:-2px}' +
    '.sd-f{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 12px}.sd-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.sd-f .span2{grid-column:span 2}.sd-f input,.sd-f select{width:100%}' +
    '.sd-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px}.sd-grid input,.sd-grid select{width:100%;min-width:70px;padding:4px;font-size:13px}.sd-grid input.num{max-width:130px}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#dcfce7;color:#166534}.pill.st0{background:#fee2e2;color:#991b1b}.pill.k{background:#f1f5f9;color:#334155}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.sd-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
  if (FREE && ORD() && H.our_ref) loadJob();
})();
