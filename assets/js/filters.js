/* ============================================================
   Excel-like column filters + dynamic summary
   ------------------------------------------------------------
   - every column gets a plain text box: just type to filter
   - double-click any cell in a row -> its value is written into
     that column's filter box and the table filters immediately
   - columns marked data-sum="sum|avg" feed the summary bar
   Usage: <table data-filterable> ... <th data-sum="sum">Output</th>
   ============================================================ */
(function () {
  'use strict';

  const norm = (s) => String(s === null || s === undefined ? '' : s)
    .toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim();

  const num = (s) => {
    let t = String(s === null || s === undefined ? '' : s).trim();
    if (!t || t === '—' || t === '-') return null;
    t = t.replace(/[$,\s]/g, '');
    const neg = /^\(.*\)$/.test(t);
    t = t.replace(/[()%]/g, '');
    const v = parseFloat(t);
    if (!isFinite(v)) return null;
    return neg ? -v : v;
  };

  const fmt = (v, dec) => v.toLocaleString('en-US', {
    minimumFractionDigits: dec, maximumFractionDigits: dec
  });

  function cellText(td) {
    if (!td) return '';
    const f = td.querySelector('input,select,textarea');
    if (!f) return td.textContent || '';
    if (f.tagName === 'SELECT') {
      const o = f.options[f.selectedIndex];
      return o ? o.text : '';
    }
    if (f.type === 'checkbox') return f.checked ? 'yes' : '';
    return f.value || '';
  }

  function setup(table) {
    if (table.dataset.filterReady) return;
    table.dataset.filterReady = '1';

    const thead = table.tHead;
    const tbody = table.tBodies[0];
    if (!thead || !thead.rows.length || !tbody) return;

    const headRow = thead.rows[thead.rows.length - 1];
    const ths = Array.from(headRow.cells);
    const inputs = [];

    /* ---------- filter row ---------- */
    const fr = document.createElement('tr');
    fr.className = 'frow no-print';
    ths.forEach((th, i) => {
      const cell = document.createElement('th');
      cell.className = 'fc' + (th.classList.contains('hcol') ? ' hcol' : '');
      const inp = document.createElement('input');
      inp.type = 'search';
      inp.className = 'fc-in';
      inp.autocomplete = 'off';
      inp.placeholder = i === 0 ? '' : 'filter';
      inp.addEventListener('input', () => apply());
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { inp.value = ''; apply(); }
      });
      cell.appendChild(inp);
      inputs[i] = inp;
      fr.appendChild(cell);
    });
    thead.appendChild(fr);

    /* ---------- totals row: one cell per column ---------- */
    const totRow = document.createElement('tr');
    totRow.className = 'totrow no-print';
    ths.forEach((th, i) => {
      const c = document.createElement(i === 0 ? 'th' : 'td');
      c.dataset.base = th.classList.contains('hcol') ? 'hcol' : '';
      c.className = ('r ' + c.dataset.base).trim();
      totRow.appendChild(c);
    });
    thead.insertBefore(totRow, fr);   // totals sit above the filter row

    /* ---------- summary bar (row count only) ---------- */
    const sumCols = [];
    ths.forEach((th, i) => {
      const m = th.getAttribute('data-sum');
      if (m === 'sum' || m === 'avg' || m === 'ratio' || m === 'wavg') sumCols.push({ i, m, label: (th.textContent || '').trim(),
                                                     pct: th.hasAttribute('data-pct'), num: th.dataset.num, den: th.dataset.den, w: th.dataset.w,
                                                     dec: th.dataset.dec });
    });

    let bar = null;
    if (sumCols.length) {
      bar = document.createElement('div');
      bar.className = 'dyn-sum no-print';
      bar.innerHTML = '<span class="ds-count">…</span>';
      table.parentNode.insertBefore(bar, table);
    }

    /* ---------- double-click a cell -> filter by it ---------- */
    table.addEventListener('dblclick', (e) => {
      const td = e.target.closest('tbody td');
      if (!td) return;
      const i = td.cellIndex;
      if (!inputs[i]) return;
      const val = cellText(td).trim();
      if (!val) return;
      inputs[i].value = val;
      apply();
      inputs[i].focus();
      inputs[i].select();
      e.preventDefault();
    });

    /* ---------- apply ---------- */
    function apply() {
      const terms = inputs.map(inp => norm(inp.value));
      const active = terms.filter(Boolean).length;
      const rows = Array.from(tbody.rows).filter(r => !r.classList.contains('pu-empty'));
      let shown = 0;
      const acc = {};
      sumCols.forEach(c => { acc[c.i] = { sum: 0, n: 0 }; });

      rows.forEach(tr => {
        let ok = true;
        for (let i = 0; i < terms.length; i++) {
          if (!terms[i]) continue;
          const td = tr.cells[i];
          if (!td) continue;
          if (norm(cellText(td)).indexOf(terms[i]) === -1) { ok = false; break; }
        }
        tr.style.display = ok ? '' : 'none';
        if (!ok) return;
        shown++;
        sumCols.forEach(c => {
          const td = tr.cells[c.i];
          const v = td ? num(td.dataset.v !== undefined ? td.dataset.v : cellText(td)) : null;
          if (v !== null) { acc[c.i].sum += v; acc[c.i].n++; }
        });
      });

      // totals row, cell for cell with the columns above
      const cells = totRow.children;
      Array.from(cells).forEach(c => { c.textContent = ''; c.className = ('r ' + (c.dataset.base || '')).trim(); });
      if (cells[0]) {
        cells[0].textContent = 'TOTAL';
        cells[0].className = 'totlab';
      }
      const keyIdx = {};
      ths.forEach((th, i) => { if (th.dataset.key) keyIdx[th.dataset.key] = i; });
      const colSum = (key) => { const a = acc[keyIdx[key]]; return a ? a.sum : 0; };
      sumCols.forEach(c => {
        const a = acc[c.i];
        const isAvg = c.m === 'avg';
        let val = isAvg ? (a.n ? a.sum / a.n : 0) : a.sum;
        if (c.m === 'ratio') { const dn = colSum(c.den); val = dn ? colSum(c.num) * 100 / dn : 0; }
        if (c.m === 'wavg') {          // weighted by another column (e.g. efficiency by available minutes)
          let s = 0, w = 0;
          rows.forEach(tr => {
            if (tr.style.display === 'none') return;
            const v = num(cellText(tr.cells[c.i])), ww = num(cellText(tr.cells[keyIdx[c.w]]));
            if (v !== null && ww) { s += v * ww; w += ww; }
          });
          val = w ? s / w : 0;
        }
        const cell = cells[c.i];
        if (!cell) return;
        const isPct = !!c.pct;
        const dec = c.dec !== undefined ? +c.dec : (isAvg || c.m === 'ratio' || c.m === 'wavg') ? (isPct ? 1 : 2) : 0;
        cell.textContent = fmt(val, dec) + (isPct ? '%' : '');
        cell.className = ('r ' + (cell.dataset.base || '') + ' ' + ((c.m === 'sum' && val < 0) ? 'neg' : (c.m !== 'sum' ? 'pos' : ''))).trim();
      });

      if (bar) {
        bar.innerHTML = '<span class="ds-count"><b>' + shown + '</b> of ' + rows.length +
          ' row(s)' + (active ? ' · filtered' : '') + '</span>' +
          (active ? '<a href="#" class="ds-reset">Clear filters</a>' : '');
        bar.style.display = active ? '' : 'none';      // the "154 of 154 row(s)" line only shows while a filter is on
        const reset = bar.querySelector('.ds-reset');
        if (reset) reset.addEventListener('click', (ev) => {
          ev.preventDefault();
          inputs.forEach(i => { i.value = ''; });
          apply();
        });
      }
    }

    let tmr = null;
    const refresh = () => { clearTimeout(tmr); tmr = setTimeout(apply, 180); };
    table.addEventListener('input', refresh);
    table.addEventListener('change', refresh);

    table._applyFilters = apply;
    apply();
  }

  function boot() {
    document.querySelectorAll('table[data-filterable]').forEach(setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.erpFilterBoot = boot;
})();
