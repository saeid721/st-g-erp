/* =====================================================================
   PLANNING · plan detail + right-click menus + sub-panels
   Click a bar → detail pop-up (overview / stages / history / notes).
   Right-click a bar or a card → Order Sheet, Material, WIP, TNA, Costing,
   Edit Plan, Plan Target, Return to Pending, Remove.
   Stage figures are the real ERP totals; Material, TNA and Costing are
   stored per order in the planning tables.
   ===================================================================== */
'use strict';

const DET = { d: null, tab: 'overview', edit: false, ctxSid: null, cardOid: null, sub: null, subD: null };
const STAGE_COLORS = { Cut: '#10b981', Input: '#f59e0b', Sew: '#3b82f6', Poly: '#8b5cf6', Ship: '#ef4444' };
const HIST = { start: ['▶', '#3b82f6'], qc: ['✓', '#10b981'], update: ['↻', '#8b5cf6'], warning: ['⚠', '#f59e0b'] };

/* ================================================================ detail pop-up */
DET.open = async function (sid) {
  try {
    DET.d = await PP.api('GET', '/planning/api/schedules/' + sid + '/detail');
    DET.tab = 'overview'; DET.edit = false;
    DET.renderHead(); DET.renderBody();
    $('#save-btn').style.display = 'none';
    $('#edit-toggle-btn').textContent = '✏ Edit';
    $('#modal-overlay').classList.add('open');
  } catch (e) { /* toast shown */ }
};

DET.renderHead = function () {
  const s = DET.d.sched, o = DET.d.order;
  $('#m-id').textContent = o.buyer + (o.po_no ? ' · PO ' + o.po_no : '');
  $('#m-style').textContent = o.style_no;
  $('#m-sub').textContent = 'Line ' + s.line + ' · ' + o.item + (o.color ? ' · ' + o.color : '') + (s.status === 'settled' ? ' · settled' : '');
  $('#m-stats').innerHTML = [['Plan Qty', fmt(s.qty)], ['Sewn here', s.pct + '%'], ['Per Day', fmt(s.per_day)],
    ['Start', dstr(s.start_date)], ['End', dstr(s.end_date)], ['Ship Date', o.ship_date ? dstr(o.ship_date) : '—']]
    .map((x) => '<div class="modal-stat"><div class="modal-stat-val">' + x[1] + '</div><div class="modal-stat-lbl">' + x[0] + '</div></div>').join('');
  $('#m-tabs').innerHTML = ['overview', 'stages', 'history', 'notes'].map((t) =>
    '<button class="modal-tab ' + (t === DET.tab ? 'active' : '') + '" onclick="DET.switchTab(\'' + t + '\')">' + t + '</button>').join('');
};

DET.switchTab = function (t) { DET.tab = t; DET.renderHead(); DET.renderBody(); };

