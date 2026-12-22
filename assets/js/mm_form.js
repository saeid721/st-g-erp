/* Entry forms of the merchandising modules (16-Dec-2026). The form is drawn from the description the server sends
   (erp/mmodforms.py); the server checks and calculates everything again when it saves. */
window.MM = (function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'The server did not answer. Reload the page.' }; }); }, function () { return { ok: false, msg: 'No connection to the server.' }; });
  }
  function toast(msg, bad) {
    var t = document.createElement('div'); t.className = 'mm-toast' + (bad ? ' r' : ''); t.textContent = msg; t.setAttribute('role', 'status');
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, bad ? 6500 : 2600);
  }
  function ask(o) {       /* a small window with one note (and sometimes one figure) */
    var d = document.createElement('div'); d.className = 'mm-ask';
    d.innerHTML = '<div role="dialog"><h4>' + esc(o.title) + '</h4>' + (o.num ? '<label>' + esc(o.num) + '</label><input class="n" inputmode="decimal" value="' + esc(o.numv) + '">' : '') +
      '<label>' + esc(o.label || 'Note') + (o.req ? ' <b>*</b>' : '') + '</label><textarea></textarea><p hidden></p><div class="x"><button type="button" class="btn c">Cancel</button><button type="button" class="btn g">' + esc(o.button) + '</button></div></div>';
    document.body.appendChild(d);
    var t = d.querySelector('textarea'), p = d.querySelector('p'), g = d.querySelector('.g'); t.focus();
    d.querySelector('.c').onclick = function () { d.remove(); };
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') d.remove(); });
    g.onclick = function () {
      if (o.req && !t.value.trim()) { p.hidden = false; p.textContent = (o.label || 'Note') + ' is required.'; return; }
      g.disabled = true;
      o.go(t.value.trim(), o.num ? d.querySelector('.n').value : null).then(function (r) { g.disabled = false; if (!r.ok) { p.hidden = false; p.textContent = r.msg; } });
    };
  }
  return { esc: esc, post: post, toast: toast, ask: ask };
})();

