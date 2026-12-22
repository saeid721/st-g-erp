/* =====================================================================
   PLANNING · Pending PO drawer
   All running orders from the ERP Order Sheet. Sort, filter per column,
   search, tick and "Add To Queue" (they appear as pending cards).
   ===================================================================== */
'use strict';

const PO = { rows: [], sel: new Set(), sortCol: 'ship_date', sortDir: 1, colF: {} };

PO.COLS = [
  { k: 'check', l: '', w: 34, noSort: true, noF: true },
  { k: 'buyer', l: 'Buyer', w: 150 },
  { k: 'style', l: 'Style', w: 150 },
  { k: 'color', l: 'Color', w: 90, colorOnly: true },
  { k: 'item', l: 'GMT Item', w: 120 },
  { k: 'season', l: 'Season', w: 70 },
  { k: 'po', l: 'PO No', w: 90 },
  { k: 'view', l: 'Details', w: 60, noSort: true, noF: true },
  { k: 'material', l: 'Material', w: 70 },
  { k: 'order_qty', l: 'Order Qty', w: 80, n: true },
  { k: 'allowed', l: 'Qty + %', w: 80, n: true },
  { k: 'planned', l: 'Planned', w: 75, n: true },
  { k: 'to_plan', l: 'Balance Plan', w: 85, n: true },
  { k: 'smv', l: 'SMV', w: 55, n: true, dec: 2 },
  { k: 'pcd', l: 'PCD (1st cut)', w: 90 },
  { k: 'ship_date', l: 'Ship Date', w: 90 },
  { k: 'merchandiser', l: 'Merchandiser', w: 110 },
  { k: 'cm', l: 'CM $', w: 60, n: true, dec: 3 },
  { k: 'fob', l: 'FOB $', w: 60, n: true, dec: 2 },
  { k: 'sewn', l: 'Sewn', w: 70, n: true },
  { k: 'extra_pct', l: 'Extra Cut%', w: 70, n: true, dec: 1 },
  { k: 'state', l: 'Queue', w: 80, noSort: true },
];

PO.open = function () {
  if (!$('#po-from').value) { $('#po-from').value = addDays(PP.today, -365); $('#po-to').value = addDays(PP.today, 365); }
  $('#po-drawer-overlay').classList.add('open');
  PO.load();
};
PO.close = function () { $('#po-drawer-overlay').classList.remove('open'); };
PO.closeOnBg = function (e) { if (e.target.id === 'po-drawer-overlay') PO.close(); };

PO.load = async function () {
  const type = ($('input[name=po-date-type]:checked') || {}).value || 'del';
  const p = new URLSearchParams({ from: $('#po-from').value, to: $('#po-to').value, type, active: $('#po-active').checked ? '1' : '0', all: ($('#po-all') && $('#po-all').checked) ? '1' : '0' });
  try {
    const j = await PP.api('GET', '/planning/api/po?' + p.toString());
    PO.rows = j.rows;
    PO.sel.forEach((id) => { if (!PO.rows.some((r) => r.id === id)) PO.sel.delete(id); });
    PO.render();
  } catch (e) { /* toast shown */ }
};

PO.cols = function () { const cw = $('#po-colorwise').checked; return PO.COLS.filter((c) => !c.colorOnly || cw); };

PO.filtered = function () {
  const q = ($('#po-search').value || '').toLowerCase().trim();
  let rows = PO.rows.filter((r) => {
    if (q && !Object.values(r).some((v) => String(v == null ? '' : v).toLowerCase().indexOf(q) >= 0)) return false;
    return Object.keys(PO.colF).every((k) => !PO.colF[k] || String(r[k] == null ? '' : r[k]).toLowerCase().indexOf(PO.colF[k]) >= 0);
  });
  const c = PO.COLS.find((x) => x.k === PO.sortCol);
  rows.sort((a, b) => {
    const av = a[PO.sortCol], bv = b[PO.sortCol];
    if (c && c.n) return (num(av) - num(bv)) * PO.sortDir;
    return String(av || '').localeCompare(String(bv || '')) * PO.sortDir;
  });
  return rows;
};

PO.render = function () {
  const cols = PO.cols();
  $('#po-thead').innerHTML =
    '<tr>' + cols.map((c) => '<th style="min-width:' + c.w + 'px" class="' + (PO.sortCol === c.k ? (PO.sortDir === 1 ? 'sort-asc' : 'sort-desc') : '') + (c.n ? ' r' : '') + '"' +
      (c.noSort ? '' : ' onclick="PO.sortBy(\'' + c.k + '\')"') + '>' +
      (c.k === 'check' ? '<input type="checkbox" id="po-check-all" onclick="event.stopPropagation()" onchange="PO.toggleAll(this.checked)">' : c.l) + '</th>').join('') + '</tr>' +
    '<tr class="po-frow">' + cols.map((c) => '<td>' + (c.noF ? '' : '<input class="col-filter" data-k="' + c.k + '" value="' + esc(PO.colF[c.k] || '') + '" oninput="PO.setF(this)">') + '</td>').join('') + '</tr>';
  PO.renderBody();
};

