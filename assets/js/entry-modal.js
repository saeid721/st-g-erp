/* =====================================================================
   ST G-ERP - entry pop-up for Cutting / Input / Sewing / Finishing
   Left : Add New Entry  (date ‹ ›, line ‹ ›, buyer, style search, quantity, details)
   Right: Order information (live balance from the server)
          Sewing only: hour-by-hour production of the entry
          Previous Entries of the chosen date (and line) - search, filters, edit ✎ and delete 🗑
   Add to Sheet   -> the row goes into the page sheet (pop-up stays open)
   Save Entry     -> adds what is typed + saves the sheet; the pop-up opens again after the save
   ✎ on a saved row -> the form switches to "Edit", Update writes that row through the normal save rules
   Every figure comes from the database (the same rules the server checks on Save).
   The pop-up closes only with × or the browser Back button.
   ===================================================================== */
(function () {
  'use strict';
  var form = document.querySelector('form[data-grid]');
  if (!form) return;
  var grid = form.getAttribute('data-grid');
  if (['cutting', 'input', 'sewing', 'finishing'].indexOf(grid) < 0) return;
  var addBtn = form.querySelector('[data-add-rows]');
  if (!addBtn) return;                                   // read-only role: no pop-up
  var tpl = document.querySelector('template[data-row-for="' + grid + '"]');
  if (!tpl) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var n = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var f = function (v) { return Math.round(n(v)).toLocaleString('en-US'); };
  var toast = function (m, k, t, ms) { if (window.ShToast) ShToast(m, k || 'ok', t || '', ms || 3800); };
  var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var todayIso = function () { return iso(new Date()); };
  var addDays = function (s, k) { var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + k); return iso(d); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dmy = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? m[3] + '-' + MON[+m[2] - 1] + '-' + m[1] : (s || ''); };
  var pageDate = (function () {
    try { return new URL(form.action, location.href).searchParams.get('date'); } catch (e) { return null; }
  })() || (document.querySelector('input[name=to]') || {}).value || todayIso();

  // option lists straight from the sheet's own row template (same values the grid uses)
  var T = tpl.content;
  var opts = function (sel) {
    var s = T.querySelector(sel);
    return s ? Array.prototype.map.call(s.options, function (o) { return { v: o.value, t: o.text, b: o.dataset.buyer, i: o.dataset.item || '' }; })
      .filter(function (o) { return o.v !== ''; }) : [];
  };
  var LINES = opts('select[data-role="line"]'), BUYERS = opts('select[data-role="buyer"]'), STYLES = opts('select[data-role="style"]');
  var buyerName = function (id) { return (BUYERS.filter(function (x) { return x.v === id; })[0] || {}).t || ''; };
  var styleOf = function (id) { return STYLES.filter(function (s) { return s.v === String(id); })[0]; };

  var ICON = {
    cutting: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></svg>',
    input: '<svg viewBox="0 0 24 24"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>',
    sewing: '<svg viewBox="0 0 24 24"><path d="M3 20h18M5 20V9a3 3 0 0 1 3-3h10a2 2 0 0 1 2 2v3H9v9"/><path d="M14 11v4M12 15h4"/></svg>',
    finishing: '<svg viewBox="0 0 24 24"><path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0z"/></svg>',
    hist: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>',
    info: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3M9 11h6M9 15h6"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h2M16 15v3"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/></svg>',
    hours: '<svg viewBox="0 0 24 24"><path d="M5 20V10M10 20V4M15 20v-7M20 20v-4"/></svg>'
  };

  /* per sheet: quantity field, the extra fields of the form, and the columns of the Previous Entries table
     list column: [history field, label, type n|t, total?]  -  form field: [sheet field, label, kind, history field] */
  var CFG = {
    cutting: {
      title: 'Cutting Entry', qty: 'today_cut', qtyLabel: 'Today Cut (pcs)', line: false,
      extra: [['lot', 'Lot', 'half', 'lot', 'Enter lot number'], ['po', 'PO', 'half', 'po', 'Enter PO number'], ['remarks', 'Remarks', 'area', 'remarks', 'Enter remarks if any…']],
      cols: [['order_qty', 'Order Qty', 'n'], ['qty', 'Cut Qty', 'n', 1], ['lot', 'Lot', 't'], ['po', 'PO', 't'], ['remarks', 'Remarks', 't']],
      filters: ['style', 'lot', 'po']
    },
    input: {
      title: 'Input Entry', qty: 'today_input', qtyLabel: 'Today Input (pcs)', line: true,
      extra: [['remarks', 'Remarks', 'area', 'remarks', 'Enter remarks if any…']],
      cols: [['line_code', 'Line', 't'], ['qty', 'Input Qty', 'n', 1], ['remarks', 'Remarks', 't']],
      filters: ['style']
    },
    sewing: {
      title: 'Sewing Entry', qty: 'day_output', qtyLabel: "Today's Output (pcs)", line: true,
      extra: [['operator', 'Operator (OP)', 'third n', 'operator'], ['helper', 'Helper (HP)', 'third n', 'helper'], ['target_per_hr', 'Target / Hour', 'third n', 'target_per_hr'],
              ['next_style', 'Next Style', 'full list', 'next_style', '— Select or type next style —'], ['remarks', 'Root Cause / Remarks', 'area', 'remarks', 'Enter remarks if any…']],
      cols: [['line_code', 'Line', 't'], ['operator', 'OP', 'n'], ['helper', 'HP', 'n'], ['target_per_hr', 'Target/hr', 'n'], ['qty', 'Output', 'n', 1], ['remarks', 'Remarks', 't']],
      filters: ['style']
    },
    finishing: {
      title: 'Finishing Entry', qty: 'today_poly', qtyLabel: 'Today Poly (pcs)', line: false,
      extra: [['today_finishing_rcv', 'Finishing RCV', 'half n', 'rcv', 'Enter RCV'], ['today_pack', 'Today Pack (pcs)', 'half n', 'pack', 'Only if the order has Pack'], ['today_ship', 'Today Shipment (pcs)', 'half n', 'ship', 'Enter shipment'], ['remarks', 'Remarks', 'area', 'remarks', 'Enter remarks if any…']],
      cols: [['qty', 'Poly Qty', 'n', 1], ['rcv', 'RCV', 'n', 1], ['pack', 'Pack', 'n', 1], ['ship', 'Shipment', 'n', 1], ['remarks', 'Remarks', 't']],
      filters: ['style', 'buyer']
    }
  }[grid];
  var OTK = ['05_06', '06_07', '07_08', '08_09', '09_10', '10_11', '11_12'];
  var PAGE = 10;

  // ---------- button in the toolbar ----------
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-primary em-open'; b.innerHTML = '＋ Add Entry <kbd>Alt</kbd>+<kbd>N</kbd>';
  addBtn.parentNode.insertBefore(b, addBtn);
  b.addEventListener('click', function () { open(); });
  if (window.ERPkept && window.ERPkept.em === grid) { var pre0 = window.ERPkept; setTimeout(function () { open(pre0); }, 250); }
  document.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'n' || e.key === 'N')) { e.preventDefault(); open(); } });

  var ov = null, box = null, info = null, seq = 0, added = 0, dirty = false, editing = null, locked = false, lastDate = null;
  var prev = { rows: [], page: 1, slots: null, seq: 0 };
  var get = function (k) { return box && box.querySelector('[data-k="' + k + '"]'); };

  function field(x) {
    var k = x[0], cls = x[2] || '', ph = x[4] || '';
    if (cls.indexOf('area') >= 0) return '<div class="ep-f full"><label>' + esc(x[1]) + '</label><textarea data-k="' + k + '" rows="2" maxlength="200" placeholder="' + esc(ph) + '"></textarea><small class="ep-cnt" data-cnt="' + k + '">0/200</small></div>';
    if (cls.indexOf('list') >= 0) return '<div class="ep-f full"><label>' + esc(x[1]) + '</label><input data-k="' + k + '" list="epNext" placeholder="' + esc(ph) + '" autocomplete="off"></div>';
    var w = cls.indexOf('third') >= 0 ? 'third' : cls.indexOf('half') >= 0 ? 'half' : 'full';
    return '<div class="ep-f ' + w + '"><label>' + esc(x[1]) + '</label><input data-k="' + k + '"' + (cls.indexOf(' n') >= 0 || cls === 'n' ? ' inputmode="numeric" class="num"' : '') + ' placeholder="' + esc(ph) + '" autocomplete="off"></div>';
  }
  function nav(attr, label) { return '<button type="button" class="ep-nb" data-' + attr + '>' + label + '</button>'; }

  function open(pre) {
    if (ov) return;
    added = 0; dirty = false; editing = null; locked = false; info = null; prev = { rows: [], page: 1, slots: prev.slots, seq: 0 };
    var d0 = (pre && pre.date) || lastDate || pageDate;
    ov = document.createElement('div');
    ov.className = 'pu-ov em-ov ep-ov';
    ov.innerHTML =
      '<div class="ep-box ep-' + grid + '" role="dialog" aria-modal="true">' +
        '<div class="ep-head"><div class="ep-ico">' + ICON[grid] + '</div>' +
          '<div class="ep-ttl"><h3>' + esc(CFG.title) + '</h3><span data-sub>Add a new entry' + (CFG.line ? ' and view previous data for the selected line' : '') + '</span></div>' +
          '<div class="ep-dnav"><span>Entry date</span>' + ICON.cal + '<b data-edate-l></b>' + nav('dprev', '‹') + nav('dnext', '›') + '</div>' +
          '<button type="button" class="em-x ep-x" aria-label="Close">×</button></div>' +
        '<div class="ep-body">' +
          '<div class="ep-left">' +
            '<div class="ep-card ep-formcard"><div class="ep-ch"><span class="ep-chi">' + ICON.pen + '</span><b data-mode>Add New Entry</b>' +
              '<button type="button" class="ep-canceledit" hidden>Cancel edit</button></div>' +
              '<div class="ep-form">' +
                '<div class="ep-row2">' +
                  '<div class="ep-f ' + (CFG.line ? 'half' : 'full') + '"><label>Date <i>*</i></label><div class="ep-stepper">' + nav('fdprev', '‹') +
                    '<input type="date" data-k="edate" data-dn-ready="1" data-today-btn="1" required max="' + todayIso() + '">' + nav('fdnext', '›') + '</div></div>' +
                  (CFG.line ? '<div class="ep-f half"><label>Line <i>*</i></label><div class="ep-stepper">' + nav('lprev', '‹') +
                    '<select data-k="line_id"><option value="">— line —</option>' + LINES.map(function (o) { return '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>'; }).join('') +
                    '</select>' + nav('lnext', '›') + '</div></div>' : '') +
                '</div>' +
                '<div class="ep-f full"><label>Buyer <i>*</i></label><select data-k="buyer"><option value="">— select buyer —</option>' +
                  BUYERS.map(function (o) { return '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>'; }).join('') + '</select></div>' +
                '<div class="ep-f full"><label>Style <i>*</i> <small>Search or select a style</small></label>' +
                  '<div class="ep-search">' + ICON.search + '<input data-k="style_search" placeholder="Search style…" autocomplete="off"></div>' +
                  '<select data-k="order_id" size="5" class="ep-list" data-nocombo></select></div>' +
                '<div class="ep-desc" data-desc hidden><span>Style Description</span><b></b></div>' +
                '<div class="ep-f full ep-qty"><label>' + esc(CFG.qtyLabel) + ' <i>*</i></label><div class="ep-qbox">' +
                  '<input data-k="qty" inputmode="numeric" autocomplete="off" placeholder="0" title="You can type a sum, e.g. 500+250">' +
                  '<button type="button" class="ep-calc" title="Work out a sum typed in the box (e.g. 500+250)">' + ICON.calc + '</button></div>' +
                  '<small class="ep-qnote" data-qnote></small></div>' +
                '<div class="ep-grid">' + CFG.extra.map(field).join('') + '</div>' +
                (grid === 'sewing' ? '<datalist id="epNext">' + STYLES.map(function (s) { return '<option value="' + esc(s.t) + '">'; }).join('') + '</datalist>' : '') +
              '</div></div>' +
            '<div class="ep-foot"><button type="button" class="btn ep-reset">' + ICON.reset + ' Reset</button>' +
              '<button type="button" class="btn em-ok">＋ Add to Sheet</button>' +
              '<button type="button" class="btn btn-primary em-save">✓ Save Entry</button></div>' +
            '<div class="ep-added" data-added></div>' +
          '</div>' +
          '<div class="ep-right">' +
            '<div class="ep-card ep-info"><div class="ep-ch"><span class="ep-chi">' + ICON.info + '</span><b>Order Information <small>(selected buyer &amp; style)</small></b><em class="ep-badge" data-badge hidden></em></div>' +
              '<div id="emStatus" class="ep-status"></div></div>' +
            (grid === 'sewing' ? '<div class="ep-card ep-hours"><div class="ep-ch"><span class="ep-chi">' + ICON.hours + '</span><b data-htitle>Hourly Production</b>' +
              '<span class="ep-daytot">Day Total (pcs) <b data-daytot>0</b></span><button type="button" class="btn btn-sm btn-primary ep-autofill" title="Spread Today\'s Output over the worked hours">Auto Fill</button></div>' +
              '<div class="ep-hwrap" id="emHours"></div></div>' : '') +
            '<div class="ep-card ep-prev"><div class="ep-ch"><span class="ep-chi">' + ICON.hist + '</span><b data-ptitle>Previous Entries</b>' +
              '<div class="ep-pnav">' + nav('pdprev', '‹') + '<span class="ep-pdate">' + ICON.cal + '<b data-pdate></b></span>' + nav('pdnext', '›') +
              (CFG.line ? '<span class="ep-sep"></span>' + nav('plprev', '‹') + '<span class="ep-pline" data-pline>All lines</span>' + nav('plnext', '›') : '') + '</div></div>' +
              '<div class="ep-tools"><div class="ep-search sm">' + ICON.search + '<input data-pf="q" placeholder="Search by style' + (grid === 'cutting' ? ', lot, PO' : '') + ' or remarks…"></div>' +
                CFG.filters.map(function (k) { return '<select data-pf="' + k + '"><option value="">All ' + { style: 'Styles', lot: 'Lots', po: 'POs', buyer: 'Buyers' }[k] + '</option></select>'; }).join('') +
                '<button type="button" class="btn ep-preset">' + ICON.reset + ' Reset</button></div>' +
              '<div class="ep-twrap" id="emDay"></div>' +
              '<div class="ep-pager" data-pager></div></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    box = $('.ep-box', ov);

    get('edate').value = d0;
    fillStyles();
    wire();
    if (window.ERPpop) ERPpop.open(closeNow);
    if (pre) {
      if (CFG.line && pre.line) get('line_id').value = pre.line;
      if (pre.buyer) { get('buyer').value = pre.buyer; fillStyles(); }
      showAdded(pre.saved ? '✓ ' + pre.saved + ' row(s) saved' : '');
    }
    dateChanged();
    renderHours();
    setTimeout(function () { (CFG.line && !get('line_id').value ? get('line_id') : get('buyer').value ? get('style_search') : CFG.line ? get('line_id') : get('buyer')).focus(); }, 40);
  }

  function wire() {
    box.querySelector('.ep-x').onclick = close;
    box.querySelector('.em-ok').onclick = function () { commit(true); };
    box.querySelector('.em-save').onclick = function () { if (locked) unlock(); else if (editing) update(); else saveNow(); };
    box.querySelector('.ep-reset').onclick = function () { if (editing) stopEdit(); resetForm(true); };
    box.querySelector('.ep-canceledit').onclick = function () { stopEdit(); };
    box.querySelector('.ep-calc').onclick = function () { calcQty(); get('qty').focus(); };
    get('edate').addEventListener('change', function () { if (!get('edate').value) get('edate').value = pageDate; if (editing) stopEdit(); dateChanged(); });
    var step = function (k) { if (editing) stopEdit(); var v = addDays(get('edate').value || pageDate, k); if (v > todayIso()) return; get('edate').value = v; dateChanged(); };
    ['dprev', 'fdprev', 'pdprev'].forEach(function (a) { box.querySelector('[data-' + a + ']').onclick = function () { step(-1); }; });
    ['dnext', 'fdnext', 'pdnext'].forEach(function (a) { box.querySelector('[data-' + a + ']').onclick = function () { step(1); }; });
    if (CFG.line) {
      var lstep = function (k) {
        if (editing) stopEdit();
        var s = get('line_id'), i = s.selectedIndex + k;
        if (i < 1) i = s.options.length - 1; if (i >= s.options.length) i = 1;
        s.selectedIndex = i; lineChanged();
      };
      ['lprev', 'plprev'].forEach(function (a) { box.querySelector('[data-' + a + ']').onclick = function () { lstep(-1); }; });
      ['lnext', 'plnext'].forEach(function (a) { box.querySelector('[data-' + a + ']').onclick = function () { lstep(1); }; });
      get('line_id').addEventListener('change', function () { if (editing) { var keep = get('line_id').value; stopEdit(); get('line_id').value = keep; } lineChanged(); });
    }
    get('buyer').addEventListener('change', function () { get('style_search').value = ''; get('order_id').value = ''; fillStyles(); load(); });
    get('style_search').addEventListener('input', fillStyles);
    get('style_search').addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); get('order_id').focus(); } });
    get('order_id').addEventListener('change', styleChanged);
    get('order_id').addEventListener('dblclick', function () { get('qty').focus(); });
    get('qty').addEventListener('input', function () { render(); });
    get('qty').addEventListener('blur', calcQty);
    $$('textarea[data-k]', box).forEach(function (t) { t.addEventListener('input', function () { var c = box.querySelector('[data-cnt="' + t.dataset.k + '"]'); if (c) c.textContent = t.value.length + '/200'; }); });
    if (grid === 'sewing') {
      ['operator', 'helper'].forEach(function (k) { get(k).addEventListener('input', hourTotals); });
      box.querySelector('.ep-autofill').onclick = autoFill;
    }
    // previous entries: filters, paging, edit, delete
    $$('[data-pf]', box).forEach(function (el) { el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', function () { prev.page = 1; drawPrev(); }); });
    box.querySelector('.ep-preset').onclick = function () { $$('[data-pf]', box).forEach(function (el) { el.value = ''; }); prev.page = 1; drawPrev(); };
    box.addEventListener('click', function (e) {
      var pg = e.target.closest('[data-page]'); if (pg) { prev.page = +pg.dataset.page; drawPrev(); return; }
      var ed = e.target.closest('[data-edit]'); if (ed) { startEdit(+ed.dataset.edit); return; }
      var dl = e.target.closest('[data-delete]'); if (dl) { remove(+dl.dataset.delete); return; }
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); }                  // Esc does not close (only × / Back)
      if (e.key === 'Enter' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'TEXTAREA' && e.target !== get('style_search') && !e.target.closest('.ep-tools')) {
        e.preventDefault(); if (locked) return; if (e.target === get('qty')) calcQty(); if (editing) update(); else commit(true);
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); e.stopPropagation(); if (locked) return; if (editing) update(); else saveNow(); }
    });
  }

  /* ---------- date / line / style changes ---------- */
  function dateChanged() {
    lastDate = get('edate').value || pageDate;
    box.querySelector('[data-edate-l]').textContent = dmy(lastDate);
    box.querySelector('[data-pdate]').textContent = dmy(lastDate);
    load(); loadPrev();
  }
  function lineChanged() { load(); loadPrev(); }
  function descOf(o) {                 // style — item · buyer (the buyer only once, some sheets already put it in the label)
    var b = buyerName(o.b) || '', t = o.t || '';
    if (b && t.toUpperCase().indexOf(b.toUpperCase()) === 0) t = t.slice(b.length).replace(/^\s*[—\-·]\s*/, '');
    t = t.replace(new RegExp('\\s*·\\s*' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'i'), '');
    return t + (o.i ? '  —  ' + o.i : '') + (b ? '  ·  ' + b : '');
  }
  function styleChanged() {
    var o = styleOf(get('order_id').value);
    var typing = document.activeElement === get('style_search');
    if (o && !typing) get('style_search').value = o.t;              // the chosen style is shown in the search box
    var d = box.querySelector('[data-desc]');
    if (o) { d.hidden = false; d.querySelector('b').textContent = descOf(o); } else d.hidden = true;
    load();
    if (!typing) setTimeout(function () { get('qty').focus(); }, 30);
  }
  function fillStyles() {
    var q = get('style_search').value.toLowerCase().trim(), by = get('buyer').value, sel = get('order_id'), cur = sel.value;
    var list = STYLES.filter(function (s) { return q ? s.t.toLowerCase().indexOf(q) >= 0 && (!by || s.b === by || true) : (!by || s.b === by); }).slice(0, 300);
    // a typed search looks at every buyer; the buyer's own styles come first
    if (q && by) list.sort(function (a, c) { return (a.b === by ? 0 : 1) - (c.b === by ? 0 : 1); });
    sel.innerHTML = list.map(function (s) {
      return '<option value="' + esc(s.v) + '"' + (s.v === cur ? ' selected' : '') + '>' + esc(s.t) + (q && s.b !== by ? '   ·   ' + esc(buyerName(s.b)) : '') + '</option>';
    }).join('');
    clearTimeout(fillStyles.t);
    if ((q || by) && list.length && (!sel.value || !list.some(function (s) { return s.v === cur; }))) {
      fillStyles.t = setTimeout(function () { if (!ov) return; sel.value = list[0].v; sel.dispatchEvent(new Event('change')); }, q ? 350 : 0);
    }
  }
  function calcQty() {
    var el = get('qty'), v = el.value.replace(/,/g, '').trim();
    if (/^[\d\s+\-*/().]+$/.test(v) && /[+\-*/]/.test(v)) {
      try { var r = Function('"use strict";return (' + v + ')')(); if (isFinite(r)) { el.value = Math.max(0, Math.round(r)); render(); } } catch (e) { /* not a sum */ }
    }
  }

  /* ---------- order information (from /api/entry-balance) ---------- */
  function load() {
    var oid = get('order_id').value, lid = CFG.line ? get('line_id').value : '';
    info = null;
    if (!oid) { render(); return; }
    var my = ++seq;
    $('#emStatus', box).innerHTML = '<div class="ep-empty"><span class="em-spin"></span> Loading order status…</div>';
    fetch('/api/entry-balance?stage=' + grid + '&order=' + oid + '&line=' + (lid || '') + '&date=' + (get('edate').value || pageDate), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (my !== seq || !ov) return;
        info = d;
        if (grid === 'sewing' && d.last && !editing) {
          ['operator', 'helper', 'target_per_hr'].forEach(function (k) { var el = get(k); if (el && !el.value && d.last[k]) el.value = d.last[k]; });
          hourTotals();
        }
        if (grid === 'sewing') applyMP(d.manpower);
        render();
      })
      .catch(function () { if (ov) $('#emStatus', box).innerHTML = '<div class="ep-empty bad">Could not load the order status.</div>'; });
  }
  function card(label, value, cls, icon) {
    return '<div class="ep-k ' + (cls || '') + '">' + (icon ? '<i>' + icon + '</i>' : '') + '<div><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div></div>';
  }
  function limits() {          // the same rule the server checks on Save
    if (!info || !info.ok) return null;
    var t = info.t, L = info.line;
    if (grid === 'cutting') return { cap: t.allowed, base: t.cutting, capL: 'Order Qty + ' + (t.extra_pct || 0) + '%', baseL: 'Total cut' };
    if (grid === 'input') return { cap: t.input_cap != null ? t.input_cap : t.cutting, base: t.input, capL: t.input_src ? t.input_src.charAt(0).toUpperCase() + t.input_src.slice(1) : 'Total cut', baseL: 'Total input' };
    if (grid === 'sewing') return L ? { cap: L.cap != null ? L.cap : L.input, base: L.output, capL: L.cap != null && L.cap !== L.input ? 'Pieces for line ' + L.code : 'Line ' + L.code + ' input', baseL: 'Line output' } : null;
    var pc = t.poly_cap != null ? t.poly_cap : t.output, fl = t.flow || [];
    if (fl.indexOf('finin') >= 0 && fl[fl.indexOf('poly') - 1] === 'finin') {          // this entry's own RCV counts for its poly
      var same = editing && editing.row && String(editing.row.order_id) === String(info.order.id);
      pc += n(get('today_finishing_rcv').value) - (same ? n(editing.row.rcv) : 0);
    }
    return { cap: pc, base: t.poly, capL: t.poly_src ? t.poly_src.charAt(0).toUpperCase() + t.poly_src.slice(1) : 'Total sewing', baseL: 'Total poly' };
  }
  function render() {
    var el = $('#emStatus', box); if (!el) return;
    var badge = box.querySelector('[data-badge]');
    if (!info || !info.ok) {
      badge.hidden = true;
      if (!info) el.innerHTML = '<div class="ep-empty">Select ' + (CFG.line ? 'a line, ' : '') + 'buyer and style to see the order status.</div>';
      else el.innerHTML = '<div class="ep-empty bad">' + esc(info.message || 'Style not found.') + '</div>';
      return;
    }
    var o = info.order, t = info.t, L = info.line, qty = n(get('qty').value), lim = limits();
    badge.hidden = false; badge.textContent = (o.status || '').toUpperCase(); badge.className = 'ep-badge ' + (o.status === 'running' ? 'run' : 'closed');
    var I = { order: ICON.info, cut: ICON.cutting, input: ICON.input, sew: ICON.sewing, fin: ICON.finishing };
    var top = '<div class="ep-ob"><div><span>Buyer</span><b>' + esc(o.buyer) + '</b></div><div><span>Style</span><b class="st">' + esc(o.style_no) + '</b><small>' + esc(o.item || '') + '</small></div></div>';
    var cards = [card('Order Qty', f(o.order_qty), '', I.order)];
    if (grid === 'cutting') {
      cards.push(card('Total Cut', f(t.cutting), 'blue', I.cut), card('Cutting Balance', f(t.allowed - t.cutting), 'red', I.order),
        card('Lot', (info.lotpo && info.lotpo.lot) || '—', 'plain'), card('PO', (info.lotpo && info.lotpo.po) || '—', 'plain'));
    } else if (grid === 'input') {
      cards.push(card('Cut Qty', f(t.cutting), 'blue', I.cut), card('Total Input', f(t.input), 'green', I.input), card('Input Balance', f(lim.cap - t.input), 'red', I.order));
      if (L) cards.push(card('Line ' + L.code + ' input', f(L.input), 'plain'));
    } else if (grid === 'sewing') {
      cards.push(card('Cut Qty', f(t.cutting), 'blue', I.cut), card('Input Qty', f(t.input), 'green', I.input), card('Sewing Qty', f(t.output), 'violet', I.sew));
      if (L) cards.push(card('Line ' + L.code + ' input', f(L.input), 'plain'), card('Line ' + L.code + ' output', f(L.output), 'plain'), card('Line Sewing Balance', f(L.input - L.output), 'red', I.order));
      else cards.push(card('Sewing Balance', '— select line', 'red'));
    } else {
      cards.push(card('Total Cut', f(t.cutting), 'blue', I.cut), card('Total Input', f(t.input), 'green', I.input), card('Total Sewing', f(t.output), 'violet', I.sew),
        card('Finishing RCV', f(t.rcv), 'purple', I.fin), card('Pack', f(t.pack || 0), 'plain'), card('Shipment', f(t.ship || 0), 'orange'), card('Finishing Balance', f(lim.cap - t.poly), 'red', I.order));
    }
    var after = '';
    if (lim) {
      var old = editing && editing.row && String(editing.row.order_id) === String(o.id) && (!CFG.line || String(editing.row.line_id) === String(get('line_id').value)) ? n(editing.row.qty) : 0;
      var base = lim.base - old, bal = lim.cap - base, aft = bal - qty, over = aft < 0 && qty > old;
      after = '<div class="em-after ep-after ' + (over ? 'over' : qty ? 'ok' : '') + '"><div><span>' + esc(lim.capL) + '</span><b>' + f(lim.cap) + '</b></div>' +
        '<div><span>' + esc(lim.baseL) + (old ? ' (without this row)' : '') + '</span><b>' + f(base) + '</b></div>' +
        '<div><span>Balance before</span><b>' + f(bal) + '</b></div><div><span>This entry</span><b>' + f(qty) + '</b></div>' +
        '<div class="big"><span>Balance after</span><b>' + f(aft) + '</b></div></div>' +
        (over ? '<div class="em-warn">⚠ ' + f(-aft) + ' pcs over the limit — Save will be refused unless the IE manager overrides.</div>' : '');
    }
    el.innerHTML = top + '<div class="ep-cards n' + cards.length + '">' + cards.join('') + '</div>' + after;
  }

  /* ---------- sewing: hour by hour ---------- */
  function slotsReady(cb) {
    if (prev.slots) return cb();
    fetch('/production/history/day?kind=sewing&date=' + (get('edate').value || pageDate), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (d) { prev.slots = d.slots || []; cb(); }).catch(function () { prev.slots = []; cb(); });
  }
  function hh(h) { var x = h % 12 || 12; return ('0' + x).slice(-2) + ':00'; }
  function renderHours(vals) {
    if (grid !== 'sewing') return;
    slotsReady(function () {
      var w = $('#emHours', box); if (!w) return;
      vals = vals || {};
      var rows = [], lastClock = null;
      prev.slots.forEach(function (s) {
        if (lastClock != null && s.clock - lastClock > 1) rows.push('<tr class="lunch"><td></td><td>' + hh(lastClock + 1) + ' - ' + hh(lastClock + 2) + '</td><td colspan="2">Lunch Break (No Production)</td></tr>');
        lastClock = s.clock;
        var mp = s.ot ? '<input data-ot="' + s.ot.replace('-', '_') + '" inputmode="numeric" placeholder="MP" value="' + esc(vals['ot_' + s.ot.replace('-', '_')] || '') + '">' : '<b data-mpreg>0</b>';
        rows.push('<tr' + (s.ot ? ' class="ot"' : '') + '><td>' + s.no + '</td><td>' + hh(s.clock) + ' - ' + hh(s.clock + 1) + (s.ot ? ' <em>OT</em>' : '') + '</td>' +
          '<td><input data-h="' + s.no + '" inputmode="numeric" value="' + esc(vals['h' + s.no] || '') + '"></td><td>' + mp + '</td></tr>');
      });
      w.innerHTML = '<table class="ep-ht"><thead><tr><th>SL</th><th>Hour</th><th>Output (pcs)</th><th>Manpower</th></tr></thead><tbody>' + rows.join('') +
        '</tbody><tfoot><tr><td></td><td>Total</td><td data-htot>0</td><td data-mtot>0</td></tr></tfoot></table>';
      $$('input', w).forEach(function (i) { i.addEventListener('input', hourTotals); });
      if (locked) $$('input', w).forEach(function (i) { i.disabled = true; });
      hourTotals();
    });
  }
  /* Daily Manpower form has this line + style for the date -> OP / HP / OT manpower come from it (locked) */
  function applyMP(mp) {
    if (grid !== 'sewing' || !box) return;
    slotsReady(function () {
      setTimeout(function () {
        if (!box) return;
        var tip = 'From the Daily Manpower form - change it there';
        ['operator', 'helper'].forEach(function (k) {
          var el = get(k); if (!el) return;
          if (mp) { el.value = mp[k] || 0; el.readOnly = true; el.title = tip; el.style.background = '#f1f5f9'; el.dataset.mpLock = '1'; }
          else if (el.dataset.mpLock) { el.readOnly = false; el.title = ''; el.style.background = ''; delete el.dataset.mpLock; }
        });
        $$('input[data-ot]', box).forEach(function (i) {
          if (mp) { var v = mp['ot_' + i.dataset.ot]; i.value = v ? v : ''; i.readOnly = true; i.title = tip; i.style.background = '#f1f5f9'; i.dataset.mpLock = '1'; }
          else if (i.dataset.mpLock) { i.readOnly = false; i.title = ''; i.style.background = ''; delete i.dataset.mpLock; }
        });
        var note = box.querySelector('[data-mpnote]');
        if (!note) { var g = get('operator') && get('operator').closest('.ep-grid'); if (g) { note = document.createElement('small'); note.dataset.mpnote = '1'; note.style.cssText = 'grid-column:1/-1;display:block;margin-top:-4px;color:#1f55c9;font-weight:600'; g.insertBefore(note, g.children[3] || null); } }
        if (note) note.textContent = mp ? '👥 OP / HP / OT manpower come from the Daily Manpower form (locked).' : '';
        hourTotals();
      }, 30);
    });
  }
  function hourTotals() {
    if (grid !== 'sewing' || !box) return;
    var w = $('#emHours', box); if (!w) return;
    var mpReg = n(get('operator').value) + n(get('helper').value), out = 0, mph = 0, any = false;
    $$('[data-mpreg]', w).forEach(function (b) { b.textContent = mpReg || '—'; });
    $$('input[data-h]', w).forEach(function (i) {
      var v = n(i.value); if (i.value !== '') any = true; out += v;
      var tr = i.closest('tr'), ot = tr.querySelector('[data-ot]');
      if (v || (ot && n(ot.value))) mph += ot ? n(ot.value) : mpReg;
    });
    var tot = w.querySelector('[data-htot]'); if (tot) tot.textContent = f(out);
    var mt = w.querySelector('[data-mtot]'); if (mt) mt.textContent = f(mph);
    box.querySelector('[data-daytot]').textContent = f(any ? out : n(get('qty').value));
    var q = get('qty'), note = box.querySelector('[data-qnote]');
    if (any) { q.value = out; q.readOnly = true; note.textContent = 'Sum of the hourly figures below.'; }
    else { q.readOnly = false; note.textContent = ''; }
    render();
  }
  function autoFill() {
    var w = $('#emHours', box), total = n(get('qty').value);
    if (!total) { toast("Type Today's Output first, then Auto Fill spreads it over the worked hours.", 'warn', 'Nothing to fill'); get('qty').focus(); return; }
    var cells = $$('input[data-h]', w).filter(function (i) {
      var ot = i.closest('tr').querySelector('[data-ot]'); return !ot || n(ot.value) > 0;
    });
    var reg = cells.filter(function (i) { return !i.closest('tr').querySelector('[data-ot]'); });
    var useCells = cells.length ? cells : reg;
    if (!useCells.length) return;
    $$('input[data-h]', w).forEach(function (i) { i.value = ''; });
    var each = Math.floor(total / useCells.length), rest = total - each * useCells.length;
    useCells.forEach(function (i, k) { i.value = each + (k < rest ? 1 : 0); });
    hourTotals();
  }
  function hourValues() {
    var out = {}; if (grid !== 'sewing') return out;
    var w = $('#emHours', box);
    $$('input[data-h]', w).forEach(function (i) { if (i.value !== '') out['h' + i.dataset.h] = n(i.value); });
    $$('input[data-ot]', w).forEach(function (i) { out['ot_' + i.dataset.ot] = i.value === '' ? '' : n(i.value); });
    return out;
  }

  /* ---------- previous entries of the date (and line) ---------- */
  function loadPrev() {
    var my = ++prev.seq, d = get('edate').value || pageDate, lid = CFG.line ? get('line_id').value : '';
    var lineTxt = CFG.line ? (lid ? get('line_id').options[get('line_id').selectedIndex].text : 'All lines') : '';
    box.querySelector('[data-ptitle]').textContent = 'Previous Entries — ' + dmy(d) + (CFG.line ? ' (' + (lid ? 'Line ' + lineTxt : 'all lines') + ')' : '');
    if (CFG.line) box.querySelector('[data-pline]').textContent = lid ? lineTxt : 'All lines';
    $('#emDay', box).innerHTML = '<div class="ep-empty"><span class="em-spin"></span> Loading…</div>';
    fetch('/production/history/day?kind=' + grid + '&date=' + d + '&line=' + (lid || ''), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!ov || my !== prev.seq) return;
        prev.rows = (res && res.rows) || []; prev.page = 1;
        if (res && res.slots && !prev.slots) { prev.slots = res.slots; renderHours(); }
        // filter lists from the rows themselves
        CFG.filters.forEach(function (k) {
          var sel = box.querySelector('[data-pf="' + k + '"]'), keep = sel.value, seen = {};
          var vals = prev.rows.map(function (r) { return k === 'style' ? r.style_no : k === 'buyer' ? r.buyer : r[k]; }).filter(function (v) { if (!v || seen[v]) return false; seen[v] = 1; return true; }).sort();
          sel.innerHTML = '<option value="">' + sel.options[0].text + '</option>' + vals.map(function (v) { return '<option' + (v === keep ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
        });
        drawPrev();
        // line + date chosen: what is already saved for that line shows in the form (read-only); ✎ Edit makes it editable
        if (CFG.line && lid && !editing && !n(get('qty').value) && !Object.keys(hourValues()).some(function (k) { return /^h\d+$/.test(k); })) {
          var mine = prev.rows.filter(function (r) { return String(r.line_id) === String(lid); });
          if (mine.length) lockView(mine[0].id, mine.length);
        }
      })
      .catch(function () { if (ov) $('#emDay', box).innerHTML = '<div class="ep-empty bad">Could not load the saved entries.</div>'; });
  }
  function filtered() {
    var pf = {}; $$('[data-pf]', box).forEach(function (el) { pf[el.dataset.pf] = el.value; });
    var q = (pf.q || '').toLowerCase().trim();
    return prev.rows.filter(function (r) {
      if (pf.style && r.style_no !== pf.style) return false;
      if (pf.buyer && r.buyer !== pf.buyer) return false;
      if (pf.lot && r.lot !== pf.lot) return false;
      if (pf.po && r.po !== pf.po) return false;
      if (q) { var hay = [r.style_no, r.buyer, r.lot, r.po, r.remarks, r.line_code, dmy(r.date)].join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function drawPrev() {
    var rows = filtered(), pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (prev.page > pages) prev.page = pages;
    var from = (prev.page - 1) * PAGE, part = rows.slice(from, from + PAGE);
    var cols = CFG.cols;
    var head = '<tr><th>#</th><th>Date</th><th>Buyer</th><th>Style</th>' + cols.map(function (c) { return '<th' + (c[2] === 'n' ? ' class="r"' : '') + '>' + esc(c[1]) + '</th>'; }).join('') + '<th class="c">Action</th></tr>';
    var body = part.map(function (r, i) {
      var ed = editing && editing.id === r.id;
      return '<tr' + (ed ? ' class="on"' : '') + '><td>' + (from + i + 1) + '</td><td class="nw">' + esc(dmy(r.date)) + '</td><td>' + esc(r.buyer) + '</td><td class="st">' + esc(r.style_no) + '</td>' +
        cols.map(function (c) { var v = r[c[0]]; return c[2] === 'n' ? '<td class="r' + (c[3] ? ' q' : '') + '">' + (v === '' || v == null ? '—' : f(v)) + '</td>' : '<td>' + (v ? esc(v) : '<span class="mute">-</span>') + '</td>'; }).join('') +
        '<td class="c nw">' + (r.editable
          ? '<button type="button" class="ep-act ed" data-edit="' + r.id + '" title="Edit this entry">' + ICON.pen + '</button><button type="button" class="ep-act dl" data-delete="' + r.id + '" title="Delete this entry">' + ICON.del + '</button>'
          : '<span class="mute" title="This date is locked (older than 48 h)">🔒</span>') + '</td></tr>';
    }).join('');
    var tot = cols.map(function (c) { return c[3] ? '<td class="r">' + f(rows.reduce(function (a, r) { return a + n(r[c[0]]); }, 0)) + '</td>' : '<td></td>'; }).join('');
    $('#emDay', box).innerHTML = '<table class="ep-t"><thead>' + head + '</thead><tbody>' +
      (body || '<tr><td colspan="' + (cols.length + 5) + '" class="ep-none">No entry saved on this date' + (CFG.line && get('line_id').value ? ' for this line' : '') + '.</td></tr>') +
      '</tbody>' + (rows.length ? '<tfoot><tr><td></td><td colspan="3">Total</td>' + tot + '<td></td></tr></tfoot>' : '') + '</table>';
    var pager = box.querySelector('[data-pager]');
    var btns = ''; for (var p = 1; p <= pages; p++) btns += '<button type="button" class="ep-pg' + (p === prev.page ? ' on' : '') + '" data-page="' + p + '">' + p + '</button>';
    pager.innerHTML = '<span>Showing ' + (rows.length ? from + 1 : 0) + ' - ' + (from + part.length) + ' of ' + rows.length + ' entries</span><span class="ep-pgs">' +
      '<button type="button" class="ep-pg" data-page="' + Math.max(1, prev.page - 1) + '">‹</button>' + btns + '<button type="button" class="ep-pg" data-page="' + Math.min(pages, prev.page + 1) + '">›</button></span>';
  }

  /* ---------- edit / delete a saved entry ---------- */
  function rowById(id) { return prev.rows.filter(function (r) { return r.id === id; })[0]; }
  // read-only view of a saved entry (date + line chosen); Edit Entry / ✎ unlocks it
  function formEls() { return $$('.ep-form input, .ep-form select, .ep-form textarea, #emHours input, .ep-autofill, .ep-calc', box); }
  function setLocked(on) {
    locked = on; box.classList.toggle('viewing', on);
    formEls().forEach(function (el) { if (el === get('edate') || (CFG.line && el === get('line_id'))) return; el.disabled = on; });
  }
  function lockView(id, count) {
    var r = rowById(id); if (!r) return;
    startEdit(id, true);
    setLocked(true);
    get('edate').disabled = false;
    box.querySelector('[data-mode]').textContent = 'Saved Entry — ' + dmy(r.date) + (r.line_code ? ' · Line ' + r.line_code : '') + (count > 1 ? '  (1 of ' + count + ', ✎ for another)' : '');
    box.querySelector('.ep-canceledit').hidden = true;
    var sb = box.querySelector('.em-save'); sb.innerHTML = '✎ Edit Entry'; sb.disabled = !r.editable;
    if (!r.editable) sb.title = 'This date is locked'; else sb.title = 'Make this saved entry editable';
  }
  function unlock() {
    if (!editing) { setLocked(false); return; }
    var r = editing.row;
    if (!r.editable) { toast('This date is locked. Ask the IE manager to unlock it.', 'warn', 'Locked'); return; }
    setLocked(false);
    get('edate').disabled = true;
    box.querySelector('[data-mode]').textContent = 'Edit Entry — ' + dmy(r.date) + (r.line_code ? ' · Line ' + r.line_code : '');
    box.querySelector('.ep-canceledit').hidden = false;
    box.querySelector('.em-save').innerHTML = '✓ Update Entry';
    if (grid === 'sewing') hourTotals();
    get('qty').focus(); get('qty').select && get('qty').select();
  }
  function startEdit(id, view) {
    var r = rowById(id); if (!r) return;
    if (locked) setLocked(false);
    if (!view && !r.editable) { toast('This date is locked. Ask the IE manager to unlock it.', 'warn', 'Locked'); return; }
    if (!r.editable) { toast('This date is locked. Ask the IE manager to unlock it.', 'warn', 'Locked'); return; }
    editing = { id: id, row: r };
    box.classList.add('editing');
    box.querySelector('[data-mode]').textContent = 'Edit Entry — ' + dmy(r.date) + (r.line_code ? ' · Line ' + r.line_code : '');
    box.querySelector('.ep-canceledit').hidden = false;
    box.querySelector('.em-save').innerHTML = '✓ Update Entry';
    box.querySelector('.em-ok').hidden = true;
    get('edate').disabled = true;
    if (CFG.line) get('line_id').value = String(r.line_id || '');
    var bs = get('buyer'); bs.value = String(r.buyer_id || '');
    if (bs.value === '' || bs.selectedIndex < 1) bs.value = r.buyer || '';      // the sewing sheet keys buyers by name
    var o = styleOf(r.order_id);
    get('style_search').value = o ? o.t : r.style_no; fillStyles(); clearTimeout(fillStyles.t);
    get('order_id').value = String(r.order_id);
    if (get('order_id').value !== String(r.order_id)) {     // not in the list (e.g. a closed style): add it so the row keeps its style
      var op = document.createElement('option'); op.value = String(r.order_id); op.textContent = r.style_no; get('order_id').appendChild(op); get('order_id').value = op.value;
    }
    get('qty').value = r.qty || '';
    CFG.extra.forEach(function (x) { var el = get(x[0]); if (el) el.value = r[x[3]] == null ? '' : r[x[3]]; });
    if (grid === 'sewing') renderHours(r);
    var d = box.querySelector('[data-desc]'); if (o) { d.hidden = false; d.querySelector('b').textContent = descOf(o); }
    load(); drawPrev();
    if (!view) { get('qty').focus(); get('qty').select && get('qty').select(); }
  }
  function stopEdit() {
    if (locked) setLocked(false);
    var sb0 = box.querySelector('.em-save'); sb0.disabled = false; sb0.title = '';
    editing = null;
    box.classList.remove('editing');
    box.querySelector('[data-mode]').textContent = 'Add New Entry';
    box.querySelector('.ep-canceledit').hidden = true;
    box.querySelector('.em-save').innerHTML = '✓ Save Entry';
    box.querySelector('.em-ok').hidden = false;
    get('edate').disabled = false;
    resetForm(false);
    drawPrev();
  }
  function update() {
    if (!editing) return;
    calcQty();
    var r = editing.row, ch = {}, oid = get('order_id').value;
    if (!oid) { toast('Please select the style.', 'warn', 'Missing information'); get('style_search').focus(); return; }
    if (CFG.line && !get('line_id').value) { toast('Please select the line.', 'warn', 'Missing information'); get('line_id').focus(); return; }
    ch.order_id = +oid; if (CFG.line) ch.line_id = +get('line_id').value;
    CFG.extra.forEach(function (x) { var el = get(x[0]); if (el) ch[x[3]] = el.value; });
    var hv = hourValues();
    if (grid === 'sewing') {
      Object.keys(hv).forEach(function (k) { if (k.indexOf('ot_') === 0) ch[k] = hv[k] === '' ? 0 : hv[k]; });
      var hasH = Object.keys(hv).some(function (k) { return /^h\d+$/.test(k); });
      if (hasH) { for (var i = 1; i <= 15; i++) ch['h' + i] = hv['h' + i] || 0; }
      else if (r.hourly) { for (var j = 1; j <= 15; j++) ch['h' + j] = 0; ch.day_output = n(get('qty').value); }
      else ch.qty = n(get('qty').value);
    } else ch.qty = n(get('qty').value);
    var btn = box.querySelector('.em-save'); btn.disabled = true;
    fetch('/production/history/update', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: grid, id: editing.id, changes: ch }) })
      .then(function (res) { return res.json().catch(function () { return { ok: false, msg: 'Server error (' + res.status + ')' }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (res && res.ok) { dirty = true; toast('The saved entry was updated.', 'ok', 'Updated'); stopEdit(); loadPrev(); load(); }
        else toast((res && (res.msg || (res.messages || []).map(function (m) { return m.msg; }).join(' '))) || 'Could not save.', 'error', 'Not updated', 7000);
      })
      .catch(function () { btn.disabled = false; toast('Could not reach the server.', 'error', 'Not updated'); });
  }
  function remove(id) {
    var r = rowById(id); if (!r) return;
    var msg = 'Delete the ' + dmy(r.date) + ' entry of ' + r.style_no + (r.line_code ? ' (line ' + r.line_code + ')' : '') + ' — ' + f(r.qty) + ' pcs? This cannot be undone.';
    var ask = window.ShConfirm ? ShConfirm(msg, { title: 'Delete saved entry', yes: 'Delete', kind: 'danger' }) : Promise.resolve(confirm(msg));
    ask.then(function (ok) {
      if (!ok) return;
      fetch('/production/' + grid + '/' + id + '/delete?json=1', { method: 'POST', credentials: 'same-origin' })
        .then(function (res) { return res.json().catch(function () { return { ok: false, msg: 'Server error (' + res.status + ')' }; }); })
        .then(function (res) {
          if (res && res.ok) { dirty = true; if (editing && editing.id === id) stopEdit(); toast('Entry deleted.', 'ok', 'Deleted'); loadPrev(); load(); }
          else toast((res && res.msg) || 'Could not delete.', 'error', 'Not deleted', 6000);
        });
    });
  }

  /* ---------- reset / close ---------- */
  function resetForm(all) {
    get('qty').value = ''; get('qty').readOnly = false;
    CFG.extra.forEach(function (x) { var el = get(x[0]); if (el && (all || ['operator', 'helper', 'target_per_hr'].indexOf(x[0]) < 0)) el.value = ''; });
    $$('[data-cnt]', box).forEach(function (c) { c.textContent = '0/200'; });
    get('style_search').value = '';
    if (all) { get('buyer').value = ''; get('order_id').value = ''; }
    box.querySelector('[data-desc]').hidden = true;
    fillStyles(); renderHours(); load();
  }
  function showAdded(t) {
    var el = box && box.querySelector('[data-added]'); if (!el) return;
    el.textContent = t || (added ? added + ' row(s) added to the sheet — not saved yet' : '');
    el.classList.toggle('ok', /^✓/.test(el.textContent));
  }
  function closeNow() {
    if (!ov) return;
    ov.remove(); ov = null; box = null;
    if (dirty) { if (window.ERPkeep) ERPkeep(); location.reload(); }
  }
  function close() { if (!ov) return; if (window.ERPpop) ERPpop.close(); else closeNow(); }

  /* Save from the pop-up: add what is typed (if any), then save the sheet; the pop-up comes back after the reload */
  function saveNow() {
    if (!ov) return;
    calcQty();
    var typed = (CFG.line ? get('line_id').value : true) && get('order_id').value && n(get('qty').value);
    var go = typed ? commit(true, true) : Promise.resolve(true);
    go.then(function (ok) {
      if (!ok) return;
      var pending = document.querySelectorAll('table[data-grid="' + grid + '"] tbody tr.pu-changed').length;
      if (!pending && !typed) { toast('Nothing to save — type a quantity first, or edit a saved entry with ✎.', 'warn', 'Nothing new'); return; }
      var keep = { em: grid, date: get('edate').value || pageDate, line: CFG.line ? get('line_id').value : '', buyer: get('buyer').value, saved: pending };
      window.ERPkeepExtra = keep;                       // app.js stores it with the scroll place on submit
      var sb = form.querySelector('[type=submit]');
      if (form.requestSubmit) form.requestSubmit(sb || undefined); else form.submit();
      window.ERPkeepExtra = null;
    });
  }

  // ---------- put the entry into the sheet ----------
  function commit(again, quiet) {
    calcQty();
    var oid = get('order_id').value, lid = CFG.line ? get('line_id').value : '', qty = n(get('qty').value);
    var ed = get('edate').value || pageDate;
    var miss = [];
    if (ed > todayIso()) { toast('The date cannot be in the future.', 'warn', 'Check the date'); get('edate').focus(); return Promise.resolve(false); }
    if (CFG.line && !lid) miss.push('line');
    if (!oid) miss.push('style');
    if (!qty) miss.push('quantity');
    if (miss.length) { toast('Please fill: ' + miss.join(', ') + '.', 'warn', 'Missing information'); (miss[0] === 'quantity' ? get('qty') : miss[0] === 'line' ? get('line_id') : get('style_search')).focus(); return Promise.resolve(false); }
    var over = info && info.ok && $('.em-after.over', box);
    var go = over && window.ShConfirm ? ShConfirm('This entry is over the allowed balance. Add it to the sheet anyway?', { title: 'Over the limit', yes: 'Add anyway', kind: 'warn' }) : Promise.resolve(true);
    return go.then(function (ok) {
      if (!ok) return false;
      var tr = place(oid, lid, qty, ed);
      added++; showAdded();
      if (!quiet) toast((info && info.order ? info.order.style_no + ' · ' : '') + f(qty) + ' pcs added to the sheet — press Save Entry to store it.', 'ok', 'Row added', 3500);
      if (again) { resetForm(false); get(CFG.line ? 'line_id' : 'buyer').focus(); }
      if (tr && !quiet) tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return true;
    });
  }

  function shareBalance(oid, lid) {
    if (!info || !info.ok) return;
    if (!window.__ERP_BAL) {
      var el = document.getElementById('balance-data');
      try { window.__ERP_BAL = el ? JSON.parse(el.textContent) : { orders: {}, lines: {} }; } catch (e) { window.__ERP_BAL = { orders: {}, lines: {} }; }
    }
    var B = window.__ERP_BAL; B.orders = B.orders || {}; B.lines = B.lines || {};
    if (!B.orders[String(oid)]) B.orders[String(oid)] = info.t;
    if (lid && info.line && !B.lines[lid + ':' + oid]) B.lines[lid + ':' + oid] = { input: info.line.input, output: info.line.output };
  }
  function setVal(el, v, evt) { if (!el) return; el.value = v; if (evt) el.dispatchEvent(new Event(evt, { bubbles: true })); }
  function place(oid, lid, qty, ed) {
    ed = ed || pageDate;
    var tbody = document.querySelector('table[data-grid="' + grid + '"] tbody');
    shareBalance(oid, lid);
    var hv = hourValues(), hasH = Object.keys(hv).some(function (k) { return /^h\d+$/.test(k); });
    // same line + style already on the sheet (and not saved yet) -> add to that row (not for hour-by-hour sewing)
    var dup = hasH ? null : Array.prototype.filter.call(tbody.rows, function (r) {
      var s = r.querySelector('select[data-role="style"]'), l = r.querySelector('select[data-role="line"]');
      return r.style.display !== 'none' && s && s.value === oid && (!CFG.line || (l && l.value === lid)) &&
        (r.dataset.date || pageDate) === ed && !r.dataset.id;
    })[0];
    var tr;
    if (dup) {
      tr = dup;
      var qEl = tr.querySelector('[data-field="' + CFG.qty + '"]');
      setVal(qEl, n(qEl.value) + qty, 'input');
    } else {
      window.ERP.addRows(grid, 1);
      tr = tbody.rows[0];                                    // new rows are added at the top
      var buyerSel = tr.querySelector('select[data-role="buyer"]'), styleSel = tr.querySelector('select[data-role="style"]');
      if (CFG.line) setVal(tr.querySelector('select[data-role="line"]'), lid, 'change');
      var sOpt = styleOf(oid);
      setVal(buyerSel, sOpt ? sOpt.b : get('buyer').value, 'change');
      setVal(styleSel, oid, 'change');
      if (!hasH) setVal(tr.querySelector('[data-field="' + CFG.qty + '"]'), qty, 'input');
    }
    CFG.extra.forEach(function (x) {
      var v = get(x[0]).value; if (v === '') return;
      setVal(tr.querySelector('[data-field="' + x[0] + '"]'), v, 'input');
    });
    Object.keys(hv).forEach(function (k) { if (hv[k] !== '') setVal(tr.querySelector('[data-field="' + k + '"]'), hv[k], 'input'); });
    tr.dataset.date = ed;
    if (window.ERP && window.ERP.markDates) window.ERP.markDates();
    tr.classList.add('pu-changed', 'em-flash');
    if (window.ERPclean) ERPclean.view(tr);
    setTimeout(function () { tr.classList.remove('em-flash'); }, 2200);
    var any = tr.querySelector('[data-field="' + CFG.qty + '"]');
    if (any) any.dispatchEvent(new Event('change', { bubbles: true }));
    return tr;
  }
})();
