/* =====================================================================
   PLANNING · WIP pop-up
   Click a stage in the WIP bar → style-wise list of running orders with
   cut / input / sewn / poly / ship and the WIP of that stage.
   Sort by clicking a heading, search, export.
   ===================================================================== */
'use strict';

const WIP = { st: 'cut', data: null, sort: null, dir: -1, f: {}, fx: {} };   // fx = exact match (set by double-click)
const WIP_CFG = {
  master: { name: 'Master WIP', key: 'ship_bal', from: 'cut', to: 'ship', fl: 'Cut', tl: 'Shipped', c: '#0f766e', unit: 'Orders', help: 'Every running order through its whole process flow — done and balance of each step' },
  cut:  { name: 'Ready to Input',    key: 'w_cut',  from: 'cut',  to: 'inp',  fl: 'Cut',   tl: 'Input',   c: '#ef4444', unit: 'Styles', help: 'Cut but not yet given to the sewing lines (cutting − input)' },
  sew:  { name: 'Sewing WIP',        key: 'w_sew',  from: 'inp',  to: 'sewn', fl: 'Input', tl: 'Sewn',    c: '#3b82f6', unit: 'Style × line rows', help: 'Given to a line but not yet sewn on that line (line input − line output)' },
  fin:  { name: 'Finishing Backlog', key: 'w_fin',  from: 'sewn', to: 'poly', fl: 'Sewn',  tl: 'Poly',    c: '#8b5cf6', unit: 'Styles', help: 'Sewn but not yet poly packed (sewing output − poly)' },
  ship: { name: 'To Ship',           key: 'w_ship', from: 'poly', to: 'ship', fl: 'Poly',  tl: 'Shipped', c: '#10b981', unit: 'Styles', help: 'Poly packed but not yet shipped (poly − shipment)' },
};

WIP.open = async function (st) {
  $('#wip-overlay').classList.add('open');
  $('#wip-tabs').innerHTML = Object.keys(WIP_CFG).map((k) =>
    '<button class="wip-tab" data-k="' + k + '" style="--c:' + WIP_CFG[k].c + '" onclick="WIP.tab(\'' + k + '\')">' + WIP_CFG[k].name + '</button>').join('');
  $('#wip-table tbody').innerHTML = '<tr><td class="wip-load" colspan="20">Loading…</td></tr>';
  try { WIP.data = await PP.api('GET', '/planning/api/wip'); } catch (e) { return; }
  WIP.pn = { cutting: 'Cut', input: 'Input', sewing: 'Sew', poly: 'Poly', ship: 'Ship' };
  (WIP.data.outs || []).forEach((p) => { WIP.pn[p.code] = p.name; });
  WIP.tab(st);
};
WIP.close = function () { $('#wip-overlay').classList.remove('open'); };
WIP.tab = function (k) {
  WIP.st = k; WIP.sort = null; WIP.dir = -1; WIP.f = {}; WIP.fx = {};
  $$('.wip-tab').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  WIP.head(); WIP.body();
};
WIP.src = function () { return WIP.st === 'sew' ? WIP.data.line_rows : WIP.st === 'master' ? WIP.data.master : WIP.data.rows; };

