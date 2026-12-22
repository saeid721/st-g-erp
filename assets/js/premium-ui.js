/* =====================================================================
   ST G-ERP - premium interactions
   toasts · confirm pop-ups · unsaved-changes bar · Ctrl+S · Ctrl+K palette · page progress
   Loaded after app.js / delete-row.js; it never replaces their logic, it only
   asks first (pretty confirm) and then lets the original handler run.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };

  /* ---------------- toasts ---------------- */
  var box;
  function toast(msg, kind, title, ms) {
    kind = kind || 'info';
    if (!box) { box = document.createElement('div'); box.className = 'pu-toasts'; document.body.appendChild(box); }
    var ic = { ok: '✓', error: '!', warn: '!', info: 'i' }[kind] || 'i';
    var t = document.createElement('div');
    ms = ms || (kind === 'error' ? 9000 : 4500);
    t.className = 'pu-toast ' + kind;
    t.innerHTML = '<span class="ic">' + ic + '</span><div>' + (title ? '<b>' + esc(title) + '</b>' : '') + esc(msg) +
                  '</div><button class="x" type="button" aria-label="Close">×</button><i class="bar" style="animation-duration:' + ms + 'ms"></i>';
    var close = function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); };
    t.querySelector('.x').onclick = close;
    var tm = setTimeout(close, ms);
    t.addEventListener('mouseenter', function () { clearTimeout(tm); t.querySelector('.bar').style.animationPlayState = 'paused'; });
    t.addEventListener('mouseleave', function () { tm = setTimeout(close, 2000); });
    box.appendChild(t);
  }
  window.ShToast = toast;

  /* ---------------- confirm pop-up (returns a Promise) ---------------- */
  function ask(msg, opt) {
    opt = opt || {};
    var kind = opt.kind || (/delete|remove|clear|replace/i.test(msg) ? 'danger' : 'warn');
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'pu-ov';
      ov.innerHTML = '<div class="pu-dlg ' + kind + '" role="dialog" aria-modal="true"><div class="ic">' + (kind === 'danger' ? '🗑' : kind === 'info' ? 'i' : '!') +
        '</div><h4>' + esc(opt.title || (kind === 'danger' ? 'Are you sure?' : 'Please confirm')) + '</h4><p>' + esc(msg) + '</p>' +
        '<div class="acts"><button type="button" class="btn btn-no">' + esc(opt.no || 'Cancel') + '</button>' +
        '<button type="button" class="btn btn-primary btn-go">' + esc(opt.yes || (kind === 'danger' ? 'Yes, continue' : 'OK')) + '</button></div></div>';
      var done = function (v) { document.removeEventListener('keydown', key, true); ov.remove(); resolve(v); };
      var key = function (e) { if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Enter') { e.preventDefault(); done(true); } };
      ov.addEventListener('click', function (e) { if (e.target === ov) done(false); });
      ov.querySelector('.btn-no').onclick = function () { done(false); };
      ov.querySelector('.btn-go').onclick = function () { done(true); };
      document.addEventListener('keydown', key, true);
      document.body.appendChild(ov);
      setTimeout(function () { ov.querySelector('.btn-go').focus(); }, 30);
    });
  }
  window.ShConfirm = ask;

  // native confirm() still used by app.js / delete-row.js: after our pop-up says yes we replay the click
  var nativeConfirm = window.confirm.bind(window), bypass = 0;
  window.confirm = function (m) { if (bypass > 0) { bypass--; return true; } return nativeConfirm(m); };
  function replay(el, msg, opt) {
    ask(msg, opt).then(function (ok) { if (!ok) return; bypass = 1; el.__puOk = true; dirty(false); el.click(); el.__puOk = false; setTimeout(function () { bypass = 0; }, 50); });
  }
  document.addEventListener('click', function (e) {
    var del = e.target.closest('[data-del-row]');
    if (del && !del.__puOk) {
      var tr = del.closest('tr');
      if (tr && tr.getAttribute('data-id')) {            // saved row -> real delete, ask first
        e.preventDefault(); e.stopImmediatePropagation();
        var who = $$('td', tr).slice(1, 4).map(function (td) { var s = td.querySelector('select'); return s ? (s.options[s.selectedIndex] || {}).text : td.textContent.trim(); }).filter(Boolean).join(' · ');
        replay(del, 'This saved row will be deleted from the database.\n' + who, { title: 'Delete this row?', yes: 'Delete' });
      }
      return;
    }
    var clr = e.target.closest('[data-clear-grid]');
    if (clr && !clr.__puOk) { e.preventDefault(); e.stopImmediatePropagation(); replay(clr, 'All rows in this grid will be cleared. Press Save afterwards to apply.', { title: 'Clear all rows?', yes: 'Clear all' }); }
  }, true);

  // onsubmit="return confirm('…')" / onclick="return confirm('…')" -> data-confirm
  $$('form[onsubmit*="confirm("], button[onclick*="confirm("], input[onclick*="confirm("]').forEach(function (el) {
    var attr = el.tagName === 'FORM' ? 'onsubmit' : 'onclick';
    var m = (el.getAttribute(attr) || '').match(/confirm\((['"])(.*?)\1\)/);
    if (!m) return;
    el.removeAttribute(attr);
    (el.tagName === 'FORM' ? el : el.form || el).setAttribute('data-confirm', m[2]);
  });
  document.addEventListener('submit', function (e) {
    var f = e.target, msg = f.getAttribute('data-confirm');
    if (!msg || f.__puOk) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var sub = e.submitter;
    ask(msg).then(function (ok) { if (!ok) return; f.__puOk = true; if (f.requestSubmit) f.requestSubmit(sub || undefined); else f.submit(); f.__puOk = false; });
  }, true);

  /* ---------------- flash -> toast ---------------- */
  $$('.content > .flash, main > .flash').forEach(function (fl) {
    var kind = fl.classList.contains('error') ? 'error' : fl.classList.contains('warn') ? 'warn' : 'ok';
    toast(fl.textContent.trim(), kind, kind === 'ok' ? 'Success' : kind === 'error' ? 'Action blocked' : 'Attention');
    if (kind === 'ok') fl.remove();                       // errors / warnings also stay on the page
  });

  /* ---------------- busy state on submit ---------------- */
  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var b = e.submitter || e.target.querySelector('[type=submit]');
    if (b) setTimeout(function () { b.classList.add('is-busy'); }, 0);
    dirty(false);
    progress(true);
  });

  /* ---------------- unsaved changes ---------------- */
  var gridForm = $('form[data-grid]'), isDirty = false, bar;
  /* auto-save: unsaved changes are saved by themselves 5 minutes after the first change
     (waits until the user has stopped typing for 15 s). Saved rows can still be edited later. */
  var AUTO_MS = 5 * 60 * 1000, autoAt = 0, autoTick = null, lastKey = 0, autoFailed = false;
  function fmtLeft(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function autoArm(on) {
    if (!on) { autoAt = 0; autoFailed = false; clearInterval(autoTick); autoTick = null; return; }
    if (!autoAt) autoAt = Date.now() + AUTO_MS;
    if (autoTick) return;
    autoTick = setInterval(function () {
      var left = autoAt - Date.now(), el = bar && bar.querySelector('.pu-auto');
      if (el) {
        el.textContent = left > 0 ? (autoFailed ? 'Not saved — fix the red rows · retry in ' : 'Auto-save in ') + fmtLeft(left) : 'Auto-saving…';
        el.classList.toggle('bad', autoFailed);
      }
      if (left > 0 || !isDirty) return;
      if (Date.now() - lastKey < 15000 || $('.em-ov, .pu-ov, .dp-pop.on')) return;   // user is still typing / a pop-up is open
      autoAt = Date.now() + AUTO_MS;                                                     // if Save is refused, try again in 5 min
      autoFailed = true;                                                                 // (cleared by the page reload when it works)
      try { sessionStorage.setItem('puAutoSaved', '1'); } catch (e) { /* ignore */ }
      save();
    }, 1000);
  }
  document.addEventListener('keydown', function () { lastKey = Date.now(); }, true);
  try {
    if (sessionStorage.getItem('puAutoSaved')) {
      sessionStorage.removeItem('puAutoSaved');
      setTimeout(function () { toast('Unsaved rows were saved automatically after 5 minutes. You can still edit them.', 'ok', 'Auto-saved', 6000); }, 400);
    }
  } catch (e) { /* ignore */ }
  function dirty(v) {
    isDirty = v;
    if (!gridForm) return;
    autoArm(!!v);
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'pu-bar no-print';
      bar.innerHTML = '<span class="dot"></span><span><b class="n">0</b> row(s) changed</span><span class="pu-auto" title="Unsaved rows are saved automatically">Auto-save in 5:00</span><span class="hint">Tab → next · Enter ↓ · <kbd>Ctrl</kbd>+<kbd>S</kbd> save</span>' +
        '<button type="button" class="btn btn-ghost2" data-pu-undo>Discard</button><button type="button" class="btn btn-primary" data-pu-save>Save now</button>';
      document.body.appendChild(bar);
      bar.querySelector('[data-pu-save]').onclick = save;
      bar.querySelector('[data-pu-undo]').onclick = function () { ask('Discard all unsaved changes on this screen?', { title: 'Discard changes?', yes: 'Discard', kind: 'danger' }).then(function (ok) { if (ok) { isDirty = false; location.reload(); } }); };
    }
    bar.querySelector('.n').textContent = $$('tr.pu-changed', gridForm).length || (v ? 1 : 0);
    bar.classList.toggle('show', !!v);
  }
  function save() {
    if (!gridForm) return;
    var b = gridForm.querySelector('[type=submit]');
    if (gridForm.requestSubmit) gridForm.requestSubmit(b || undefined); else gridForm.submit();
  }
  if (gridForm) {
    var mark = function (e) {
      var el = e.target; if (!el.closest || !el.closest('table[data-grid]')) return;
      el.classList.add('pu-dirty'); var tr = el.closest('tr'); if (tr) tr.classList.add('pu-changed');
      dirty(true);
    };
    gridForm.addEventListener('input', mark);
    gridForm.addEventListener('change', mark);
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-add-rows],[data-del-row],[data-clear-grid]');
      if (!t || (t.__puOk && t.hasAttribute('data-del-row'))) return;   // a confirmed DB delete reloads the page
      setTimeout(function () { dirty(true); }, 0);
    });
    window.addEventListener('beforeunload', function (e) { if (isDirty) { e.preventDefault(); e.returnValue = ''; } });
  }

  /* ---------------- keyboard ---------------- */
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 's' && gridForm) { e.preventDefault(); save(); }
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); palette(); }
  });

  /* ---------------- command palette ---------------- */
  function palette() {
    if ($('.pu-pal')) return;
    var items = $$('.sidebar a.nav-item').map(function (a) {
      var grp = a.closest('.ng'); var g = grp ? (grp.querySelector('.ng-h span') || {}).textContent : '';
      return { t: a.textContent.replace(/\s+/g, ' ').trim(), g: g || '', h: a.getAttribute('href') };
    });
    var ov = document.createElement('div'); ov.className = 'pu-ov';
    ov.innerHTML = '<div class="pu-pal"><input placeholder="Jump to… (type a screen or report name)"><ul></ul>' +
      '<div class="ft"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>';
    document.body.appendChild(ov);
    var inp = ov.querySelector('input'), ul = ov.querySelector('ul'), sel = 0, shown = [];
    function render() {
      var q = inp.value.toLowerCase().trim();
      shown = items.filter(function (x) { return !q || (x.t + ' ' + x.g).toLowerCase().indexOf(q) >= 0; });
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      ul.innerHTML = shown.map(function (x, i) { return '<li class="' + (i === sel ? 'sel' : '') + '" data-i="' + i + '">' + esc(x.t) + '<small>' + esc(x.g) + '</small></li>'; }).join('') ||
        '<li>No match</li>';
    }
    var close = function () { ov.remove(); };
    var open = function (i) { var x = shown[i]; if (x) { progress(true); location.href = x.h; } };
    inp.addEventListener('input', function () { sel = 0; render(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
      else if (e.key === 'Enter') { open(sel); } else if (e.key === 'Escape') { close(); }
    });
    ul.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) open(+li.dataset.i); });
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    render(); inp.focus();
  }
  var tb = $('.topbar .userchip');
  if (tb) {
    var h = document.createElement('span'); h.className = 'pu-kbd-hint no-print'; h.innerHTML = '🔎 Search <kbd>Ctrl</kbd> <kbd>K</kbd>';
    h.onclick = palette; tb.parentNode.insertBefore(h, tb);
  }

  /* ---------------- page progress ---------------- */
  var pb;
  function progress(on) {
    if (!pb) { pb = document.createElement('div'); pb.id = 'puProgress'; document.body.appendChild(pb); }
    if (on) { pb.style.opacity = 1; pb.style.width = '25%'; setTimeout(function () { pb.style.width = '70%'; }, 200); setTimeout(function () { pb.style.width = '88%'; }, 1200); }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || a.target || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var h = a.getAttribute('href'); if (!h || h[0] === '#' || /^(javascript:|mailto:)/.test(h) || /\.xlsx(\?|$)/.test(h) || a.hasAttribute('download')) return;
    progress(true);
  });
  window.addEventListener('pageshow', function () { if (pb) { pb.style.width = '0'; pb.style.opacity = 0; } });
})();

