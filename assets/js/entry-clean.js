/* ST G-ERP - clean data-entry sheets (see entry-clean.css) */
(function () {
  'use strict';
  var form = document.querySelector('form[data-grid]');
  if (!form) return;
  var grid = form.getAttribute('data-grid');
  if (['cutting', 'input', 'sewing', 'finishing'].indexOf(grid) < 0) return;
  var table = form.querySelector('table[data-grid]'), tbody = table && table.tBodies[0];
  if (!tbody) return;
  var canEdit = !!form.querySelector('[data-add-rows]');            // a read-only role cannot edit

  function txt(el) {
    if (el.tagName === 'SELECT') { var o = el.options[el.selectedIndex]; return o && o.value !== '' ? o.text : ''; }
    return el.value || '';
  }
  function controls(td) { return Array.prototype.filter.call(td.children, function (e) { return (e.tagName === 'SELECT' || e.tagName === 'INPUT') && e.type !== 'hidden'; }); }

  function decorate(tr) {
    if (tr.dataset.ecd === '1') return;
    tr.dataset.ecd = '1';
    Array.prototype.forEach.call(tr.cells, function (td) {
      if (td.classList.contains('calc') || td.classList.contains('rowno')) return;
      var cs = controls(td); if (!cs.length) return;
      var sp = document.createElement('span'); sp.className = 'cv';
      var c0 = cs[0];
      if (c0.classList.contains('num')) sp.classList.add('num');
      if (c0.dataset.role === 'qty') sp.classList.add('qty');
      if (c0.readOnly || c0.tagName === 'INPUT' && c0.hasAttribute('readonly')) sp.classList.add('ro');
      td.appendChild(sp); sync(td);
    });
    var del = tr.querySelector('[data-del-row]');
    if (del && canEdit && !tr.querySelector('.row-edit')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'row-edit'; b.setAttribute('data-row-edit', '');
      b.title = 'Edit this row'; b.textContent = '✎'; del.parentNode.insertBefore(b, del);
    }
    // blank or flagged rows are being typed -> edit mode; filled rows are plain text
    var st = tr.querySelector('select[data-role="style"]');
    if (tr.classList.contains('imp-flag') || (st && st.value === '' && !tr.dataset.id)) setEdit(tr, true);
  }
  function sync(td) {
    var sp = td.querySelector('.cv'); if (!sp) return;
    var v = controls(td).map(txt).filter(function (x) { return x !== ''; }).join(' / ');
    if (sp.dataset.v === v) return;
    sp.dataset.v = v; sp.textContent = v; sp.classList.toggle('empty', v === '');
    if (v) sp.title = v;
  }
  function syncRow(tr) { Array.prototype.forEach.call(tr.cells, sync); }
  function setEdit(tr, on) {
    tr.classList.toggle('row-editing', !!on);
    var b = tr.querySelector('.row-edit'); if (b) { b.textContent = on ? '✓' : '✎'; b.title = on ? 'Done editing this row' : 'Edit this row'; }
    if (!on) syncRow(tr);
  }
  window.ERPclean = { view: function (tr) { if (tr) { setEdit(tr, false); } }, edit: function (tr) { if (tr) setEdit(tr, true); } };

  // click a value -> that row becomes editable, the clicked cell gets the focus
  tbody.addEventListener('click', function (e) {
    var eb = e.target.closest('[data-row-edit]');
    if (eb) {
      var tr0 = eb.closest('tr'), on = !tr0.classList.contains('row-editing');
      setEdit(tr0, on);
      if (on) { var f0 = tr0.querySelector('input:not([readonly]):not([type=hidden]),select'); if (f0) setTimeout(function () { f0.focus(); }, 20); }
      return;
    }
    var sp = e.target.closest('.cv');
    if (!sp || !canEdit || sp.classList.contains('ro')) return;
    var tr = sp.closest('tr'); if (!tr || tr.classList.contains('row-editing')) return;
    var td = sp.closest('td'); setEdit(tr, true);
    var c = controls(td)[0];
    if (c) setTimeout(function () { c.focus(); if (c.select && c.tagName === 'INPUT') c.select(); }, 20);
  });
  tbody.addEventListener('input', function (e) { var td = e.target.closest('td'); if (td) sync(td); });
  tbody.addEventListener('change', function (e) { var tr = e.target.closest('tr'); if (tr) setTimeout(function () { syncRow(tr); }, 60); });

  // rows added later (New Row, pop-up, import, copy) are decorated too; values set by code are caught by a light poll
  var obs = new MutationObserver(function (list) {
    list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.tagName === 'TR') decorate(n); }); });
  });
  obs.observe(tbody, { childList: true });
  Array.prototype.forEach.call(tbody.rows, decorate);
  setInterval(function () { if (document.hidden) return; Array.prototype.forEach.call(tbody.rows, function (tr) { if (!tr.classList.contains('row-editing') || true) syncRow(tr); }); }, 700);

  /* ---------- resizable columns ---------- */
  var KEY = 'erpcols:' + grid, ths = table.tHead ? Array.prototype.slice.call(table.tHead.rows[0].cells) : [];
  function applyWidths(w) {
    table.classList.add('cols-fixed');
    ths.forEach(function (th, i) { if (w[i]) th.style.width = th.style.minWidth = th.style.maxWidth = w[i] + 'px'; });
  }
  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (saved && saved.length === ths.length) applyWidths(saved);
  ths.forEach(function (th, i) {
    if (i === 0) return;
    var h = document.createElement('span'); h.className = 'col-rs'; h.title = 'Drag to make this column narrower or wider · double-click to reset all columns';
    th.appendChild(h);
    h.addEventListener('dblclick', function (e) {
      e.stopPropagation(); try { localStorage.removeItem(KEY); } catch (x) {}
      table.classList.remove('cols-fixed'); ths.forEach(function (t) { t.style.width = t.style.minWidth = t.style.maxWidth = ''; });
    });
    h.addEventListener('mousedown', function (e) {
      e.preventDefault(); e.stopPropagation();
      var w0 = ths.map(function (t) { return Math.round(t.getBoundingClientRect().width); });
      if (!table.classList.contains('cols-fixed')) applyWidths(w0);
      var x0 = e.clientX, base = w0[i]; h.classList.add('on');
      function mv(ev) { var w = Math.max(36, base + ev.clientX - x0); th.style.width = th.style.minWidth = th.style.maxWidth = w + 'px'; }
      function up() {
        document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); h.classList.remove('on');
        try { localStorage.setItem(KEY, JSON.stringify(ths.map(function (t) { return Math.round(t.getBoundingClientRect().width); }))); } catch (x) {}
      }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
  });
  var hint = form.querySelector('.toolbar .spacer'); // small tip next to the buttons
  if (hint) { var s = document.createElement('span'); s.className = 'cols-hint no-print'; s.textContent = 'tip: drag a column edge to resize'; hint.parentNode.insertBefore(s, hint); }
})();
