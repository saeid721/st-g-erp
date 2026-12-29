/* Auto vouchers (static demo). Mapping and created drafts stay in this browser (localStorage). */
(function () {
  'use strict';
  var root = document.getElementById('vx'); if (!root || !document.getElementById('apDocs')) return;
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || root).querySelectorAll(s)); };
  var money = function (n) { return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var read = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var write = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('This browser blocked storage, so nothing was saved.', true); return false; } };
  function toast(msg, err) {
    $$('.vx-toast', document.body).forEach(function (t) { t.remove(); });
    var t = document.createElement('div'); t.className = 'vx-toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }

  var saved = read('ap-map', {}), edit = JSON.parse(JSON.stringify(saved)), co = 'FKCL';
  var inputs = $$('[data-map]'), date = $('#apStart'), list = $('#apDocs'), body = list.tBodies[0];
  var docs = [].slice.call(body.rows);
  var known = $$('#apAccounts option').map(function (o) { return o.value; });
  var START = '2026-12-01';
  var conf = function (src, c) { return src[c] || { map: {}, start: START }; };
  var changed = function () { return JSON.stringify(conf(edit, co)) !== JSON.stringify(conf(saved, co)); };

  function status() {
    var done = 0;
    $$('.ap-ev').forEach(function (ev) {
      var list = $$('[data-map]', ev), n = list.filter(function (i) { return known.indexOf(i.value.trim()) > -1; }).length;
      done += n;
      var tag = $('.ap-tag', ev); tag.textContent = n === list.length ? 'Ready' : n + ' of ' + list.length + ' set'; tag.classList.toggle('ok', n === list.length);
    });
    $('#apCount').textContent = done + ' of ' + inputs.length;
    $('#apBar').style.width = done / inputs.length * 100 + '%';
    $('#apDirty').hidden = !changed();
  }

  /* documents use the saved mapping only */
  function drawDocs() {
    var c = conf(saved, co), made = read('ap-made', []), n = 0, ready = 0, total = 0;
    body.textContent = '';
    docs.forEach(function (r) {
      var d = r.dataset;
      if (d.co !== co || d.date < c.start || made.indexOf(d.doc) > -1) return;
      var ok = $$('.ap-ev[data-ev="' + d.ev + '"] [data-map]').every(function (i) { return known.indexOf(c.map[i.dataset.map]) > -1; });
      var b = r.querySelector('button'); b.disabled = !ok; b.textContent = ok ? 'Create draft' : 'Set accounts first';
      body.appendChild(r); n++; total += +d.amount; if (ok) ready++;
    });
    $('#apWait').textContent = n;
    $('#apTotal').textContent = 'Tk ' + money(total);
    $('#apAll').textContent = 'Create all ready (' + ready + ')'; $('#apAll').disabled = !ready;
    list.style.display = n ? '' : 'none'; $('.vx-empty').style.display = n ? 'none' : 'block';
  }

  function load() {
    var c = conf(edit, co);
    inputs.forEach(function (i) { i.value = c.map[i.dataset.map] || ''; i.classList.remove('bad'); });
    date.value = c.start;
    $$('.ap-co button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.co === co); });
    $('#apName').textContent = co;
    status(); drawDocs();
  }
  function keep() {
    var map = {};
    inputs.forEach(function (i) { if (i.value.trim()) map[i.dataset.map] = i.value.trim(); });
    if (Object.keys(map).length || date.value !== START) edit[co] = { map: map, start: date.value || START };
    else delete edit[co];
    status();
  }

  function create(rows) {
    var drafts = read('vx-drafts', []), made = read('ap-made', []);
    rows.forEach(function (r) {
      var d = r.dataset;
      drafts.push({ no: d.type + '-AUTO-' + d.doc, date: d.date, company: d.co, type: d.type,
        narration: d.note, debit: +d.amount, credit: +d.amount });
      made.push(d.doc);
    });
    if (!write('vx-drafts', drafts) || !write('ap-made', made)) return;
    drawDocs();
    toast(rows.length + (rows.length > 1 ? ' drafts' : ' draft') + ' created. Check and post from Vouchers.');
  }

  $$('.ap-co button').forEach(function (b) { b.onclick = function () { co = b.dataset.co; load(); }; });
  inputs.forEach(function (i) { i.oninput = function () { i.classList.remove('bad'); keep(); }; });
  date.onchange = keep;
  $('#apSuggest').onclick = function () {
    var n = 0;
    inputs.forEach(function (i) { if (!i.value.trim()) { i.value = i.dataset.hint; i.classList.remove('bad'); n++; } });
    keep(); toast(n ? 'Suggested accounts filled. Check them, then save.' : 'Every account already has a value.');
  };
  $('#apSave').onclick = function () {
    var wrong = inputs.filter(function (i) { return i.value.trim() && known.indexOf(i.value.trim()) < 0; });
    wrong.forEach(function (i) { i.classList.add('bad'); });
    if (wrong.length) { wrong[0].focus(); toast('Pick the account from the list.', true); return; }
    keep();
    var next = JSON.parse(JSON.stringify(saved));
    if (edit[co]) next[co] = edit[co]; else delete next[co];
    if (!write('ap-map', next)) return;
    saved = JSON.parse(JSON.stringify(next)); status(); drawDocs(); toast('Accounts saved for ' + co + '.');
  };
  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b && !b.disabled) create([b.closest('tr')]);
  });
  $('#apAll').onclick = function () { create([].filter.call(body.rows, function (r) { return !r.querySelector('button').disabled; })); };
  addEventListener('beforeunload', function (e) {
    if (['FKCL', 'VAL'].some(function (c) { return JSON.stringify(conf(edit, c)) !== JSON.stringify(conf(saved, c)); })) { e.preventDefault(); e.returnValue = ''; }
  });
  load();
})();