/* columns: [key, label, type]  t=text  n=number  w=the WIP column  b=balance  d=date */
WIP.cols = function () {
  const h = WIP.hidden();
  const a = WIP.allCols().filter((c) => !h.has(c[0]));
  return a.length ? a : WIP.allCols().slice(0, 1);
};
const WIP_DEF_HIDE = { master: ['flow_txt'] };
WIP.hidden = function () {
  if (!WIP._h) WIP._h = {};
  if (!WIP._h[WIP.st]) {
    let v = null;
    try { v = JSON.parse(localStorage.getItem('wip-hide-' + WIP.st) || 'null'); } catch (e) { /* ignore */ }
    WIP._h[WIP.st] = new Set(v || WIP_DEF_HIDE[WIP.st] || []);
  }
  return WIP._h[WIP.st];
};
WIP.saveHidden = function () { try { localStorage.setItem('wip-hide-' + WIP.st, JSON.stringify([...WIP.hidden()])); } catch (e) { /* ignore */ } };
WIP.allCols = function () {
  const c = WIP_CFG[WIP.st];
  if (WIP.st === 'master') {
    const ox = (WIP.data.outs || []), grp = (pre) => ox.filter((p) => p.pre === pre).reduce((a, p) => a.concat([
      [p.code + '_send', p.name + ' Send', 'n'], [p.code + '_rcv', p.name + ' Rcv', 'n'], [p.code + '_bal', p.name + ' Bal', 'b']]), []);
    return [['buyer', 'Buyer', 't'], ['style', 'Style', 't'], ['po', 'PO', 't'], ['color', 'Color', 't'], ['flow_txt', 'Process Flow', 'f'],
      ['order_qty', 'Order Qty', 'n'], ['extra_pct', 'Extra %', 'p'], ['allowed', 'Qty + %', 'n'],
      ['plan', 'Plan Qty', 'n'], ['plan_bal', 'Plan Bal', 'b'],
      ['cut', 'Cut', 'n'], ['cut_bal', 'Cut Bal', 'b']].concat(grp(true)).concat([
      ['inp', 'Input', 'n'], ['inp_bal', 'Input Bal', 'b'], ['sewn', 'Sewing', 'n'], ['sew_bal', 'Sewing Bal', 'b']]).concat(grp(false)).concat([
      ['poly', 'Poly', 'n'], ['poly_bal', 'Poly Bal', 'b'], ['ship', 'Shipped', 'n'], ['ship_bal', 'Ship Bal', 'w'], ['ship_date', 'Ship Date', 'd']]);
  }
  const id = [['buyer', 'Buyer', 't'], ['style', 'Style', 't'], ['po', 'PO', 't'], ['color', 'Color', 't']];
  if (WIP.st === 'sew') return id.concat([['floor', 'Floor', 't'], ['line', 'Line', 't'], ['order_qty', 'Order Qty', 'n'],
    ['inp', 'Line Input', 'n'], ['sewn', 'Line Output', 'n'], ['w_sew', 'Sewing WIP', 'w'],
    ['last_inp', 'Last input', 'd'], ['last_sew', 'Last sewing', 'd'], ['ship_date', 'Ship Date', 'd']]);
  return id.concat([['order_qty', 'Order Qty', 'n'], ['cut', 'Cut', 'n'], ['inp', 'Input', 'n'], ['sewn', 'Sewn', 'n'],
    ['poly', 'Poly', 'n'], ['ship', 'Shipped', 'n'], [c.key, c.name, 'w'],
    [WIP.st === 'cut' ? 'last_cut' : 'last_fin', WIP.st === 'cut' ? 'Last cut' : 'Last finishing', 'd'], ['ship_date', 'Ship Date', 'd']]);
};

const wipNorm = (v) => String(v == null ? '' : v).toLowerCase().replace(/,/g, '').trim();
WIP.shown = function (r, k, t) {
  if (t === 'd') return r[k] ? dstr(r[k]) : '';
  if (t === 'n' || t === 'w' || t === 'b') return r[k] == null ? '—' : fmt(r[k]);
  if (t === 'p') return (r[k] || 0) + '%';
  return String(r[k] == null ? '' : r[k]);
};

WIP.list = function () {
  const c = WIP_CFG[WIP.st], cols = WIP.cols(), nz = $('#wip-nz').checked;
  const fs = cols.map(([k, , t]) => [k, t, wipNorm(WIP.f[k])]).filter((x) => x[2]);
  const a = WIP.src().filter((r) => (!nz || r[c.key] !== 0) &&
    fs.every(([k, t, q]) => WIP.fx[k] ? wipNorm(WIP.shown(r, k, t)) === q
      : wipNorm(WIP.shown(r, k, t)).indexOf(q) >= 0 || wipNorm(r[k]).indexOf(q) >= 0));
  const k = WIP.sort || c.key, d = WIP.sort ? WIP.dir : -1;
  a.sort((x, y) => { const p = x[k], s = y[k]; return (p > s ? 1 : p < s ? -1 : 0) * d; });
  return a;
};