/* =====================================================================
   PREMIUM v2 - breadcrumb tile, auto KPI strip from table totals,
   empty states, and signed number colours (negative red / positive green)
   ===================================================================== */
(function () {
  'use strict';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- page header: icon tile + "Group ›" breadcrumb ---------- */
  var h1 = document.querySelector('.topbar h1'), act = document.querySelector('.sidebar a.nav-item.active');
  if (h1 && !h1.querySelector('.pu-tile')) {
    var ico = act ? (act.querySelector('.ico') || {}).textContent : '▦';
    var grp = act && act.closest('.ng') ? (act.closest('.ng').querySelector('.ng-h span') || {}).textContent : '';
    var txt = h1.innerHTML;
    h1.innerHTML = '<span class="pu-tile">' + (ico || '▦') + '</span><span class="pu-ttl">' +
      (grp ? '<span class="pu-crumb">' + grp + ' ›</span>' : '') + '<span>' + txt + '</span></span>';
  }

  /* ---------- number parsing ---------- */
  var NUM = /^\(?[-−]?\$?[-−]?\d[\d,]*(\.\d+)?%?\)?$/;
  function val(t) {
    t = (t || '').replace(/\s+/g, '');
    if (!t || !NUM.test(t)) return null;
    var neg = /^\(.*\)$/.test(t) || /[-−]/.test(t);
    var v = parseFloat(t.replace(/[^\d.]/g, ''));
    if (isNaN(v)) return null;
    return neg ? -v : v;
  }

  /* columns where a positive value is "good" and should be green */
  var SIGNED = /p\s*\/\s*l|profit|variance|\bvar\b|balance|\bbal\b|diff|gain|\+\s*\/\s*-/i;

  function colMap(table) {
    var head = table.tHead; if (!head) return [];
    var rows = $$('tr', head).filter(function (r) { return !r.classList.contains('frow') && !r.classList.contains('totrow') && !r.classList.contains('grp'); });
    var hr = rows[rows.length - 1]; if (!hr) return [];
    var map = [], i = 0;
    Array.prototype.forEach.call(hr.cells, function (c) {
      var span = c.colSpan || 1, s = SIGNED.test(c.textContent || '');
      for (var k = 0; k < span; k++) map[i++] = s;
    });
    return map;
  }

  function paint(table) {
    var map = colMap(table);
    var rows = $$('tbody tr', table).concat($$('thead tr.totrow, tfoot tr', table));
    rows.forEach(function (tr) {
      var idx = 0;
      Array.prototype.forEach.call(tr.cells, function (c) {
        var span = c.colSpan || 1, ci = idx; idx += span;
        if (c.querySelector('input,select,textarea,button,form')) return;
        if (/\bst-(green|amber|red)\b/.test(c.className)) return;
        var v = val(c.textContent);
        c.classList.remove('sv-neg', 'sv-pos');
        if (v === null) return;
        if (v < 0) c.classList.add('sv-neg');
        else if (v > 0 && map[ci]) c.classList.add('sv-pos');
      });
    });
  }

  /* ---------- auto KPI strip from the totals row ---------- */
  var PAL = ['#4f46e5', '#0d9488', '#7c3aed', '#d97706', '#0891b2', '#e11d48'];
  function kpis(table) {
    var tot = table.querySelector('thead tr.totrow'); if (!tot || table.closest('.premium, .frep, .dp')) return;
    if (table.closest('form[data-grid]')) return;                 // entry sheets already show a total row
    if (document.querySelector('.kpi, .kpis, .kstrip, .pu-kpis[data-own]')) return;  // page has its own KPI cards
    var head = $$('thead tr', table).filter(function (r) { return !r.classList.contains('frow') && !r.classList.contains('totrow'); }).pop();
    if (!head) return;
    var cols = [];
    Array.prototype.forEach.call(head.cells, function (th, i) {
      if (th.getAttribute('data-sum') && !th.classList.contains('hcol') && !th.hasAttribute('data-nokpi')) cols.push({ i: i, label: th.textContent.trim() });
    });
    if (cols.length < 2) return;
    cols = cols.slice(0, 6);
    var card = table.closest('.card') || table.parentNode, strip = card.previousElementSibling;
    if (!strip || !strip.classList.contains('pu-kpis')) {
      strip = document.createElement('div'); strip.className = 'pu-kpis no-print';
      card.parentNode.insertBefore(strip, card);
    }
    strip.innerHTML = cols.map(function (c, k) {
      var cell = tot.cells[c.i], t = cell ? cell.textContent.trim() : '', v = val(t);
      var cls = v === null ? '' : v < 0 ? 'sv-neg' : (SIGNED.test(c.label) && v > 0 ? 'sv-pos' : '');
      return '<div class="pu-kpi" style="--c:' + PAL[k % PAL.length] + '"><span title="' + c.label + '">' + c.label + '</span><b class="' + cls + '">' + (t || '—') + '</b></div>';
    }).join('');
  }

  /* ---------- empty state ---------- */
  function empty(table) {
    var tb = table.tBodies[0]; if (!tb) return;
    var real = $$('tr', tb).filter(function (r) { return !r.classList.contains('pu-empty'); });
    var cur = tb.querySelector('tr.pu-empty');
    if (real.length) { if (cur) cur.remove(); return; }
    if (cur) return;
    var n = 0; var hr = table.tHead && table.tHead.rows[0];
    if (hr) Array.prototype.forEach.call(hr.cells, function (c) { n += c.colSpan || 1; });
    var tr = document.createElement('tr'); tr.className = 'pu-empty';
    var entry = !!table.closest('form[data-grid]') || table.hasAttribute('data-grid');
    var hasPop = !!document.querySelector('.em-open');
    tr.innerHTML = '<td colspan="' + (n || 1) + '"><div class="pu-empty-b"><i>' + (entry ? '＋' : '∅') + '</i><b>No data for this selection</b>' +
      '<span>' + (entry ? (hasPop ? 'Use “＋ Add Entry” or “+ New Row” to start, then press Save.' : 'Use “+ New Row” to start, then press Save.') : 'Change the date, filters or search above.') + '</span></div></td>';
    tb.appendChild(tr);
  }

  function run(table) { paint(table); kpis(table); }
  var tables = $$('table.grid, table.rep, table.rt, table.dp-tbl');
  tables.forEach(function (t) {
    if (t.matches('table.grid')) empty(t);
    run(t);
    var tm = null;
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(function () { run(t); if (t.matches('table.grid')) empty(t); }, 120); })
      .observe(t, { childList: true, subtree: true, characterData: true });
  });
  // KPI values / gauges outside tables
  $$('.kpi .val, .dp-last-g b').forEach(function (b) { var v = val(b.textContent); if (v !== null && v < 0) b.classList.add('sv-neg'); });
})();
