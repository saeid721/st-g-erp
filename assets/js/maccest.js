/* Accessories Estimation screen (GR_1308). Quantities shown while typing are a preview; the server works out and keeps the real ones.
   Columns: Budget Section / Estimation Section / Factors as on the old screen; the quantity columns are marked as not captured. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('ae-boot').textContent || '{}');
  var root = document.getElementById('ae-root'), O = B.order, L = B.lines, busy = false, sel = {};
  var IT = {}; (B.items || []).forEach(function (x) { IT[x.item_no] = x; });
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function blank() { return { id: null, status_no: 1, approval_status: 'New', item_no: '', item_name: '', description: '', details: '', book_inquiry: 'Book', order_qty: O.qty, consump_unit: 'DZ', unit_consum: '', wastage_pct: '', est_rate: '', currency: '$', appr_chk: 0 }; }
  function req(l) { return n(l.order_qty) / (l.consump_unit === 'PC' ? 1 : 12) * n(l.unit_consum) * (1 + n(l.wastage_pct) / 100); }
  function locked(l) { return !B.can_edit || (l.id && l.status_no !== 1); }
  var NUM = /order_qty|unit_consum|wastage_pct|est_rate/;
  function inp(i, k, attrs) { var l = L[i]; return '<input data-i="' + i + '" data-k="' + k + '" value="' + esc(NUM.test(k) ? trim(l[k]) : (l[k] == null ? '' : l[k])) + '"' + (locked(l) ? ' disabled' : '') + (attrs || '') + '>'; }
  function pick(i, k, list) { var l = L[i]; if (l[k] && list.indexOf(l[k]) < 0) list = [l[k]].concat(list); return '<select data-i="' + i + '" data-k="' + k + '"' + (locked(l) ? ' disabled' : '') + '>' + list.map(function (x) { return '<option' + (x === l[k] ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'; }
  var itemOpts = null;
  function itemSel(i) {
    var l = L[i];
    if (!itemOpts) itemOpts = (B.items || []).map(function (x) { return '<option value="' + esc(x.item_no) + '">' + esc(x.item_name) + (x.category ? ' · ' + esc(x.category) : '') + '</option>'; }).join('');
    var cur = l.item_no && IT[l.item_no] ? '' : (l.item_name ? '<option value="" selected>' + esc(l.item_name) + ' (not in the list)</option>' : '<option value="" selected>— choose —</option>');
    return '<select data-i="' + i + '" data-k="item_no"' + (locked(l) ? ' disabled' : '') + '>' + cur + itemOpts.replace('value="' + esc(l.item_no) + '"', 'value="' + esc(l.item_no) + '" selected') + '</select>';
  }
  function ro(l, v) { return '<label>' + l + '<div class="ae-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }

  function render() {
    var tq = 0, tv = 0;
    L.forEach(function (l) { var r = req(l); tq += r; tv += Math.round(r * 10000) / 10000 * n(l.est_rate); });
    var steps = Object.keys(B.steps || {}).map(function (s) { var st = B.steps[s], cnt = L.filter(function (l) { return l.id && String(l.status_no) === s; }).length;
      return cnt ? '<button type="button" class="btn btn-primary" data-act="advance" data-s="' + s + '">' + esc(st.label) + ' (' + cnt + ')</button>' : ''; }).join('');
    var bud = O.budget ? '<a href="/merch/budget/' + O.budget.id + '">' + esc(O.budget.doc_no) + '</a> · ' + esc(O.budget.approval_status) : '<span class="ae-warn">No budget for this Job No yet</span>';
    var bk = (B.book || [])[0] || {};
    var cnt = { c: 0, p: 0, a: 0 }; L.forEach(function (l) { if (!l.id) return; if (l.status_no === 1) cnt.c++; else if (l.status_no === 2) cnt.p++; else cnt.a++; });
    root.innerHTML =
      '<div class="card"><div class="card-b ae-top"><div><div class="ae-id">Job No ' + esc(O.our_ref) + '</div>' +
        '<div class="muted small">' + esc(B.company) + ' · ' + esc(O.buyer || '') + ' · ' + esc(O.style_no || '') + ' · Budget: ' + bud + '</div>' +
        '<div class="ae-cnt"><span>Created <b>' + cnt.c + '</b></span><span>Submitted <b>' + cnt.p + '</b></span><span>Approved <b>' + cnt.a + '</b></span></div></div>' +
        '<div class="ae-acts">' + steps +
          (B.can_edit && O.budget ? '<button type="button" class="btn" data-act="fill" title="Add the accessories lines of the budget">Fill from Budget</button>' : '') +
          (B.can_edit ? '<button type="button" class="btn" data-act="add">Add Accessories Item</button><button type="button" class="btn" data-act="copy" title="Copy size, colour and code of the first line to the ticked lines">Copy Size Color &amp; Code</button><button type="button" class="btn" data-act="dup" title="Duplicate the ticked lines">Acc Item Duplicate</button><button type="button" class="btn btn-primary" data-act="save">Save</button>' : '') +
          '<a class="btn" href="/merch/acc-estimation">Register</a></div></div></div>' +
      '<div class="card"><div class="card-b ae-f">' +
        ro('Job No', O.our_ref) + ro('Item', O.gmt_item) + ro('Pay Term', O.lc_basis) + ro('Style', O.style_no) + ro('Packing Type', O.pack) + ro('Rate', O.fob) +
        ro('Order Date', O.order_date) + ro('Quantity', f2(O.qty).replace('.00', '') + ' ' + (O.qty_unit || 'Pcs')) + ro('Buyer Name', O.buyer) + ro('Note', O.remarks) +
        ro('Booking No', bk.booking_no) + ro('Date', bk.book_date) + ro('PI No', bk.pi_no) + ro('Date', bk.pi_date) + '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Accessories Details</h3><span class="hint">Each line has its own approval step: Create → Submission (merchant) → Approved by Management</span></div>' +
        '<div class="card-b flush"><div class="tablewrap"><table class="grid ae-grid"><colgroup><col style="width:30px"><col style="width:34px"><col style="width:130px"><col style="width:150px"><col style="width:200px"><col style="width:160px"><col style="width:140px"><col style="width:120px"><col style="width:80px"><col style="width:120px"><col style="width:100px"><col style="width:90px"><col style="width:90px"><col style="width:90px"><col style="width:80px"><col style="width:64px"><col style="width:90px"><col style="width:70px"><col style="width:80px"><col style="width:95px"><col style="width:70px"><col style="width:95px"><col style="width:130px"><col style="width:56px"><col style="width:150px"><col style="width:34px"></colgroup>' +
        '<thead><tr class="grp"><th colspan="2"></th><th colspan="2">Budget Section</th><th colspan="3">Estimation Section</th><th colspan="6">Factors</th><th></th><th colspan="8" class="guess" title="The old screen did not show these columns in the capture; they follow the fabric estimation">Quantity &amp; value (not captured from the old screen)</th><th colspan="4"></th></tr>' +
        '<tr><th><input type="checkbox" data-act="all" title="Tick all"></th><th>SL</th><th>Item Name</th><th>Item Desc</th><th>Item Name</th><th>Description</th><th>Details</th>' +
        '<th>Size Specification</th><th>GMT Size</th><th>Color Specification</th><th>GMT Color</th><th>Code</th><th>Country</th><th>Book/ Inquiry</th>' +
        '<th class="num">GMT Qty</th><th>Cons. per</th><th class="num">Unit Consumption</th><th>Unit</th><th class="num">Wastage (%)</th><th class="num">Req Qty</th><th class="num">Rate</th><th class="num">Value</th>' +
        '<th>Supplier</th><th>Appr. Chk</th><th>Approved Status</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (l, i) {
          var r = req(l), it = IT[l.item_no] || {};
          return '<tr class="' + (locked(l) && l.id ? 'lk' : '') + '"><td>' + (l.id || !locked(l) ? '<input type="checkbox" data-sel="' + i + '"' + (sel[i] ? ' checked' : '') + '>' : '') + '</td><td>' + (i + 1) + '</td>' +
            '<td>' + inp(i, 'budget_item_name') + '</td><td>' + inp(i, 'budget_item_desc') + '</td>' +
            '<td>' + itemSel(i) + '</td><td>' + inp(i, 'description') + '</td><td>' + inp(i, 'details') + '</td>' +
            '<td>' + inp(i, 'size_specification') + '</td><td>' + inp(i, 'gmt_size') + '</td><td>' + inp(i, 'color_specification') + '</td><td>' + inp(i, 'gmt_color', ' list="ae-colors"') + '</td><td>' + inp(i, 'code') + '</td><td>' + inp(i, 'country') + '</td>' +
            '<td>' + pick(i, 'book_inquiry', ['Book', 'Inquiry']) + '</td>' +
            '<td>' + inp(i, 'order_qty', ' class="num" inputmode="decimal"') + '</td><td>' + pick(i, 'consump_unit', ['DZ', 'PC']) + '</td><td>' + inp(i, 'unit_consum', ' class="num" inputmode="decimal"') + '</td>' +
            '<td>' + esc(l.unit_name || it.unit_name || '') + (it.market_unit && it.market_unit !== (l.unit_name || it.unit_name) ? '<div class="small muted">buy in ' + esc(it.market_unit) + '</div>' : '') + '</td>' +
            '<td>' + inp(i, 'wastage_pct', ' class="num" inputmode="decimal"') + '</td>' +
            '<td class="num" data-c="q' + i + '">' + f2(r) + '</td><td><div class="ip-cell">' + inp(i, 'est_rate', ' class="num" inputmode="decimal"') +
              '<button type="button" class="btn sm ipbtn2" data-i="' + i + '" title="Compare supplier prices for this item">🔍</button></div></td>' +
            '<td class="num" data-c="v' + i + '">' + f2(Math.round(r * 10000) / 10000 * n(l.est_rate)) + '</td>' +
            '<td>' + inp(i, 'supplier', ' readonly class="ipbtn2" placeholder="choose from price list" title="Choose the supplier from the price list (13-Dec-2026: not typed)" style="cursor:pointer"') + '</td><td><input type="checkbox" data-chk="' + i + '"' + (String(l.appr_chk) === '1' ? ' checked' : '') + (locked(l) ? ' disabled' : '') + '></td>' +
            '<td><span class="pill st' + l.status_no + '">' + esc(l.approval_status || 'New') + '</span>' + (l.booking_no ? '<div class="small muted">Booked ' + esc(l.booking_no) + '</div>' : '') + '</td>' +
            '<td>' + (locked(l) ? '' : '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" title="Take this line off">✕</button>') + '</td></tr>';
        }).join('') : '<tr><td colspan="26" class="muted">No accessories line yet. Press <b>Fill from Budget</b> or <b>Add Accessories Item</b>.</td></tr>') +
        '</tbody><tfoot><tr><td colspan="19"><b>Total</b></td><td class="num"><b id="ae-tq">' + f2(tq) + '</b></td><td></td><td class="num"><b id="ae-tv">' + f2(tv) + '</b></td><td colspan="4"></td></tr></tfoot></table></div></div>' +
        '<div class="card-b muted small">Req Qty = GMT Qty ÷ 12 (per DZ) or ÷ 1 (per PC) × Unit Consumption × (1 + Wastage %) · Value = Req Qty × Rate. ' +
        '<b class="ae-warn">These quantity columns follow the fabric estimation: the old screen\'s columns for them were not captured.</b> Lines past the first step are locked.</div></div>' +
      '<datalist id="ae-colors">' + (O.colors || []).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
  }
  function refresh() {
    var tq = 0, tv = 0;
    L.forEach(function (l, i) { var r = req(l), v = Math.round(r * 10000) / 10000 * n(l.est_rate); tq += r; tv += v;
      var a = root.querySelector('[data-c="q' + i + '"]'), b = root.querySelector('[data-c="v' + i + '"]'); if (a) a.textContent = f2(r); if (b) b.textContent = f2(v); });
    document.getElementById('ae-tq').textContent = f2(tq); document.getElementById('ae-tv').textContent = f2(tv);
  }
  function post(url, body) {
    return fetch(url, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json(); });
  }
  function setItem(i, no) {
    var it = IT[no], l = L[i]; l.item_no = no || '';
    if (it) { l.item_name = it.item_name; l.unit_name = it.unit_name; l.market_unit = it.market_unit; l.category = it.category; if (!l.description) l.description = it.description || ''; }
    render();
  }
  root.addEventListener('input', function (e) { var t = e.target, i = t.getAttribute('data-i'); if (i == null || t.tagName === 'SELECT') return; L[+i][t.getAttribute('data-k')] = t.value; refresh(); });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-sel') != null) { sel[t.getAttribute('data-sel')] = t.checked; return; }
    if (t.getAttribute('data-chk') != null) { L[+t.getAttribute('data-chk')].appr_chk = t.checked ? 1 : 0; return; }
    if (t.getAttribute('data-act') === 'all') { L.forEach(function (l, i) { sel[i] = t.checked; }); render(); return; }
    var i = t.getAttribute('data-i'); if (i == null) return;
    if (t.getAttribute('data-k') === 'item_no') { setItem(+i, t.value); return; }
    L[+i][t.getAttribute('data-k')] = t.value; refresh();
  });
  function ticked() { return L.map(function (l, i) { return i; }).filter(function (i) { return sel[i]; }); }
  root.addEventListener('click', function (e) {
    var pb = e.target.closest && e.target.closest('.ipbtn2');
    if (pb) {
      if (!window.ShPrice) { toast('The price panel did not load - reload the page.', 'warn'); return; }
      var li = +pb.getAttribute('data-i'), l = L[li];
      window.ShPrice.show({ code: l['item_no'] || '', name: l['item_name'] || '', unit: l['consump_unit'] || '',
        onUse: function (row) { l.supplier = row.supplier || ''; l.est_rate = row.rate; render(); } });
      return;
    }
    var a = e.target.closest('[data-act]'); if (!a || busy || a.type === 'checkbox') return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { L.push(blank()); render(); return; }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); sel = {}; render(); return; }
    if (act === 'dup') { var t = ticked(); if (!t.length) return toast('Tick the lines to duplicate first.', 'warn'); t.forEach(function (i) { var c = JSON.parse(JSON.stringify(L[i])); c.id = null; c.status_no = 1; c.approval_status = 'New'; c.booking_no = null; L.push(c); }); sel = {}; render(); return; }
    if (act === 'copy') { var tk = ticked().filter(function (i) { return !locked(L[i]); }); if (tk.length < 2) return toast('Tick the line to copy from first, then the lines to copy to.', 'warn');
      var src = L[tk[0]]; tk.slice(1).forEach(function (i) { ['size_specification', 'gmt_size', 'color_specification', 'gmt_color', 'code', 'country'].forEach(function (k) { L[i][k] = src[k]; }); }); render(); toast('Size, colour and code copied to ' + (tk.length - 1) + ' line(s).', 'ok'); return; }
    if (act === 'fill') { post('/merch/acc-estimation/' + O.our_ref_no + '/from-budget').then(function (j) { if (!j.ok) return toast(j.msg, 'error'); if (!j.lines.length) return toast('The budget has no accessories line.', 'warn'); j.lines.forEach(function (x) { x.id = null; x.status_no = 1; x.approval_status = 'New'; L.push(x); }); render(); toast(j.lines.length + ' accessories line(s) added from the budget. Check them and press Save.', 'ok'); }); return; }
    var go = function (url, body) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok && j.code === 'NOTE_NEEDED' && !body.note) { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { body.note = nt.trim(); go(url, body); } return; } if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); L = j.lines; sel = {}; setTimeout(function () { location.reload(); }, 600); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/merch/acc-estimation/' + O.our_ref_no + '/save', { lines: L });
    if (act === 'advance') {
      var s = a.getAttribute('data-s'), ids = L.filter(function (l, i) { return l.id && String(l.status_no) === s && sel[i]; }).map(function (l) { return l.id; });
      if (!ids.length) { toast('Tick the lines at this step first.', 'warn'); return; }
      var seen = {}; L.forEach(function (l) { if (l.id) seen[l.id] = l.status_no; });
      var lab = B.steps[s].label, q = window.ShConfirm ? window.ShConfirm('Press "' + lab + '" for ' + ids.length + ' line(s)? They cannot be changed after this.', { title: lab, yes: lab, kind: 'warn' }) : Promise.resolve(confirm('Continue?'));
      q.then(function (ok) { if (ok) go('/merch/acc-estimation/' + O.our_ref_no + '/advance', { ids: ids, seen: seen }); });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.ae-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.ae-id{font-size:18px;font-weight:700}.ae-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.ae-cnt{display:flex;gap:14px;font-size:12px;color:#475569;margin-top:4px}' +
    '.ae-f{display:grid;grid-template-columns:repeat(7,1fr);gap:8px 12px}.ae-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.ae-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;font-size:13px;color:#0f172a}' +
    '.ae-grid{table-layout:fixed;width:2548px}.ae-grid input,.ae-grid select{width:100% !important;min-width:0 !important;font-size:12px;padding:4px !important;box-sizing:border-box}.ae-grid input[type=checkbox]{width:16px !important;height:16px}' +
    '.ae-grid td{padding:3px}.ae-grid th{font-size:10.5px;white-space:normal;line-height:1.2}.ae-grid tr.grp th{text-align:center;background:#eef2ff;color:#3730a3}.ae-grid tr.grp th.guess{background:#fffbeb;color:#92400e}' +
    '.ae-grid tr.lk td{background:#f8fafc}.ae-warn{color:#b45309;font-weight:600}' +
    
    '.pill{padding:2px 8px;border-radius:10px;font-size:11px;background:#eef2ff;color:#3730a3;font-weight:600;white-space:nowrap}.pill.st6{background:#dcfce7;color:#166534}.pill.st2{background:#fef9c3;color:#854d0e}';
  document.head.appendChild(st);
  render();
  if ((B.autofill || []).length && B.can_edit && !L.length) {   /* 16-Dec-2026: an empty page opens with the approved budget's lines */
    B.autofill.forEach(function (x) { x.id = null; x.status_no = 1; x.approval_status = 'New'; L.push(x); });
    render(); toast(L.length + ' line(s) came from the approved budget. Choose each supplier and press Save.', 'ok', 'Filled from the budget');
  }
})();