(function () {
  'use strict';
  var el = document.getElementById('mm-boot'); if (!el) return;
  var B = JSON.parse(el.textContent), S = B.spec, D = B.doc, root = document.getElementById('mm-root'), esc = MM.esc, dirty = false;
  var old = D && D.src === 'old', locked = old ? (D.old_cols || '').split(',') : [], HID = S.hidden || [];
  var V = {}, G = {};

  var C = B.copy || {};
  S.fields.forEach(function (f) { V[f.k] = D ? D[f.k] : C[f.k] != null ? C[f.k] : (f.default === 'today' ? B.today : f.default); });
  HID.forEach(function (k) { V[k] = D ? D[k] : C[k] != null ? C[k] : null; });
  (S.grids || []).forEach(function (g) { G[g.k] = D || C[g.k] && C[g.k].length ? ((D || C)[g.k] || []).map(function (r) { return Object.assign({}, r); }) : (g.fixed || g.split ? [] : [{}]); });

  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function none(v) { return v == null || v === ''; }
  function money(v) { return none(v) ? '—' : n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function plain(v) { return none(v) ? '—' : n(v).toLocaleString('en-US', { maximumFractionDigits: 4 }); }
  function can(f) { return B.edit && !f.ro && !(old && locked.indexOf(f.k) >= 0); }

  function ctl(f, v, attr, on) {
    v = v == null ? '' : v;
    var a = attr + (on ? '' : ' disabled') + ' aria-label="' + esc(f.label) + '"';
    if (f.t === 'select') {
      var has = false, h = '<option value=""></option>';
      (f.opts || B.lists[f.lov] || []).forEach(function (x) {
        var k = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x, s = String(k) === String(v); has = has || s;
        h += '<option value="' + esc(k) + '"' + (s ? ' selected' : '') + '>' + esc(t) + '</option>';
      });
      if (v !== '' && !has) h += '<option selected>' + esc(v) + '</option>';
      return '<select ' + a + '>' + h + '</select>';
    }
    if (f.t === 'area') return '<textarea ' + a + '>' + esc(v) + '</textarea>';
    return '<input ' + a + ' value="' + esc(f.t === 'date' ? String(v).slice(0, 10) : v) + '"' +
      (f.t === 'date' ? ' type="date"' : f.t === 'num' ? ' inputmode="decimal"' : f.t === 'lov' && on ? ' autocomplete="off" placeholder="Type to search"' : '') + '>';
  }

  function btn(a, t) { return '<button type="button" class="btn" data-a="' + a + '">' + esc(t) + '</button>'; }
  function head() {
    var h = '<div class="mf-bar no-print">', s = B.steps || {}, st = D && (D.sample_status || D.approval_status);
    if (D && D.doc_no) h += '<span class="mf-no">' + esc(D.doc_no) + '</span>';
    if (st) h += '<span class="mr-chip ' + (/reject|query/i.test(st) ? 'r' : /draft/i.test(st) ? '' : /approved|received by acc|delivered/i.test(st) ? 'g' : 'y') + '">' + esc(st) + '</span>';
    if (old) h += '<span class="mf-lock">From the old system' + (S.setup && B.edit ? '. Only empty fields can be filled.' : ', read-only') + '</span>';
    if (s.wait) h += '<span class="mf-lock">' + esc(s.wait) + '</span>';
    h += '<span class="mr-sp"></span><a class="btn" href="/merch/m/' + B.key + '">Register</a>';
    if (D && !S.setup) h += btn('print', 'Print');
    if (D && D.attach_path) h += '<a class="btn" target="_blank" href="/merch/m/' + B.key + '/' + D.id + '/file">File</a>';
    if (S.sheet && B.edit) h += btn('sheet-get', 'Count Sheet') + btn('sheet-put', 'Upload Count') + '<input type="file" id="mm-sheet" hidden accept=".xlsx">';
    if (D && S.attach && !old) h += btn('attach', 'Attach') + '<input type="file" id="mm-file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.docx">';
    if (D && B.key === 'sample') h += '<a class="btn" href="/merch/m/sample/new?copy=' + D.id + '">Copy</a>' + (D.our_ref || D.style ? '<a class="btn" target="_blank" href="/merch/m/sample-history?q=' + encodeURIComponent(String(D.our_ref || D.style).split(',')[0].trim()) + '">History</a>' : '') + (old || B.edit ? '' : '<a class="btn" href="/store/requisition/new?sample=' + D.id + '">Store Requisition</a>');
    if (B.receive) h += '<a class="btn" href="/procurement/receive/' + D.id + '">Receive Goods</a>';
    if (B.bill) h += '<a class="btn" href="/merch/m/purchase-bill/new?wo=' + D.id + '">Enter Bill</a>';
    if (s.cancel) h += btn('cancel', s.cancel);
    if (s.back) h += btn('back', 'Send Back');
    (s.next || []).forEach(function (t) { h += '<button type="button" class="btn" data-to="' + esc(t) + '">' + esc(t) + '</button>'; });
    if (s.step) h += btn('step', s.step);
    if (B.edit) h += btn('save', 'Save');
    h += '</div>';
    if (B.ladder && B.ladder.length) h += '<div class="mf-steps no-print">' + B.ladder.map(function (x) { return '<i class="' + (x.done ? 'd' : x.now ? 'n' : '') + '">' + (x.done ? '✓ ' : '') + esc(x.who) + '</i>'; }).join('') + '</div>';
    if (D && D.cancel_note) h += '<div class="mf-back"><b>' + esc(D.approval_status) + ' by ' + esc(D.cancel_by) + ':</b> ' + esc(D.cancel_note) + '</div>';
    if (D && D.back_note) h += '<div class="mf-back"><b>Sent back by ' + esc(D.back_by) + ':</b> ' + esc(D.back_note) + '</div>';
    return h;
  }

  function fields() {
    return '<div class="card"><div class="mf-g">' + S.fields.map(function (f) {
      return '<div class="' + (f.wide ? 'w' : '') + '"><label>' + esc(f.label) + (f.req ? ' <b>*</b>' : '') + '</label>' + ctl(f, V[f.k], 'data-f="' + f.k + '"', can(f)) + '</div>';
    }).join('') + '</div></div>';
  }

  function cellOf(g, c, r, edit) {
    var on = edit && !c.ro, num = c.t === 'num' ? 'num ' : '';
    if (on) return '<td class="' + num + '"><div style="min-width:' + (c.w || 100) + 'px">' + ctl(c, r[c.k], 'data-g="' + g.k + '" data-k="' + c.k + '"', true) + '</div></td>';
    return '<td class="' + num + 'ro" data-ro="' + c.k + '" title="' + esc(r[c.k]) + '">' + (none(r[c.k]) ? '<span class="na">—</span>' : c.t === 'num' ? plain(r[c.k]) : esc(r[c.k])) + '</td>';
  }
  function grid(g) {
    var edit = B.edit && !old, book = g.fixed || g.split, rows = G[g.k], ach = B.achieved && g.k === 'lines';
    var h = '<h3>' + esc(g.title) + (edit && !book ? '<button type="button" class="btn sm no-print" data-add="' + g.k + '">+ Add line</button>' : '') + (edit && B.key === 'sample' && g.k === 'trims' ? ' <button type="button" class="btn sm no-print" data-a="bom">Take from BOM</button>' : '') + '</h3><div class="tablewrap"><table class="grid mf-t"><thead><tr><th style="width:34px">SL</th>' +
      g.cols.map(function (c) { return '<th class="' + (c.t === 'num' ? 'num' : '') + '">' + esc(c.label) + (c.req && edit ? ' *' : '') + '</th>'; }).join('') +
      (ach ? '<th class="num">Achieved (USD)</th><th class="num">%</th>' : '') + (edit && !g.fixed ? '<th></th>' : '') + '</tr></thead><tbody>';
    if (!rows.length) h += '<tr><td colspan="' + (g.cols.length + 4) + '" class="mr-none">' + (book && edit ? 'Choose the booking; its items come here.' : 'No lines.') + '</td></tr>';
    rows.forEach(function (r, i) {
      h += '<tr data-r="' + i + '"><td>' + (i + 1) + '</td>' + g.cols.map(function (c) { return cellOf(g, c, r, edit); }).join('');
      if (ach) { var a = B.achieved[r.kind + '|' + r.name]; h += '<td class="num">' + money(a) + '</td><td class="num">' + (a != null && n(r.amount) ? (a / n(r.amount) * 100).toFixed(1) + '%' : '—') + '</td>'; }
      if (edit && !g.fixed) h += '<td style="white-space:nowrap">' + (g.split ? '<button type="button" class="btn sm" data-copy="' + g.k + '">+ Country</button> ' : '') + '<button type="button" class="btn sm" data-del="' + g.k + '" title="Remove this line">×</button></td>';
      h += '</tr>';
    });
    return '<div class="card" data-grid="' + g.k + '">' + h + '</tbody></table></div></div>';
  }

  function sums() {
    if (!S.calc || !S.calc.length) return '';
    var c = {}, q = ['sample', 'sample-qc', 'mini-marker'].indexOf(B.key) >= 0 ? plain : money;
    if ((B.key === 'service-bill' || B.key === 'internal-pi' || B.key === 'purchase-bill')) {
      c.amount = 0;
      G.lines.forEach(function (l) { if (!none(l.qty) && !none(l.rate)) l.amount = Math.round(n(l.qty) * n(l.rate) * 100) / 100; c.amount += n(l.amount); });
      c.charge_total = G.charges.reduce(function (a, x) { return a + n(x.amount); }, 0); c.total = c.amount + c.charge_total;
      c.local_total = /^(taka|bdt)/i.test(V.currency || '') ? c.total : n(V.ex_rate) ? c.total * n(V.ex_rate) : null;
    } else if (B.key === 'rate-correction') {
      c.total_value = 0; G.lines.forEach(function (l) { l.amount = none(l.rate) ? null : Math.round((n(l.rate) - n(l.old_rate)) * n(l.rcv_qty) * 100) / 100; c.total_value += n(l.amount); });
    } else if (B.key === 'fabric-qc') {
      c.total_pass = c.total_reject = 0; G.lines.forEach(function (l) { c.total_pass += n(l.qty); c.total_reject += n(l.reject); });
    } else if (['opening-balance', 'purchase-return', 'delivery-challan', 'fg-receive', 'store-transfer', 'inter-company', 'floor-return', 'gate-in', 'material-loan', 'loan-return', 'item-conversion', 'loan-opening', 'gate-return'].indexOf(B.key) >= 0) {
      c.total_qty = c.total_value = c.total_ctn = 0;
      G.lines.forEach(function (l) { l.amount = none(l.qty) || none(l.rate) ? null : Math.round(n(l.qty) * n(l.rate) * 100) / 100; c.total_qty += n(l.qty); c.total_value += n(l.amount); c.total_ctn += n(l.cartons); });
    } else if (B.key === 'work-order' && !old) {
      c.amount = c.vat_total = 0;
      G.lines.forEach(function (l) {
        l.amount = none(l.qty) || none(l.rate) ? null : Math.round(n(l.qty) * n(l.rate) * 100) / 100; c.amount += n(l.amount); c.vat_total += Math.round(n(l.amount) * n(l.vat_pct)) / 100;
        if (B.edit) l.up_pct = n(l.last_rate) && n(l.rate) > n(l.last_rate) ? Math.round((n(l.rate) / n(l.last_rate) - 1) * 10000) / 100 : null;
      });
      c.total = c.amount + c.vat_total; c.local_total = /^(taka|bdt)/i.test(V.currency || '') ? c.total : n(V.ex_rate) ? c.total * n(V.ex_rate) : null;
    } else if (B.key === 'sample') {
      c.qty = B.edit ? G.lines.reduce(function (a, x) { return a + n(x.qty); }, 0) : D.qty; c.prod_qty = D ? D.prod_qty : null;
      c.balance = none(c.qty) ? null : n(c.qty) - n(c.prod_qty);
    } else if (B.key === 'sample-qc') {
      c = { pass_qty: 0, reject_qty: 0 }; G.lines.forEach(function (l) { c.pass_qty += n(l.pass_qty); c.reject_qty += n(l.reject_qty); });
    } else if (B.key === 'mini-marker') {
      c.kg_dz = 0; G.lines.forEach(function (l) {
        var r = n(l.pcs) ? 12 / n(l.pcs) * (1 + n(l.waste_pct) / 100) : 0, ok = r && n(l.length_in) && n(l.width_in);
        l.yds_dz = ok ? Math.round(n(l.length_in) / 36 * r * 10000) / 10000 : null;
        l.kg_dz = ok && n(l.gsm) ? Math.round(n(l.length_in) * n(l.width_in) * 0.0254 * 0.0254 * n(l.gsm) / 1000 * r * 10000) / 10000 : null; c.kg_dz += n(l.kg_dz);
      });
    } else if (B.key === 'local-doc' && B.edit && D) c = { used_value: D.used_value, lc_balance: n(V.bblc_val) - n(D.used_value) - n(V.invoice_value), mrr_value: D.mrr_value };
    else c = D || {};
    return S.calc.map(function (f) { return '<div>' + esc(f.label) + '<b' + (f.k === 'lc_balance' && n(c[f.k]) < 0 ? ' style="color:#c62828"' : '') + '>' + q(c[f.k]) + '</b></div>'; }).join('') +
      (D && D.audited_value ? '<div>Audited value<b>' + money(D.audited_value) + '</b></div>' : '');
  }

  function tail() {
    var h = '';
    (B.links || []).forEach(function (b) {
      h += '<div class="card"><h3>' + esc(b.title) + '</h3><div class="tablewrap"><table class="grid mf-t"><thead><tr>' + b.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (b.rows.length ? b.rows.map(function (r) { return '<tr>' + r.v.map(function (v, i) { return '<td>' + (i ? esc(/^(Total|Value)$/.test(b.cols[i]) ? money(v) : none(v) ? '—' : v) : '<a href="' + esc(r.url) + '"><b>' + esc(v) + '</b></a>') + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="9" class="mr-none">None yet.</td></tr>') + '</tbody></table></div></div>';
    });
    if (D && D.rcv_date) h += '<div class="card"><div class="mf-sum"><div>Received<b>' + esc(D.rcv_date) + '</b></div><div>Received by<b>' + esc(D.rcv_by || '—') + '</b></div><div>Concern person<b>' + esc(D.rcv_person || '—') + '</b></div><div>Note<b>' + esc(D.rcv_note || '—') + '</b></div></div></div>';
    if (B.store && B.store.length) h += '<div class="card"><h3>Store requisition</h3><div class="tablewrap"><table class="grid mf-t"><thead><tr><th>Req ID</th><th>Date</th><th class="num">Req Qty</th><th>Status</th></tr></thead><tbody>' +
      B.store.map(function (m) { return '<tr><td><a href="/store/requisition/' + m.id + '"><b>' + esc(m.req_id) + '</b></a></td><td>' + esc(m.requisition_date) + '</td><td class="num">' + plain(m.qty) + '</td><td>' + esc(m.approval_status || '—') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    if (B.made && B.made.length) h += '<div class="card"><h3>Production</h3><div class="tablewrap"><table class="grid mf-t"><thead><tr><th>Date</th><th>Style</th><th>Concern Person</th><th class="num">Qty</th><th class="num">Balance</th><th class="num">Man Power</th><th class="num">Man Hour</th><th>Remarks</th></tr></thead><tbody>' +
      B.made.map(function (m) {
        return '<tr><td>' + esc(m.prod_date) + '</td><td>' + esc(m.style || '—') + '</td><td>' + esc(m.concern_person || '—') + '</td><td class="num">' + plain(m.prod_qty) + '</td><td class="num">' + plain(m.balance) + '</td><td class="num">' + plain(m.manpower) + '</td><td class="num">' + plain(m.work_manhour) + '</td><td>' + esc(m.remarks || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    if (B.trail && B.trail.length) h += '<div class="card no-print"><h3>History</h3><div style="padding:8px 14px 12px;font-size:12.5px;line-height:1.9">' +
      B.trail.map(function (t) { return esc(t.at) + ' · <b>' + esc(t.user_id) + '</b> · ' + esc(t.action); }).join('<br>') + '</div></div>';
    return h;
  }

  function draw() {
    var s = sums();
    root.innerHTML = head() + fields() + (S.grids || []).map(grid).join('') + (s ? '<div class="card"><div class="mf-sum" id="mm-sum">' + s + '</div></div>' : '') + tail();
  }
  function redraw(g) { root.querySelector('[data-grid="' + g.k + '"]').outerHTML = grid(g); total(); }
  function total() {
    var s = document.getElementById('mm-sum'); if (s) s.innerHTML = sums();
    if (B.key === 'work-order') root.querySelectorAll('[data-grid="lines"] [data-ro="up_pct"]').forEach(function (t, i) { t.textContent = plain(G.lines[i].up_pct); });
    if ((B.key === 'service-bill' || B.key === 'internal-pi' || B.key === 'purchase-bill' || B.key === 'work-order' || B.key === 'opening-balance' || B.key === 'purchase-return' || B.key === 'inter-company' || B.key === 'rate-correction')) root.querySelectorAll('[data-grid="lines"] [data-ro="amount"]').forEach(function (t, i) { t.textContent = plain(G.lines[i].amount); });
  }
  function gspec(k) { return S.grids.filter(function (g) { return g.k === k; })[0]; }
  function put(k, v) {
    V[k] = v; var i = root.querySelector('[data-f="' + k + '"]'); if (!i) return;
    if (i.tagName === 'SELECT' && !none(v) && ![].some.call(i.options, function (o) { return o.value === String(v); })) i.add(new Option(v, v));
    i.value = v == null ? '' : v; i.classList.remove('err');
  }

  /* ---- search list under a field */
  var box = null, timer = null, seq = 0;
  function shut() { if (box) { box.remove(); box = null; } }
  function spec(i) {
    if (!i.dataset) return null;
    return i.dataset.f ? S.fields.filter(function (f) { return f.k === i.dataset.f; })[0] : i.dataset.g ? gspec(i.dataset.g).cols.filter(function (c) { return c.k === i.dataset.k; })[0] : null;
  }
  function look(i, f, all) {
    var my = ++seq;
    fetch('/merch/m/api/lov/' + f.lov + '?q=' + encodeURIComponent(all ? '' : i.value.trim()), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      if (my !== seq || document.activeElement !== i) return;
      shut(); box = document.createElement('div'); box.className = 'mm-lov'; box.rows = d.rows; box.at = 0;
      box.innerHTML = d.rows.length ? d.rows.map(function (r, x) {
        return '<div data-x="' + x + '" class="' + (x ? '' : 'on') + '"><b>' + esc(r.v) + '</b>' + d.show.slice(1).map(function (c) { return '<span>' + esc(r[c]) + '</span>'; }).join('') + '</div>';
      }).join('') : '<p>Nothing found.</p>';
      var b = i.getBoundingClientRect(); document.body.appendChild(box);
      box.style.left = Math.max(6, Math.min(b.left, innerWidth - box.offsetWidth - 12)) + 'px';
      box.style.top = (b.bottom + box.offsetHeight + 6 > innerHeight && b.top > box.offsetHeight ? b.top - box.offsetHeight - 3 : b.bottom + 3) + 'px';
      box.onmousedown = function (e) { e.preventDefault(); var t = e.target.closest('[data-x]'); if (t) pick(i, f, d.rows[t.dataset.x]); };
    }).catch(shut);
  }
  function pick(i, f, r) {
    shut(); seq++; clearTimeout(timer); dirty = true; i.value = r.v; i.classList.remove('err');
    if (i.dataset.f) {
      V[f.k] = r.v;
      Object.keys(f.fill || {}).forEach(function (k) { var v = r[f.fill[k]]; if (v != null || HID.indexOf(k) >= 0) put(k, v); });
      if (f.load) fetch('/merch/m/api/booking-lines/' + B.key + '/' + r.id + '?skip=' + (D ? D.id : 0), { credentials: 'same-origin' }).then(function (x) { return x.json(); }).then(function (x) { G.lines = x.rows; redraw(gspec('lines')); if (x.charges) { G.charges = x.charges; redraw(gspec('charges')); } total(); });
      if (B.key === 'sample' && f.k === 'our_ref') put('sample_for', 'Order');
      if (B.key === 'sample' && f.k === 'our_ref' && G.lines[0]) { G.lines[0].style = G.lines[0].style || r.style; G.lines[0].item_name = G.lines[0].item_name || r.gmt_item; redraw(gspec('lines')); redraw(gspec('trims')); }
      total(); return;
    }
    var g = gspec(i.dataset.g), row = +i.closest('tr').dataset.r, t = G[g.k][row]; t[f.k] = r.v;
    Object.keys(f.fill || {}).forEach(function (k) { if (r[f.fill[k]] != null) t[k] = r[f.fill[k]]; });
    redraw(g);
    var next = root.querySelectorAll('[data-grid="' + g.k + '"] tr[data-r="' + row + '"] [data-k]')[1]; if (next) next.focus();
  }
  function cleared(i, f) {        /* the text was changed after choosing: the hidden key of that choice goes too */
    if (f.free) return;
    if (i.dataset.f) Object.keys(f.fill || {}).forEach(function (k) { if (HID.indexOf(k) >= 0) V[k] = null; });
    else { var t = G[i.dataset.g][+i.closest('tr').dataset.r]; (gspec(i.dataset.g).hidden || []).forEach(function (k) { t[k] = null; }); }
  }
  root.addEventListener('focusin', function (e) { var f = spec(e.target); if (f && f.t === 'lov' && !e.target.disabled) look(e.target, f, true); });
  root.addEventListener('focusout', function (e) { var f = spec(e.target); if (f && f.t === 'lov') setTimeout(function () { if (document.activeElement !== e.target) shut(); }, 120); });
  function read(e) {
    var i = e.target, f = spec(i); if (!f) return; dirty = true; i.classList.remove('err');
    if (i.dataset.f) V[f.k] = i.value; else G[i.dataset.g][+i.closest('tr').dataset.r][f.k] = i.value;
    if (f.t === 'lov' && e.type === 'input') { cleared(i, f); clearTimeout(timer); timer = setTimeout(function () { look(i, f); }, 180); }
    if (B.key === 'local-doc' && f.k === 'bill_acceptance_date' && n(V.tenor_days) && !V.maturity_date && i.value) {
      var d = new Date(i.value + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n(V.tenor_days)); put('maturity_date', d.toISOString().slice(0, 10));
    }
    total();
  }
  root.addEventListener('input', read); root.addEventListener('change', read);
  root.addEventListener('keydown', function (e) {
    if (!box || !box.rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); box.at = Math.max(0, Math.min(box.rows.length - 1, box.at + (e.key === 'ArrowDown' ? 1 : -1)));
      [].forEach.call(box.children, function (c, x) { c.classList.toggle('on', x === box.at); if (x === box.at) c.scrollIntoView({ block: 'nearest' }); });
    } else if (e.key === 'Enter') { e.preventDefault(); pick(e.target, spec(e.target), box.rows[box.at]); } else if (e.key === 'Escape') shut();
  });

  /* ---- buttons */
  function done(r) { if (r.ok) { dirty = false; MM.toast(r.msg); setTimeout(function () { location.reload(); }, 500); } return r; }
  function fire(b, url, body) { b.disabled = true; MM.post(url, body).then(done).then(function (r) { if (!r.ok) { b.disabled = false; MM.toast(r.msg, true); } }); }
  function save(b) {
    var miss = old ? [] : S.fields.filter(function (f) { return f.req && can(f) && !String(none(V[f.k]) ? '' : V[f.k]).trim(); });
    if (miss.length) {
      miss.forEach(function (f) { root.querySelector('[data-f="' + f.k + '"]').classList.add('err'); }); shut();
      return MM.toast('Required: ' + miss.map(function (f) { return f.label; }).join(', '), true);
    }
    b.disabled = true;
    MM.post('/merch/m/' + B.key + '/save', Object.assign({}, V, G, { id: D ? D.id : null, seen: B.seen })).then(function (r) {
      b.disabled = false; MM.toast(r.msg, !r.ok);
      if (r.ok) { dirty = false; setTimeout(function () { location.href = '/merch/m/' + B.key + '/' + r.id; }, 450); }
    });
  }
  function attach(url) {
    var fi = document.getElementById('mm-file'); if (dirty) return MM.toast('Save the changes first.', true);
    fi.onchange = function () {
      if (!fi.files[0]) return;
      var fd = new FormData(); fd.append('file', fi.files[0]);
      fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(done).then(function (r) { if (!r.ok) MM.toast(r.msg, true); }, function () { MM.toast('The file was not sent.', true); });
    };
    fi.click();
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'), k, i; if (!b) return;
    if ((k = b.dataset.add)) { G[k].push(G[k].length && gspec(k).carry ? gspec(k).carry.reduce(function (o, c) { o[c] = G[k][G[k].length - 1][c]; return o; }, {}) : {}); dirty = true; redraw(gspec(k)); var x = root.querySelector('[data-grid="' + k + '"] tbody tr:last-child [data-k]'); if (x) x.focus(); return; }
    if ((k = b.dataset.del)) { G[k].splice(+b.closest('tr').dataset.r, 1); dirty = true; redraw(gspec(k)); return; }
    if ((k = b.dataset.copy)) { i = +b.closest('tr').dataset.r; G[k].splice(i + 1, 0, Object.assign({}, G[k][i], { id: null, country: '', qty: '', note: '' })); dirty = true; redraw(gspec(k)); return; }
    var to = b.dataset.to, a = b.dataset.a, base = D ? '/merch/m/' + B.key + '/' + D.id : '', url = base + '/step';
    if (a === 'print') return window.print();
    if (a === 'save') return save(b);
    if (a === 'bom') {
      if (!V.merch_id) return MM.toast('Choose the Job No from the list first.', true);
      var tq = G.lines.reduce(function (t, x) { return t + n(x.qty); }, 0);
      if (!tq) return MM.toast('Enter the sample quantity first.', true);
      return fetch('/merch/m/api/job-trims/' + V.merch_id + '?qty=' + tq, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.rows.length) return MM.toast('This job has no BOM.', true);
        var have = G.trims.filter(function (t) { return t.item_name; }), key = function (t) { return t.item_name + '|' + (t.used_place || ''); }, names = have.map(key);
        G.trims = have.concat(r.rows.filter(function (t) { return names.indexOf(key(t)) < 0; })); dirty = true; redraw(gspec('trims'));
      });
    }
    if (a === 'attach') return attach(base + '/attach');
    if (!to && a !== 'back' && a !== 'sheet-get' && a !== 'sheet-put' && a !== 'step' && a !== 'cancel') return;
    if (dirty && a !== 'sheet-get' && a !== 'sheet-put') return MM.toast('Save the changes first.', true);
    if (to) {
      var need = /Re-Submit req|Rejected|Return to Merchant/.test(to);
      if (need || /Submit to Buyer|Approved By/.test(to)) return MM.ask({ title: to, label: /^Return/.test(to) ? 'Reason' : need ? "Buyer's comment" : 'Comment', req: need, button: 'Save', go: function (t) { return MM.post(url, { to: to, seen: D.sample_status, note: t }).then(done); } });
      return fire(b, url, { to: to, seen: D.sample_status });
    }
    if (a === 'sheet-get') { if (!V.store_id) return MM.toast('Choose the store first.', true); var dl = document.createElement('a'); dl.href = '/merch/m/opening-balance/count-sheet/' + V.store_id; dl.download = ''; document.body.appendChild(dl); dl.click(); dl.remove(); return; }
    if (a === 'sheet-put') {
      var sf = document.getElementById('mm-sheet');
      sf.onchange = function () {
        if (!sf.files[0]) return;
        var fd = new FormData(); fd.append('file', sf.files[0]); sf.value = '';
        fetch('/merch/m/opening-balance/read-sheet', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (r) { MM.toast(r.msg, !r.ok || r.bad.length > 0); if (r.ok) { G.lines = r.rows; dirty = true; redraw(gspec('lines')); total(); } }, function () { MM.toast('The file was not read.', true); });
      };
      return sf.click();
    }
    if (a === 'cancel') return MM.ask({ title: B.steps.cancel, label: 'Reason', req: true, button: 'Save', go: function (t) { return MM.post(url, { cancel: 1, seen: D.status_no, note: t }).then(done); } });
    if (a === 'back') return MM.ask({ title: 'Send back to the maker', label: 'Reason', req: true, button: 'Send Back', go: function (t) { return MM.post(url, { back: 1, seen: D.status_no, note: t }).then(done); } });
    if (B.steps.audit) return MM.ask({ title: B.steps.step, num: 'Audited value', numv: D.total || D.invoice_value, label: 'Note', button: 'Save', go: function (t, v) { return MM.post(url, { seen: D.status_no, note: t, audited: v }).then(done); } });
    fire(b, url, { seen: D.status_no });
  });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  draw();
})();
