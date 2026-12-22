/* Order Budget screen. Figures shown while typing are a preview; the server works out and keeps the real ones. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('bg-boot').textContent || '{}');
  var root = document.getElementById('bg-root');
  var S = B.budget, busy = false;
  if (!S.lines.length && B.can_edit) S.lines = [blank()];
  if (!S.id && S.filled_from) setTimeout(function () { toast(S.lines.length + ' line(s) came from the order\'s ' + (S.filled_from === 'budget' ? 'Budget step' : 'Costing') + '. Check them and press Save.', 'ok', 'Filled from the order'); }, 300);   /* 16-Dec-2026 */

  function blank() { return { costhead_no: '', item_name: '', fab_code: '', usedplace_name: '', color: '', color_code: '', nominated: 0, supplier: '', eff_qty: S.gmt_qty || '', unit_consum: '', uom: '', wastage_pct: '', market_unit: '', rate: '', remarks: '' }; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function f4(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 }); }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function headName(id) { var h = B.heads.filter(function (x) { return String(x.id) === String(id); })[0]; return h ? h.name : ''; }
  function headType(id) { var h = B.heads.filter(function (x) { return String(x.id) === String(id); })[0]; return h ? h.type : ''; }
  var RO = !B.can_edit;

  function calcLine(l) {
    var cu = S.consum_type === 'Per Pcs' ? 1 : 12;
    var act = n(l.eff_qty) / cu * n(l.unit_consum) * (1 + n(l.wastage_pct) / 100);
    return { actual: act, value: Math.round(act * 10000) / 10000 * n(l.rate) };
  }
  function totals() {
    if (S.legacy_id) {          // old-system budget: its lines were not kept, show the stored figures
      var gq = n(S.gmt_value), st = function (k) { return n(S[k]); };
      var b0 = { fab: st('fabric_cost'), acc: st('accessories_cost'), wash: st('wash_cost'), cm: st('cm_cost'), gv: gq,
        comm: st('commercial_cost'), commis: st('commission_cost'), ait: st('ait_cost'), corp: st('corporate_cost'), def: 0, budget: st('budget_value') };
      b0.other = Math.max(0, b0.budget - b0.fab - b0.acc - b0.wash);
      b0.total = b0.budget + b0.cm + b0.comm + b0.commis + b0.ait + b0.corp; b0.surplus = S.surplus != null ? st('surplus') : gq - b0.total;
      b0.cmpcs = st('cm_per_pcs'); return b0;
    }
    var t = { fab: 0, acc: 0, wash: 0, cm: 0, other: 0 };
    S.lines.forEach(function (l) {
      var v = calcLine(l).value, id = String(l.costhead_no), ty = headType(id);
      if (id === '12') t.cm += v; else if (id === '7') t.wash += v; else if (ty === '5038000001') t.fab += v;
      else if (ty === '5038000002') t.acc += v; else t.other += v;
    });
    var gv = n(S.gmt_qty) * n(S.order_rate), pc = function (k) { return gv * n(S[k + '_pct']) / 100; };
    t.gv = gv; t.comm = pc('commercial_cost'); t.commis = pc('commission_cost'); t.ait = pc('ait_cost'); t.corp = pc('corporate_cost'); t.def = pc('deferred_cost');
    t.budget = t.fab + t.acc + t.wash + t.other;
    t.total = t.budget + t.cm + t.comm + t.commis + t.ait + t.corp + t.def;
    t.surplus = gv - t.total; t.cmpcs = n(S.gmt_qty) ? t.cm / n(S.gmt_qty) : 0;
    return t;
  }

  function ro(l, v) { return '<label>' + l + '<div class="bg-ro">' + (v == null || v === '' ? '<span class="muted">—</span>' : esc(v)) + '</div></label>'; }
  function inp(k, attrs) { return '<input data-h="' + k + '" value="' + esc(S[k] == null ? '' : S[k]) + '"' + (RO ? ' disabled' : '') + (attrs || '') + '>'; }
  var NUMK = { eff_qty: 1, unit_consum: 1, wastage_pct: 1, rate: 1 };
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function lin(i, k, attrs) { var l = S.lines[i], v = l[k] == null ? '' : (NUMK[k] ? trim(l[k]) : l[k]); return '<input data-l="' + i + '" data-k="' + k + '" value="' + esc(v) + '"' + (RO ? ' disabled' : '') + (attrs || '') + '>'; }

  function render() {
    var t = totals();
    var stepBtn = B.step ? '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>' : '';
    if (B.margin != null) stepBtn = '<span class="small" style="color:' + (B.margin_held ? '#b91c1c;font-weight:700' : '#475569') + '">Margin ' + esc(B.margin) + '%' + (B.margin_held ? ' · below the ' + esc(B.margin_limit) + '% limit: Management writes a note' : '') + '</span> ' + stepBtn;
    var wait = (!B.step && S.id && B.next_role) ? '<span class="muted small">Next step: ' + esc(B.next_role.charAt(0) + B.next_role.slice(1).toLowerCase()) + '</span>' : '';
    root.innerHTML =
      '<div class="card"><div class="card-b bg-top">' +
        '<div><div class="bg-id">' + (S.doc_no ? 'Budget ID ' + esc(S.doc_no) : 'New budget') + ' <span class="pill st' + S.status_no + '">' + esc(S.approval_status) + '</span></div>' +
        '<div class="muted small">' + esc(B.company) + ' · Job No ' + esc(S.our_ref) + ' · ' + esc(S.buyer_name || '') + ' · ' + esc(S.style || '') + '</div></div>' +
        '<div class="bg-acts">' + wait + stepBtn +
          (B.can_edit && S.id ? '<button type="button" class="btn" data-act="sync" title="Read order quantity, unit price and delivery dates again">Sync from order</button>' : '') +
          (B.can_edit ? '<button type="button" class="btn btn-primary" data-act="save">Save</button>' : '') +
          (B.can_edit && S.id ? '<button type="button" class="btn danger" data-act="remove">Remove</button>' : '') +
          (S.id ? '<a class="btn" target="_blank" rel="noopener" href="/merch/budget/' + S.id + '/report" title="Printable A4 executive report with sign-off boxes">Executive Report</a>' : '') +
          '<a class="btn" href="/merch/budget">Register</a></div>' +
      '</div></div>' +
      '<div class="bg-row">' +
        '<div class="card"><div class="card-h"><h3>Order</h3></div><div class="card-b bg-f g4">' +
          ro('Job No', S.our_ref) + ro('Buyer', S.buyer_name) + ro('Buyer Dept', S.buyerdept_name) + ro('Season', S.season_name) +
          ro('Style', S.style) + ro('GMT Item', S.gmt_item) + ro('Merchandiser', S.merchandiser) + ro('A/C Holder', S.ac_holder) +
          ro('Order Type', S.order_type) + ro('First Del Date', S.first_del_date) + ro('Last Del Date', S.last_del_date) + ro('SMV', S.smv) +
          ro('Total GMT Qty', f4(S.gmt_qty)) + ro('Rate', f4(S.order_rate)) + ro('Total GMT Value', f2(t.gv)) + ro('Approved by', [S.check_by, S.approve_by, S.final_approve_by].filter(Boolean).join(' · ')) +
        '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Budget</h3></div><div class="card-b bg-f g4">' +
          '<label>Budget No' + inp('budget_sl', ' placeholder="your number"') + '</label>' +
          '<label>Budget Date' + inp('budget_date', ' type="date"') + '</label>' +
          '<label>Unit Con<select data-h="consum_type"' + (RO ? ' disabled' : '') + '>' + B.consum.map(function (c) { return '<option' + (c === S.consum_type ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
          '<label>Contract No' + inp('contract_no') + '</label>' +
          '<label>IE Cost Effi %' + inp('ie_costing_effi', ' inputmode="decimal"') + '</label>' +
          '<label>BEP Effi %' + inp('bep_efficiency', ' inputmode="decimal"') + '</label>' +
          '<label>EPM' + inp('epm', ' inputmode="decimal"') + '</label>' +
          '<label>CPM' + inp('cpm', ' inputmode="decimal"') + '</label>' +
          '<label>Margin' + inp('margin', ' inputmode="decimal"') + '</label>' +
          '<label>TNA JOB NO' + inp('tnajob_no') + '</label>' +
          '<label>Quotation No' + inp('qtn_no') + '</label>' +
          '<label>Note' + inp('note') + '</label>' +
        '</div></div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>Budget Detail</h3><div class="spacer"></div>' +
        (RO ? '' : '<button type="button" class="btn sm" data-act="add">Add line</button>') + '</div>' +
        '<div class="card-b flush"><div class="tablewrap"><table class="grid bg-grid"><colgroup><col style="width:34px"><col style="width:130px"><col><col><col style="width:80px"><col style="width:80px"><col style="width:60px"><col style="width:40px"><col><col style="width:80px"><col style="width:80px"><col style="width:56px"><col style="width:56px"><col style="width:84px"><col style="width:64px"><col style="width:70px"><col style="width:84px"><col style="width:34px"></colgroup><thead><tr><th>SL</th><th>Cost Head Name</th><th>Item Name</th><th>Description/Fabric Code</th><th>Used Place</th><th>Color</th><th>Code</th><th title="Nominated supplier">N.S</th><th>Supplier Name</th>' +
          '<th class="num">Eff. Qty</th><th class="num">Unit Consumption</th><th>Unit</th><th class="num">W%</th><th class="num">Actual Qty</th><th>Market Unit</th><th class="num">Rate</th><th class="num">Value</th><th></th></tr></thead><tbody>' +
          S.lines.map(function (l, i) {
            var c = calcLine(l);
            return '<tr><td>' + (i + 1) + '</td>' +
              '<td><select data-l="' + i + '" data-k="costhead_no"' + (RO ? ' disabled' : '') + '><option value="">Choose</option>' + B.heads.map(function (h) { return '<option value="' + esc(h.id) + '"' + (String(h.id) === String(l.costhead_no) ? ' selected' : '') + '>' + esc(h.name) + '</option>'; }).join('') + '</select></td>' +
              '<td>' + lin(i, 'item_name') + '</td><td>' + lin(i, 'fab_code') + '</td><td>' + lin(i, 'usedplace_name') + '</td><td>' + lin(i, 'color') + '</td><td>' + lin(i, 'color_code') + '</td>' +
              '<td><input type="checkbox" data-l="' + i + '" data-k="nominated"' + (l.nominated ? ' checked' : '') + (RO ? ' disabled' : '') + '></td>' +
              '<td><div class="ip-cell">' + lin(i, 'supplier') +
                '<button type="button" class="btn sm ipbtn" data-i="' + i + '" title="Compare what each supplier has quoted or been paid for this item">🔍</button></div></td>' +
              '<td>' + lin(i, 'eff_qty', ' class="num" inputmode="decimal"') + '</td><td>' + lin(i, 'unit_consum', ' class="num" inputmode="decimal"') + '</td>' +
              '<td>' + lin(i, 'uom') + '</td><td>' + lin(i, 'wastage_pct', ' class="num" inputmode="decimal"') + '</td>' +
              '<td class="num" data-c="act' + i + '">' + f4(c.actual) + '</td><td>' + lin(i, 'market_unit') + '</td>' +
              '<td>' + lin(i, 'rate', ' class="num" inputmode="decimal"') + '</td><td class="num" data-c="val' + i + '">' + f2(c.value) + '</td>' +
              '<td>' + (RO ? (B.mgmt_line && l.id ? '<button type="button" class="btn sm" data-act="mline" data-i="' + i + '" title="Management: change rate / consumption before approving">Change</button>' : '') : '<button type="button" class="btn sm" data-act="del" data-i="' + i + '" title="Remove line">✕</button>') + '</td></tr>';
          }).join('') +
        '</tbody></table></div></div>' +
        (S.legacy_id ? '<div class="card-b"><div class="flash warn" style="margin:0">This budget came from the old system. Its detail lines were not kept there, so the figures below are the stored totals and the budget is read-only. Approval steps still work.</div></div>' : '') +
        '<div class="card-b muted small">Actual Qty = Eff. Qty ÷ ' + (S.consum_type === 'Per Pcs' ? '1' : '12') + ' × Unit Consumption × (1 + W%) · Value = Actual Qty × Rate</div></div>' +
      materialsCard() +
      '<div class="card"><div class="card-h"><h3>Cost summary</h3><span class="hint">worked out from the lines</span></div><div class="card-b bg-f g5" id="bg-sum">' + summary(t) + '</div></div>' +
      (S.history && S.history.length ? '<div class="card"><div class="card-h"><h3>History</h3></div><div class="card-b flush"><table class="grid"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Field</th><th>From</th><th>To</th></tr></thead><tbody>' +
        S.history.map(function (h) { return '<tr><td class="small">' + esc(h.at) + '</td><td>' + esc(h.user_id) + '</td><td>' + esc(h.action) + '</td><td>' + esc((h.field || '').replace('our_ref', 'job_no')) + '</td><td>' + esc(h.old_value || '') + '</td><td>' + esc(h.new_value || '') + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>' : '');
  }
  function pct(k, label) { return '<label>' + label + ' %<input data-h="' + k + '_pct" value="' + esc(S[k + '_pct'] == null ? '' : S[k + '_pct']) + '" inputmode="decimal"' + (RO ? ' disabled' : '') + '></label>'; }
  function materialsCard() {
    var M = B.materials || { fabric: [], acc: [], fab_total: 0, acc_total: 0 };
    var rows = M.fabric.concat(M.acc || []);
    if (!rows.length) return '<div class="card"><div class="card-h"><h3>Fabric &amp; Accessories — from estimation</h3></div>' +
      '<div class="card-b muted small">No estimation was imported for this Job No, so there is nothing to line up against the budget.</div></div>';
    return '<div class="card"><div class="card-h"><h3>Fabric &amp; Accessories — from estimation</h3>' +
      '<span class="hint">' + rows.length + ' line(s) · fabric ' + f2(M.fab_total) + ' · accessories ' + f2(M.acc_total) + '</span></div>' +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>#</th><th>Item / Code</th><th>Description</th>' +
      '<th>Used Place</th><th>Colour</th><th class="num">Order Qty</th><th class="num">Unit Cons</th><th>Unit</th>' +
      '<th class="num">Required</th><th class="num">W%</th><th class="num">Rate</th><th class="num">Value</th>' +
      '<th>Supplier</th><th>Est. Status</th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        return '<tr><td>' + (i + 1) + '</td>' +
          '<td><div class="ip-cell"><b>' + esc(r.fab_code || r.item_name || '') + '</b>' +
            '<button type="button" class="btn sm ipm" data-mi="' + i + '" title="Compare supplier prices">🔍</button></div></td>' +
          '<td class="small">' + esc(r.fab_detail || r.description || '') + '</td>' +
          '<td>' + esc(r.usedplace_name || '') + '</td><td>' + esc(r.color || '') + '</td>' +
          '<td class="num">' + f4(r.order_qty) + '</td><td class="num">' + f4(r.unit_consum) + '</td>' +
          '<td>' + esc(r.consump_unit || '') + '</td><td class="num">' + f4(r.required_qty) + '</td>' +
          '<td class="num">' + f4(r.wastage_pct) + '</td><td class="num">' + f4(r.est_rate) + '</td>' +
          '<td class="num">' + f2(r.est_value) + '</td><td class="small">' + esc(r.supplier || '') + '</td>' +
          '<td class="small">' + esc(r.approval_status || '') + '</td></tr>';
      }).join('') +
      '</tbody></table></div></div></div>';
  }
  function summary(t) {
    return ro('Fabric Cost', f2(t.fab)) + ro('Accessories Cost', f2(t.acc)) + ro('Wash Cost', f2(t.wash)) + ro('Other Cost', f2(t.other)) + ro('Budget Value', f2(t.budget)) +
      pct('commercial_cost', 'Commercial Cost') + pct('commission_cost', 'Commission Cost') + pct('ait_cost', 'AIT Cost') + pct('corporate_cost', 'Corporate Cost') + pct('deferred_cost', 'Deferred Cost') +
      ro('Commercial', f2(t.comm)) + ro('Commission', f2(t.commis)) + ro('AIT', f2(t.ait)) + ro('Corporate', f2(t.corp)) + ro('Deferred', f2(t.def)) +
      ro('CM Cost', f2(t.cm)) + ro('CM / Pcs', f4(t.cmpcs)) + ro('Total Cost', f2(t.total)) + ro('Total GMT Value', f2(t.gv)) +
      '<label>Surplus<div class="bg-ro ' + (t.surplus < 0 ? 'neg' : 'pos') + '">' + f2(t.surplus) + '</div></label>';
  }
  function refreshNumbers() {
    S.lines.forEach(function (l, i) {
      var c = calcLine(l), a = root.querySelector('[data-c="act' + i + '"]'), v = root.querySelector('[data-c="val' + i + '"]');
      if (a) a.textContent = f4(c.actual); if (v) v.textContent = f2(c.value);
    });
    var box = document.getElementById('bg-sum'), foc = document.activeElement, key = foc && foc.getAttribute('data-h');
    if (box) { box.innerHTML = summary(totals()); if (key) { var x = box.querySelector('[data-h="' + key + '"]'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } } }
  }

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { j._status = r.status; return j; }); });
  }
  function apply(j) {
    if (j.budget) { S = j.budget; B.budget = S; }
    if (j.id && !location.pathname.match(/\/merch\/budget\/\d+/)) { location.href = '/merch/budget/' + j.id; return; }
    location.reload();
  }
  function payload() {
    var p = { id: S.id, mid: S.merch_id, lines: S.lines };
    ['budget_sl', 'budget_date', 'contract_no', 'consum_type', 'tnajob_no', 'qtn_no', 'note', 'epm', 'cpm', 'margin', 'ie_costing_effi', 'bep_efficiency',
      'commercial_cost_pct', 'commission_cost_pct', 'ait_cost_pct', 'corporate_cost_pct', 'deferred_cost_pct'].forEach(function (k) { p[k] = S[k]; });
    return p;
  }

  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), l = t.getAttribute('data-l');
    if (h) { S[h] = t.value; if (h === 'consum_type') { render(); return; } refreshNumbers(); }
    if (l != null) { var k = t.getAttribute('data-k'); S.lines[+l][k] = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value; refreshNumbers(); }
  });
  root.addEventListener('change', function (e) { var t = e.target; if (t.getAttribute('data-h') === 'consum_type') { S.consum_type = t.value; render(); } if (t.getAttribute('data-k') === 'costhead_no') refreshNumbers(); });
  function compare(code, name, unit, onUse) {
    if (!window.ShPrice) { toast('The price panel did not load - reload the page.', 'warn'); return; }
    window.ShPrice.show({ code: code || '', name: name || '', unit: unit || '', onUse: onUse });
  }
  root.addEventListener('click', function (e) {
    var pb = e.target.closest && e.target.closest('.ipbtn');
    if (pb) {
      var li = +pb.getAttribute('data-i'), L = S.lines[li];
      compare(L.fab_code, L.item_name, L.uom || L.market_unit, function (row) {
        L.supplier = row.supplier || '';
        L.rate = row.rate;
        if (row.unit && !L.market_unit) L.market_unit = row.unit;
        render();
      });
      return;
    }
    var mb = e.target.closest && e.target.closest('.ipm');
    if (mb) {
      var M = B.materials || { fabric: [], acc: [] };
      var r = M.fabric.concat(M.acc || [])[+mb.getAttribute('data-mi')] || {};
      compare(r.fab_code || r.item_no, r.fab_detail || r.description || r.item_name, r.consump_unit, null);
      return;
    }
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { S.lines.push(blank()); render(); return; }
    if (act === 'del') { S.lines.splice(+a.getAttribute('data-i'), 1); render(); return; }
    var go = function (url, body, done) { busy = true; post(url, body).then(function (j) { busy = false; if (!j.ok && j.code === 'NOTE_NEEDED' && !body.note) { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { body.note = nt.trim(); go(url, body, done); } return; } if (!j.ok) { toast(j.msg || 'Could not save.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { (done || apply)(j); }, 500); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/merch/budget/api/save', payload());
    if (act === 'sync') go('/merch/budget/' + S.id + '/sync');
    if (act === 'mline') { var bl = S.lines[+a.getAttribute('data-i')], nr = window.prompt('New rate for ' + (bl.item_name || 'this line') + ' (now ' + bl.rate + ', empty = keep):'); if (nr === null) return; var nc = window.prompt('New unit consumption (now ' + bl.unit_consum + ', empty = keep):'); if (nc === null) return; if (!nr && !nc) return; var why = window.prompt('Why does the line change?'); if (!why || !why.trim()) return; go('/merch/budget/' + S.id + '/line', { id: bl.id, rate: nr, unit_consum: nc, note: why.trim() }); return; }
    if (act === 'advance') {
      var ask = window.ShConfirm ? window.ShConfirm('Press "' + B.step.label + '" for this budget? It cannot be changed after this step.', { title: B.step.label, yes: B.step.label, kind: 'warn' }) : Promise.resolve(confirm('Continue?'));
      ask.then(function (ok) { if (ok) go('/merch/budget/' + S.id + '/advance', { seen_status: S.status_no }); });
    }
    if (act === 'remove') {
      var q = window.ShConfirm ? window.ShConfirm('Remove this budget? It is kept as inactive and can be seen in the history.', { title: 'Remove budget', yes: 'Remove', kind: 'danger' }) : Promise.resolve(confirm('Remove?'));
      q.then(function (ok) { if (ok) go('/merch/budget/' + S.id + '/remove', {}, function () { location.href = '/merch/budget'; }); });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.bg-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.bg-id{font-size:18px;font-weight:700}.bg-acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.bg-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:1100px){.bg-row{grid-template-columns:1fr}}' +
    '.bg-f{display:grid;gap:8px 12px}.bg-f.g4{grid-template-columns:repeat(4,1fr)}.bg-f.g5{grid-template-columns:repeat(5,1fr)}.bg-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}' +
    '.bg-f input,.bg-f select{width:100%}.bg-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;min-height:30px;color:#0f172a;font-size:13px}.bg-ro.neg{color:#b91c1c;font-weight:700}.bg-ro.pos{color:#166534;font-weight:700}' +
    '.bg-grid{table-layout:fixed;width:100%;min-width:1250px}.bg-grid input,.bg-grid select{width:100% !important;min-width:0 !important;max-width:100%;font-size:12px;padding:4px !important;box-sizing:border-box}.bg-grid input[type=checkbox]{width:16px !important;height:16px}.bg-grid td.num{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bg-grid td{padding:3px 3px}.bg-grid th{font-size:10.5px;white-space:normal;line-height:1.2}.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}' +
    '.pill.st5,.pill.st6{background:#dcfce7;color:#166534}.pill.st4{background:#fef9c3;color:#854d0e}.btn.danger{color:#b91c1c}';
  document.head.appendChild(st);
  render();
})();
