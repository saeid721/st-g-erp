/* Vouchers list + New voucher (static demo). Saved drafts stay in this browser (localStorage). */
(function () {
  'use strict';
  var root = document.getElementById('vx'); if (!root) return;
  var KEY = 'vx-drafts';
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || root).querySelectorAll(s)); };
  var money = function (n) { return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var num = function (v) { var n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) && n > 0 ? n : 0; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function drafts() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function toast(msg, err) {
    $$('.vx-toast', document.body).forEach(function (t) { t.remove(); });
    var t = document.createElement('div'); t.className = 'vx-toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }

  /* ---------- list page ---------- */
  var list = $('#vxList');
  if (list) {
    var body = list.tBodies[0], status = '';
    drafts().forEach(function (d) {
      var tr = document.createElement('tr');
      Object.assign(tr.dataset, { date: d.date, company: d.company, status: 'Draft', type: d.type, debit: d.debit, credit: d.credit });
      var p = d.date.split('-');
      [['Date', p[2] + '/' + p[1] + '/' + p[0]], ['Voucher no', d.no, 'vx-no'], ['Type', d.type], ['Company', d.company],
       ['Narration', d.narration || '—', 'full'], ['Debit', money(d.debit), 'num'], ['Credit', money(d.credit), 'num'], ['Status', 'Draft'], ['By', 'Admin']]
        .forEach(function (c) {
          var td = document.createElement('td'); td.dataset.l = c[0]; if (c[2]) td.className = c[2];
          if (c[0] === 'Status') { var s = document.createElement('span'); s.className = 'vx-st Draft'; s.textContent = 'Draft'; td.appendChild(s); } else td.textContent = c[1];
          tr.appendChild(td);
        });
      body.appendChild(tr);
    });
    var rows = [].slice.call(body.rows).sort(function (a, b) { return b.dataset.date.localeCompare(a.dataset.date); });
    var draw = function () {
      var f = $('#fFrom').value, t = $('#fTo').value, co = $('#fCo').value, ty = $('#fType').value, q = $('#fQ').value.trim().toLowerCase();
      if (f && t && f > t) { toast('“From” date is after “To” date. Change one of them.', true); return; }
      var dr = 0, cr = 0, n = 0, pending = 0;
      body.textContent = '';
      rows.forEach(function (r) {
        var d = r.dataset;
        if ((f && d.date < f) || (t && d.date > t) || (co && d.company !== co) || (ty && d.type !== ty) || (q && r.textContent.toLowerCase().indexOf(q) < 0)) return;
        if (d.status === 'Draft') pending++;
        if (status && d.status !== status) return;
        body.appendChild(r); n++;
        if (d.status !== 'Cancelled') { dr += +d.debit; cr += +d.credit; }
      });
      $('#sCount').textContent = n; $('#sPend').textContent = pending;
      $('#sDr').textContent = $('#tDr').textContent = money(dr);
      $('#sCr').textContent = $('#tCr').textContent = money(cr);
      list.style.display = n ? '' : 'none'; $('.vx-empty').style.display = n ? 'none' : 'block';
    };
    $('#fShow').onclick = draw;
    $('#fQ').oninput = draw;
    ['#fFrom', '#fTo', '#fCo', '#fType'].forEach(function (s) { $(s).onchange = draw; });
    $$('.vx-tab').forEach(function (b) {
      b.onclick = function () { status = b.dataset.s; $$('.vx-tab').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); draw(); };
    });
    $('#fReset').onclick = function () {
      $('#fFrom').value = '2026-12-01'; $('#fTo').value = '2026-12-29'; $('#fCo').value = $('#fType').value = $('#fQ').value = '';
      $('.vx-tab').click();
    };
    draw();
  }

  /* ---------- new voucher page ---------- */
  var lines = $('#vxLines');
  if (lines) {
    var tb = lines.tBodies[0], tpl = $('#vxRow'), dirty = false, totals = { dr: 0, cr: 0 };
    var accounts = $$('#vxAccounts option').map(function (o) { return o.value; });
    var f = function (tr, k) { return tr.querySelector('[data-k=' + k + ']'); };
    var rateOf = function (tr) { return f(tr, 'cur').value === 'Taka' ? 1 : num(f(tr, 'rate').value); };
    var sync = function () {
      var dr = 0, cr = 0;
      [].forEach.call(tb.rows, function (tr) {
        var r = rateOf(tr), d = Math.round(num(f(tr, 'dr').value) * r * 100), c = Math.round(num(f(tr, 'cr').value) * r * 100);
        dr += d; cr += c;
        tr.querySelector('.vx-taka').textContent = d || c ? money((d || c) / 100) : '—';
        tr.querySelector('.vx-x').disabled = tb.rows.length <= 2;
      });
      totals = { dr: dr / 100, cr: cr / 100 };
      $('#tDr').textContent = 'Tk ' + money(totals.dr); $('#tCr').textContent = 'Tk ' + money(totals.cr);
      var st = $('#vxState'), diff = (dr - cr) / 100;
      st.className = 'vx-state' + (!diff && dr ? ' ok' : '');
      st.textContent = !dr && !cr ? 'Enter amounts to balance' : !diff ? 'Balanced' : (diff > 0 ? 'Credit' : 'Debit') + ' short by Tk ' + money(Math.abs(diff));
      $('#bBal').hidden = !diff;
    };
    var addLine = function (focus) {
      tb.appendChild(tpl.content.cloneNode(true));
      if (focus) f(tb.rows[tb.rows.length - 1], 'acc').focus();
      sync();
    };
    tb.addEventListener('input', function (e) {
      var el = e.target, tr = el.closest('tr'), k = el.dataset.k;
      dirty = true; el.classList.remove('bad');
      if (k === 'dr' || k === 'cr') {
        el.value = el.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
        if (num(el.value)) f(tr, k === 'dr' ? 'cr' : 'dr').value = '';
      }
      if (k === 'cur') {
        var rate = f(tr, 'rate'), own = el.value === 'Taka';
        rate.disabled = own; rate.value = own ? '' : el.selectedOptions[0].dataset.rate;
      }
      sync();
    });
    tb.addEventListener('click', function (e) {
      var x = e.target.closest('.vx-x'); if (x && !x.disabled) { x.closest('tr').remove(); dirty = true; sync(); }
    });
    $('#bLine').onclick = function () { addLine(true); };
    $('#bBal').onclick = function () {
      var diff = Math.round((totals.dr - totals.cr) * 100) / 100; if (!diff) return;
      var tr = [].filter.call(tb.rows, function (r) { return !num(f(r, 'dr').value) && !num(f(r, 'cr').value) && rateOf(r); })[0];
      if (!tr) { addLine(); tr = tb.rows[tb.rows.length - 1]; }
      f(tr, diff > 0 ? 'cr' : 'dr').value = (Math.abs(diff) / rateOf(tr)).toFixed(2);
      dirty = true; sync(); f(tr, 'acc').focus();
    };

    var date = $('#vDate');
    var shift = function (n) { var p = (date.value || iso(new Date())).split('-'); date.value = iso(new Date(+p[0], p[1] - 1, +p[2] + n)); dirty = true; };
    $('#dPrev').onclick = function () { shift(-1); };
    $('#dNext').onclick = function () { shift(1); };
    $('#dToday').onclick = function () { date.value = iso(new Date()); dirty = true; };
    $('.vx-head').addEventListener('input', function (e) { dirty = true; e.target.classList.remove('bad'); });

    var save = function () {
      var errors = [], used = 0;
      var flag = function (el, msg) { el.classList.add('bad'); errors.push({ el: el, msg: msg }); };
      if (!date.value) flag(date, 'Choose the voucher date.');
      [].forEach.call(tb.rows, function (tr, i) {
        var a = f(tr, 'acc'), amt = num(f(tr, 'dr').value) || num(f(tr, 'cr').value), n = 'Line ' + (i + 1) + ': ';
        if (!a.value.trim() && !amt) return;
        used++;
        if (accounts.indexOf(a.value.trim()) < 0) flag(a, n + 'pick an account from the list.');
        if (!amt) flag(f(tr, 'dr'), n + 'enter a debit or credit amount.');
        if (!rateOf(tr)) flag(f(tr, 'rate'), n + 'enter the exchange rate.');
      });
      if (!used) flag(f(tb.rows[0], 'acc'), 'Add at least one line with an account and amount.');
      if (errors.length) { errors[0].el.focus(); toast(errors[0].msg, true); return; }
      var all = drafts(), type = $('#vType').value;
      all.push({ no: type + '-DRAFT-' + pad(all.length + 1), date: date.value, company: $('#vCo').value, type: type,
        narration: $('#vNarr').value.trim(), debit: totals.dr, credit: totals.cr });
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { toast('This browser blocked storage, so the draft was not saved.', true); return; }
      dirty = false;
      $('#bSave').disabled = true;
      toast('Draft saved. Opening the voucher list…');
      setTimeout(function () { location.href = 'accounts.html'; }, 900);
    };
    $('#bSave').onclick = save;
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('#bSave').disabled) save(); }
      else if (e.key === 'Enter') { e.preventDefault(); addLine(true); }
    });
    addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    addLine(); addLine();
  }
})();
