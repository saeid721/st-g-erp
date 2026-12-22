/* ============ ST G-ERP - grid behaviour ============ */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- add / clear rows ---------- */
  function addRows(grid, n, bottom) {
    const tpl = document.querySelector('template[data-row-for="' + grid + '"]');
    const tbody = document.querySelector('table[data-grid="' + grid + '"] tbody');
    if (!tpl || !tbody) return;
    // a new row always starts at the very top (so it is seen without scrolling); `bottom` = paste/import fill
    const atTop = !bottom;
    for (let i = 0; i < n; i++) {
      const frag = tpl.content.cloneNode(true);
      const tr = frag.querySelector('tr');
      tr.classList.add('is-new');
      if (atTop && tbody.firstElementChild) tbody.insertBefore(frag, tbody.firstElementChild);
      else if (atTop) tbody.appendChild(frag);
      else tbody.appendChild(frag);
    }
    renumber(grid);
    const rows = $$('tr.is-new', tbody);
    if (rows.length) {
      const first = atTop ? tbody.firstElementChild : (rows[rows.length - n] || rows[rows.length - 1]);
      const inp = $('input,select', first);
      if (inp) inp.focus();
    }
  }

  function renumber(grid) {
    const tbody = document.querySelector('table[data-grid="' + grid + '"] tbody');
    if (!tbody) return;
    $$('tr', tbody).forEach((tr, i) => {
      const c = $('.rowno', tr);
      if (c) c.textContent = i + 1;
    });
  }

  function clearGrid(grid) {
    const tbody = document.querySelector('table[data-grid="' + grid + '"] tbody');
    if (!tbody) return;
    $$('tr', tbody).forEach(tr => {
      $$('input,select,textarea', tr).forEach(el => {
        if (el.dataset.keep !== '1') {
          if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = '';
        }
      });
      if (tr.dataset.id) tr.dataset.deleted = '1';
      else tr.remove();
    });
    recalcAll();
  }

  /* ---------- cascading buyer -> style ---------- */
  function applyBuyerFilter(sel) {
    const row = sel.closest('tr');
    const styleSel = $('select[data-role="style"]', row);
    if (!styleSel) return;
    const buyer = sel.value;
    let firstVisible = null;
    Array.from(styleSel.options).forEach(o => {
      if (!o.value) return;
      const match = !buyer || o.dataset.buyer === buyer;
      o.hidden = !match;
      o.disabled = !match;
      if (match && !firstVisible) firstVisible = o;
    });
    if (styleSel.selectedOptions.length && !styleSel.selectedOptions[0].hidden) return;
    if (styleSel.options.length) {
      styleSel.value = '';
      fillStyle(styleSel);
    }
  }

  let _omCache = null;
  function orderMeta(id) {
    if (!_omCache) {
      const el = document.getElementById('order-meta');
      try { _omCache = el ? JSON.parse(el.textContent) : {}; } catch (e) { _omCache = {}; }
    }
    return _omCache[String(id)] || null;
  }

  function fillStyle(sel) {
    const row = sel.closest('tr');
    const opt = sel.selectedOptions[0];
    if (!opt || !opt.value) return;
    const set = (role, val) => {
      const el = $('[data-role="' + role + '"]', row);
      if (el && val !== undefined && val !== null && val !== '') el.value = val;
    };
    set('item', opt.dataset.item);
    const meta = orderMeta(opt.value) || {};
    if (meta.cm !== undefined && meta.cm !== null && meta.cm !== '') set('cm', meta.cm);
    if (meta.smv !== undefined && meta.smv !== null && meta.smv !== '') set('smv', meta.smv);
    if (opt.dataset.pm) set('pm', opt.dataset.pm);
    recalcRow(row);
  }

  /* ---------- live sewing calculation ---------- */
  function nv(el) {
    if (!el) return 0;
    const v = parseFloat(String(el.value).replace(/,/g, ''));
    return isNaN(v) ? 0 : v;
  }

  function recalcRow(tr) {
    if (!tr || !tr.closest('table[data-grid="sewing"]')) return;
    const q = r => $(r, tr);
    const op = nv(q('[data-role="operator"]'));
    const hp = nv(q('[data-role="helper"]'));
    const mp = op + hp;
    const tph = nv(q('[data-role="target_per_hr"]'));
    const smv = nv(q('[data-role="smv"]'));
    const cm = nv(q('[data-role="cm"]'));
    const cpm = parseFloat(document.body.dataset.cpm || '0.0331');
    const hours = parseFloat(document.body.dataset.hours || '8');

    let ot = 0;
    $$('[data-role="ot"]', tr).forEach(el => { ot += nv(el); });
    const avail = mp * hours * 60 + ot * 60;
    const wh = mp ? avail / (mp * 60) : 0;
    const target = tph * wh;                 // day target = target/hr x working hour (OT included)

    let hoursSum = 0;
    const hourEls = $$('[data-role="hour"]', tr);
    hourEls.forEach(el => { hoursSum += nv(el); });
    const dayOut = q('[data-role="day_output"]') || q('[data-role="qty"]');
    if (dayOut && hoursSum > 0) dayOut.value = hoursSum;
    const out = hoursSum > 0 ? hoursSum : nv(dayOut);

    const earned = out * smv;
    const cost = avail * cpm;
    const cmv = out * cm;
    const eff = avail ? earned / avail * 100 : 0;
    const ach = target ? out / target * 100 : 0;
    const pl = cmv - cost;

    const setCalc = (role, txt, cls) => {
      const el = q('[data-calc="' + role + '"]');
      if (!el) return;
      el.textContent = txt;
      el.classList.remove('good', 'warn', 'bad');
      if (cls) el.classList.add(cls);
    };
    setCalc('mp', mp.toFixed(0));
    setCalc('avail', avail.toFixed(0));
    setCalc('wh', wh.toFixed(2));
    setCalc('target', target.toFixed(2));
    setCalc('ach', ach.toFixed(2) + '%', ach >= 100 ? 'good' : ach >= 90 ? 'warn' : 'bad');
    setCalc('eff', eff.toFixed(2) + '%', smv ? (eff >= 40 ? 'good' : eff >= 30 ? 'warn' : 'bad') : null);
    setCalc('cmv', '$' + cmv.toFixed(2));
    setCalc('pl', (pl < 0 ? '-' : '') + '$' + Math.abs(pl).toFixed(2), pl >= 0 ? 'good' : 'bad');
  }

  function recalcAll() { $$('table[data-grid="sewing"] tbody tr').forEach(recalcRow); }

  /* ---------- Excel paste ---------- */
  document.addEventListener('paste', function (e) {
    const inp = e.target;
    if (!inp.matches || !inp.matches('input,textarea')) return;
    const tr = inp.closest('tr');
    const table = inp.closest('table[data-grid]');
    if (!tr || !table) return;
    const text = (e.clipboardData || window.clipboardData).getData('text');
    if (!text || (text.indexOf('\t') === -1 && text.indexOf('\n') === -1)) return;
    e.preventDefault();

    const matrix = text.replace(/\r/g, '').split('\n').filter(r => r.length)
      .map(r => r.split('\t'));
    const map = Array.from($$('input,select', tr)).filter(el => !el.disabled && el.type !== 'hidden');
    const rows = $$('tbody tr', table);
    let startRow = rows.indexOf(tr);
    const startCol = map.indexOf(inp);
    if (startCol < 0) return;

    matrix.forEach((line, ri) => {
      let target = rows[startRow + ri];
      if (!target) { addRows(table.dataset.grid, 1, true); target = $$('tbody tr', table).pop(); }
      const cells = Array.from($$('input,select', target)).filter(el => !el.disabled && el.type !== 'hidden');
      line.forEach((val, ci) => {
        const cell = cells[startCol + ci];
        if (!cell) return;
        if (cell.tagName === 'SELECT') {
          const opt = Array.from(cell.options).find(o => o.textContent.trim() === val.trim());
          if (opt) cell.value = opt.value;
        } else {
          cell.value = val.trim();
        }
      });
    });
    recalcAll();
  });

  /* ---------- delegated events ---------- */
  document.addEventListener('click', function (e) {
    const add = e.target.closest('[data-add-rows]');
    if (add) { e.preventDefault(); addRows(add.dataset.addRows, parseInt(add.dataset.n || '1', 10)); return; }

    const clr = e.target.closest('[data-clear-grid]');
    if (clr) {
      e.preventDefault();
      if (confirm('Clear all rows in this grid? Use Save afterwards to apply.')) clearGrid(clr.dataset.clearGrid);
      return;
    }

    const cc = e.target.closest('[data-clear-copy]');
    if (cc) {                                   // the copied previous-day values in today's entry column -> 0 (rows stay)
      e.preventDefault();
      const grid = cc.dataset.clearCopy;
      const table = document.querySelector('table[data-grid="' + grid + '"]');
      const TODAY = {
        cutting: '[data-field="today_cut"]', input: '[data-field="today_input"]',
        finishing: '[data-field="today_finishing_rcv"],[data-field="today_poly"],[data-field="today_pack"],[data-field="today_ship"]',
        sewing: '[data-role="hour"],[data-field="day_output"]'
      }[grid] || '[data-field^="today_"]';
      const all = table ? $$('tbody tr', table).filter(tr => tr.style.display !== 'none' && tr.dataset.deleted !== '1' && tr.querySelector(TODAY)) : [];
      let rows = all.filter(tr => tr.dataset.copy === '1' && !tr.dataset.id);
      let what = 'copied';
      if (!rows.length) { rows = all; what = 'all'; }
      if (!rows.length) { window.ShToast && ShToast('No rows on this page.', 'warn', 'Nothing to set', 3500); return; }
      if (!confirm('Set today\'s entry to 0 on ' + rows.length + (what === 'copied' ? ' copied' : '') + ' row(s)?\nThe rows stay — only today\'s values become 0. Press Save afterwards.')) return;
      rows.forEach(tr => {
        $$(TODAY, tr).forEach(el => { if (!el.readOnly && !el.disabled) { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); } });
        recalcRow(tr);
      });
      recalcAll();
      window.ShToast && ShToast(rows.length + ' row(s): today\'s values set to 0. Type the real figures and Save.', 'ok', 'Today → 0', 4000);
      return;
    }

    const del = e.target.closest('[data-del-row]');
    if (del) {
      e.preventDefault();
      const table = del.closest('table[data-grid]');
      const tr = del.closest('tr');
      if (tr.dataset.id) { tr.dataset.deleted = '1'; tr.style.display = 'none'; }
      else tr.remove();
      recalcAll();
      renumber(table.dataset.grid);
      return;
    }

    const pick = e.target.closest('[data-pick-all]');
    if (pick) {
      const boxes = $$('input[type=checkbox][data-pick]');
      const on = boxes.some(b => !b.checked);
      boxes.forEach(b => { b.checked = on; });
      return;
    }
  });

  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t.matches('select[data-role="buyer"]')) applyBuyerFilter(t);
    if (t.matches('select[data-role="style"]')) fillStyle(t);
    if (t.closest('table[data-grid="sewing"]')) recalcRow(t.closest('tr'));
  });

  document.addEventListener('input', function (e) {
    if (e.target.closest('table[data-grid="sewing"]')) recalcRow(e.target.closest('tr'));
  });

  /* ---------- submit: serialize grid to JSON ---------- */
  document.addEventListener('submit', function (e) {
    const form = e.target;
    const grid = form.dataset.grid;
    if (grid) {
      const payload = [];
      $$('table[data-grid="' + grid + '"] tbody tr').forEach(tr => {
        if (tr.classList.contains('pu-empty')) return;           // "no data" placeholder row
        const row = { _id: tr.dataset.id || null, _del: tr.dataset.deleted === '1' };
      if (tr.dataset.date) row.date = tr.dataset.date;
        $$('input,select,textarea', tr).forEach(el => {
          if (!el.name && !el.dataset.field) return;
          row[el.dataset.field || el.name] = el.value;
        });
        payload.push(row);
      });
      const hidden = form.querySelector('input[name="payload"]');
      if (hidden) hidden.value = JSON.stringify(payload);
    }
    const btn = form.querySelector('[type=submit]');
    if (btn && !btn.dataset.noBusy) {
      setTimeout(() => { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Saving…'; }, 10);
    }
  });

  /* ---------- keyboard: Enter moves down ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    const table = e.target.closest('table[data-grid]');
    if (!table) return;
    const tr = e.target.closest('tr');
    const idx = Array.from($$('input,select', tr)).indexOf(e.target);
    const rows = $$('tbody tr', table);
    const next = rows[rows.indexOf(tr) + 1];
    if (!next) return;
    e.preventDefault();
    const cells = $$('input,select', next);
    if (cells[idx]) cells[idx].focus();
  });

  window.ERP = { addRows, recalcAll, recalcRow };
  document.addEventListener('DOMContentLoaded', function () {
    if (document.body.dataset.autorefresh === '1') {
      setTimeout(() => window.location.reload(), 60000);
    }
    recalcAll();
  });
})();

/* ============================================================
   Live balance panel, running totals and instant search
   ============================================================ */
(function () {
  'use strict';
  const el = document.getElementById('balance-data');
  if (!el) return;
  let BAL = { orders: {}, lines: {} };
  try { BAL = JSON.parse(el.textContent); } catch (e) { return; }

  const panel = document.getElementById('bal');
  const body = panel ? panel.querySelector('[data-bal-body]') : null;
  const title = panel ? panel.querySelector('[data-bal-title]') : null;

  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const nv = (v) => { const x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : 0; };
  const money = (n) => nf.format(Math.round(n));

  function tblTotals(tr) {
    const oid = tr.dataset.orderId || (tr.querySelector('[data-role="style"]') || {}).value || '';
    return BAL.orders[String(oid)] || null;
  }
  function lineTot(tr) {
    const oid = tr.dataset.orderId || (tr.querySelector('[data-role="style"]') || {}).value || '';
    const lid = tr.dataset.lineId || (tr.querySelector('[data-role="line"]') || {}).value || '';
    return BAL.lines[String(lid) + ':' + String(oid)] || null;
  }
  function qtyOf(tr) {
    const q = tr.querySelector('[data-role="qty"]');
    return q ? nv(q.value) : 0;
  }
  function origOf(tr) { return nv(tr.dataset.orig || 0); }

  const STAGE_TITLE = {
    cutting: 'Cutting balance',
    input: 'Input balance',
    sewing: 'Sewing balance',
    finishing: 'Finishing balance'
  };

  // the order's process flow decides what input / poly can take (cutting or e.g. embroidery received)
  function capI(t) { return t.input_cap != null ? t.input_cap : (t.cutting || 0); }
  function capP(t) { return t.poly_cap != null ? t.poly_cap : (t.output || 0); }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function rowsFor(stage, t2, typed, orig) {
    if (stage === 'cutting') {
      return {
        lines: [
          ['Order Qty', money(t2.order_qty || 0)],
          ['Allowed (+' + (t2.extra_pct || 0) + '%)', money(t2.allowed || 0)],
          ['Already cut', money((t2.cutting || 0) - orig)],
          ['This entry', money(typed)]
        ],
        balance: (t2.allowed || 0) - ((t2.cutting || 0) - orig) - typed,
        balanceLabel: 'Cutting balance'
      };
    }
    if (stage === 'input') {
      return {
        lines: [
          [cap1(t2.input_src || 'total cutting'), money(capI(t2))],
          ['Already input', money((t2.input || 0) - orig)],
          ['This entry', money(typed)]
        ],
        balance: capI(t2) - ((t2.input || 0) - orig) - typed,
        balanceLabel: 'Input balance'
      };
    }
    if (stage === 'finishing') {
      return {
        lines: [
          [cap1(t2.poly_src || 'sewing output'), money(capP(t2))],
          ['Already finished', money((t2.poly || 0) - orig)],
          ['This entry', money(typed)]
        ],
        balance: capP(t2) - ((t2.poly || 0) - orig) - typed,
        balanceLabel: 'Finishing balance'
      };
    }
    return null;
  }

  function showPanel(stage, tr) {
    if (!panel || !body) return;
    const t = tblTotals(tr);
    if (!t) return;
    let tt = t;
    if (stage === 'finishing' && (t.flow || []).indexOf('finin') >= 0 && t.flow[t.flow.indexOf('poly') - 1] === 'finin') {
      const ri = tr.querySelector('[data-field="today_finishing_rcv"]');      // poly may take what this same row receives
      tt = Object.assign({}, t, { poly_cap: capP(t) - nv(tr.dataset.origRcv || 0) + nv(ri ? ri.value : 0) });
    }
    let data = rowsFor(stage, tt, qtyOf(tr), origOf(tr)), note = '';
    if (stage === 'sewing') {
      const lt = lineTot(tr), ot = tblTotals(tr);
      const typed = qtyOf(tr), orig = origOf(tr);
      if (!lt && !ot) return;
      const lineInput = lt ? (lt.cap != null ? lt.cap : lt.input) : 0;
      data = {
        lines: [
          [lt && lt.cap != null && lt.cap !== lt.input ? 'Pieces for this line' : 'Line input', money(lineInput)],
          ['Already sewn (this line)', money((lt ? lt.output : 0) - orig)],
          ['This entry', money(typed)]
        ],
        balance: lineInput - ((lt ? lt.output : 0) - orig) - typed,
        balanceLabel: 'Sewing balance'
      };
      note = ot ? ('Style total input ' + money(ot.input) + ' · output ' + money(ot.output)) : '';
    }
    if (!data) return;

    title.textContent = STAGE_TITLE[stage] || 'Balance';
    let html = data.lines.map(([k, v]) =>
      '<div class="bal-r"><span>' + k + '</span><b>' + v + '</b></div>').join('');
    const cls = data.balance < 0 ? 'bad' : 'good';
    html += '<div class="bal-r bal-tot ' + cls + '"><span>' + data.balanceLabel +
            '</span><b>' + money(data.balance) + ' pcs</b></div>';
    if (data.balance < 0) {
      html += '<div class="bal-warn">This entry is ' + money(-data.balance) +
              ' pcs over the limit — Save will be blocked.</div>';
    }
    if (note) html += '<div class="bal-note">' + note + '</div>';
    body.innerHTML = html;
    panel.hidden = false;
  }

  function updateCells(table) {
    const stage = table.dataset.stage;
    if (!stage) return;
    table.querySelectorAll('tbody tr').forEach(tr => {
      const t = tblTotals(tr);
      if (!t) return;
      const typed = qtyOf(tr), orig = origOf(tr);
      if (stage === 'cutting') {
        const total = (t.cutting || 0) - orig + typed;
        const set = (k, v, cls) => {
          const c = tr.querySelector('[data-cell="' + k + '"]');
          if (c) { c.textContent = v; if (cls !== undefined) c.classList.toggle('bad', cls); }
        };
        set('total', money(total));
        set('cap', money(t.allowed || 0));
        set('balance', money((t.allowed || 0) - total), (t.allowed || 0) - total < 0);
      } else if (stage === 'input') {
        const total = (t.input || 0) - orig + typed;
        const c = tr.querySelector('[data-cell="total"]');
        if (c) c.textContent = money(total);
        const h = tr.querySelector('[data-cell="balance"]');
        if (h) {
          const v = capI(t) - total;
          h.textContent = money(v);
          h.classList.toggle('bad', v < 0);
        }
      } else if (stage === 'finishing') {
        const total = (t.poly || 0) - orig + typed;
        const c = tr.querySelector('[data-cell="total"]');
        if (c) c.textContent = money(total);
        const b = tr.querySelector('[data-cell="balance"]');
        if (b) {
          const v = capP(t) - total;
          b.textContent = money(v);
          b.classList.toggle('bad', v < 0);
        }
      }
    });
  }

  function updateTotals(table) {
    const stage = table.dataset.stage;
    const key = stage === 'cutting' ? 'cutting' : stage === 'input' ? 'input'
              : stage === 'sewing' ? 'output' : 'poly';
    const tds = document.querySelectorAll('[data-total]');
    if (!tds.length) return;
    let today = 0;
    const byOrder = new Map();
    table.querySelectorAll('tbody tr').forEach(tr => {
      const typed = qtyOf(tr);
      today += typed;
      const oid = tr.dataset.orderId || '';
      if (!oid) return;
      const rec = byOrder.get(oid) || { typed: 0, orig: 0 };
      rec.typed += typed;
      rec.orig += origOf(tr);
      byOrder.set(oid, rec);
    });
    let cum = 0;
    byOrder.forEach((rec, oid) => {
      const t = BAL.orders[oid] || {};
      cum += (t[key] || 0) - rec.orig + rec.typed;
    });
    tds.forEach(el => {
      if (el.dataset.total === 'today') el.textContent = money(today);
      if (el.dataset.total === 'cum') el.textContent = money(cum);
    });
  }

  function refresh(table, tr) {
    updateCells(table);
    updateTotals(table);
    if (tr) showPanel(table.dataset.stage, tr);
  }

  document.querySelectorAll('table[data-stage]').forEach(table => {
    table.addEventListener('input', e => {
      const tr = e.target.closest('tbody tr');
      if (!tr) return;
      if (e.target.matches('[data-role="qty"]')) {
        tr.dataset.orig = tr.dataset.orig || '0';
        refresh(table, tr);
      }
    });
    table.addEventListener('focusin', e => {
      const tr = e.target.closest('tbody tr');
      if (tr) showPanel(table.dataset.stage, tr);
    });
    table.addEventListener('change', e => {
      const ls = e.target.closest('[data-role="line"]');
      if (ls) { const r = ls.closest('tr'); if (r) r.dataset.lineId = ls.value; }
      const sel = e.target.closest('[data-role="style"]');
      if (!sel) return;
      const tr = sel.closest('tr');
      tr.dataset.orderId = sel.value;
      tr.dataset.orig = tr.dataset.orig || '0';
      const bs = tr.querySelector('[data-role="buyer"]');
      const bt = bs && bs.selectedOptions[0] ? bs.selectedOptions[0].text : '';
      const st = sel.selectedOptions[0] ? sel.selectedOptions[0].text : '';
      tr.dataset.text = (bt + ' ' + st).toLowerCase();
      refresh(table, tr);
    });
    // initial paint
    updateCells(table);
    updateTotals(table);
  });

  if (panel) {
    const x = panel.querySelector('[data-bal-close]');
    if (x) x.addEventListener('click', () => { panel.hidden = true; });
  }

  /* -------- instant search over the visible grid -------- */
  document.querySelectorAll('[data-search]').forEach(inp => {
    const form = inp.closest('form');
    const table = document.querySelector('table[data-stage], table[data-register]');
    if (!form || !table) return;
    const runFilter = () => {
      const term = inp.value.trim().toLowerCase();
      let shown = 0;
      table.querySelectorAll('tbody tr').forEach(tr => {
        // only buyer + style, never textContent (it holds every <option> label)
        let txt = (tr.dataset.text || '').toLowerCase();
        if (!txt) {
          const bs = tr.querySelector('[data-role="buyer"]');
          const ss = tr.querySelector('[data-role="style"]');
          txt = ((bs && bs.selectedOptions[0] ? bs.selectedOptions[0].text : '') + ' ' +
                 (ss && ss.selectedOptions[0] ? ss.selectedOptions[0].text : '')).toLowerCase();
        }
        const hit = !term || txt.indexOf(term) !== -1;
        tr.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      const note = document.getElementById('search-note');
      if (note) note.textContent = term ? shown + ' matching row(s)' : '';
    };
    ['input', 'keyup', 'search', 'change'].forEach(ev => inp.addEventListener(ev, runFilter));
  });
})();

/* ---------- collapsible sidebar with scroll memory ---------- */
(function () {
  const nav = document.getElementById('side-nav');
  if (!nav) return;
  const KEY = 'erp.nav.open', SC = 'erp.nav.scroll';
  const groups = Array.from(nav.querySelectorAll('.ng'));

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  if (Array.isArray(saved)) {
    groups.forEach(g => g.classList.toggle('open', saved.indexOf(g.dataset.group) !== -1));
  }
  function persist() {
    const st = groups.filter(g => g.classList.contains('open')).map(g => g.dataset.group);
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  groups.forEach(g => {
    const h = g.querySelector('.ng-h');
    if (h) h.addEventListener('click', () => { g.classList.toggle('open'); persist(); });
  });

  const y = sessionStorage.getItem(SC);
  if (y !== null) {
    requestAnimationFrame(() => { nav.scrollTop = parseInt(y, 10) || 0; });
  }
  nav.addEventListener('scroll', () => {
    try { sessionStorage.setItem(SC, nav.scrollTop); } catch (e) {}
  });
})();

/* ---------- hourly block toggle (hidden by default) ---------- */
(function () {
  document.querySelectorAll('[data-toggle-hourly]').forEach(btn => {
    btn.addEventListener('click', () => {
      const table = document.querySelector('table[data-grid="sewing"]');
      if (!table) return;
      const off = table.classList.toggle('hourly-off');
      btn.textContent = off ? 'Show hourly' : 'Hide hourly';
    });
  });
})();

/* ---------- Today shortcut on every date field ---------- */
(function () {
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
                    '-' + String(d.getDate()).padStart(2, '0');
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    if (inp.dataset.todayBtn) return;
    inp.dataset.todayBtn = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'today-btn';
    btn.textContent = 'Today';
    inp.insertAdjacentElement('afterend', btn);
    btn.addEventListener('click', () => {
      const t = iso(new Date());
      const form = inp.closest('form');
      const f = form && form.querySelector('input[name="from"]');
      const to = form && form.querySelector('input[name="to"]');
      if (f && to) { f.value = t; to.value = t; }
      else inp.value = t;
      if (form && (form.method || '').toLowerCase() === 'get') {
        if (form.requestSubmit) form.requestSubmit(); else form.submit();
      }
    });
  });
})();


/* ---------- horizontal scrollbar on top of wide tables ---------- */
(function () {
  document.querySelectorAll('.tablewrap').forEach(wrap => {
    const bar = document.createElement('div');
    bar.className = 'hscroll-top no-print';
    const inner = document.createElement('div');
    bar.appendChild(inner);
    wrap.parentNode.insertBefore(bar, wrap);

    const syncWidth = () => { inner.style.width = wrap.scrollWidth + 'px'; };
    syncWidth();
    window.addEventListener('resize', syncWidth);

    let lock = false;
    bar.addEventListener('scroll', () => {
      if (lock) return;
      lock = true; wrap.scrollLeft = bar.scrollLeft; lock = false;
    });
    wrap.addEventListener('scroll', () => {
      if (lock) return;
      lock = true; bar.scrollLeft = wrap.scrollLeft; lock = false;
    });
    setTimeout(syncWidth, 400);
  });
})();


/* ---------- Excel template -> rows in the grid (then Save) ---------- */
(function () {
  const key = (k) => 'erp_import_' + k;

  function setSel(tr, sel, val) {
    const el = tr.querySelector(sel);
    if (el && val) el.value = String(val);
  }

  function renumber(table) {
    Array.from(table.tBodies[0].rows).forEach((tr, i) => {
      const c = tr.querySelector('.rowno');
      if (c) c.textContent = i + 1;
    });
  }

  /* ---------- rows whose style / line name was not exact: shown in the sheet, the user corrects them there ---------- */
  const escH = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function addNote(tr, part, c, pickedId, r) {
    const sel = tr.querySelector('[data-role="style"]');          // both notes sit in the wide Style cell
    const cell = sel && sel.closest('td'); if (!cell) return;
    const cands = c.cands || [], picked = cands.find(x => x.id === pickedId);
    const file = part === 'style' ? c.style : c.file;
    let h = '<span class="imp-w">⚠ ' + (part === 'style' ? 'Style' : 'Line') + ' in file: <b>' + escH(file) + '</b></span> ';
    if (picked) h += '<span>suggested <b>' + escH(picked.label) + '</b> <em>' + Math.round(picked.score * 100) + '%</em></span> <button type="button" class="imp-ok">✓ Correct</button> ';
    else h += '<span>' + (part === 'style' ? 'is not in the Order Sheet' : 'is not a known line') + ' — choose it above</span> ';
    cands.filter(x => x.id !== pickedId).forEach(x => {
      h += '<button type="button" class="imp-alt" data-id="' + x.id + '" title="' + escH([x.buyer, x.po ? 'PO ' + x.po : '', x.status].filter(Boolean).join(' · ')) + '">' + escH(x.label) + ' <em>' + Math.round(x.score * 100) + '%</em></button> ';
    });
    if (part === 'style') h += '<button type="button" class="imp-new">＋ New order</button>';
    const d = document.createElement('div');
    d.className = 'imp-note'; d.dataset.part = part; d.innerHTML = h;
    d._c = c; d._r = r;
    cell.appendChild(d);
  }
  function flagRow(kind, tr, r) {
    if (!r.check && !r.line_check) return;
    tr.classList.add('imp-flag', 'pu-changed');
    if (r.check) addNote(tr, 'style', r.check, r.order_id, r);
    if (r.line_check) addNote(tr, 'line', r.line_check, r.line_id, r);
  }
  function settle(tr, part) {
    const n = tr.querySelector('.imp-note[data-part="' + part + '"]'); if (n) n.remove();
    if (!tr.querySelector('.imp-note')) tr.classList.remove('imp-flag');
  }
  document.addEventListener('click', function (e) {
    const b = e.target.closest('.imp-ok, .imp-alt, .imp-new'); if (!b) return;
    const note = b.closest('.imp-note'), tr = b.closest('tr'), part = note.dataset.part;
    const sel = tr.querySelector(part === 'style' ? '[data-role="style"]' : '[data-role="line"]');
    if (b.classList.contains('imp-ok')) { settle(tr, part); return; }
    if (b.classList.contains('imp-alt')) {
      sel.value = b.dataset.id; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const o = sel.selectedOptions[0];
      if (part === 'style' && o && o.dataset.buyer) { const bs = tr.querySelector('[data-role="buyer"]'); if (bs) bs.value = o.dataset.buyer; }
      settle(tr, part); return;
    }
    // ＋ New order: ask Qty / CM / SMV, add the order, and put it into this row
    const c = note._c, kind = tr.closest('table[data-grid]').dataset.grid;
    if (!window.openNewOrders) return;
    window.openNewOrders(kind, [{ buyer: c.buyer, style: c.style, item: c.item, qty: c.qty }], function (n, data, typed) {
      const id = data && data.ids && data.ids[c.style]; if (!id) return;
      const buyer = c.buyer || 'UNKNOWN', item = c.item || '(NOT SET)', t = typed && typed[0] || {};
      const grid = tr.closest('table[data-grid]');
      const tplc = document.querySelector('template[data-row-for="' + kind + '"]');
      const addOpt = (root) => {
        root.querySelectorAll('select[data-role="style"]').forEach(s2 => {
          if (!Array.prototype.some.call(s2.options, o => o.value === String(id))) {
            const o = new Option(c.style, id); o.dataset.buyer = buyer; o.dataset.item = item; s2.add(o);
          }
        });
        root.querySelectorAll('select[data-role="buyer"]').forEach(s2 => {
          if (!Array.prototype.some.call(s2.options, o => o.value === buyer)) s2.add(new Option(buyer, buyer));
        });
      };
      addOpt(grid); if (tplc) addOpt(tplc.content);
      const bs = tr.querySelector('[data-role="buyer"]'); if (bs) { bs.value = buyer; bs.dispatchEvent(new Event('change', { bubbles: true })); }
      sel.value = String(id); sel.dispatchEvent(new Event('change', { bubbles: true }));
      const put = (role, v) => { const el = tr.querySelector('[data-role="' + role + '"]'); if (el && v && !el.value) el.value = v; };
      put('smv', t.smv); put('cm', t.cm); put('item', item);
      tr.dataset.orderId = String(id);
      settle(tr, 'style');
    });
  });
  // choosing another style / line by hand also settles the flag
  document.addEventListener('change', function (e) {
    const t = e.target, tr = t.closest && t.closest('tr.imp-flag'); if (!tr || !t.value) return;
    if (t.matches('[data-role="style"]')) settle(tr, 'style');
    if (t.matches('[data-role="line"]')) settle(tr, 'line');
  });
  // Save is held back until every highlighted row has been checked
  document.addEventListener('submit', function (e) {
    const f = e.target; if (!f.dataset || !f.dataset.grid) return;
    const bad = Array.prototype.filter.call(f.querySelectorAll('tr.imp-flag'), tr => tr.dataset.deleted !== '1');
    if (!bad.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.ShToast && ShToast(bad.length + ' row(s) from the Excel file need your check — confirm ✓ or choose the right style / line.', 'warn', 'Check the highlighted rows', 6000);
    bad[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    bad.forEach(tr => { tr.classList.add('imp-shake'); setTimeout(() => tr.classList.remove('imp-shake'), 1200); });
  }, true);

  function inject(kind, rows) {
    const table = document.querySelector('table[data-grid="' + kind + '"]');
    const tpl = document.querySelector('template[data-row-for="' + kind + '"]');
    if (!table || !tpl) return false;
    const tbody = table.tBodies[0];
    rows.forEach((r, ri) => {
      tbody.insertBefore(tpl.content.cloneNode(true), tbody.rows[ri] || null);     // imported rows go to the top, in file order
      const tr = tbody.rows[ri];
      setSel(tr, '[data-role="style"]', r.order_id);
      const st = tr.querySelector('[data-role="style"]');
      if (st && !r.order_id) st.value = '';                      // not found and no good guess: left blank for the user
      if (!r.order_id && r.buyer) {                               // keep the file's buyer if the ERP has it
        const bs0 = tr.querySelector('[data-role="buyer"]');
        if (bs0 && Array.prototype.some.call(bs0.options, o => o.value === r.buyer)) { bs0.value = r.buyer; bs0.dispatchEvent(new Event('change', { bubbles: true })); }
      }
      if (st && st.selectedOptions[0]) setSel(tr, '[data-role="buyer"]', st.selectedOptions[0].dataset.buyer);
      setSel(tr, '[data-role="line"]', r.line_id);
      // the style first (it fills SMV / CM / item from the Order Sheet) ...
      if (st) st.dispatchEvent(new Event('change', { bubbles: true }));
      // ... then the file's own values win; an empty / 0 cell keeps the Order Sheet value
      let last = null;
      Object.keys(r.fields || {}).forEach(k => {
        const el = tr.querySelector('[data-field="' + k + '"]');
        if (!el) return;
        const v = r.fields[k];
        if (v === 0 || v === null || v === '') { if (!el.value || !['smv', 'cm'].includes(k)) el.value = ''; return; }
        el.value = v;
        last = el;
      });
      if (last) last.dispatchEvent(new Event('input', { bubbles: true }));   // live efficiency / totals
      tr.dataset.orderId = r.order_id || '';
      tr.dataset.orig = '0';
      if (r.date) tr.dataset.date = r.date;
      flagRow(kind, tr, r);                                       // last: the style change above must not clear the flag
    });
    renumber(table);
    if (table._applyFilters) table._applyFilters();
    return true;
  }

  function note(kind, text, bad) {
    let box = document.getElementById('imp-note');
    if (!box) {
      box = document.createElement('div');
      box.id = 'imp-note';
      box.className = 'flash no-print';
      const host = document.querySelector('.content');
      if (host) host.insertBefore(box, host.firstChild);
    }
    box.className = 'flash no-print ' + (bad ? 'error' : 'ok');
    box.textContent = text;
  }

  /* rows carried over from the previous page load */
  document.querySelectorAll('table[data-grid]').forEach(t => {
    const kind = t.dataset.grid;
    const raw = sessionStorage.getItem(key(kind));
    if (!raw) return;
    sessionStorage.removeItem(key(kind));
    try {
      const rows = JSON.parse(raw);
      if (inject(kind, rows)) {
        const nChk = rows.filter(r => r.check || r.line_check).length;
        note(kind, rows.length + ' row(s) loaded from the Excel file — check and press Save.' +
          (nChk ? ' ' + nChk + ' row(s) are highlighted: the style / line name in your file is not exact — confirm the suggestion or choose the right one.' : ''), !!nChk);
        const first = document.querySelector('table[data-grid="' + kind + '"] tr.imp-flag');
        if (first) setTimeout(() => first.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400);
      }
    } catch (e) {}
  });


  window.__injectImport = function (kind, data) {
    if (!data || !data.ok) return;
    const pageDate = (document.querySelector('input[name="to"]') || {}).value || '';
    const fileDates = data.dates || [];
    if (fileDates.length === 1 && pageDate && fileDates[0] !== pageDate) {
      sessionStorage.setItem(key(kind), JSON.stringify(data.rows));
      const u = new URL(location.href);
      u.searchParams.set('from', fileDates[0]);
      u.searchParams.set('to', fileDates[0]);
      location.href = u.toString();
      return;
    }
    if (inject(kind, data.rows)) {
      let msg = data.count + ' row(s) loaded — check and press Save.';
      if (data.problem_count) msg += ' ' + data.problem_count + ' row(s) skipped: ' + data.problems.join('; ');
      note(kind, msg, !!data.problem_count);
    }
  };

  document.querySelectorAll('[data-import-trigger]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.querySelector('[data-import-url][data-kind="' + btn.dataset.importTrigger + '"]');
      if (inp) { inp.value = ''; inp.click(); }
    });
  });

  document.querySelectorAll('input[data-import-url]').forEach(inp => {
    inp.addEventListener('change', async () => {
      if (!inp.files || !inp.files.length) return;
      const kind = inp.dataset.kind;
      const btn = document.querySelector('[data-import-trigger="' + kind + '"]');
      if (btn) { btn.disabled = true; btn.textContent = 'Reading…'; }
      const fd = new FormData();
      fd.append('file', inp.files[0]);
      try {
        const res = await fetch(inp.dataset.importUrl, { method: 'POST', body: fd });
        const data = await res.json();
        if (!data.ok) {
          note(kind, data.message || 'Could not read that file.', true);
        } else {
          const pageDate = (document.querySelector('input[name="to"]') || {}).value || '';
          const fileDates = data.dates || [];
          if (fileDates.length === 1 && pageDate && fileDates[0] !== pageDate) {
            // the file is for another day: open that day (the rows come along)
            sessionStorage.setItem(key(kind), JSON.stringify(data.rows));
            const u = new URL(location.href);
            u.searchParams.set('from', fileDates[0]);
            u.searchParams.set('to', fileDates[0]);
            location.href = u.toString();
            return;
          }
          if (inject(kind, data.rows)) {
            let msg = data.count + ' row(s) loaded — check and press Save.';
            if (data.to_check) msg += ' ' + data.to_check + ' row(s) are highlighted: the style / line name in your file is not exact — confirm the suggestion or choose the right one.';
            if (data.skipped) msg += ' ' + data.skipped + ' empty row(s) skipped.';
            if (data.problem_count) msg += ' ' + data.problem_count + ' row(s) not loaded: ' + data.problems.join('; ');
            note(kind, msg, !!data.problem_count);
            const first = document.querySelector('table[data-grid="' + kind + '"] tr.imp-flag');
            if (first) setTimeout(() => first.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
          }
        }
      } catch (e) {
        note(kind, 'Could not read that file — please try again.', true);
      }
      if (btn) { btn.disabled = false; btn.textContent = 'Import Excel'; }
    });
  });
})();

/* ---------- row date chip: a row whose date differs from the page date shows it next to the row number ---------- */
(function () {
  const form = document.querySelector('form[data-grid]');
  if (!form) return;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let page = null;
  try { page = new URL(form.action, location.href).searchParams.get('date'); } catch (e) { /* ignore */ }
  page = page || (document.querySelector('input[name=to]') || {}).value || '';
  function markDates() {
    form.querySelectorAll('table[data-grid] tbody tr').forEach(tr => {
      const d = tr.dataset.date, cell = tr.querySelector('td.rowno');
      if (!cell) return;
      let chip = cell.querySelector('.rdate');
      if (!d || d === page) { if (chip) chip.remove(); return; }
      const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); if (!m) return;
      if (!chip) { chip = document.createElement('span'); chip.className = 'rdate'; cell.appendChild(chip); }
      chip.textContent = m[3] + '-' + MON[+m[2] - 1];
      chip.title = 'Entry date ' + d;
    });
  }
  window.ERP = window.ERP || {};
  window.ERP.markDates = markDates;
  markDates();
})();

/* ============================================================
   STAY ON THE PAGE
   1. After Save (any form of this page) or a pop-up's save, the page
      comes back exactly where it was: same scroll, same table scroll.
   2. Pop-ups close only with × / Close or the browser Back button
      (a click outside or Esc no longer throws the work away).
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'erpKeep';
  var scrollers = function () { return Array.prototype.slice.call(document.querySelectorAll('.tablewrap, .he-scroll, .dw-wrap')); };

  /* remember where the user is; `extra` lets a pop-up open itself again after the reload */
  window.ERPkeep = function (extra) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        p: location.pathname, t: Date.now(), x: window.scrollX, y: window.scrollY,
        s: scrollers().map(function (e) { return [e.scrollTop, e.scrollLeft]; }), extra: extra || null
      }));
    } catch (e) { /* ignore */ }
  };
  var kept = null;
  try { kept = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { kept = null; }
  if (kept && (kept.p !== location.pathname || Date.now() - kept.t > 60000)) kept = null;
  try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  window.ERPkept = kept ? kept.extra : null;          // read by the pop-ups (entry-modal.js)
  function restore() {
    if (!kept) return;
    var s = scrollers();
    (kept.s || []).forEach(function (v, i) { if (s[i]) { s[i].scrollTop = v[0]; s[i].scrollLeft = v[1]; } });
    window.scrollTo(kept.x || 0, kept.y || 0);
  }
  if (kept) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    document.addEventListener('DOMContentLoaded', restore);
    window.addEventListener('load', function () { restore(); setTimeout(restore, 120); setTimeout(function () { restore(); kept = null; }, 400); });
  }

  /* a form that posts back to this same page: keep the place */
  document.addEventListener('submit', function (e) {
    var f = e.target, act;
    try { act = new URL(f.getAttribute('action') || location.href, location.href); } catch (x) { return; }
    if ((f.method || 'get').toLowerCase() !== 'post' || act.origin !== location.origin) return;
    var here = location.pathname.split('/').slice(0, 3).join('/'), there = act.pathname.split('/').slice(0, 3).join('/');
    if (here === there) window.ERPkeep(window.ERPkeepExtra || null);
  }, true);
  /* the save was stopped (a red row, a question answered No): forget the place again */
  window.addEventListener('submit', function (e) { if (e.defaultPrevented) { try { sessionStorage.removeItem(KEY); } catch (x) { /* ignore */ } } });

  /* pop-ups and the browser Back button */
  var stack = [];
  window.ERPpop = {
    /* call when a pop-up opens; onClose runs when it must close (× / Close / Back) */
    open: function (onClose) {
      stack.push(onClose);
      try { history.pushState({ erpPop: stack.length }, ''); } catch (e) { /* ignore */ }
    },
    /* call from the pop-up's × / Close button */
    close: function () {
      if (history.state && history.state.erpPop) history.back();     // popstate below runs onClose
      else { var fn = stack.pop(); if (fn) fn(); }
    }
  };
  window.addEventListener('popstate', function () {
    if (!stack.length) return;
    var fn = stack.pop(); if (fn) fn();
  });
})();