WIP.head = function () {
  const c = WIP_CFG[WIP.st], cols = WIP.cols();
  WIP.colPanel();
  $('#wip-title').textContent = c.name;
  $('#wip-sub').textContent = c.help + ' · running orders · live from the ERP';
  $('#wip-panel').style.setProperty('--c', c.c);
  $('#wip-table thead').innerHTML =
    '<tr>' + cols.map(([k, l, t]) => '<th data-k="' + k + '" class="' + (t === 'n' || t === 'w' || t === 'b' || t === 'p' ? 'r' : '') + (t === 'w' ? ' hw' : '') + (t === 'b' ? ' hb' : '') + (WIP.st === 'master' && (WIP.data.outs || []).some((p) => k.indexOf(p.code + '_') === 0) ? ' ho' : '') +
      '" onclick="WIP.by(\'' + k + '\')">' + l + '<i class="so"></i></th>').join('') + '</tr>' +
    '<tr class="wip-frow">' + cols.map(([k]) => '<th><input type="search" class="wip-fi" data-k="' + k + '" placeholder="filter" autocomplete="off"' +
      ' oninput="WIP.f[this.dataset.k]=this.value;delete WIP.fx[this.dataset.k];WIP.body()" onkeydown="if(event.key===\'Escape\'){this.value=\'\';WIP.f[this.dataset.k]=\'\';delete WIP.fx[this.dataset.k];WIP.body();event.stopPropagation();}"></th>').join('') + '</tr>';
};
WIP.by = function (k) {
  if (WIP.sort === k) WIP.dir = -WIP.dir;
  else { WIP.sort = k; const v = (WIP.src()[0] || {})[k]; WIP.dir = typeof v === 'number' ? -1 : 1; }
  WIP.body();
};
WIP.clear = function () { WIP.f = {}; WIP.fx = {}; $$('.wip-fi').forEach((i) => { i.value = ''; }); WIP.body(); };

