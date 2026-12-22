/* =====================================================================
   ST G-ERP - saved-data editor
   ERPHist.open(orderId)                 WIP page: one style, every date, Cutting / Input / Sewing / Finishing tabs
   ERPHist.mount(el, kind, date, line)   Entry pop-up: what is already saved on that date, with Edit
   Editable cells are bold + coloured. Click one, type, Enter = save (through the normal save rules, so every
   balance / lock rule still applies), Esc = cancel. Nothing is deleted from here.
   ===================================================================== */
(function () {
  'use strict';
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var escAttr = function (t) { return esc(t).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  var num = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var fmt = function (v) { return Math.round(num(v)).toLocaleString('en-US'); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dmy = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? m[3] + '-' + MON[+m[2] - 1] + '-' + m[1] : (s || ''); };
  var toast = function (msg, kind, title) { if (window.ShToast) ShToast(msg, kind || 'ok', title || '', 4200); };
  var KINDS = [['cutting', 'Cutting'], ['input', 'Input'], ['sewing', 'Sewing'], ['finishing', 'Finishing']];

  function getJSON(url) { return fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function postJSON(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); });
  }

  /* ---------- columns shown per sheet:  [field, label, type]   type: n = whole number, d = decimal, t = text ---------- */
  var OTS = ['05_06', '06_07', '07_08', '08_09', '09_10', '10_11', '11_12'];
  var COLS = {
    cutting: [['qty', 'Cut', 'n'], ['lot', 'Lot', 't'], ['po', 'PO', 't'], ['remarks', 'Remarks', 't']],
    input: [['qty', 'Input', 'n'], ['remarks', 'Remarks', 't']],
    sewing: [['qty', 'Output', 'n'], ['operator', 'OP', 'n'], ['helper', 'HP', 'n'], ['target_per_hr', 'Target/hr', 'd'], ['smv', 'SMV', 'd'], ['cm', 'CM', 'd']]
      .concat(OTS.map(function (o) { return ['ot_' + o, 'OT ' + o.replace('_', '-'), 'n']; }))
      .concat([['next_style', 'Next style', 't'], ['remarks', 'Remarks', 't']]),
    finishing: [['rcv', 'RCV', 'n'], ['qty', 'Poly', 'n'], ['ship', 'Ship', 'n'], ['remarks', 'Remarks', 't']]
  };
  var shown = function (v, t) {
    if (t === 't') return v == null ? '' : String(v);
    if (t === 'd') { var x = num(v); return x ? String(Math.round(x * 1000) / 1000) : ''; }
    return v === '' || v == null ? '' : fmt(v);
  };

  /* ---------- one editable cell ---------- */
  function cell(r, kind, col, cls) {
    var field = col[0], t = col[2];
    var can = r.editable && !(field === 'qty' && r.qty_locked) && field !== 'smv';      // SMV always comes from the Order Sheet
    var tip = field === 'smv' ? 'SMV comes from the Order Sheet - change it there' : !r.editable ? 'This date is locked' : (field === 'qty' && r.qty_locked) ? 'Filled hour by hour - change it in Hourly Entry' : 'Click to edit';
    return '<td class="' + (t === 't' ? '' : 'r ') + 'he-c ' + (cls || '') + (can ? ' he-ed' : ' he-lock') + '" data-id="' + r.id + '" data-kind="' + kind + '" data-f="' + field + '" data-t="' + t + '" data-filter-key="' + field + '" title="' + esc(tip) + '">' +
      '<span class="he-v">' + esc(shown(r[field === 'qty' || field === 'rcv' || field === 'ship' ? field : field], t)) + '</span></td>';
  }

  /* rows -> table html */
  function table(rows, kind, opts) {
    opts = opts || {};
    var cols = kind === 'sewing' && opts.compactSewing ? [['qty', 'Output', 'n'], ['remarks', 'Remarks', 't']] : COLS[kind];
    var lineCol = kind === 'input' || kind === 'sewing';
    var filterKeys = ['date'];
    if (opts.style) filterKeys.push('style_no');
    if (lineCol) filterKeys.push('line_code');
    cols.forEach(function (c) { filterKeys.push(c[0]); });
    var heading = '<tr><th>Date</th>' + (opts.style ? '<th>Style</th>' : '') + (lineCol ? '<th>Line</th>' : '') +
      cols.map(function (c) { return '<th' + (c[2] === 't' ? (c[0] === 'remarks' ? ' class="he-rem-h"' : '') : ' class="r"') + '>' + esc(c[1]) + '</th>'; }).join('') +
      (opts.flags ? '<th>Check</th>' : '') + '</tr>';
    var filters = opts.filters || {};
    var norm = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim(); };
    var fieldText = function (r, key) {
      if (key === 'date') return dmy(r.date);
      if (key === 'style_no') return r.style_no || '';
      if (key === 'line_code') return r.line_code || '';
      var col = cols.filter(function (c) { return c[0] === key; })[0];
      return col ? shown(r[key], col[2]) : r[key];
    };
    var visible = rows.filter(function (r) {
      return !opts.search || filterKeys.every(function (key) {
        var q = norm(filters[key]);
        return !q || norm(fieldText(r, key)).indexOf(q) >= 0;
      });
    });
    var filterRow = opts.search ? '<tr class="he-filter-row">' + filterKeys.map(function (key) {
      return '<th><input type="search" class="he-filter" data-filter="' + key + '" value="' + escAttr(filters[key] || '') + '" placeholder="Search" autocomplete="off" aria-label="Filter ' + esc(key.replace('_', ' ')) + '"></th>';
    }).join('') + (opts.flags ? '<th></th>' : '') + '</tr>' : '';
    var body = visible.map(function (r) {
      var fl = opts.flags && opts.flags[r.id];
      return '<tr data-date="' + esc(r.date) + '" data-rid="' + r.id + '"' + (fl ? ' class="he-bad"' : '') + '>' +
        '<td class="he-d" data-filter-key="date">' + esc(dmy(r.date)) + '</td>' +
        (opts.style ? '<td class="he-s" data-filter-key="style_no"><b>' + esc(r.style_no) + '</b><small>' + esc(r.buyer) + '</small></td>' : '') +
        (lineCol ? '<td class="he-l" data-filter-key="line_code">' + esc(r.line_code) + '</td>' : '') +
        cols.map(function (c) { return cell(r, kind, c, c[0] === 'remarks' ? 'he-rem' : ''); }).join('') +
        (opts.flags ? '<td class="he-f">' + (fl || '') + '</td>' : '') + '</tr>';
    }).join('');
    var totalCols = filterKeys.length + (opts.flags ? 1 : 0);
    var footer = opts.search ? '<tfoot><tr>' + filterKeys.map(function (key, i) {
      if (i === 0) return '<td class="he-total-label">Filtered total · ' + visible.length + ' row(s)</td>';
      if (key === 'qty' || key === 'rcv' || key === 'ship') {
        var total = visible.reduce(function (sum, r) { return sum + num(r[key]); }, 0);
        return '<td class="r he-total-num">' + fmt(total) + ' pcs</td>';
      }
      return '<td></td>';
    }).join('') + (opts.flags ? '<td></td>' : '') + '</tr></tfoot>' : '';
    return '<table class="he-t"><thead>' + heading + filterRow + '</thead><tbody>' +
      (body || '<tr><td colspan="' + totalCols + '" class="he-none">No matching data.</td></tr>') + '</tbody>' + footer + '</table>';
  }

  /* ---------- click a bold cell -> inline editor ---------- */
  function wire(root, afterSave, onDoubleClick) {
    var editTimer = null;
    function edit(td) {
      if (!td || td.querySelector('input')) return;
      var kind = td.dataset.kind, id = td.dataset.id, f = td.dataset.f;
      var old = td.querySelector('.he-v').textContent;
      var inp = document.createElement('input');
      var isT = td.dataset.t === 't';
      inp.className = 'he-in'; inp.value = isT ? old : old.replace(/,/g, '');
      if (!isT) inp.setAttribute('inputmode', td.dataset.t === 'd' ? 'decimal' : 'numeric');
      td.innerHTML = ''; td.appendChild(inp); inp.focus(); inp.select();
      var done = false;
      var back = function () { td.innerHTML = '<span class="he-v">' + esc(old) + '</span>'; };
      var save = function () {
        if (done) return; done = true;
        var val = inp.value.trim();
        if (val === (isT ? old : old.replace(/,/g, ''))) { back(); return; }
        td.classList.add('he-busy');
        var ch = {}; ch[f] = val;
        postJSON('/production/history/update', { kind: kind, id: +id, changes: ch }).then(function (res) {
          td.classList.remove('he-busy');
          if (res && res.ok) { toast('Saved.', 'ok', 'Updated'); afterSave && afterSave(res); }
          else { back(); toast((res && (res.msg || (res.messages || []).map(function (m) { return m.msg; }).join(' '))) || 'Could not save.', 'error', 'Not saved'); }
        }).catch(function () { td.classList.remove('he-busy'); back(); toast('Could not reach the server.', 'error', 'Not saved'); });
      };
      inp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); save(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done = true; back(); }
      });
      inp.addEventListener('blur', function () { if (!done) save(); });
    }
    root.addEventListener('click', function (e) {
      var td = e.target.closest('td.he-ed'); if (!td || td.querySelector('input')) return;
      if (!onDoubleClick) { edit(td); return; }
      clearTimeout(editTimer);
      editTimer = setTimeout(function () { edit(td); }, 320);
    });
    if (onDoubleClick) root.addEventListener('dblclick', function (e) {
      var td = e.target.closest('td[data-filter-key]'); if (!td) return;
      clearTimeout(editTimer);
      onDoubleClick(td);
      e.preventDefault();
    });
  }

  /* ---------- entry pop-up: the day's saved rows ---------- */
  function mount(el, kind, date, line) {
    if (!el) return;
    var my = (el._seq = (el._seq || 0) + 1);
    if (!date) { el.innerHTML = ''; return; }
    el._ctx = { kind: kind, date: date, line: line };
    el.innerHTML = '<div class="he-head"><b>Already saved on ' + esc(dmy(date)) + '</b><span class="he-hint">click a bold value to edit</span></div><div class="he-load">Loading…</div>';
    getJSON('/production/history/day?kind=' + kind + '&date=' + date + '&line=' + (line || '')).then(function (d) {
      if (my !== el._seq) return;
      var rows = (d && d.rows) || [];
      el.innerHTML = '<div class="he-head"><b>Already saved on ' + esc(dmy(date)) + '</b><span class="he-count">' + rows.length + ' row(s)</span>' +
        '<span class="he-hint">click a bold value to edit</span></div><div class="he-scroll">' + table(rows, kind, { style: true }) + '</div>';
      if (!el._wired) {
        el._wired = true;
        wire(el, function () { el._dirty = true; var c = el._ctx; mount(el, c.kind, c.date, c.line); });
      }
    });
  }

  /* ---------- WIP: whole history of one style ---------- */
  function open(orderId, startTab) {
    if (document.querySelector('.he-ov')) return;
    var ov = document.createElement('div');
    ov.className = 'pu-ov he-ov';
    ov.innerHTML = '<div class="he-box" role="dialog" aria-modal="true"><div class="he-top"><div class="he-ttl"><span>Data history</span><h3>Loading…</h3></div>' +
      '<button type="button" class="em-x" aria-label="Close">×</button></div><div class="he-tabs"></div><div class="he-body"><div class="he-load">Loading…</div></div>' +
      '<div class="he-foot"><span>Editable values: click, type, <b>Enter</b> to save. Newest date first.</span></div></div>';
    document.body.appendChild(ov);
    var dirty = false, data = null, tab = startTab || 'cutting', focusDate = null;
    var body = ov.querySelector('.he-body'), tabs = ov.querySelector('.he-tabs');
    var filters = { cutting: {}, input: {}, sewing: {}, finishing: {} };

    function closeNow() { ov.remove(); if (dirty) location.reload(); }
    function close() { if (window.ERPpop) ERPpop.close(); else closeNow(); }
    ov.querySelector('.em-x').onclick = close;
    if (window.ERPpop) ERPpop.open(closeNow);

    // running totals by date, so a row is flagged when it passes what the step before it supplied
    function flags() {
      function cum(kind) { var m = {}; (data[kind] || []).forEach(function (r) { m[r.date] = (m[r.date] || 0) + num(r.qty); }); return m; }
      var c = cum('cutting'), i = cum('input'), s = cum('sewing'), p = cum('finishing');
      var dates = {}; [c, i, s, p].forEach(function (m) { Object.keys(m).forEach(function (d) { dates[d] = 1; }); });
      var ds = Object.keys(dates).sort(), tc = 0, ti = 0, ts = 0, tp = 0, bad = {};
      ds.forEach(function (d) {
        tc += c[d] || 0; ti += i[d] || 0; ts += s[d] || 0; tp += p[d] || 0;
        if (ti > tc) bad['input|' + d] = 'Input ' + fmt(ti) + ' &gt; Cutting ' + fmt(tc);
        if (ts > ti) bad['sewing|' + d] = 'Sewing ' + fmt(ts) + ' &gt; Input ' + fmt(ti);
        if (tp > ts) bad['finishing|' + d] = 'Poly ' + fmt(tp) + ' &gt; Sewing ' + fmt(ts);
      });
      return bad;
    }
    var LINK = { input: [['cutting', 'Cutting']], sewing: [['input', 'Input'], ['cutting', 'Cutting']], finishing: [['sewing', 'Sewing'], ['input', 'Input']] };

    function draw() {
      var o = data.order;
      ov.querySelector('.he-ttl h3').innerHTML = esc(o.buyer) + ' · ' + esc(o.style_no) + ' <small>' + esc(o.item || '') + ' · order ' + fmt(o.order_qty) + ' pcs</small>';
      var bad = flags();
      tabs.innerHTML = KINDS.map(function (k) {
        var rows = data[k[0]] || [], tot = rows.reduce(function (a, r) { return a + num(r.qty); }, 0);
        var nb = rows.filter(function (r) { return bad[k[0] + '|' + r.date]; }).length;
        return '<button type="button" class="he-tab' + (tab === k[0] ? ' on' : '') + (nb ? ' warn' : '') + '" data-tab="' + k[0] + '">' + k[1] +
          '<b>' + fmt(tot) + '</b><small>' + rows.length + ' entries' + (nb ? ' · ⚠ ' + nb : '') + '</small></button>';
      }).join('');
      var rows = data[tab] || [], fl = {};
      rows.forEach(function (r) {
        var m = bad[tab + '|' + r.date];
        if (m) fl[r.id] = '<span class="he-warn">⚠ ' + m + '</span> ' + (LINK[tab] || []).map(function (l) {
          return '<button type="button" class="he-go" data-go="' + l[0] + '" data-date="' + esc(r.date) + '">' + l[1] + ' দেখুন →</button>'; }).join('');
      });
      body.innerHTML = '<div class="he-scroll">' + table(rows, tab, { flags: Object.keys(fl).length ? fl : null, search: true, filters: filters[tab], compactSewing: tab === 'sewing' }) + '</div>';
      if (focusDate) {
        var tr = body.querySelector('tr[data-date="' + focusDate + '"]');
        if (tr) { tr.classList.add('he-flash'); tr.scrollIntoView({ block: 'center' }); }
        focusDate = null;
      }
    }
    function reload() {
      return getJSON('/production/history?order_id=' + orderId).then(function (d) {
        if (!d || !d.ok) { body.innerHTML = '<div class="he-load">Could not load this style.</div>'; return; }
        data = d; draw();
      });
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } });
    body.addEventListener('input', function (e) {
      var input = e.target.closest('.he-filter'); if (!input) return;
      var key = input.dataset.filter, value = input.value, pos = input.selectionStart;
      filters[tab][key] = value;
      draw();
      var next = Array.from(body.querySelectorAll('.he-filter')).filter(function (x) { return x.dataset.filter === key; })[0];
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
    function filterFromCell(td) {
      var key = td.dataset.filterKey;
      var value = (td.querySelector('.he-v') || td).textContent.trim();
      if (!key || !value) return;
      filters[tab][key] = value;
      draw();
      var input = Array.from(body.querySelectorAll('.he-filter')).filter(function (x) { return x.dataset.filter === key; })[0];
      if (input) { input.focus(); input.select(); }
    }
    body.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]'); if (!g) return;
      tab = g.dataset.go; focusDate = g.dataset.date; draw();
    });
    wire(body, function () { dirty = true; reload(); }, filterFromCell);
    reload();
  }

  window.ERPHist = { open: open, mount: mount };
})();