PO.renderBody = function () {
  const cols = PO.cols(), rows = PO.filtered();
  $('#po-tbody').innerHTML = rows.length ? rows.map((r) => {
    const late = r.ship_date && r.ship_date < PP.today;
    return '<tr class="' + (PO.sel.has(r.id) ? 'po-selected' : '') + (r.inactive ? ' po-inactive' : '') + '" onclick="PO.toggle(' + r.id + ')">' + cols.map((c) => {
      const v = r[c.k];
      switch (c.k) {
        case 'check': return '<td onclick="event.stopPropagation()"><input type="checkbox" ' + (PO.sel.has(r.id) ? 'checked' : '') + ' onchange="PO.toggle(' + r.id + ',this.checked)"></td>';
        case 'buyer': return '<td><span class="po-buyer" style="background:' + r.tint + '">' + esc(r.buyer.split(' ')[0]) + '</span> <span class="po-sub">' + esc(r.buyer) + '</span></td>';
        case 'style': return '<td class="os-mono b">' + esc(v) + '</td>';
        case 'season': return '<td>' + (v ? '<span class="po-season">' + esc(v) + '</span>' : '') + '</td>';
        case 'po': return '<td class="os-mono b acc">' + esc(v || '—') + '</td>';
        case 'view': return '<td class="c"><button class="po-eye-btn" onclick="event.stopPropagation();DET.cardCtx(\'ordersheet\',' + r.id + ')" title="Order details">👁</button>' +
          '<button class="po-eye-btn" onclick="event.stopPropagation();DET.cardCtx(\'material\',' + r.id + ')" title="Material status">📦</button></td>';
        case 'material': return '<td><span style="font-weight:600;font-size:10px;color:' + (v === 'Ready' ? '#059669' : v === 'Pending' ? '#d97706' : '#98a2b3') + '">' + esc(v) + '</span></td>';
        case 'ship_date': return '<td class="os-mono b" style="color:' + (late ? '#dc2626' : 'inherit') + '">' + esc(v || '—') + '</td>';
        case 'pcd': return '<td class="os-mono" style="color:#d97706">' + esc(v || '—') + '</td>';
        case 'to_plan': return '<td class="os-mono r b" style="color:' + (v > 0 ? '#4f46e5' : '#059669') + '">' + fmt(v) + '</td>';
        case 'state': return '<td>' + (r.inactive ? '<span class="po-tag grey">Inactive</span>' : r.to_plan <= 0 ? '<span class="po-tag" style="background:#dcfce7;color:#166534">Planned</span>' : r.in_queue ? '<span class="po-tag blue">On board</span>' : '') + '</td>';
        default:
          if (c.n) return '<td class="os-mono r">' + (v == null || v === '' ? '—' : c.dec ? num(v).toFixed(c.dec) : fmt(v)) + '</td>';
          return '<td>' + esc(v == null ? '' : v) + '</td>';
      }
    }).join('') + '</tr>';
  }).join('') : '<tr><td colspan="' + cols.length + '" class="po-none">No order matches. Change the dates, untick "Active" or clear the filters.</td></tr>';
  $('#po-total-count').textContent = rows.length;
  $('#po-sel-count').textContent = PO.sel.size;
  $('#add-to-queue-btn').disabled = PO.sel.size === 0;
};

PO.sortBy = function (k) { if (PO.sortCol === k) PO.sortDir *= -1; else { PO.sortCol = k; PO.sortDir = 1; } PO.render(); };
PO.setF = function (el) { PO.colF[el.dataset.k] = el.value.toLowerCase().trim(); PO.renderBody(); };
PO.toggle = function (id, on) {
  if (on === undefined) on = !PO.sel.has(id);
  if (on) PO.sel.add(id); else PO.sel.delete(id);
  PO.renderBody();
};
PO.toggleAll = function (on) { PO.filtered().forEach((r) => { if (on) PO.sel.add(r.id); else PO.sel.delete(r.id); }); PO.renderBody(); };
PO.clearSel = function () { PO.sel.clear(); const a = $('#po-check-all'); if (a) a.checked = false; PO.renderBody(); };

PO.addToQueue = async function () {
  if (!PO.sel.size) return;
  const ids = Array.from(PO.sel);
  const full = PO.rows.filter((r) => PO.sel.has(r.id) && r.to_plan <= 0).length;
  try {
    const j = await PP.api('POST', '/planning/api/queue', { order_ids: ids });
    PO.sel.clear();
    PO.close();
    PP.toast(j.message + (full ? ' ' + full + ' of them are already fully planned, so no card is shown for them.' : ''), full ? 'warn' : 'ok');
    await PP.load();
    const area = $('#pending-scroll');
    area.classList.add('flash'); setTimeout(() => area.classList.remove('flash'), 1300);
  } catch (e) { /* toast shown */ }
};

PO.inactive = async function (on) {
  if (!PO.sel.size) { PP.toast('Tick the POs first.', 'warn'); return; }
  const ok = await PP.confirm((on ? 'Hide ' : 'Show again ') + PO.sel.size + ' PO(s) ' + (on ? 'from' : 'in') + ' this list? The orders themselves are not changed.',
    { title: on ? 'Mark inactive' : 'Mark active', yes: on ? 'Inactive' : 'Active' });
  if (!ok) return;
  try {
    const j = await PP.api('POST', '/planning/api/po/inactive', { order_ids: Array.from(PO.sel), inactive: on });
    PO.sel.clear(); PP.toast(j.message); PO.load();
  } catch (e) { /* toast shown */ }
};