WIP.body = function () {
  const c = WIP_CFG[WIP.st], cols = WIP.cols(), rows = WIP.list();
  const tot = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const active = Object.values(WIP.f).some((v) => v && v.trim());
  // sort arrows
  $$('#wip-table thead th[data-k]').forEach((th) => {
    const on = th.dataset.k === (WIP.sort || c.key);
    th.classList.toggle('sorted', on);
    th.querySelector('.so').textContent = on ? ((WIP.sort ? WIP.dir : -1) > 0 ? ' ▲' : ' ▼') : '';
  });
  // dashboard on top follows the filters
  if (WIP.st === 'master') {
    const q2 = tot('allowed'), pc = (v) => q2 ? ' <small>' + Math.round(v * 100 / q2) + '%</small>' : '';
    $('#wip-kpis').innerHTML =
      '<div style="--c:#0f766e"><span>Orders' + (active ? ' · filtered' : '') + '</span><b>' + rows.length + '</b></div>' +
      '<div><span>Order Qty + %</span><b>' + fmt(q2) + '</b></div>' +
      '<div style="--c:#6366f1"><span>Planned</span><b>' + fmt(tot('plan')) + pc(tot('plan')) + '</b></div>' +
      '<div style="--c:#ef4444"><span>Cut</span><b>' + fmt(tot('cut')) + pc(tot('cut')) + '</b></div>' +
      '<div style="--c:#3b82f6"><span>Sewn</span><b>' + fmt(tot('sewn')) + pc(tot('sewn')) + '</b></div>' +
      '<div style="--c:#8b5cf6"><span>Poly</span><b>' + fmt(tot('poly')) + pc(tot('poly')) + '</b></div>' +
      '<div style="--c:#10b981"><span>Shipped</span><b>' + fmt(tot('ship')) + pc(tot('ship')) + '</b></div>';
  }
  const wipT = tot(c.key), neg = rows.filter((r) => r[c.key] < 0).length;
  const styles = new Set(rows.map((r) => r.id)).size;
  if (WIP.st !== 'master') $('#wip-kpis').innerHTML =
    '<div style="--c:' + c.c + '"><span>' + c.name + (active ? ' · filtered' : '') + '</span><b class="' + (wipT < 0 ? 'neg' : '') + '">' + fmt(wipT) + '</b></div>' +
    '<div><span>' + (WIP.st === 'sew' ? 'Styles · lines' : 'Styles') + '</span><b>' + styles + (WIP.st === 'sew' ? ' <small>· ' + new Set(rows.map((r) => r.line)).size + ' line(s)</small>' : '') + '</b></div>' +
    '<div><span>' + c.fl + '</span><b>' + fmt(tot(c.from)) + '</b></div>' +
    '<div><span>' + c.tl + '</span><b>' + fmt(tot(c.to)) + '</b></div>' +
    '<div class="' + (neg ? 'warn' : '') + '"><span>Negative rows (check entries)</span><b>' + neg + '</b></div>';
  $('#wip-count').textContent = rows.length + ' row(s)';
  $('#wip-clr').style.display = active ? '' : 'none';
  WIP.rowsNow = rows;
  $('#wip-table tbody').innerHTML = rows.length ? rows.map((r, ri) => '<tr data-i="' + ri + '">' + cols.map(([k, , t]) => {
    const v = WIP.shown(r, k, t);
    const dd = WIP.ddKind(k) && r[k] != null ? ' dd' : '';
    if (t === 'n') return '<td data-k="' + k + '" class="r m' + dd + (k === c.from || k === c.to ? ' hl' : '') + '">' + v + '</td>';
    if (t === 'w') return '<td data-k="' + k + '" class="r m hw' + dd + (r[k] < 0 ? ' neg' : '') + '">' + v + '</td>';
    if (t === 'b') return '<td data-k="' + k + '" class="r m bal' + dd + (r[k] == null ? ' na' : r[k] < 0 ? ' neg' : r[k] === 0 ? ' zero' : '') + '">' + v + '</td>';
    if (t === 'p') return '<td data-k="' + k + '" class="r m mut">' + v + '</td>';
    if (t === 'f') return '<td data-k="' + k + '" class="flow" title="' + esc(v) + '">' + (r.flow || []).map((x) =>
      '<i class="' + (['cutting', 'input', 'sewing', 'poly', 'ship'].indexOf(x) >= 0 ? 'c' : 'o') + '">' + esc((WIP.pn[x] || x).replace('Finishing / ', '')) + '</i>').join('') + '</td>';
    if (t === 'd') return '<td data-k="' + k + '" class="m mut">' + (v || '—') + '</td>';
    return '<td data-k="' + k + '" class="' + (k === 'style' || k === 'line' ? 'b' : '') + '" title="' + esc(v) + '">' + esc(v) + '</td>';
  }).join('') + '</tr>').join('') : '<tr><td class="wip-load" colspan="20">Nothing matches.</td></tr>';
  $('#wip-table tfoot').innerHTML = '<tr>' + cols.map(([k, , t], i) =>
    i === 0 ? '<td>Total</td>' : (t === 'n' || t === 'w' || t === 'b') ? '<td class="r m' + (t === 'w' ? ' hw' : '') + '">' + fmt(tot(k)) + '</td>' : '<td></td>').join('') + '</tr>';
};

/* double-click any cell → its value goes into that column's filter box */
document.addEventListener('dblclick', (e) => {
  const td = e.target.closest && e.target.closest('#wip-table tbody td[data-k]');
  if (!td) return;
  const k = td.dataset.k, v = td.textContent.trim();
  if (!v || v === '—') return;
  const inp = $('.wip-fi[data-k="' + k + '"]');
  if (!inp) return;
  inp.value = v; WIP.f[k] = v; WIP.fx[k] = true; WIP.body();
  inp.focus(); inp.select();
  e.preventDefault();
  window.getSelection && window.getSelection().removeAllRanges();
});