DET.field = function (label, key, val, kind, opts) {
  if (DET.edit && kind) {
    if (kind === 'select') return '<div class="field-box"><div class="field-label">' + label + '</div><select class="field-select" data-key="' + key + '">' +
      opts.map((o) => '<option value="' + o.v + '"' + (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('') + '</select></div>';
    return '<div class="field-box"><div class="field-label">' + label + '</div><input class="field-input" type="' + kind + '" data-key="' + key + '" value="' + esc(val) + '"></div>';
  }
  const show = kind === 'date' ? dlong(val) : kind === 'select' ? ((opts || []).find((o) => String(o.v) === String(val)) || {}).t : val;
  return '<div class="field-box"><div class="field-label">' + label + '</div><div class="field-val">' + esc(show == null || show === '' ? '—' : show) + '</div></div>';
};

DET.renderBody = function () {
  const D = DET.d, s = D.sched, o = D.order, ln = D.line || {};
  const body = $('#modal-body');
  if (DET.tab === 'overview') {
    const C = 2 * Math.PI * 30;
    body.innerHTML =
      '<div class="progress-ring-wrap"><div class="ring-container"><svg width="72" height="72" style="transform:rotate(-90deg)">' +
        '<circle cx="36" cy="36" r="30" fill="none" stroke="#f0f0f0" stroke-width="6"/>' +
        '<circle cx="36" cy="36" r="30" fill="none" stroke="#4f46e5" stroke-width="6" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - s.pct / 100)) + '" stroke-linecap="round"/></svg>' +
        '<div class="ring-label">' + s.pct + '%</div></div>' +
        '<div class="ring-info"><div class="ring-title">Sewn on line ' + esc(s.line) + ' since the plan start</div>' +
          '<div class="ring-bar"><div class="ring-fill" style="width:' + s.pct + '%"></div></div>' +
          '<div class="ring-sub">' + fmt(s.qty) + ' planned · ' + fmt(s.achieved) + ' sewn · ' + fmt(Math.max(0, s.qty - s.achieved)) + ' remaining</div></div>' +
        (ln.eff ? '<div class="ring-eff"><b style="color:' + (ln.eff >= 60 ? '#10b981' : '#d97706') + '">' + ln.eff + '%</b><span>Line efficiency (14 d)</span></div>' : '') +
      '</div>' +
      '<div class="field-grid">' +
        DET.field('Sewing Line', 'line_id', s.line_id, 'select', D.lines.map((l) => ({ v: l.id, t: l.code }))) +
        DET.field('Start Date', 'start', s.start_date, 'date') +
        (DET.edit ? DET.field('Plan Quantity', 'qty', s.qty, 'number') : DET.field('Plan Quantity', '', fmt(s.qty), '')) +
        DET.field('End Date (calculated)', '', dlong(s.end_date) + (s.late ? '  ⚠ after ship date' : ''), '') +
        DET.field('Buyer', '', o.buyer, '') +
        DET.field('Order Qty + ' + num(o.extra_pct) + '%', '', fmt(o.allowed), '') +
        DET.field('SMV · Efficiency', '', num(s.smv).toFixed(2) + ' · ' + s.eff + '%', '') +
        DET.field('Man Power · Hours', '', s.mp + ' · ' + s.wh + ' h', '') +
        DET.field('CM / FOB', '', '$' + num(o.cm_per_pcs).toFixed(3) + ' / ' + (o.fob ? '$' + num(o.fob).toFixed(2) : '—'), '') +
      '</div>' +
      (DET.edit ? '<div class="det-note">Saving recalculates the end date with the production calendar. For SMV, efficiency or man power use <b>Edit Plan</b>.</div>' : '');
  } else if (DET.tab === 'stages') {
    body.innerHTML = '<div class="modal-section-title">Order pipeline (all lines, live ERP)</div>' +
      '<div class="pipe-box">' + D.stages.map((st) =>
        '<div class="pipe-row"><div class="pipe-top"><span>' + st.name + '</span><span class="mut">' + fmt(st.done) + ' / ' + fmt(st.qty) +
          ' <b style="color:' + STAGE_COLORS[st.name] + '">' + st.pct + '%</b></span></div>' +
        '<div class="pipe-bar"><div style="width:' + st.pct + '%;background:' + STAGE_COLORS[st.name] + '"></div></div></div>').join('') + '</div>' +
      '<div class="stages-grid">' + D.stages.map((st) =>
        '<div class="stage-card"><div class="stage-name">' + st.name + '</div><div class="stage-pct" style="color:' + STAGE_COLORS[st.name] + '">' + st.pct + '%</div>' +
        '<div class="stage-qty">' + fmt(st.done) + '</div><div class="stage-bar"><div class="stage-fill" style="width:' + st.pct + '%;background:' + STAGE_COLORS[st.name] + '"></div></div></div>').join('') + '</div>';
  } else if (DET.tab === 'history') {
    const ev = D.events;
    body.innerHTML = '<div class="modal-section-title">Activity log</div>' + (ev.length ? ev.map((h, i) => {
      const k = HIST[h.kind] || HIST.update;
      return '<div class="history-item">' + (i < ev.length - 1 ? '<div class="history-line"></div>' : '') +
        '<div class="history-icon" style="background:' + k[1] + '18;color:' + k[1] + '">' + k[0] + '</div>' +
        '<div><div class="history-event">' + esc(h.event) + '</div><div class="history-meta">' + esc(h.at) + ' · ' + esc(h.user_name || '—') + '</div></div></div>';
    }).join('') : '<div class="mut">No activity yet.</div>') +
      (PP.canEdit ? '<div class="log-box"><textarea id="log-input" placeholder="Add a note or log an update…"></textarea>' +
        '<button class="btn btn-primary" onclick="DET.log()">Log Update</button></div>' : '');
  } else {
    body.innerHTML = '<div class="notes-box"><div class="notes-title">📋 Plan note</div>' +
      (DET.edit ? '<textarea class="notes-input" id="notes-input">' + esc(s.notes || '') + '</textarea>'
        : '<div class="notes-text">' + esc(s.notes || 'No notes added.') + '</div>') + '</div>' +
      '<div class="modal-section-title">Summary</div><div class="summary-table">' + [
        ['Buyer', o.buyer], ['Style', o.style_no], ['PO', o.po_no || '—'], ['Color', o.color || '—'], ['Item', o.item],
        ['Merchandiser', o.merchandiser || '—'], ['Line', s.line], ['Plan', dlong(s.start_date) + ' → ' + dlong(s.end_date)],
        ['Plan qty', fmt(s.qty)], ['Ship date', o.ship_date ? dlong(o.ship_date) : '—'],
      ].map((r) => '<div class="summary-row"><span class="summary-key">' + r[0] + '</span><span class="summary-val">' + esc(r[1]) + '</span></div>').join('') + '</div>';
  }
};

DET.toggleEdit = function () {
  DET.edit = !DET.edit;
  $('#edit-toggle-btn').textContent = DET.edit ? '↩ Cancel' : '✏ Edit';
  $('#save-btn').style.display = DET.edit ? '' : 'none';
  if (DET.edit && DET.tab !== 'overview' && DET.tab !== 'notes') DET.tab = 'overview';
  DET.renderHead(); DET.renderBody();
};

DET.save = async function () {
  const body = { mode: 'process' };
  $$('#modal-body [data-key]').forEach((el) => {
    const k = el.dataset.key;
    if (k === 'line_id') body.line_id = num(el.value);
    if (k === 'start') body.start = el.value;
    if (k === 'qty') body.qty = num(el.value);
  });
  const n = $('#notes-input'); if (n) body.notes = n.value;
  try {
    const j = await PP.api('PATCH', '/planning/api/schedules/' + DET.d.sched.id, body);
    const sid = DET.d.sched.id;
    await PP.done(j);
    await DET.open(sid);
  } catch (e) { /* toast shown */ }
};

DET.log = async function () {
  const t = ($('#log-input').value || '').trim();
  if (!t) return;
  try {
    await PP.api('POST', '/planning/api/schedules/' + DET.d.sched.id + '/log', { text: t });
    const sid = DET.d.sched.id; await DET.open(sid); DET.switchTab('history');
  } catch (e) { /* toast shown */ }
};

DET.removePlan = async function () {
  const s = DET.d.sched;
  const ok = await PP.confirm('Remove ' + DET.d.order.style_no + ' from line ' + s.line + '? The order is not deleted — it stays in the Order Sheet.', { title: 'Remove plan', yes: 'Remove', danger: true });
  if (!ok) return;
  try { const j = await PP.api('DELETE', '/planning/api/schedules/' + s.id + '?mode=remove'); DET.close(); PP.done(j); } catch (e) { /* shown */ }
};

DET.close = function () { $('#modal-overlay').classList.remove('open'); DET.d = null; DET.edit = false; };
DET.closeOnBg = function (e) { if (e.target.id === 'modal-overlay') DET.close(); };

/* ================================================================ right-click menus */
DET.place = function (menu, e) {
  menu.style.display = 'block';
  const mw = menu.offsetWidth || 220, mh = menu.offsetHeight || 300;
  let x = e.clientX, y = e.clientY;
  if (x + mw > window.innerWidth) x = window.innerWidth - mw - 8;
  if (y + mh > window.innerHeight) y = window.innerHeight - mh - 8;
  menu.style.left = x + 'px'; menu.style.top = Math.max(8, y) + 'px';
};
DET.showMenu = function (e, sid) {
  DET.hideMenus(); GANTT.hideTip();
  DET.ctxSid = sid;
  const s = PP.data.schedules.find((x) => x.id === sid);
  $('#ctx-header-label').textContent = s ? s.style + ' · ' + s.line : 'Plan';
  $('#ctx-menu').classList.add('open');
  DET.place($('#ctx-menu'), e);
};
DET.showCardMenu = function (e, key) {
  e.preventDefault(); e.stopPropagation();
  DET.hideMenus();
  const p = typeof key === 'string' ? PEND.get(key) : null;
  DET.cardKey = p ? key : null;
  DET.cardOid = p ? p.id : key;
  const sp = $('#cm-split'), um = $('#cm-unmerge');
  if (sp) sp.style.display = p && p.kind !== 'merge' ? '' : 'none';
  if (um) um.style.display = p && p.kind === 'merge' ? '' : 'none';
  DET.place($('#card-ctx-menu'), e);
};
DET.hideMenus = function () {
  $('#ctx-menu').classList.remove('open'); $('#ctx-menu').style.display = '';
  $('#card-ctx-menu').style.display = 'none';
  const lm = $('#line-ctx-menu'); if (lm) lm.style.display = 'none';
};
/* 14-Dec-2026: right-click a sewing line → Plan adjust (match actual, needs the lock open) / Freeze line plan */
DET.showLineMenu = function (e, lid) {
  e.preventDefault(); e.stopPropagation();
  DET.hideMenus(); GANTT.hideTip();
  if (!PP.canEdit) return;
  DET.ctxLine = lid;
  const l = PP.lines[lid];
  $('#line-ctx-label').textContent = 'Line ' + (l ? l.code : '');
  DET.place($('#line-ctx-menu'), e);
};
DET.lineCtx = async function (action) {
  DET.hideMenus();
  const lid = DET.ctxLine; if (!lid) return;
  const code = (PP.lines[lid] || {}).code || '';
  if (action === 'adjust') {
    if (!PP.adjOk()) return;
    const ok = await PP.confirm('Line ' + code + ': every running plan takes what the line really sewed; the balance moves forward and the plans after it move along. The frozen plan (baseline) is kept for Plan vs Actual. Undo puts it back.',
      { title: 'Plan adjust · line ' + code, yes: 'Adjust to actual' });
    if (!ok) return;
    try { PP.done(await PP.api('POST', '/planning/api/line/' + lid + '/adjust')); } catch (e) { /* shown */ }
    return;
  }
  if (action === 'freeze') {
    const ok = await PP.confirm('Freeze every open plan of line ' + code + ' as it stands now? This becomes the baseline that Plan vs Actual is measured against.',
      { title: 'Freeze line plan · ' + code, yes: 'Freeze' });
    if (!ok) return;
    try { PP.done(await PP.api('POST', '/planning/api/line/' + lid + '/freeze')); } catch (e) { /* shown */ }
  }
};
document.addEventListener('click', DET.hideMenus);

DET.ctx = async function (action) {
  DET.hideMenus();
  const sid = DET.ctxSid; if (!sid) return;
  const s = PP.data.schedules.find((x) => x.id === sid);
  if (action === 'details') return DET.open(sid);
  if (action === 'editplan') return PR.edit(sid);     // same pop-up as placing a plan
  if (action === 'plantarget') return LP.open(sid);
  if (action === 'adjust') { if (!PP.adjOk()) return; return ADJ.open(sid); }
  if (action === 'freeze') {
    const ok = await PP.confirm('Freeze ' + s.style + ' on line ' + s.line + ' as it stands now (' + fmt(s.qty) + ' pcs, ' + dstr(s.start_date) + ' → ' + dstr(s.end_date) + ')? Plan vs Actual is measured against it.',
      { title: 'Freeze plan (baseline)', yes: 'Freeze' });
    if (!ok) return;
    try { PP.done(await PP.api('POST', '/planning/api/schedules/' + sid + '/freeze')); } catch (e) { /* shown */ }
    return;
  }
  if (action === 'report') return RPT.style(s.order_id);
  if (action === 'split') {
    return SPLIT.open({ title: 'Split plan → Pending Orders', sub: s.style + ' · line ' + s.line + ' · ' + dstr(s.start_date) + ' → ' + dstr(s.end_date),
      total: s.qty, note: 'The new piece is taken off this bar and goes back to Pending Orders as its own card — plan it on any line.',
      go: async (q) => { PP.done(await PP.api('POST', '/planning/api/schedules/' + sid + '/split', { qty: q })); } });
  }
  if (action === 'return' || action === 'remove') {
    const ok = await PP.confirm(action === 'return'
      ? 'Take ' + s.style + ' off line ' + s.line + ' and put it back in Pending Orders?'
      : 'Remove ' + s.style + ' from the plan (and from the queue if no other plan of it is left)?',
      { title: action === 'return' ? 'Return to pending' : 'Remove from plan', yes: action === 'return' ? 'Return' : 'Remove', danger: action === 'remove' });
    if (!ok) return;
    try { PP.done(await PP.api('DELETE', '/planning/api/schedules/' + sid + '?mode=' + action)); } catch (e) { /* shown */ }
    return;
  }
  try {
    const d = await PP.api('GET', '/planning/api/schedules/' + sid + '/detail');
    DET.openSub(action, d);
  } catch (e) { /* shown */ }
};

/* plan vs actual: what is sewn stays fixed; the balance moves forward (shift) or the coming targets go up (raise) */
DET.follow = async function (sid, mode) {
  if (!PP.adjOk()) return;
  const url = '/planning/api/schedules/' + sid + '/follow';
  let pv;
  try { pv = await PP.api('POST', url, { mode: mode, dry: true }); } catch (e) { return; }
  if (pv.nochange) { PP.toast(pv.message, 'ok'); return; }
  const ok = await PP.confirm(pv.preview + (pv.warning ? '  ' + pv.warning : ''),
    { title: mode === 'raise' ? 'Catch up · raise targets, keep end date' : 'Follow production · move balance forward', yes: 'Apply' });
  if (!ok) return;
  try { PP.done(await PP.api('POST', url, { mode: mode })); } catch (e) { /* shown */ }
};

DET.cardCtx = async function (action, oid) {
  DET.hideMenus();
  oid = oid || DET.cardOid; if (!oid) return;
  if (action === 'report') return RPT.style(oid);
  if (action === 'split') return PEND.split(DET.cardKey);
  if (action === 'unmerge') return PEND.unmerge(DET.cardKey);
  if (action === 'return') return PEND.returnSel([DET.cardKey]);
  if (action === 'remove') {
    const p = (PP.data.pending || []).find((x) => x.id === oid) || {};
    const ok = await PP.confirm('Remove ' + (p.style || 'this order') + ' from the planning queue? The order stays in the Order Sheet and can be added again from Pending PO.', { title: 'Remove from queue', yes: 'Remove', danger: true });
    if (!ok) return;
    try { PP.done(await PP.api('DELETE', '/planning/api/queue/' + oid)); } catch (e) { /* shown */ }
    return;
  }
  try {
    const d = await PP.api('GET', '/planning/api/order/' + oid);
    DET.openSub(action, d);
  } catch (e) { /* shown */ }
};

/* ================================================================ sub-panels */
const SUBCFG = {
  ordersheet: ['📄', '#eff6ff', 'Order Sheet'], material: ['🧵', '#f0fdf4', 'Material'], wip: ['〜', '#fff7ed', 'WIP Status'],
  tna: ['☑', '#f5f3ff', 'TNA – Time & Action'], costing: ['$', '#ecfdf5', 'Costing'],
};

DET.openSub = function (action, d) {
  DET.sub = action; DET.subD = d;
  const c = SUBCFG[action], o = d.order;
  $('#sp-icon').textContent = c[0]; $('#sp-icon').style.background = c[1];
  $('#sp-title').textContent = c[2];
  $('#sp-sub').textContent = o.buyer + ' · ' + o.style_no + (o.po_no ? ' · PO ' + o.po_no : '');
  $('#sp-save-btn').style.display = (['tna', 'costing'].indexOf(action) >= 0 && PP.canEdit &&
    !(action === 'tna' && d.tna_live && d.tna_live.linked) && !(action === 'material' && d.mat_live && d.mat_live.linked)) ? '' : 'none';
  DET.renderSub();
  $('#sub-overlay').classList.add('open');
};
DET.renderSub = function () {
  const b = $('#sub-panel-body'), a = DET.sub;
  b.innerHTML = a === 'ordersheet' ? DET.subOrder() : a === 'material' ? DET.subMaterial() : a === 'wip' ? DET.subWip() : a === 'tna' ? DET.subTna() : DET.subCosting();
  if (a === 'costing') DET.costRefresh();
};
DET.closeSub = function () { $('#sub-overlay').classList.remove('open'); };
DET.closeSubOnBg = function (e) { if (e.target.id === 'sub-overlay') DET.closeSub(); };

const kvRow = (k, v) => '<div class="kv-row"><span>' + k + '</span><span>' + v + '</span></div>';

/* ---------- 1. Order Sheet (ERP data) ---------- */
DET.subOrder = function () {
  const d = DET.subD, o = d.order, plans = d.plans || (d.sched ? [{ line: d.sched.line, start_date: d.sched.start_date, end_date: d.sched.end_date, qty: d.sched.qty }] : []);
  const late = o.ship_date && o.ship_date < PP.today;
  return '<div class="os-top"><div class="os-card wide"><div class="os-h">Order details</div>' +
      kvRow('Buyer', '<span class="os-badge" style="background:#4f46e5;color:#fff">' + esc(o.buyer) + '</span>') + kvRow('Style', '<b>' + esc(o.style_no) + '</b>') +
      kvRow('Color', esc(o.color || '—')) + kvRow('Item', esc(o.item)) + kvRow('Season', esc(o.season || '—')) + kvRow('PO', '<span class="os-mono">' + esc(o.po_no || '—') + '</span>') +
      kvRow('Merchandiser', esc(o.merchandiser || '—')) + kvRow('SMV', num(o.sewing_smv).toFixed(2)) +
      kvRow('CM / FOB', '$' + num(o.cm_per_pcs).toFixed(3) + ' / ' + (o.fob ? '$' + num(o.fob).toFixed(2) : '—')) +
      kvRow('Ship date', '<b style="color:' + (late ? '#dc2626' : 'inherit') + '">' + (o.ship_date ? dlong(o.ship_date) : '—') + '</b>') +
      kvRow('Status', esc(o.status)) +
    '</div><div class="os-side">' +
      '<div class="os-card c"><div class="os-h">Order Qty + ' + num(o.extra_pct) + '%</div><div class="os-big">' + fmt(o.allowed) + '</div><div class="mut">order ' + fmt(o.order_qty) + ' pcs</div></div>' +
      '<div class="os-card c"><div class="os-h">Planned</div><div class="os-big" style="color:#4f46e5">' + o.planned_pct + '%</div>' +
        '<div class="pipe-bar"><div style="width:' + o.planned_pct + '%;background:#4f46e5"></div></div><div class="mut">' + fmt(o.to_plan) + ' still to plan</div></div>' +
    '</div></div>' +
    '<div class="os-h2">Production status (live ERP)</div>' +
    '<table class="os-table"><thead><tr><th>Stage</th><th class="r">Base</th><th class="r">Done</th><th class="r">Balance</th><th>%</th></tr></thead><tbody>' +
      d.stages.map((st) => '<tr><td><b style="color:' + STAGE_COLORS[st.name] + '">' + st.name + '</b></td><td class="os-mono r">' + fmt(st.qty) + '</td><td class="os-mono r">' + fmt(st.done) +
        '</td><td class="os-mono r ' + (st.qty - st.done < 0 ? 'neg' : '') + '">' + fmt(st.qty - st.done) + '</td><td><span class="minibar"><i style="width:' + st.pct + '%;background:' + STAGE_COLORS[st.name] + '"></i></span> ' + st.pct + '%</td></tr>').join('') +
    '</tbody></table>' +
    '<div class="os-h2">Plans on the board</div>' +
    (plans.length ? '<table class="os-table"><thead><tr><th>Line</th><th>Start</th><th>End</th><th class="r">Qty</th></tr></thead><tbody>' +
      plans.map((p) => '<tr><td><b>' + esc(p.line) + '</b></td><td>' + dlong(p.start_date) + '</td><td>' + dlong(p.end_date) + '</td><td class="os-mono r">' + fmt(p.qty) + '</td></tr>').join('') +
      '</tbody></table>' : '<div class="mut">Not planned yet — drag the card onto a line.</div>') +
    '<div class="os-link"><a href="/order-sheet?q=' + encodeURIComponent(o.style_no) + '" target="_top">Open in the ERP Order Sheet →</a></div>';
};

/* ---------- 2. Material (stored per order) ---------- */
DET.matRows = function () {
  const d = DET.subD;
  if (!d._mat) d._mat = (d.info.material && d.info.material.length ? d.info.material : [
    { type: 'Fabric', name: 'Main fabric', supplier: '', req: '', rcv: '', unit: 'kg' },
    { type: 'Trims', name: 'Sewing thread', supplier: '', req: '', rcv: '', unit: 'cone' },
    { type: 'Trims', name: 'Labels / tags', supplier: '', req: '', rcv: '', unit: 'pcs' },
    { type: 'Trims', name: 'Poly bag / carton', supplier: '', req: '', rcv: '', unit: 'pcs' },
  ]).map((x) => Object.assign({}, x));
  return d._mat;
};
/* 14-Dec-2026: an order made in Order Entry shows its material from booking / PI / store receive, read-only */
DET.subMatLive = function (m) {
  const C = { green: '#10b981', amber: '#f59e0b', red: '#ef4444', none: '#94a3b8' };
  const kind = (k) => '<div style="margin:10px 0 4px"><b>' + esc(k.name) + '</b> <span style="color:' + C[k.state] + ';font-weight:700">● ' + esc(k.text) + '</span>' +
    '<span class="mut"> · estimated lines ' + k.est + (k.unbooked ? ' (' + k.unbooked + ' not booked)' : '') + ' · bookings ' + k.bookings + ' · with PI ' + k.with_pi + '</span></div>' +
    (k.rows.length ? '<table class="adj-t" style="width:100%;font-size:12px"><tr><th class="l">Booking</th><th class="l">Supplier</th><th>Lines in</th><th>PI</th><th>Expected</th><th class="l">Status</th></tr>' +
      k.rows.map((r) => '<tr><td class="l">' + esc(r.booking_no) + '</td><td class="l">' + esc(r.supplier) + '</td><td>' + r.lines_in + ' / ' + r.lines + (r.done ? ' ✓' : '') + '</td><td>' + esc(r.pi || '—') + '</td><td>' + (r.expected ? dstr(r.expected) : '—') + '</td><td class="l">' + esc(r.status) + '</td></tr>').join('') + '</table>' : '');
  return '<div class="mut">Job ' + esc(m.our_ref) + ' · from Estimation → Booking → PI → Store receive · counted received at ' + esc(m.ready_pct) + '%' +
    (m.need_by ? ' · needed by ' + dstr(m.need_by) : '') + '</div>' +
    (m.warns || []).map((w) => '<div style="margin:4px 0;color:#b91c1c">⚑ ' + esc(w) + '</div>').join('') +
    kind(m.kinds.fabric) + kind(m.kinds.acc);
};
/* 14-Dec-2026: Material is a read-only view on the board. Nothing is typed here -
   the figures come from Estimation → Booking → PI → Store receive, and from the
   Pride booking register where the ERP has no booking lines. Clicking an item
   opens its own details popup. */
DET.subMaterial = function () {
  const ml = DET.subD && DET.subD.mat_live;
  if (ml && ml.linked && ml.kinds && ml.kinds.fabric) return DET.subMatLive(ml);
  if (ml && ml.linked) return '<div class="mut">' + esc((ml.warns || [])[0] || '') + '</div>';
  const rows = DET.matRows();
  if (!rows.length) return '<div class="mut">No material lines for this order yet.</div>';
  return '<div class="mat-head"><span id="mat-state">' + DET.matState() + '</span>' +
    '<span class="mut">Read only · click an item to see its details.</span></div>' +
    '<table class="os-table mat-table"><thead><tr><th>Type</th><th>Item</th><th>Supplier</th>' +
    '<th class="r">Required</th><th class="r">Received</th><th>Unit</th><th>%</th><th></th></tr></thead><tbody>' +
    rows.map((r, i) =>
      '<tr class="mat-row" style="cursor:pointer" onclick="DET.matDetail(' + i + ')">' +
      '<td>' + esc(r.type) + '</td>' +
      '<td><b>' + esc(r.name) + '</b></td>' +
      '<td>' + esc(r.supplier) + '</td>' +
      '<td class="r">' + esc(r.req) + '</td>' +
      '<td class="r">' + esc(r.rcv) + '</td>' +
      '<td>' + esc(r.unit) + '</td>' +
      '<td id="mat-p-' + i + '">' + DET.matPct(r) + '</td>' +
      '<td class="mut">›</td></tr>').join('') +
    '</tbody></table>';
};

DET.matDetail = function (i) {
  const r = (DET.matRows() || [])[i];
  if (!r) return;
  document.querySelectorAll('.mat-dlg').forEach(function (n) { n.remove(); });
  const req = num(r.req), rcv = num(r.rcv);
  const gap = req > rcv ? req - rcv : 0;
  const pct = req ? Math.min(100, Math.round(rcv * 100 / req)) : 0;
  const col = pct >= 100 ? "#059669" : pct >= 60 ? "#d97706" : "#dc2626";
  const line = function (k, v) {
    return '<div style="display:flex;justify-content:space-between;gap:18px;padding:7px 0;border-bottom:1px solid #eef2f7">' +
      '<span class="mut">' + esc(k) + '</span><b style="text-align:right">' + (v === "" || v === null || v === undefined ? "—" : esc(String(v))) + '</b></div>';
  };
  const dlg = document.createElement("div");
  dlg.className = "mat-dlg";
  dlg.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.38);display:flex;align-items:center;justify-content:center;z-index:9999";
  dlg.onclick = function (e) { if (e.target === dlg) dlg.remove(); };
  dlg.innerHTML =
    '<div style="width:430px;max-width:92vw;background:#fff;border-radius:14px;box-shadow:0 18px 48px rgba(15,23,42,.28);overflow:hidden">' +
      '<div style="padding:14px 18px;background:#f8fafc;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center">' +
        '<div><div style="font-weight:700;font-size:15px">' + esc(r.name || "Material item") + '</div>' +
        '<div class="mut" style="font-size:12px">' + esc(r.type || "") + (r.supplier ? " · " + esc(r.supplier) : "") + '</div></div>' +
        '<button onclick="this.closest(\'.mat-dlg\').remove()" style="border:0;background:#eef2f7;border-radius:8px;width:28px;height:28px;cursor:pointer">✕</button>' +
      '</div>' +
      '<div style="padding:10px 18px 4px">' +
        line("Item", r.name) + line("Type", r.type) + line("Supplier", r.supplier) +
        line("Unit", r.unit) + line("Required", fmt(req)) + line("Received", fmt(rcv)) +
        line("Balance to receive", fmt(gap)) + line("Job No", r.job || r.our_ref) +
        line("Booking", r.booking_no) + line("PI", r.pi) +
        line("Expected", r.expected ? dstr(r.expected) : "") +
        line("Status", r.status || (pct >= 100 ? "Received" : gap ? "Pending" : "")) +
      '</div>' +
      '<div style="padding:12px 18px 16px">' +
        '<div class="mut" style="font-size:12px;margin-bottom:6px">Received ' + pct + '% of requirement</div>' +
        '<span class="minibar" style="display:block;width:100%"><i style="width:' + pct + '%;background:' + col + '"></i></span>' +
      '</div>' +
    '</div>';
  document.body.appendChild(dlg);
};

DET.matPct = function (r) {
  if (!num(r.req)) return '';
  const p = Math.min(100, Math.round(num(r.rcv) * 100 / num(r.req)));
  const col = p >= 100 ? '#059669' : p >= 60 ? '#d97706' : '#dc2626';
  return '<span class="minibar"><i style="width:' + p + '%;background:' + col + '"></i></span> <b style="color:' + col + '">' + p + '%</b>';
};
DET.matState = function () {
  const all = DET.matRows().filter((r) => num(r.req) > 0);
  const ready = all.length && all.every((r) => num(r.rcv) >= num(r.req));
  return '<span class="os-badge ' + (ready ? 'tna-done' : 'tna-upcoming') + '">' + (all.length ? (ready ? '✓ Material ready' : '⏳ Material pending') : 'Not filled yet') + '</span>';
};
/* only the % cell and the status change - the table is not redrawn, so the next box keeps the cursor */
DET.matSet = function (i, k, v) {
  const r = DET.matRows()[i]; r[k] = v;
  const c = document.getElementById('mat-p-' + i); if (c) c.innerHTML = DET.matPct(r);
  const st = document.getElementById('mat-state'); if (st) st.innerHTML = DET.matState();
};
DET.matAdd = function () { DET.matRows().push({ type: 'Trims', name: '', supplier: '', req: '', rcv: '', unit: 'pcs' }); DET.renderSub(); };
DET.matDel = function (i) { DET.matRows().splice(i, 1); DET.renderSub(); };

/* ---------- 3. WIP status (ERP) ---------- */
DET.subWip = function () {
  const d = DET.subD, o = d.order, ln = d.line;
  let h = '<div class="os-h2">Production flow</div><div class="wip-flow">' + d.stages.map((st) =>
    '<div class="wip-flow-stage"><div class="wip-flow-name">' + st.name + '</div><div class="wip-flow-qty" style="color:' + STAGE_COLORS[st.name] + '">' + fmt(st.done) + '</div>' +
    '<div class="wip-flow-pct" style="color:' + STAGE_COLORS[st.name] + '">' + st.pct + '%</div><div class="wip-flow-bar"><div class="wip-flow-fill" style="width:' + st.pct + '%;background:' + STAGE_COLORS[st.name] + '"></div></div></div>').join('') + '</div>' +
    '<div class="wip-tiles">' + [
      ['📋', 'Order qty + %', fmt(o.allowed), '#eff6ff', '#4338ca'],
      ['✂', 'Cut, not input', fmt(o.cut - o.inp), '#fff7ed', '#d97706'],
      ['🧵', 'In the lines (input − sewn)', fmt(o.inp - o.sewn), '#eef2ff', '#4f46e5'],
      ['📦', 'Sewn, not poly', fmt(o.sewn - o.poly), '#f5f3ff', '#7c3aed'],
      ['✅', 'Shipped', fmt(o.ship), '#f0fdf4', '#059669'],
      ['⏳', 'Left to sew', fmt(Math.max(0, o.allowed - o.sewn)), '#fef2f2', '#dc2626'],
    ].map((x) => '<div class="wip-tile" style="background:' + x[3] + '"><div class="wt-ico">' + x[0] + '</div><div><b style="color:' + x[4] + '">' + x[2] + '</b><span>' + x[1] + '</span></div></div>').join('') + '</div>';
  if (ln) {
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(addDays(PP.today, -i));
    const m = {}; (d.last7 || []).forEach((r) => { m[r.date] = r.out; });
    const mx = Math.max(1, ln.out || 0, ...days.map((k) => m[k] || 0));
    h += '<div class="os-h2">Line ' + esc(ln.code) + ' – daily output, last 7 days</div><div class="bars7">' + days.map((k) => {
      const v = m[k] || 0;
      return '<div class="b7"><span class="b7v">' + (v ? fmtK(v) : '') + '</span><i style="height:' + Math.round(v * 100 / mx) + '%;background:' + (k === PP.today ? '#4f46e5' : '#cbd5e1') + '"></i><em>' + (k === PP.today ? 'Today' : DOW[pd(k).getDay()]) + '</em></div>';
    }).join('') + '</div>' +
      '<div class="os-h2">Line performance (last 14 days)</div><div class="lp4">' + [
        ['Output / day', ln.out ? fmt(ln.out) : '—'], ['Man power', ln.mp || '—'], ['Efficiency', ln.eff ? ln.eff + '%' : '—'], ['Loading (30 d)', ln.load + '%'],
      ].map((x) => '<div><b>' + x[1] + '</b><span>' + x[0] + '</span></div>').join('') + '</div>';
  }
  return h;
};

/* ---------- 4. TNA (stored per order; real milestones tick themselves) ---------- */
DET.tnaRows = function () {
  const d = DET.subD, o = d.order;
  if (d._tna) return d._tna;
  const st = d.sched ? d.sched.start_date : (d.plans && d.plans[0] ? d.plans[0].start_date : PP.today);
  const en = d.sched ? d.sched.end_date : (d.plans && d.plans.length ? d.plans[d.plans.length - 1].end_date : addDays(st, 20));
  const ship = o.ship_date || addDays(en, 5);
  const base = [
    ['Order confirmation', 'Merchandiser', (o.created_at || '').slice(0, 10) || addDays(st, -30), 'order'],
    ['Fabric booking', 'Merchandiser', addDays(st, -25)], ['Sample approval', 'QC / Buyer', addDays(st, -14)],
    ['Fabric in-house', 'Store', addDays(st, -7)], ['Trims in-house', 'Store', addDays(st, -5)],
    ['Cutting start', 'Cutting', addDays(st, -3), 'cut'], ['Line input', 'Input', addDays(st, -1), 'input'],
    ['Sewing start', 'Sewing line', st, 'sew'], ['Inline QC checkpoint', 'QC', addDays(st, 5)],
    ['Sewing complete', 'Sewing line', en, 'sewdone'], ['Final QC inspection', 'QC', addDays(ship, -5)],
    ['Packing complete', 'Finishing', addDays(ship, -3), 'poly'], ['Shipment', 'Logistics', ship, 'ship'],
  ];
  const saved = (d.info.tna || []);
  d._tna = (saved.length ? saved : base.map((b) => ({ task: b[0], resp: b[1], date: b[2], status: 'pending', auto: b[3] || '' }))).map((x) => Object.assign({}, x));
  // real ERP figures tick the milestones they prove
  const real = { order: true, cut: o.cut > 0, input: o.inp > 0, sew: o.sewn > 0, sewdone: o.sewn >= o.allowed && o.allowed > 0,
    poly: o.poly >= o.order_qty && o.order_qty > 0, ship: o.ship >= o.order_qty && o.order_qty > 0 };
  d._tna.forEach((t) => { if (t.auto && real[t.auto]) t.status = 'done'; });
  return d._tna;
};
/* 14-Dec-2026: an order made in Order Entry shows ITS TNA here, live and read-only (one TNA, not two) */
DET.subTnaLive = function (t) {
  const C = { Completed: '#10b981', InProgress: '#3b82f6', Delayed: '#ef4444', Pending: '#d1d5db' };
  const done = t.tasks.filter((a) => a.status === 'Completed').length;
  return '<div class="tna-head"><b>' + done + ' / ' + t.tasks.length + ' done</b><span class="pipe-bar" style="flex:1"><i style="width:' + Math.round(done * 100 / Math.max(1, t.tasks.length)) + '%;background:#10b981;display:block;height:100%"></i></span>' +
    '<span class="mut">From Order Entry · ' + esc(t.our_ref) + ' · ' + esc(t.label) + ' · change dates in <a href="' + esc(t.url) + '" target="_blank">Order Entry</a></span></div>' +
    (t.warns || []).map((w) => '<div class="tt-warn" style="margin:4px 0;color:#b91c1c">⚑ ' + esc(w) + '</div>').join('') +
    (t.ready_by ? '<div class="mut" style="margin:6px 0">Ready for sewing: ' + (t.ready_done ? '✓ done' : dstr(t.ready_by) + ' (' + esc(t.ready_what || '') + ')') + '</div>' : '') +
    t.tasks.map((a) => '<div class="tna-row"><div class="tna-dot" style="background:' + (C[a.status] || '#d1d5db') + '"></div>' +
      '<div class="tna-task">' + esc(a.name) + (a.ms ? ' <small class="tna-auto">milestone</small>' : '') + '</div>' +
      '<div class="tna-responsible">' + esc(a.resp || '') + '</div>' +
      '<div class="mut">Plan ' + (a.pstart ? dstr(a.pstart) : '—') + ' → ' + (a.pend ? dstr(a.pend) : '—') + '</div>' +
      '<div class="mut">Actual ' + (a.astart ? dstr(a.astart) : '—') + ' → ' + (a.aend ? dstr(a.aend) : '—') + ' · <b style="color:' + (C[a.status] || '#64748b') + '">' + esc(a.status) + '</b></div></div>').join('');
};
DET.subTna = function () {
  const live = DET.subD && DET.subD.tna_live;
  if (live && live.linked) return live.filled ? DET.subTnaLive(live) : '<div class="mut">' + esc((live.warns || [])[0] || 'TNA not filled') + ' <a href="' + esc(live.url) + '" target="_blank">Open Order Entry</a></div>';
  const rows = DET.tnaRows(), ro = !PP.canEdit ? ' disabled' : '';
  const L = { done: '✓ Done', upcoming: '⚙ In progress', pending: '⏳ Pending', overdue: '⚠ Overdue' };
  const done = rows.filter((t) => t.status === 'done').length;
  return '<div class="tna-head"><b>' + done + ' / ' + rows.length + ' done</b><span class="pipe-bar" style="flex:1"><i style="width:' + Math.round(done * 100 / rows.length) + '%;background:#10b981;display:block;height:100%"></i></span>' +
    '<span class="mut">Cutting, input, sewing, packing and shipment tick themselves from ERP data.</span></div>' +
    rows.map((t, i) => {
      const st = t.status !== 'done' && t.date < PP.today ? 'overdue' : t.status;
      const col = st === 'done' ? '#10b981' : st === 'overdue' ? '#ef4444' : st === 'upcoming' ? '#3b82f6' : '#d1d5db';
      return '<div class="tna-row"><div class="tna-dot" style="background:' + col + '"></div>' +
        '<div class="tna-task">' + esc(t.task) + (t.auto ? ' <small class="tna-auto">auto</small>' : '') + '</div>' +
        '<div class="tna-responsible">' + esc(t.resp) + '</div>' +
        '<div><input type="date" class="tna-date-in" value="' + esc(t.date) + '" onchange="DET.tnaSet(' + i + ',\'date\',this.value)"' + ro + '></div>' +
        '<div><select class="field-select tna-sel" onchange="DET.tnaSet(' + i + ',\'status\',this.value)"' + ro + '>' +
          ['done', 'upcoming', 'pending'].map((s) => '<option value="' + s + '"' + (t.status === s ? ' selected' : '') + '>' + L[s] + '</option>').join('') + '</select>' +
          (st === 'overdue' ? ' <span class="tna-od">' + L.overdue + '</span>' : '') + '</div></div>';
    }).join('');
};
DET.tnaSet = function (i, k, v) { DET.tnaRows()[i][k] = v; DET.renderSub(); };

/* ---------- 5. Costing (stored per order; FOB goes to the Order Sheet) ---------- */
DET.cost = function () {
  const d = DET.subD, o = d.order;
  if (!d._cost) {
    const c = d.info.costing || {};
    d._cost = { fabric: c.fabric || '', trims: c.trims || '', cm: c.cm != null && c.cm !== '' ? c.cm : num(o.cm_per_pcs).toFixed(3), wash: c.wash || '',
      finishing: c.finishing || '', overhead: c.overhead || '', freight: c.freight || '', fob: o.fob != null ? num(o.fob).toFixed(2) : (c.fob || '') };
  }
  return d._cost;
};
DET.COST_ITEMS = [['fabric', 'Fabric', '🧶', '#3b82f6'], ['trims', 'Trims & accessories', '🪢', '#8b5cf6'], ['cm', 'CM – sewing (Order Sheet CM)', '⚙', '#10b981'],
  ['wash', 'Washing / print / emb.', '💧', '#f59e0b'], ['finishing', 'Finishing', '✨', '#ec4899'], ['overhead', 'Overhead', '🏭', '#6b7280'], ['freight', 'Export / freight', '🚢', '#ef4444']];
DET.subCosting = function () {
  const o = DET.subD.order, c = DET.cost(), q = o.order_qty || 0, ro = !PP.canEdit ? ' disabled' : '';
  return '<div class="cost-header"><div><div class="ch-l">Order value (FOB × order qty)</div><div class="cost-total" id="c-value"></div>' +
      '<div class="ch-l" id="c-qline"></div></div>' +
      '<div class="ch-right"><div><b id="c-cost" style="color:#f59e0b"></b><span>Total cost</span></div>' +
      '<div><b id="c-margin"></b><span>Gross margin</span></div>' +
      '<div><b id="c-profit"></b><span>Gross profit</span></div></div></div>' +
    '<div class="cost-fob"><span>FOB unit price ($)</span><input type="number" step="0.01" value="' + esc(c.fob) + '" oninput="DET.costSet(\'fob\',this.value)"' + ro + '>' +
      '<span class="mut">Saving also updates the FOB in the Order Sheet (if your role may edit orders).</span></div>' +
    '<div class="os-h2">Cost per piece</div>' + DET.COST_ITEMS.map((it) =>
      '<div class="cost-row"><div class="cost-row-label"><span>' + it[2] + '</span>' + it[1] + ' <small class="mut" id="c-pct-' + it[0] + '"></small></div>' +
        '<div class="cost-row-val"><input type="number" step="0.001" value="' + esc(c[it[0]]) + '" oninput="DET.costSet(\'' + it[0] + '\',this.value)"' + ro + '> <span class="mut">× ' + fmt(q) + ' = </span><b id="c-tot-' + it[0] + '" style="color:' + it[3] + '"></b></div></div>' +
        '<div class="cost-bar-row"><div class="cost-bar-bg"><div class="cost-bar-fill" id="c-bar-' + it[0] + '" style="background:' + it[3] + '"></div></div></div>').join('') +
    '<div class="cost-total-row"><span>Total cost per piece</span><span class="os-mono" id="c-per"></span></div>';
};
/* numbers only - the inputs are not redrawn, so typing and tabbing work normally */
DET.costRefresh = function () {
  const o = DET.subD.order, c = DET.cost(), q = o.order_qty || 0;
  const per = DET.COST_ITEMS.reduce((a, it) => a + num(c[it[0]]), 0), fob = num(c.fob);
  const value = fob * q, cost = per * q, profit = value - cost, margin = value ? profit * 100 / value : 0;
  const set = (id, h, col) => { const el = document.getElementById(id); if (el) { el.innerHTML = h; if (col) el.style.color = col; } };
  set('c-value', money(value)); set('c-qline', fmt(q) + ' pcs × $' + fob.toFixed(2)); set('c-cost', money(cost));
  set('c-margin', value ? margin.toFixed(1) + '%' : '—', margin >= 15 ? '#10b981' : margin >= 8 ? '#f59e0b' : '#ef4444');
  set('c-profit', money(profit), profit >= 0 ? '#10b981' : '#ef4444'); set('c-per', '$' + per.toFixed(3));
  DET.COST_ITEMS.forEach((it) => {
    const v = num(c[it[0]]), p = per ? Math.round(v * 100 / per) : 0;
    set('c-pct-' + it[0], '(' + p + '%)'); set('c-tot-' + it[0], money(v * q));
    const bar = document.getElementById('c-bar-' + it[0]); if (bar) bar.style.width = p + '%';
  });
};
DET.costSet = function (k, v) { DET.cost()[k] = v; DET.costRefresh(); };

/* ---------- save the sub-panel ---------- */
DET.subSave = async function () {
  const o = DET.subD.order, body = {};
  if (DET.sub === 'material') body.material = DET.matRows().filter((r) => (r.name || '').trim());
  if (DET.sub === 'tna') body.tna = DET.tnaRows();
  if (DET.sub === 'costing') { const c = DET.cost(); body.costing = c; if (num(c.fob) > 0) body.fob = num(c.fob); }
  try {
    const j = await PP.api('POST', '/planning/api/order/' + o.id + '/info', body);
    DET.closeSub();
    PP.done(j);
  } catch (e) { /* toast shown */ }
};


/* ================================================================ PLAN ADJUST (right-click a bar → Plan Adjust)
   Every line where this style is planned comes together. What is sewn stays fixed; per line choose:
     Keep as is · Same target, move forward · Raise target, keep end date · My target (type it - fixed for that line)
   A line that is on plan is left "Keep as is". Nothing changes until Apply (one Undo puts all back). */
const ADJ = { sid: null, rows: [], t: {} };
ADJ.css = function () {
  if (document.getElementById('adj-style')) return;
  const st = document.createElement('style'); st.id = 'adj-style';
  st.textContent = '#adj-overlay{position:fixed;inset:0;background:rgba(10,15,35,.55);backdrop-filter:blur(6px);z-index:1800;display:none;align-items:center;justify-content:center;padding:20px}' +
    '#adj-overlay.open{display:flex}#adj-modal{background:#fff;border-radius:16px;width:1180px;max-width:100%;max-height:94vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 32px 80px rgba(0,0,0,.3);animation:modalIn .22s cubic-bezier(.34,1.56,.64,1)}' +
    '.adj-body{flex:1;overflow:auto;padding:12px 18px}.adj-help{font-size:12px;color:var(--text3,#64748b);margin:0 0 10px}' +
    '.adj-t{border-collapse:separate;border-spacing:0;width:100%;font-size:12.5px}.adj-t th{position:sticky;top:0;background:#f1f5f9;color:#334155;font-size:11px;text-transform:uppercase;letter-spacing:.03em;padding:8px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--border,#e5e7eb)}' +
    '.adj-t td{padding:7px 8px;border-bottom:1px solid var(--border,#e5e7eb);text-align:right;white-space:nowrap;vertical-align:middle}.adj-t th.l,.adj-t td.l{text-align:left}' +
    '.adj-t tr.this td{background:#f5f3ff}.adj-t b.ln{font-size:14px}.adj-t .sub{display:block;font-size:11px;color:var(--text3,#64748b)}' +
    '.adj-st{display:inline-block;padding:2px 8px;border-radius:6px;font-weight:700;font-size:11px}.adj-st.ok{background:#dcfce7;color:#166534}.adj-st.behind{background:#fee2e2;color:#b91c1c}.adj-st.na{background:#f1f5f9;color:#64748b}' +
    '.adj-t select,.adj-t input{height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 6px;font:inherit;background:#fff}.adj-t input{width:90px;text-align:right;font-weight:700}' +
    '.adj-t input:disabled{background:#f8fafc;color:#64748b;font-weight:600}.adj-t td.end b{font-size:13px}.adj-note{font-size:11px;color:#b45309;white-space:normal;max-width:220px;text-align:left}.adj-note.bad{color:#b91c1c}.adj-note.good{color:#047857}';
  document.head.appendChild(st);
};
ADJ.build = function () {
  if (document.getElementById('adj-overlay')) return;
  ADJ.css();
  const d = document.createElement('div'); d.id = 'adj-overlay';
  d.onclick = (e) => { if (e.target.id === 'adj-overlay') ADJ.close(); };
  d.innerHTML = '<div id="adj-modal"><div class="ep-head"><div style="display:flex;align-items:center;justify-content:space-between"><div>' +
    '<div style="font-size:11px;color:#93c5fd;font-weight:600;margin-bottom:2px" id="adj-sub">Plan Adjust</div><div style="font-size:17px;font-weight:700">Plan Adjust · plan vs real production (every line of this style)</div></div>' +
    '<button class="ep-x" onclick="ADJ.close()">×</button></div></div>' +
    '<div class="adj-body"><p class="adj-help">Sewn qty (till yesterday) stays fixed. For every line choose how its balance is planned. A line that is on plan stays <b>Keep as is</b>. ' +
    '<b>My target</b> = the daily target you type is fixed for that line until its balance is sewn.</p><div id="adj-table"></div></div>' +
    '<div class="ep-foot"><button class="btn btn-secondary" onclick="ADJ.close()">Cancel</button><button class="btn btn-primary" id="adj-apply" onclick="ADJ.apply()">✓ Apply</button></div></div>';
  document.body.appendChild(d);
};
ADJ.close = function () { const o = document.getElementById('adj-overlay'); if (o) o.classList.remove('open'); ADJ.sid = null; };
ADJ.open = async function (sid) {
  ADJ.build(); ADJ.sid = sid; ADJ.rows = [];
  const s = (PP.data.schedules || []).find((x) => x.id === sid) || {};
  document.getElementById('adj-sub').textContent = (s.buyer ? s.buyer + ' · ' : '') + (s.style || '');
  document.getElementById('adj-table').innerHTML = '<div style="padding:30px;text-align:center;color:var(--text3)">Checking the real production of every line…</div>';
  document.getElementById('adj-apply').disabled = true;
  document.getElementById('adj-overlay').classList.add('open');
  let j;
  try { j = await PP.api('GET', '/planning/api/schedules/' + sid + '/adjust'); } catch (e) { ADJ.close(); return; }
  if (ADJ.sid !== sid) return;
  ADJ.rows = j.rows.map((r) => {
    const can = r.state !== 'na';
    const raiseOk = r.raise && !r.raise.msg && r.raise.new_max != null;
    r.act = !can || r.state === 'ok' ? 'keep' : 'target';
    r.target = raiseOk ? r.raise.new_max : (((r.shift.next || [])[0] || {}).target || r.per_day || 0);
    return r;
  });
  ADJ.draw();
  ADJ.rows.forEach((r, i) => { if (r.act === 'target') ADJ.preview(i); });
};
ADJ.endOf = function (r) {
  if (r.act === 'keep') return { end: r.end, note: '' };
  const i = r.act === 'shift' ? r.shift : r.act === 'raise' ? r.raise : r.tpv;
  if (!i) return { end: '…', note: '' };
  if (i.msg) return { end: '—', note: i.msg, bad: true };
  return { end: i.new_end, info: i };
};
ADJ.draw = function () {
  const tr = ADJ.rows.map((r, i) => {
    const can = r.state !== 'na', e = ADJ.endOf(r), info = e.info || {};
    const tgtShown = r.act === 'target' ? r.target : r.act === 'raise' && r.raise && !r.raise.msg ? r.raise.new_max
      : r.act === 'shift' ? (((r.shift.next || [])[0] || {}).target || r.per_day) : (((r.shift.next || [])[0] || {}).target || r.per_day);
    const notes = [];
    if (e.note) notes.push('<span class="adj-note bad">' + esc(e.note) + '</span>');
    if (info.new_end && r.ship_date && info.new_end > r.ship_date) notes.push('<span class="adj-note">after ship date ' + dstr(r.ship_date) + '</span>');
    if ((r.act === 'raise' || r.act === 'target') && (info.peak_pct || 0) > 120) notes.push('<span class="adj-note">' + info.peak_pct + '% of normal — OT / extra operators</span>');
    if (r.act !== 'keep' && info.new_end && r.end) {
      const dd = Math.round((new Date(info.new_end + 'T00:00:00') - new Date(r.end + 'T00:00:00')) / 864e5);
      if (dd) notes.push('<span class="adj-note ' + (dd < 0 ? 'good' : '') + '">' + (dd > 0 ? '+' : '') + dd + ' day(s)</span>');
    }
    return '<tr class="' + (r.this ? 'this' : '') + '"><td class="l"><b class="ln">' + esc(r.line) + '</b><span class="sub">' + esc([r.po, r.color].filter(Boolean).join(' · ') || '—') + '</span></td>' +
      '<td>' + fmt(r.qty) + '</td><td>' + (can ? fmt(r.planned_till) : '—') + '</td><td>' + (can ? fmt(r.done) : '—') + '</td>' +
      '<td style="color:' + (can && r.gap > 0 ? '#dc2626' : '#059669') + ';font-weight:700">' + (can ? (r.gap > 0 ? '-' + fmt(r.gap) : '+' + fmt(-r.gap)) : '—') + '</td>' +
      '<td>' + (can ? fmt(r.rem) : '—') + '</td>' +
      '<td class="l"><span class="adj-st ' + r.state + '">' + (r.state === 'ok' ? 'On plan' : r.state === 'behind' ? 'Behind' : 'Not started') + '</span>' + (r.note ? '<span class="sub">' + esc(r.note) + '</span>' : '') + '</td>' +
      '<td class="l"><select onchange="ADJ.setAct(' + i + ',this.value)"' + (can ? '' : ' disabled') + '>' +
        [['keep', 'Keep as is'], ['shift', 'Same target · move forward'], ['raise', 'Raise target · keep end date'], ['target', 'My target']].map((o) =>
          '<option value="' + o[0] + '"' + (r.act === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></td>' +
      '<td><input type="number" min="1" value="' + (tgtShown || '') + '"' + (r.act === 'target' ? '' : ' disabled') + ' oninput="ADJ.setT(' + i + ',this.value)" title="Pcs per day for this line"></td>' +
      '<td class="end">' + dstr(r.end) + '</td><td class="end"><b>' + (e.end === '…' ? '…' : e.end === '—' ? '—' : dstr(e.end)) + '</b></td>' +
      '<td class="l">' + notes.join('<br>') + '</td></tr>';
  }).join('');
  document.getElementById('adj-table').innerHTML = '<div style="overflow:auto"><table class="adj-t"><thead><tr><th class="l">Line</th><th>Plan Qty</th><th>Plan till yday</th><th>Sewn</th><th>+/-</th><th>Balance</th><th class="l">Status</th><th class="l">Adjust</th><th>Target / day</th><th>Now ends</th><th>New end</th><th class="l">Note</th></tr></thead><tbody>' + tr + '</tbody></table></div>';
  const bad = ADJ.rows.some((r) => r.act !== 'keep' && ADJ.endOf(r).bad);
  const pending = ADJ.rows.some((r) => r.act === 'target' && !r.tpv);
  document.getElementById('adj-apply').disabled = bad || pending || !ADJ.rows.some((r) => r.act !== 'keep');
};
ADJ.setAct = function (i, v) { const r = ADJ.rows[i]; r.act = v; if (v === 'target') { r.tpv = null; ADJ.preview(i); } ADJ.draw(); };
ADJ.setT = function (i, v) {
  const r = ADJ.rows[i]; r.target = Math.max(0, Math.round(+v || 0)); r.tpv = null;
  clearTimeout(ADJ.t[i]); ADJ.t[i] = setTimeout(() => ADJ.preview(i, true), 450);
  document.getElementById('adj-apply').disabled = true;
};
ADJ.q = Promise.resolve();   // dry runs one after another (parallel dry writes lock SQLite)
ADJ.preview = function (i, keepFocus) { ADJ.q = ADJ.q.then(() => ADJ._preview(i, keepFocus)).catch(() => {}); return ADJ.q; };
ADJ._preview = async function (i, keepFocus) {
  const r = ADJ.rows[i], sid = ADJ.sid;
  if (!r.target) { r.tpv = { msg: 'Type the daily target for this line.' }; if (!keepFocus) ADJ.draw(); else ADJ.redrawRow(i); return; }
  try {
    const res = await fetch('/planning/api/schedules/' + r.id + '/follow', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'target', target: r.target, dry: true }) });
    const j = await res.json().catch(() => ({ ok: false, message: 'The server did not answer.' }));
    if (ADJ.sid !== sid) return;
    r.tpv = j.ok ? (j.info || {}) : { msg: j.message || 'Not possible' };
  } catch (e) { r.tpv = { msg: 'Could not reach the server.' }; }
  if (keepFocus) ADJ.redrawRow(i); else ADJ.draw();
};
ADJ.redrawRow = function (i) {          // keep the cursor in the target box while typing
  const a = document.activeElement, pos = a && a.selectionStart;
  ADJ.draw();
  const inp = document.querySelectorAll('#adj-table tbody tr')[i].querySelector('input');
  if (a && a.tagName === 'INPUT') { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) { /* number box */ } }
};
ADJ.apply = async function () {
  const items = ADJ.rows.filter((r) => r.act !== 'keep').map((r) => ({ id: r.id, mode: r.act, target: r.act === 'target' ? r.target : 0 }));
  if (!items.length) { ADJ.close(); return; }
  try { const j = await PP.api('POST', '/planning/api/adjust/apply', { items: items }); ADJ.close(); PP.done(j); } catch (e) { /* shown */ }
};
