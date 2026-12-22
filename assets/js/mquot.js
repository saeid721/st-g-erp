/* Quotation Entry (16-Dec-2026). The server works out every figure again when it saves (erp/quotation.py);
   the numbers here only show the same formula while typing. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('qt-boot').textContent || '{}');
  var root = document.getElementById('qt-root'), L = B.lists, busy = false, dirty = false, tab = 'fabric';
  var PCS = [['wash', 'Wash'], ['print_cost', 'Print and embroidery'], ['test_cost', 'Test'], ['freight', 'Freight'], ['others', 'Others']];
  var S = B.q || { id: null, status_no: 0, approval_status: 'New', offer_no: 1, company_no: '', qtn_date: B.today, lines: [], offers: [], history: [], size_ratio: {} };
  var ED = B.can_edit && S.status_no <= 1 && (S.status_no === 1 || !S.id);
  if (!S.id) S.lines = [blank('fabric')];
  var items = {};
  function blank(sec) { return { sec: sec, item_name: '', used_place: '', color: '', supplier: '', cons_dz: '', wastage_pct: '', unit: '', rate: '', last: null }; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f3(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }); }
  function trim(v) { var t = String(v == null ? '' : v); return t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function req(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function post(u, b, done) {
    if (busy) return; busy = true;
    fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      busy = false;
      if (!j.ok && j.code === 'NOTE_NEEDED') { var nt = window.prompt(j.msg + '\n\nNote:'); if (nt && nt.trim()) { b.note = nt.trim(); post(u, b, done); } return; }
      if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
      done(j);
    }).catch(function () { busy = false; toast('No connection to the ERP.', 'error'); });
  }
  function isFab(l) { return l.sec === 'fabric'; }
  function dz(l) { return n(l.cons_dz) * (1 + n(l.wastage_pct) / 100) * n(l.rate); }
  function cost() {
    var fab = 0, acc = 0; S.lines.forEach(function (l) { if (isFab(l)) fab += dz(l); else acc += dz(l); });
    var q = n(S.quoted_fob), o = { fab: fab / 12, acc: acc / 12, cm: n(S.eff) ? n(S.smv) * n(S.cpm) / (n(S.eff) / 100) : 0, com: q * n(S.commercial_pct) / 100, q: q, t: n(S.target_fob) };
    o.total = o.fab + o.acc + o.cm + o.com; PCS.forEach(function (p) { o.total += n(S[p[0]]); });
    o.m = q - o.total; o.mp = q ? o.m / q * 100 : 0; return o;
  }
  function opt(list, v) {
    return '<option value="">Select</option>' + list.map(function (x) { var id = typeof x === 'object' ? x.id : x, nm = typeof x === 'object' ? x.name : x; return '<option value="' + esc(id) + '"' + (String(id) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(nm) + '</option>'; }).join('') +
      (v && !list.some(function (x) { return String(typeof x === 'object' ? x.id : x) === String(v); }) ? '<option selected value="' + esc(v) + '">' + esc(v) + '</option>' : '');
  }
  var dis = ED ? '' : ' disabled';
  function fld(k, l, r, html) { return '<div><label for="qf-' + k + '">' + l + (r ? ' <b>*</b>' : '') + '</label>' + html + '</div>'; }
  function sel(k, l, list, r) { return fld(k, l, r, '<select id="qf-' + k + '" data-h="' + k + '"' + dis + '>' + opt(list, S[k]) + '</select>'); }
  function inp(k, l, r, type, extra) { var v = S[k]; if (type === 'num') v = trim(v); return fld(k, l, r, '<input id="qf-' + k + '" data-h="' + k + '" ' + (type === 'date' ? 'type="date"' : type === 'num' ? 'inputmode="decimal"' : '') + ' value="' + esc(v) + '"' + (extra || '') + dis + '>'); }
  function depts() { var b = L.buyers.filter(function (x) { return String(x.id) === String(S.buyer_id); })[0]; return b && b.buyer_no ? L.dept.filter(function (d) { return String(d.buyer_no) === String(b.buyer_no); }) : []; }
  function head() {
    return '<div class="card-b g5">' + sel('buyer_id', 'Buyer', L.buyers, 1) + sel('buyerdept_no', 'Buyer Dept.', depts(), depts().length) + sel('season', 'Season', B.seasons, 1) + sel('year', 'Year', L.years, 1) + inp('style_no', 'Style', 1) +
      sel('item_id', 'GMT Item', L.items, 1) + inp('gmt_type', 'GMT Type') + inp('gmt_qty', 'GMT Qty', 1, 'num') + inp('size_set', 'Qtn Size', 1, '', ' list="qt-sizes" placeholder="S,M,L,XL"') + sel('pack_no', 'Pack Type', L.pack, 1) +
      sel('merchandiser_id', 'Merchant', L.merchants, 1) + sel('acc_holder_no', 'Acc. Holder', L.acc_holder, 1) + inp('buyer_cp', 'Buyer CP', 1) + inp('qtn_date', 'Qtn Date', 1, 'date') + inp('qtn_deadline', 'Qtn Deadline', 1, 'date') +
      inp('del_date', 'Del Date', 1, 'date') + sel('del_mode_no', 'Del Mode', L.del_modes, 1) + sel('paymode_no', 'Pay Mode', L.pay_modes, 1) + sel('paymentterm_no', 'Pay Term', L.pay_term, 1) + inp('target_fob', 'Buyer target FOB', 0, 'num') + '</div>';
  }
  function cell(i, k, w, num) { var v = S.lines[i][k]; return '<td class="cell" style="width:' + w + 'px"><input data-l="' + i + '" data-k="' + k + '" value="' + esc(num ? trim(v) : v) + '"' + (num ? ' inputmode="decimal"' : ' style="text-align:left"') + (k === 'item_name' ? ' list="qt-items" autocomplete="off"' : '') + ' aria-label="' + k.replace('_', ' ') + '"' + dis + '></td>'; }
  function src(i) { var v = S.lines[i].nominee || ''; return '<td class="cell" style="width:92px"><select data-nocombo data-l="' + i + '" data-k="nominee" aria-label="Source"' + (ED ? '' : ' disabled') + '>' + ['', 'Own Source', 'Nominated', 'FOC'].map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td>'; }
  function lines(fab) {
    var rows = S.lines.map(function (l, i) {
      if (isFab(l) !== fab) return '';
      return '<tr>' + cell(i, 'item_name', 210) + cell(i, 'used_place', 90) + cell(i, 'color', 80) + cell(i, 'supplier', 130) + src(i) + cell(i, 'cons_dz', 70, 1) + cell(i, 'wastage_pct', 50, 1) + '<td class="num" data-t="' + i + '">' + f3(n(l.cons_dz) * (1 + n(l.wastage_pct) / 100)) + '</td>' + cell(i, 'unit', 60) +
        '<td class="num"><button type="button" class="qt-lk" data-act="price" data-i="' + i + '" title="' + esc(l.last ? l.last.supplier + ' · ' + l.last.date + ' · per ' + l.last.unit + ' · see all prices' : 'See all prices') + '">' + (l.last ? f3(l.last.rate) : '—') + '</button></td>' + cell(i, 'rate', 70, 1) +
        '<td class="num" data-a="' + i + '">' + f3(dz(l)) + '</td>' + (ED ? '<td><button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove line">×</button></td>' : '') + '</tr>'; }).join('');
    return '<div class="card-b flush"><style>.qt-ln td,.qt-ln th{padding-left:3px!important;padding-right:3px!important}.qt-ln td.cell input,.qt-ln td.cell select{padding-left:6px!important;padding-right:4px!important}.qt-ln td:first-child,.qt-ln th:first-child{min-width:170px}</style><div class="tablewrap"><table class="grid qt-ln"><thead><tr><th>Item</th><th>Used place</th><th>Color</th><th>Supplier</th><th>Source</th><th class="num">Cons/dz</th><th class="num">W%</th><th class="num">Total</th><th>Unit</th><th class="num">Last price</th><th class="num">Quoted</th><th class="num">$/dz</th>' + (ED ? '<th></th>' : '') + '</tr></thead><tbody>' + rows +
      '<tr><td colspan="11"><b>' + (fab ? 'Fabric' : 'Accessories') + ' total</b></td><td class="num"><b data-sum>' + f3(cost()[fab ? 'fab' : 'acc'] * 12) + '</b></td>' + (ED ? '<td></td>' : '') + '</tr></tbody></table></div></div>' +
      (ED ? '<div class="card-b bar"><button type="button" class="btn" data-act="add">Add row</button><button type="button" class="btn" data-act="copy">Copy from another quotation</button></div>' : '');
  }
  function sizes() { var r = S.size_ratio || {}, k = String(S.size_set || '').split(/[,\/]/).map(function (x) { return x.trim(); }).filter(Boolean); Object.keys(r).forEach(function (x) { if (k.indexOf(x) < 0) k.push(x); }); return k; }
  function body() {
    if (tab === 'fabric' || tab === 'acc') return lines(tab === 'fabric');
    if (tab === 'cost') return '<div class="card-b g5">' + inp('smv', 'SMV', 1, 'num') + inp('cpm', 'CPM ($)', 1, 'num') + inp('eff', 'Efficiency %', 1, 'num') + inp('commercial_pct', 'Commercial %', 0, 'num') + inp('quoted_fob', 'Quoted FOB', 1, 'num') + PCS.map(function (p) { return inp(p[0], p[1] + ' ($/pcs)', 0, 'num'); }).join('') + '</div><div class="card-b"><p class="muted small" style="margin:0">CM per pcs = SMV × CPM ÷ Efficiency. Commercial % is taken on the Quoted FOB.</p></div>';
    if (tab === 'size') { var k = sizes(); return '<div class="card-b">' + (k.length ? '<div class="g5">' + k.map(function (s) { return '<div><label>' + esc(s) + '</label><input data-s="' + esc(s) + '" inputmode="decimal" value="' + esc((S.size_ratio || {})[s] || '') + '"' + dis + '></div>'; }).join('') + '</div><p class="muted small">Ratio of each size, for example 1, 2, 2, 1. The order opens with GMT Qty divided by it.</p>' : '<p class="muted">Write the sizes in Qtn Size first, for example S,M,L,XL.</p>') + '</div>'; }
    return '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Offer</th><th class="num">Quoted FOB</th><th class="num">Total cost</th><th class="num">Margin</th><th>Status</th><th>Why a new offer</th><th>By</th></tr></thead><tbody><tr><td><b>' + S.offer_no + '</b> · now</td><td class="num">' + f3(S.quoted_fob) + '</td><td class="num">' + f3(cost().total) + '</td><td class="num">' + cost().mp.toFixed(2) + '%</td><td>' + esc(S.approval_status) + '</td><td>' + esc(S.offer_reason || '') + '</td><td>' + esc(S.ent_user || '') + '</td></tr>' +
      S.offers.map(function (o) { return '<tr><td>' + o.offer_no + '</td><td class="num">' + f3(o.quoted_fob) + '</td><td class="num">' + f3(o.total_cost) + '</td><td class="num">' + esc(o.margin_pct || '0') + '%</td><td>' + esc(o.approval_status) + '</td><td>' + esc(o.reason || '') + '</td><td>' + esc(o.ent_user || '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      (S.history.length ? '<div class="card-b"><label>History</label>' + S.history.filter(function (h) { return !h.field || h.field === 'status_no'; }).map(function (h) { return '<div class="kv"><span>' + esc(h.user_id) + ' · ' + esc(h.action) + '</span><span class="muted">' + esc(String(h.at || '').slice(0, 16)) + '</span></div>'; }).join('') + '</div>' : '');
  }
  function kv(l, v, c, t) { return '<div class="kv' + (t ? ' t' : '') + '"><span>' + l + '</span><span' + (c ? ' class="' + c + '"' : '') + '>' + v + '</span></div>'; }
  function costCard() {
    var c = cost(), low = c.q && c.mp < n(B.limit);
    return kv('Fabric', f3(c.fab)) + kv('Accessories', f3(c.acc)) + kv('Wash', f3(S.wash)) + PCS.slice(1).filter(function (p) { return n(S[p[0]]); }).map(function (p) { return kv(p[1], f3(S[p[0]])); }).join('') + kv('CM', f3(c.cm)) + kv('Commercial ' + (trim(S.commercial_pct) || 0) + '%', f3(c.com)) + kv('Total cost', f3(c.total), '', 1) + kv('Quoted FOB', c.q ? f3(c.q) : '—', '', 1) +
      kv('Buyer target FOB', c.t ? f3(c.t) + (c.q ? (c.q <= c.t + 0.0005 ? ' · within target' : ' · ' + f3(c.q - c.t) + ' over') : '') : '—', c.t && c.q ? (c.q <= c.t + 0.0005 ? 'ok' : 'bad') : '') + kv('Margin', c.q ? f3(c.m) + ' · ' + c.mp.toFixed(2) + '%' : '—', c.q ? (low ? 'bad' : 'ok') : '', 1) + (low ? '<p class="small bad">Margin is below the ' + esc(B.limit) + '% limit: Management must write a note.</p>' : '');
  }
  function btn(a, t) { return '<button type="button" class="btn" data-act="' + a + '">' + t + '</button>'; }
  function bar() {
    var st = S.status_no, acts = '<a class="btn" href="/merch/quotation">Quotation list</a>';
    if (S.id) { acts += (S.attach_path ? '<a class="btn" href="/static/' + esc(S.attach_path) + '" target="_blank">View file</a>' : '') + (B.can_edit ? btn('attach', 'Attachment') : '') + '<a class="btn" href="/merch/quotation/' + S.id + '/print" target="_blank">Print</a>'; }
    if (ED) acts += btn('save', 'Save') + btn('submit', 'Submit');
    if (S.id && (st === 2 || st === 3) && B.step) acts += btn('step', 'Approve') + btn('back', 'Send back');
    if (st === 4 && B.step) acts += btn('step', 'Buyer confirmed');
    if (B.can_edit && !S.merch_id && (st === 0 && S.id || st === 4 || st === 5)) acts += btn('offer', 'New offer');
    if (B.can_edit && S.id && st > 0 && !S.merch_id) acts += btn('lost', 'Lost');
    if (st === 5 && !S.merch_id && B.can_order) acts += btn('order', 'Make order');
    if (S.merch_id) acts += '<a class="btn" href="/order-sheet/merch/entry/' + S.merch_id + '">Open order ' + esc(S.our_ref) + '</a>';
    var chip = st >= 4 ? 'g' : st === 0 && S.id ? 'r' : 'y';
    return '<div class="card-b bar"><b>Qtn No: ' + esc(S.doc_no || 'auto') + '</b><span class="chip ' + chip + '">' + esc(S.approval_status) + '</span><span class="chip">Offer ' + S.offer_no + '</span>' +
      (S.id ? '<span class="muted">' + esc(B.companies[S.company_no] || '') + '</span>' : '<select data-h="company_no" style="width:130px" aria-label="Company"><option value="">Company *</option>' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (String(S.company_no) === k ? ' selected' : '') + '>' + esc(B.companies[k]) + '</option>'; }).join('') + '</select>') +
      '<span class="sp"></span>' + acts + '<input type="file" id="qt-file" hidden></div>';
  }
  function tabs() {
    var f = S.lines.filter(function (l) { return isFab(l) && l.item_name; }).length, a = S.lines.filter(function (l) { return !isFab(l) && l.item_name; }).length;
    return '<div class="card-b tabs" style="padding-bottom:0" role="tablist">' + [['fabric', 'Fabric (' + f + ')'], ['acc', 'Accessories (' + a + ')'], ['cost', 'CM and other cost'], ['size', 'Size ratio'], ['offers', 'Offers']].map(function (t) { return '<span role="tab" tabindex="0" data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-selected="true"' : '') + '>' + t[1] + '</span>'; }).join('') + '</div>';
  }
  function notes() {
    return (S.status_no === 0 && S.id ? '<div class="flash warn">Lost: ' + esc(S.lost_reason) + '</div>' : '') + (B.maker_wait ? '<div class="flash warn">You made this quotation, so another person must approve it.</div>' : '') + (S.mgmt_note ? '<div class="flash warn">Management note: ' + esc(S.mgmt_note) + '</div>' : '');
  }
  function render() {
    root.innerHTML = notes() + '<div class="card">' + bar() + head() + '</div><div class="two"><div><div class="card">' + tabs() + body() + '</div></div><div class="card"><div class="card-h">Cost per pcs (USD)</div><div class="card-b" id="qt-cost">' + costCard() + '</div></div></div>' +
      '<datalist id="qt-items"></datalist><datalist id="qt-sizes">' + B.size_sets.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>';
  }
  function live(i) {
    document.getElementById('qt-cost').innerHTML = costCard();
    if (i == null) return; var l = S.lines[i], t = root.querySelector('[data-t="' + i + '"]'), a = root.querySelector('[data-a="' + i + '"]'), s = root.querySelector('[data-sum]');
    if (t) t.textContent = f3(n(l.cons_dz) * (1 + n(l.wastage_pct) / 100)); if (a) a.textContent = f3(dz(l)); if (s) s.textContent = f3(cost()[isFab(l) ? 'fab' : 'acc'] * 12);
  }
  function fromBuyer() {       /* the buyer's usual terms: only empty fields are filled */
    req('/merch/quotation/api/buyer/' + S.buyer_id).then(function (j) {
      var d = j.defaults || {}, got = 0; Object.keys(d).forEach(function (k) { if (k !== 'from' && !S[k]) { S[k] = d[k]; got++; } });
      render(); if (got) toast(got + ' fields filled from ' + d.from + '. Check them.', 'ok');
    });
  }
  function lastPrice(i) { var l = S.lines[i]; if (!l.item_name) { l.last = null; return; } req('/merch/quotation/api/last-price?' + ['name=' + encodeURIComponent(l.item_name), 'code=' + encodeURIComponent(l.item_code || ''), 'supplier=' + encodeURIComponent(l.supplier || ''), 'unit=' + encodeURIComponent(l.unit || '')].join('&')).then(function (j) {
    l.last = j.last; var b = root.querySelector('[data-act="price"][data-i="' + i + '"]'); if (b) { b.textContent = j.last ? f3(j.last.rate) : '—'; b.title = j.last ? j.last.supplier + ' · ' + j.last.date + ' · per ' + j.last.unit + ' · see all prices' : 'See all prices'; }
  }); }
  var tm;
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), l = t.getAttribute('data-l'), s = t.getAttribute('data-s'); dirty = true;
    if (h) { S[h] = t.value; live(); }
    if (s) { S.size_ratio = S.size_ratio || {}; S.size_ratio[s] = t.value; }
    if (l != null) {
      var k = t.getAttribute('data-k'); S.lines[l][k] = t.value; live(+l);
      if (k === 'item_name') { clearTimeout(tm); var v = t.value; tm = setTimeout(function () { if (v.length < 2 || items[v]) return; req('/merch/quotation/api/items?q=' + encodeURIComponent(v)).then(function (j) { document.getElementById('qt-items').innerHTML = j.rows.map(function (r) { items[r.name] = r; return '<option value="' + esc(r.name) + '">' + esc(r.unit || '') + '</option>'; }).join(''); }); }, 250); }
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), l = t.getAttribute('data-l');
    if (t.id === 'qt-file') { if (!t.files[0]) return; var fd = new FormData(); fd.append('file', t.files[0]); fetch('/merch/quotation/' + S.id + '/attach', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) { toast(j.msg, 'error'); return; } S.attach_path = j.path; toast(j.msg, 'ok'); render(); }); return; }
    if (h === 'buyer_id') { S.buyerdept_no = ''; if (S.buyer_id) fromBuyer(); else render(); }
    if (h === 'merchandiser_id' && !S.acc_holder_no) { var m = L.merchants.filter(function (x) { return String(x.id) === String(S.merchandiser_id); })[0]; if (m && m.acc) { S.acc_holder_no = m.acc; render(); } }
    if (l != null) { var k = t.getAttribute('data-k'), r = S.lines[l]; if (k === 'item_name') { var it = items[t.value]; if (it) { r.item_code = it.code || ''; if (!r.unit) { r.unit = it.unit || ''; var u = root.querySelector('[data-l="' + l + '"][data-k="unit"]'); if (u) u.value = r.unit; } } else r.item_code = ''; } if (k === 'item_name' || k === 'supplier' || k === 'unit') lastPrice(+l); }
  });
  root.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute('data-tab')) { e.preventDefault(); e.target.click(); } });
  function save(then) {
    var b = {}; Object.keys(S).forEach(function (k) { if (['offers', 'history'].indexOf(k) < 0) b[k] = S[k]; });
    post('/merch/quotation/api/save', b, function (j) { dirty = false; if (then) then(j.id); else { toast(j.msg, 'ok'); setTimeout(function () { location.href = '/merch/quotation/' + j.id; }, 400); } });
  }
  function reload(j) { dirty = false; toast(j.msg, 'ok'); setTimeout(function () { location.href = '/merch/quotation/' + S.id; }, 500); }
  function ask(q) { var v = window.prompt(q); return v && v.trim() ? v.trim() : ''; }
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]'), a = e.target.closest('[data-act]');
    if (t) { tab = t.getAttribute('data-tab'); render(); return; }
    if (!a) return; var act = a.getAttribute('data-act'), i = +a.getAttribute('data-i'), base = '/merch/quotation/' + S.id, nt;
    if (act === 'add') { S.lines.push(blank(tab === 'fabric' ? 'fabric' : 'accessories')); render(); var x = root.querySelectorAll('[data-k="item_name"]'); if (x.length) x[x.length - 1].focus(); }
    if (act === 'del') { S.lines.splice(i, 1); dirty = true; render(); }
    if (act === 'price') { var l = S.lines[i]; if (!l.item_name) { toast('Write the item first.', 'warn'); return; } window.ShPrice.show({ code: l.item_code || '', name: l.item_name, unit: l.unit, onUse: ED ? function (r) { l.supplier = r.supplier || l.supplier; l.rate = String(r.rate); if (r.unit) l.unit = r.unit; dirty = true; render(); lastPrice(i); } : undefined }); }
    if (act === 'copy') { nt = ask('Qtn No to copy from (for example Q263-0001):'); if (!nt) return; req('/merch/quotation/api/copy?no=' + encodeURIComponent(nt)).then(function (j) { if (!j.ok) { toast(j.msg, 'error'); return; } S.lines = S.lines.filter(function (x) { return x.item_name; }).concat(j.lines); Object.keys(j.head).forEach(function (k) { if (!S[k]) S[k] = j.head[k]; }); if (!Object.keys(S.size_ratio || {}).length) S.size_ratio = j.size_ratio; dirty = true; render(); toast('Copied from ' + j.doc_no + '. Check the prices.', 'ok'); }); }
    if (act === 'save') save();
    if (act === 'submit') save(function (id) { S.id = id; post('/merch/quotation/' + id + '/advance', { seen_status: 1 }, reload); window.history.replaceState(null, '', '/merch/quotation/' + id); });
    if (act === 'attach') document.getElementById('qt-file').click();
    if (act === 'step') post(base + '/advance', { seen_status: S.status_no }, reload);
    if (act === 'back') { nt = ask('Why does it go back?'); if (nt) post(base + '/send-back', { seen_status: S.status_no, note: nt }, reload); }
    if (act === 'lost') { nt = ask('Why is it lost?'); if (nt) post(base + '/lost', { seen_status: S.status_no, note: nt }, reload); }
    if (act === 'offer') { nt = ask('Why a new offer (what did the buyer ask)?'); if (nt) post(base + '/new-offer', { seen_status: S.status_no, note: nt }, reload); }
    if (act === 'order') window.ShConfirm('Make the order from this quotation? It gets its Job No now.', { title: 'Make order', yes: 'Make order' }).then(function (y) { if (y) post(base + '/make-order', {}, function (j) { toast(j.msg, 'ok'); setTimeout(function () { location.href = '/order-sheet/merch/entry/' + j.merch_id; }, 600); }); });
  });
  window.addEventListener('beforeunload', function (e) { if (dirty && ED) { e.preventDefault(); e.returnValue = ''; } });
  render();
})();