WIP.csv = function () {
  const cols = WIP.cols(), rows = WIP.list();
  const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const out = [cols.map((x) => cell(x[1])).join(',')].concat(rows.map((r) => cols.map(([k]) => cell(r[k])).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv' }));
  a.download = WIP_CFG[WIP.st].name.replace(/ /g, '_') + '_' + PP.today + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
};

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#wip-overlay').classList.contains('open')) WIP.close(); });

/* ---------- drag the line column wider / narrower (like an Excel column) ---------- */
(function () {
  const KEY = 'pp-line-w', DEF = 176;
  const set = (w) => { document.documentElement.style.setProperty('--sidebar-w', w + 'px'); document.body.classList.toggle('pp-wide-lines', w >= 230); };
  try { const w = parseInt(localStorage.getItem(KEY), 10); if (w) set(w); } catch (e) { /* ignore */ }
  window.addEventListener('DOMContentLoaded', () => {
    const h = $('#lines-resizer'); if (!h) return;
    let x0 = 0, w0 = 0;
    const move = (e) => { set(Math.max(80, Math.min(460, w0 + e.clientX - x0))); };
    const up = () => {
      document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
      document.body.classList.remove('pp-resizing');
      try { localStorage.setItem(KEY, parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w'), 10)); } catch (e) { /* ignore */ }
    };
    h.addEventListener('mousedown', (e) => {
      e.preventDefault(); x0 = e.clientX; w0 = $('#lines-sidebar').offsetWidth;
      document.body.classList.add('pp-resizing');
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    });
    h.addEventListener('dblclick', () => { set(DEF); try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } });
  });
})();


/* ---------- column chooser (right side panel, like the left menu) ---------- */
WIP.colPanel = function () {
  const h = WIP.hidden(), all = WIP.allCols();
  $('#wip-cols-list').innerHTML = all.map(([k, l]) =>
    '<label class="' + (h.has(k) ? '' : 'on') + '"><input type="checkbox" data-col="' + k + '"' + (h.has(k) ? '' : ' checked') + '> ' + esc(l) + '</label>').join('');
  $('#wip-cols-n').textContent = (all.length - [...h].filter((k) => all.some((c) => c[0] === k)).length) + '/' + all.length;
};
WIP.toggleCols = function (force) {
  const p = $('#wip-colside'), open = typeof force === 'boolean' ? force : !p.classList.contains('open');
  p.classList.toggle('open', open);
  try { localStorage.setItem('wip-cols-open', open ? '1' : '0'); } catch (e) { /* ignore */ }
};
WIP.colSet = function (mode) {
  const h = WIP.hidden();
  h.clear();
  if (mode === 'default') (WIP_DEF_HIDE[WIP.st] || []).forEach((k) => h.add(k));
  if (mode === 'none') WIP.allCols().slice(2).forEach((c) => h.add(c[0]));
  WIP.saveHidden(); WIP.head(); WIP.body();
};
document.addEventListener('change', (e) => {
  const cb = e.target.closest && e.target.closest('#wip-cols-list input[data-col]');
  if (!cb) return;
  const h = WIP.hidden();
  if (cb.checked) h.delete(cb.dataset.col); else h.add(cb.dataset.col);
  WIP.saveHidden(); WIP.head(); WIP.body();
});

/* ---------- click a number → date-wise detail (double-click still filters) ---------- */
WIP.ddKind = function (k) {
  if (/^(cut|cut_bal|w_cut)$/.test(k)) return { kind: 'cut' };
  if (/^(inp|inp_bal)$/.test(k)) return { kind: 'inp' };
  if (/^(sewn|sew_bal|w_sew)$/.test(k)) return { kind: 'sew' };
  if (/^(poly|poly_bal|w_fin|ship|ship_bal|w_ship)$/.test(k)) return { kind: 'fin' };
  if (/^(plan|plan_bal)$/.test(k)) return { kind: 'plan' };
  const m = /^(.+)_(send|rcv|bal|at|rej)$/.exec(k);
  if (m && (WIP.data.outs || []).some((p) => p.code === m[1])) return { kind: 'out', process: m[1] };
  return null;
};
let wipClickT = null;
document.addEventListener('click', (e) => {
  const td = e.target.closest && e.target.closest('#wip-table tbody td.dd');
  if (!td) return;
  clearTimeout(wipClickT);
  wipClickT = setTimeout(() => {
    const r = WIP.rowsNow[+td.parentNode.dataset.i];
    const d = WIP.ddKind(td.dataset.k);
    if (r && d) WIP.drill(r, d, td.dataset.k);
  }, 260);
});
document.addEventListener('dblclick', (e) => { if (e.target.closest && e.target.closest('#wip-table tbody td')) clearTimeout(wipClickT); }, true);

WIP.ddQ = null;
WIP.drill = async function (r, d, key) {
  const q = new URLSearchParams({ order: r.id, kind: d.kind });
  if (d.process) q.set('process', d.process);
  if (WIP.st === 'sew' && r.line && (d.kind === 'sew' || d.kind === 'inp')) q.set('line', r.line);
  WIP.ddQ = q;
  $('#wip-dd').classList.add('open');
  $('#dd-body').innerHTML = '<div class="wip-load">Loading…</div>';
  let j;
  try { j = await PP.api('GET', '/planning/api/wip/detail?' + q.toString()); } catch (e) { WIP.ddClose(); return; }
  $('#dd-title').textContent = j.title + ' — date-wise';
  $('#dd-sub').textContent = j.order.buyer + ' · ' + j.order.style + (j.order.po ? ' · PO ' + j.order.po : '') + (j.order.color ? ' · ' + j.order.color : '') + ' · Order ' + fmt(j.order.order_qty);
  const n1 = (v) => v == null || v === '' ? '' : (Math.round(v * 10) / 10).toLocaleString('en-US');
  const cell = (r2, k, t) => t === 'd' ? (r2[k] ? dstr(r2[k]) : '—') : t === 'n' ? (r2[k] ? fmt(r2[k]) : (r2[k] === 0 ? '0' : '')) : t === 'n1' ? n1(r2[k]) : esc(r2[k] == null ? '' : r2[k]);
  const qtyLabel = (j.cols.find((c) => c[0] === 'qty') || [0, 'Qty'])[1];
  let h = '<div class="dd-kpis">' +
    '<div><span>Total ' + esc(qtyLabel) + '</span><b>' + fmt(j.total.qty || 0) + '</b></div>' +
    (j.total.send != null ? '<div><span>Total Send</span><b>' + fmt(j.total.send) + '</b></div>' : '') +
    (j.total.ship != null ? '<div><span>Total Shipment</span><b>' + fmt(j.total.ship) + '</b></div>' : '') +
    '<div><span>Entries</span><b>' + j.rows.length + '</b></div>' +
    (j.days ? '<div><span>Days</span><b>' + j.days + '</b></div><div><span>From → To</span><b class="sm">' + dstr(j.first) + ' → ' + dstr(j.last) + '</b></div>' : '') +
    '</div>';
  if (j.by_line && j.by_line.length) h += '<div class="dd-lines"><span>By line:</span>' + j.by_line.map(([l, v]) => '<i>' + esc(l) + ' <b>' + fmt(v) + '</b></i>').join('') + '</div>';
  h += '<div class="dd-tbl"><table><thead><tr>' + j.cols.map(([k, l, t]) => '<th class="' + (t[0] === 'n' ? 'r' : '') + '">' + esc(l) + '</th>').join('') + '</tr></thead><tbody>' +
    (j.rows.length ? j.rows.map((r2) => '<tr>' + j.cols.map(([k, , t]) => '<td class="' + (t[0] === 'n' ? 'r m' : '') + (k === 'qty' ? ' q' : '') + (k === 'cum' ? ' cum' : '') + '">' + cell(r2, k, t) + '</td>').join('') + '</tr>').join('')
      : '<tr><td colspan="' + j.cols.length + '" class="wip-load">No entry yet.</td></tr>') +
    '</tbody><tfoot><tr>' + j.cols.map(([k, , t], i) => '<td class="' + (t[0] === 'n' ? 'r m' : '') + '">' + (i === 0 ? 'Total' : (j.total[k] != null ? fmt(j.total[k]) : '')) + '</td>').join('') + '</tr></tfoot></table></div>';
  $('#dd-body').innerHTML = h;
};
WIP.ddClose = function () { $('#wip-dd').classList.remove('open'); };
WIP.ddXl = function () { if (WIP.ddQ) { const q = new URLSearchParams(WIP.ddQ); q.set('fmt', 'xlsx'); window.location.href = '/planning/api/wip/detail?' + q.toString(); } };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#wip-dd') && $('#wip-dd').classList.contains('open')) { WIP.ddClose(); e.stopImmediatePropagation(); }
}, true);
window.addEventListener('DOMContentLoaded', () => {
  let o = false; try { o = localStorage.getItem('wip-cols-open') === '1'; } catch (e) { /* ignore */ }
  if (o && $('#wip-colside')) $('#wip-colside').classList.add('open');
});
