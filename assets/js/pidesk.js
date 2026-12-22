/* PI Desk (13-Dec-2026): bookings waiting for a supplier PI -> one PI, on one page.
   1 choose the supplier (oldest booking first)  2 tick its bookings  3 type the supplier's PI  4 save / submit.
   Every number here is a preview; the server works the PI out again and keeps its own (erp/pi.py). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('pd-boot').textContent || '{}');
  var root = document.getElementById('pd-root');
  var S = { books: [], limit: 0, sup: null, tick: {}, q: '', busy: false,
            f: { pi_id: '', pi_date: B.today || '', supplier_value: '', exchange_rate: '', paymode_no: '', charge: '', reason: '', other: '' },
            file: null };
  var REASONS = ['Supplier gave a lower rate', 'Supplier rate is higher', 'Quantity changed', 'Freight / courier / test charge',
                 'Rounding', 'Other'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function f2(v) { return n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dt(d) { if (!d) return ''; var p = String(d).slice(0, 10).split('-'); var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1]; return m ? p[2] + ' ' + m : d; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function key(b) { return (b.supplier_no || '') + '|' + (b.currency || ''); }
  function suppliers() {
    var g = {};
    S.books.forEach(function (b) {
      var k = key(b), s = g[k] || (g[k] = { key: k, name: b.supplier_name || b.supplier_no || '—', currency: b.currency || '', n: 0, value: 0, oldest: '' });
      s.n++; s.value += n(b.book_amount); if (!s.oldest || (b.book_date && b.book_date < s.oldest)) s.oldest = b.book_date || s.oldest;
    });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return (a.oldest || '9') < (b.oldest || '9') ? -1 : 1; });
  }
  function mine() { return S.books.filter(function (b) { return key(b) === S.sup; }); }
  function ticked() { return mine().filter(function (b) { return S.tick[b.id]; }); }
  function sums() {
    var book = ticked().reduce(function (a, b) { return a + n(b.book_amount); }, 0) + n(S.f.charge);
    var sv = S.f.supplier_value === '' ? null : n(S.f.supplier_value);
    var diff = sv == null ? null : sv - book;
    return { book: book, sv: sv, diff: diff, pct: diff != null && book ? diff / book * 100 : null };
  }
  function load() {
    fetch('/merch/pi-desk/api?company=' + B.company, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) { root.innerHTML = '<p class="flash error">' + esc(j.msg) + '</p>'; return; }
      S.books = j.bookings || []; S.limit = n(j.limit);
      var list = suppliers(); if (!S.sup && list.length) S.sup = list[0].key;
      render();
    }).catch(function () { root.innerHTML = '<p class="flash error">No connection to the ERP.</p>'; });
  }
  function supList() {
    var list = suppliers();
    if (!list.length) return '<p class="muted small" style="padding:8px">No Confirmed booking of ' + esc(B.companies[B.company]) + ' is waiting for a PI.</p>';
    return list.map(function (s) {
      return '<button type="button" class="pd-sp' + (s.key === S.sup ? ' on' : '') + '" data-sup="' + esc(s.key) + '"' + (s.key === S.sup ? ' aria-current="true"' : '') + '>' +
        '<b>' + esc(s.name) + '</b><span>' + s.n + ' booking' + (s.n === 1 ? '' : 's') + ' · ' + esc(s.currency) + ' ' + f2(s.value) + '</span><span>oldest ' + esc(dt(s.oldest)) + '</span></button>';
    }).join('');
  }
  function bookTable() {
    var rows = mine(), q = S.q.toLowerCase();
    if (q) rows = rows.filter(function (b) { return (b.booking_no + ' ' + (b.our_ref || '') + ' ' + (b.buyer_name || '')).toLowerCase().indexOf(q) >= 0; });
    var jobs = {}, order = [];
    rows.forEach(function (b) { var j = b.our_ref || '—'; if (!jobs[j]) { jobs[j] = []; order.push(j); } jobs[j].push(b); });
    order.sort();
    var body = order.map(function (j) {
      var bs = jobs[j], all = bs.every(function (b) { return S.tick[b.id] || (b.budget_step != null && b.budget_step < 4); });
      return '<tr class="pd-jb"><td><input type="checkbox" aria-label="Tick every booking of Job ' + esc(j) + '" data-job="' + esc(j) + '"' + (all ? ' checked' : '') + '></td>' +
        '<td colspan="6">Job ' + esc(j) + (bs[0].buyer_name ? ' · ' + esc(bs[0].buyer_name) : '') + (bs.length > 1 ? ' · ' + bs.length + ' bookings' : '') + '</td></tr>' +
        bs.map(function (b) {
          var off = b.budget_step != null && b.budget_step < 4;
          return '<tr' + (S.tick[b.id] ? ' class="on"' : '') + '><td><input type="checkbox" data-b="' + b.id + '" aria-label="Tick booking ' + esc(b.booking_no) + '"' + (S.tick[b.id] ? ' checked' : '') + (off ? ' disabled title="The budget of this Job is not Passed yet"' : '') + '></td>' +
            '<td><a href="/merch/booking/' + b.id + '" target="_blank">' + esc(b.booking_no) + '</a></td><td>' + esc(b.our_ref || '') + '</td>' +
            '<td class="pd-cut">' + esc(b.buyer_name || '') + '</td><td>' + esc(dt(b.book_date)) + '</td><td>' + esc(dt(b.del_date)) + '</td>' +
            '<td class="num">' + f2(b.book_amount) + (off ? ' <span class="muted small">budget not Passed</span>' : '') + '</td></tr>';
        }).join('');
    }).join('');
    var t = ticked(), nj = {}; t.forEach(function (b) { nj[b.our_ref] = 1; });
    return '<div class="tablewrap"><table class="grid pd-t"><thead><tr><th></th><th>Booking</th><th>Job No</th><th>Buyer</th><th>Booked</th><th>Del. Date</th><th class="num">Amount</th></tr></thead>' +
      '<tbody>' + (body || '<tr><td colspan="7" class="muted">No booking matches.</td></tr>') + '</tbody>' +
      '<tfoot><tr><td></td><td colspan="5">' + t.length + ' ticked · ' + Object.keys(nj).length + ' Job' + (Object.keys(nj).length === 1 ? '' : 's') + '</td><td class="num">' + f2(t.reduce(function (a, b) { return a + n(b.book_amount); }, 0)) + '</td></tr></tfoot></table></div>';
  }
  function piPanel() {
    var m = sums(), cur = (mine()[0] || {}).currency || '', diffOn = m.diff != null && Math.abs(m.diff) >= 0.005;
    var over = diffOn && m.diff > 0 && m.pct > S.limit;
    var ed = B.can_edit;
    function inp(k, lab, attrs, req) { return '<label class="pd-f"><span>' + lab + (req ? ' <em>*</em>' : '') + '</span><input data-f="' + k + '" value="' + esc(S.f[k]) + '"' + (ed ? '' : ' disabled') + (attrs || '') + '></label>'; }
    return '<div class="pd-ttl"><h3>Supplier\'s PI</h3><span>as the supplier wrote it</span></div>' +
      '<div class="pd-g">' + inp('pi_id', 'PI No (supplier)', ' placeholder="e.g. TR/VOY/2026/48"', true).replace('<label class="pd-f">', '<label class="pd-f" style="grid-column:span 2">') +
        inp('pi_date', 'PI Date', ' type="date"', true) + inp('supplier_value', 'PI Value (' + esc(cur) + ')', ' inputmode="decimal" placeholder="0.00"', true) +
        inp('exchange_rate', 'BDT Rate', ' inputmode="decimal" placeholder="e.g. 122.50"') +
        '<label class="pd-f"><span>Pay Mode</span><select data-f="paymode_no"' + (ed ? '' : ' disabled') + '><option value="">Select</option>' +
          (B.pay_modes || []).map(function (p) { return '<option value="' + esc(p.id) + '"' + (String(p.id) === String(S.f.paymode_no) ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
        inp('charge', 'Charges on the PI (courier, test…)', ' inputmode="decimal" placeholder="0.00"').replace('<label class="pd-f">', '<label class="pd-f" style="grid-column:span 2">') +
      '</div>' +
      '<label class="pd-drop"><input type="file" data-file accept=".pdf,.png,.jpg,.jpeg,.webp"' + (ed ? '' : ' disabled') + '><span>' + (S.file ? esc(S.file.name) : 'Attach the supplier\'s PI (PDF or photo, 10 MB)') + '</span></label>' +
      '<div class="pd-sum"><div><span>Ticked bookings + charges</span><b>' + f2(m.book) + '</b></div>' +
        '<div><span>Supplier\'s PI value</span><b>' + (m.sv == null ? '—' : f2(m.sv)) + '</b></div>' +
        '<div class="pd-diff"><span>Difference</span><b class="' + (diffOn ? (m.diff > 0 ? 'up' : 'down') : '') + '">' +
          (m.diff == null ? '—' : (m.diff > 0 ? '+' : m.diff < 0 ? '−' : '') + f2(Math.abs(m.diff)) + (m.pct != null && diffOn ? ' (' + (m.pct > 0 ? '+' : '−') + Math.abs(m.pct).toFixed(1) + '%)' : '')) + '</b></div></div>' +
      (diffOn ? '<label class="pd-f"><span>Why is the PI different? <em>*</em></span><select data-f="reason"><option value="">Choose a reason</option>' +
          REASONS.map(function (r) { return '<option' + (r === S.f.reason ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></label>' +
        (S.f.reason === 'Other' ? '<label class="pd-f"><span>Write the reason <em>*</em></span><input data-f="other" value="' + esc(S.f.other) + '"></label>' : '') : '') +
      (over ? '<p class="pd-warn">This PI is ' + m.pct.toFixed(1) + '% above its bookings; the limit is ' + S.limit + '%. Management will have to write a note to approve it.</p>'
            : '<p class="muted small" style="margin:0">PI above its bookings by more than ' + S.limit + '%: Management writes a note to approve it.</p>') +
      (ed ? '<div class="pd-acts"><button type="button" class="btn" data-act="draft">Save draft</button><button type="button" class="btn btn-primary" data-act="submit">Save &amp; submit</button></div>' : '');
  }
  function render() {
    var s = suppliers().filter(function (x) { return x.key === S.sup; })[0];
    root.innerHTML =
      '<div class="pd-head"><div class="pd-co">' + Object.keys(B.companies).map(function (c) { return '<a class="btn' + (+c === B.company ? ' btn-primary' : '') + '" href="/merch/pi-desk?company=' + c + '">' + esc(B.companies[c]) + '</a>'; }).join('') + '</div>' +
        '<span class="muted">' + S.books.length + ' booking' + (S.books.length === 1 ? '' : 's') + ' with ' + suppliers().length + ' supplier' + (suppliers().length === 1 ? '' : 's') + '</span>' +
        '<a class="btn" href="/merch/pi" style="margin-left:auto">PI Register</a></div>' +
      '<div class="pd-grid"><section><div class="pd-ttl"><h3>Suppliers</h3><span>oldest booking first</span></div>' + supList() + '</section>' +
        '<section style="min-width:0">' + (s ? '<div class="pd-ttl" style="flex-wrap:wrap"><h3>' + esc(s.name) + ' · ' + s.n + ' waiting</h3><span>' + esc(s.currency) + '</span>' +
          '<input class="pd-q" data-q placeholder="Booking / Job / buyer" value="' + esc(S.q) + '" aria-label="Filter bookings">' +
          '<button type="button" class="btn sm" data-act="all">Tick all</button><button type="button" class="btn sm" data-act="none">Clear</button></div>' + bookTable() : '<p class="muted">Choose a supplier.</p>') + '</section>' +
        '<section class="pd-pi">' + (s ? piPanel() : '') + '</section></div>';
  }
  function body() {
    var t = ticked(), m = sums();
    return { company_no: B.company, pi_id: S.f.pi_id, pi_date: S.f.pi_date, exchange_rate: S.f.exchange_rate, paymode_no: S.f.paymode_no,
             paymentterm_no: (S.terms || {}).paymentterm_no, del_mode_no: (S.terms || {}).del_mode_no, del_place: (S.terms || {}).del_place, book_unit: (S.terms || {}).book_unit,
             lines: t.map(function (b) { return { fabric_booking_id: b.id }; }),
             charges: n(S.f.charge) ? [{ charge_term: 'Charges on the PI', amount: S.f.charge }] : [],
             supplier_value: S.f.supplier_value, diff_reason: S.f.reason === 'Other' ? S.f.other : S.f.reason };
  }
  /* 16-Dec-2026: pay term, delivery, unit and BDT rate come from the ticked bookings; a typed value is never replaced */
  function terms() {
    var ids = ticked().map(function (b) { return b.id; }); if (!ids.length) { S.terms = {}; return; }
    fetch('/merch/api/pi-terms?ids=' + ids.join(','), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      S.terms = j.terms || {}; if (S.terms.exchange_rate && !S.f.exchange_rate) { S.f.exchange_rate = S.terms.exchange_rate; render(); }
    }).catch(function () { S.terms = {}; });
  }
  function save(submit) {
    if (S.busy) return;
    if (!ticked().length) return toast('Tick at least one booking.', 'warn');
    if (!S.f.pi_id || !S.f.pi_date || S.f.supplier_value === '') return toast('Write the supplier\'s PI No, PI Date and PI Value.', 'warn');
    var m = sums();
    if (m.diff != null && Math.abs(m.diff) >= 0.005 && !(S.f.reason && (S.f.reason !== 'Other' || S.f.other.trim()))) return toast('Choose why the PI is different from the bookings.', 'warn');
    S.busy = true;
    var post = function (u, b) { return fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); };
    post('/merch/pi/api/save', body()).then(function (j) {
      if (!j.ok) throw new Error(j.msg || 'Not saved.');
      var id = j.id, chain = Promise.resolve();
      if (S.file) { var fd = new FormData(); fd.append('file', S.file);
        chain = fetch('/merch/pi/' + id + '/attach', { method: 'POST', credentials: 'same-origin', body: fd }).then(function (r) { return r.json(); })
          .then(function (a) { if (!a.ok) toast('PI saved, but the file was not attached: ' + a.msg, 'warn'); }); }
      if (submit) chain = chain.then(function () { return post('/merch/pi/' + id + '/advance', { seen_status: 1 }); })
        .then(function (a) { if (a && !a.ok) toast('PI saved as Draft, but not submitted: ' + a.msg, 'warn', 'Not submitted'); });
      return chain.then(function () { toast(submit ? 'PI saved and submitted.' : 'PI saved as Draft.', 'ok'); setTimeout(function () { location.href = '/merch/pi/' + id; }, 700); });
    }).catch(function (e) { S.busy = false; toast(e.message || 'No connection to the ERP.', 'error', 'Not saved'); });
  }
  root.addEventListener('click', function (e) {
    var sp = e.target.closest('[data-sup]'); if (sp) { S.sup = sp.getAttribute('data-sup'); S.tick = {}; S.terms = {}; S.q = ''; render(); return; }
    var a = e.target.closest('[data-act]'); if (!a) return;
    var act = a.getAttribute('data-act');
    if (act === 'all') { mine().forEach(function (b) { if (!(b.budget_step != null && b.budget_step < 4)) S.tick[b.id] = true; }); render(); terms(); }
    if (act === 'none') { S.tick = {}; render(); terms(); }
    if (act === 'draft') save(false);
    if (act === 'submit') save(true);
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-b')) { if (t.checked) S.tick[t.getAttribute('data-b')] = true; else delete S.tick[t.getAttribute('data-b')]; render(); terms(); }
    if (t.hasAttribute('data-job')) { var j = t.getAttribute('data-job'); mine().forEach(function (b) { if ((b.our_ref || '—') === j && !(b.budget_step != null && b.budget_step < 4)) { if (t.checked) S.tick[b.id] = true; else delete S.tick[b.id]; } }); render(); terms(); }
    if (t.hasAttribute('data-file')) { S.file = t.files && t.files[0] || null; render(); }
    if (t.getAttribute('data-f') === 'reason' || t.getAttribute('data-f') === 'paymode_no') { S.f[t.getAttribute('data-f')] = t.value; render(); }
  });
  root.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-f');
    if (k && k !== 'reason' && k !== 'paymode_no') {
      S.f[k] = t.value;
      if (k === 'supplier_value' || k === 'charge') {   // keep the cursor: redraw only the PI panel
        var pos = t.selectionStart, pan = root.querySelector('.pd-pi'); pan.innerHTML = piPanel();
        var el = pan.querySelector('[data-f="' + k + '"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) { /* date inputs */ } }
      }
    }
    if (t.hasAttribute('data-q')) { S.q = t.value; var pos2 = t.selectionStart; render(); var q = root.querySelector('[data-q]'); if (q) { q.focus(); q.setSelectionRange(pos2, pos2); } }
  });
  var st = document.createElement('style');
  st.textContent = '.pd-head{display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap}.pd-co{display:flex;gap:6px}' +
    '.pd-grid{display:grid;grid-template-columns:230px minmax(0,1fr) 320px;gap:20px;align-items:start}@media(max-width:1200px){.pd-grid{grid-template-columns:200px minmax(0,1fr)}.pd-pi{grid-column:1/-1}}' +
    '.pd-ttl{display:flex;align-items:baseline;gap:8px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid #e8e8e8}.pd-ttl h3{margin:0;font-size:13.5px}.pd-ttl span{font-size:11.5px;color:#767676}' +
    '.pd-sp{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;padding:9px 11px;border:1px solid transparent;border-radius:8px;background:#fff;color:#111;font:inherit;cursor:pointer;margin-bottom:4px}' +
    '.pd-sp b{font-size:12.5px}.pd-sp span{font-size:11.5px;color:#6b6b6b}.pd-sp:hover{background:#f6f6f6}.pd-sp.on{border-color:#111}' +
    '.pd-q{margin-left:auto;height:28px;width:170px}.pd-t tr.pd-jb td{background:#f6f6f6;font-size:11.5px;font-weight:700;color:#6b6b6b}.pd-t tr.on td{background:#fafafa}' +
    '.pd-cut{max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.pd-pi{border:1px solid #e8e8e8;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px}' +
    '.pd-g{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}.pd-f{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:#6b6b6b;min-width:0}.pd-f em{color:#b45309;font-style:normal}.pd-f input,.pd-f select{width:100%;height:32px;box-sizing:border-box}' +
    '.pd-drop{display:flex;align-items:center;gap:10px;border:1px dashed #cfcfcf;border-radius:8px;padding:10px;font-size:12px;color:#6b6b6b;cursor:pointer}.pd-drop input{max-width:96px}' +
    '.pd-sum{background:#f6f6f6;border-radius:8px;padding:4px 12px}.pd-sum div{display:flex;justify-content:space-between;padding:7px 0;font-size:13px;font-variant-numeric:tabular-nums}.pd-sum span{color:#6b6b6b}' +
    '.pd-diff{border-top:1px solid #e0e0e0;font-size:14px!important}.pd-diff span{color:#111!important;font-weight:700}.pd-diff .down{color:#b45309}.pd-diff .up{color:#b91c1c}' +
    '.pd-warn{margin:0;padding:8px 10px;border-radius:8px;background:#fef2f2;color:#991b1b;font-size:12.5px}.pd-acts{display:flex;gap:8px}.pd-acts .btn{flex:1}';
  document.head.appendChild(st);
  load();
})();
