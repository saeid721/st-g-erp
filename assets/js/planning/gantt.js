/* =====================================================================
   PLANNING · gantt
   Line list (left), day header, one row per sewing line, plan bars,
   drag a bar to move it, drop a pending card to plan it, tooltip.
   ===================================================================== */
'use strict';

const GANTT = {};

GANTT.days = function () {
  const out = [];
  for (let i = 0; i < PP.data.days; i++) out.push(addDays(PP.data.start, i));
  return out;
};

GANTT.render = function () {
  const days = GANTT.days();
  GANTT.renderLines();
  GANTT.renderHeader(days);
  GANTT.renderRows(days);
  GANTT.legend();
  $('#gantt-inner').style.width = (days.length * COL_W) + 'px';
  GANTT.fit();
};

/* ---------- fit every line of the floor / factory on one screen ---------- */
GANTT.fit = function () {
  const n = (PP.data && PP.data.lines.length) || 1, sc = $('#gantt-scroll'), hd = $('#date-header');
  if (!sc || !hd) return;
  const room = sc.clientHeight - hd.offsetHeight - 2;
  const h = Math.max(17, Math.min(60, Math.floor(room / n)));
  document.documentElement.style.setProperty('--row-h', h + 'px');
  document.body.classList.toggle('pp-dense', h < 46);
  document.body.classList.toggle('pp-tiny', h < 30);
};
window.addEventListener('resize', () => { clearTimeout(GANTT._ft); GANTT._ft = setTimeout(GANTT.fit, 120); });

/* ---------- left click = select a bar (double-click or right-click for more) ---------- */
GANTT.sel = null;
GANTT.select = function (sid) {
  GANTT.sel = GANTT.sel === sid ? null : sid;
  $$('.order-block').forEach((b) => b.classList.toggle('sel', String(GANTT.sel) === b.dataset.schedId));
  const s = GANTT.sel && PP.data.schedules.find((x) => x.id === GANTT.sel);
  const el = $('#pp-selinfo');
  if (el) {
    el.innerHTML = s ? '<b>' + esc(s.style) + '</b> · ' + esc(s.buyer) + ' · Line ' + esc(s.line) + ' · ' + fmt(s.qty) + ' pcs · ' +
      dstr(s.start_date) + ' → ' + dstr(s.end_date) + ' <span>double-click = details · right-click = menu</span>' : '';
    el.classList.toggle('on', !!s);
  }
};

/* ---------- left: sewing lines with their real figures ---------- */
GANTT.renderLines = function () {
  const L = PP.data.lines;
  $('#lines-head').innerHTML = 'Sewing Lines <span>(' + L.length + ')</span>';
  $('#lines-list').innerHTML = L.map((l) => {
    const ec = l.eff >= 70 ? '#059669' : l.eff >= 55 ? '#d97706' : l.eff > 0 ? '#dc2626' : '#98a2b3';
    const lc = l.load >= 85 ? '#dc2626' : l.load >= 50 ? '#d97706' : '#059669';
    return '<div class="line-row" data-line-id="' + l.id + '" oncontextmenu="DET.showLineMenu(event,' + l.id + ')" title="Last 14 days: ' + (l.history_days || 0) + ' day(s) with sewing data · right-click: Plan adjust / Freeze">' +
      '<div class="line-eff-badge" style="color:' + lc + '" title="Loading next 30 days">' + l.load + '%</div>' +
      '<div class="line-name">' + esc(l.code) + '</div>' +
      '<div class="line-type">' + esc(l.floor) + (l.line_type && (l.floor || '').toLowerCase().indexOf(l.line_type.toLowerCase()) < 0 ? ' · ' + esc(l.line_type) : '') + '</div>' +
      '<div class="line-stats">' +
        '<span class="line-stat" title="Average output per day">' + (l.out ? fmt(l.out) + '/d' : '—') + '</span><span class="line-stat">·</span>' +
        '<span class="line-stat" title="Average manpower">👥 ' + (l.mp || '—') + '</span><span class="line-stat">·</span>' +
        '<span class="line-stat" style="color:' + ec + '" title="Average efficiency">' + (l.eff ? l.eff + '%' : '—') + '</span>' +
      '</div>' +
      '<div class="efficiency-bar"><div class="efficiency-fill" style="width:' + Math.min(100, l.load) + '%;background:' + lc + '"></div></div>' +
    '</div>';
  }).join('');
};

/* ---------- top: months + days ---------- */
GANTT.renderHeader = function (days) {
  const groups = [];
  let cur = null;
  days.forEach((k) => {
    const d = pd(k), mk = d.getFullYear() * 100 + d.getMonth();
    if (!cur || cur.mk !== mk) { cur = { mk, label: MONTHS[d.getMonth()] + ' ' + d.getFullYear(), days: [] }; groups.push(cur); }
    cur.days.push(k);
  });
  $('#date-header').innerHTML = groups.map((g) =>
    '<div class="month-group" style="width:' + (g.days.length * COL_W) + 'px">' +
      '<div class="month-label">' + g.label + '</div>' +
      '<div class="days-row">' + g.days.map((k) => {
        const c = PP.cal[k] || {}, d = pd(k);
        let cls = 'day-col';
        if (k === PP.today) cls += ' today';
        else if (c.status === 'Holiday') cls += ' holiday-day';
        else if (c.status === 'Weekend') cls += ' weekend';
        const tip = c.status !== 'Working Day' ? (c.reason || c.status) : (c.hours ? c.hours + ' h' : '');
        return '<div class="' + cls + '" title="' + esc(tip) + '"><div class="day-num">' + d.getDate() + '</div>' +
          '<div class="day-name">' + DOW[d.getDay()] + '</div></div>';
      }).join('') + '</div>' +
    '</div>').join('');
};

/* ---------- rows + bars ---------- */
GANTT.renderRows = function (days) {
  const rowsEl = $('#gantt-rows');
  rowsEl.innerHTML = '';
  const first = days[0], last = days[days.length - 1];
  const todayIdx = days.indexOf(PP.today);
  const bg = days.map((k) => {
    const c = PP.cal[k] || {};
    let cls = 'day-cell';
    if (c.status === 'Weekend') cls += ' weekend';
    if (c.status === 'Holiday') cls += ' holiday-day';
    if (k === PP.today) cls += ' today-col';
    return '<div class="' + cls + '"></div>';
  }).join('');

  PP.data.lines.forEach((line, li) => {
    const row = document.createElement('div');
    row.className = 'gantt-row';
    row.dataset.lineId = line.id;
    row.innerHTML = bg;
    if (todayIdx >= 0) {
      const tl = document.createElement('div');
      tl.className = 'today-line' + (li === 0 ? ' first' : '');
      tl.style.left = (todayIdx * COL_W + COL_W / 2) + 'px';
      row.appendChild(tl);
    }
    PP.data.schedules.filter((s) => s.line_id === line.id).forEach((s) => row.appendChild(GANTT.block(s, first, last)));
    GANTT.dropZone(row, line, first);
    // ticked pending cards: click a day on this line → the plan starts there
    row.addEventListener('click', (e) => {
      if (!PEND.sel.size || !PP.canEdit || e.target.closest('.order-block')) return;
      e.stopPropagation();
      PEND.placeAt(line.id, GANTT.dayAt(row, e, first));
    });
    rowsEl.appendChild(row);
  });
  if (!PP.data.lines.length) rowsEl.innerHTML = '<div class="pp-empty">No active sewing line on this floor. Add lines in Master Data → Sewing Lines.</div>';
};

GANTT.block = function (s, first, last) {
  const a = s.start_date < first ? first : s.start_date;
  const b = s.end_date > last ? last : s.end_date;
  // hour based: a style can end part-way through a day and the next one starts right there (same cell)
  const fs = s.start_date < first ? 0 : (s.fs || 0);
  const fe = s.end_date > last ? 1 : (s.fe == null ? 1 : s.fe);
  const x0 = (diffDays(first, a) + fs) * COL_W, x1 = (diffDays(first, b) + fe) * COL_W;
  const left = x0 - 2;                                   // +2 below → bars touch: no gap between styles
  const width = Math.max(6, x1 - x0);
  const el = document.createElement('div');
  el.className = 'order-block ob-tint' + (s.overlap ? ' overlap' : '') + (s.late ? ' late' : '') +
    (s.status === 'settled' ? ' settled' : '') + (GANTT.sel === s.id ? ' sel' : '') + (s.start_date < first ? ' cut-left' : '') + (s.end_date > last ? ' cut-right' : '') + (width < 70 ? ' narrow' : '') + (fs > 0 ? ' hs' : '') + (fe < 1 ? ' he' : '');
  el.style.cssText = 'left:' + (left + 2) + 'px;width:' + width + 'px;--t:' + s.tint;
  el.dataset.schedId = s.id;
  el.dataset.text = (s.style + ' ' + s.buyer + ' ' + s.po + ' ' + s.color).toLowerCase();
  el.draggable = PP.canEdit;
  el.innerHTML =
    '<div class="ob-top"><span class="ob-po">' + esc(s.style) + '</span><span class="ob-buyer">' + esc(s.buyer.split(' ')[0]) + '</span>' +
      (s.late ? '<span class="ob-flag" title="Ends after the ship date ' + esc(s.ship_date) + '">⚠</span>' : '') + GANTT.tnaChip(s.tna) + GANTT.matChip(s.mat) + '</div>' +
    '<div class="ob-details"><span>' + fmt(s.qty) + '</span><span>📊' + fmt(s.per_day) + '/d</span>' +
      '<span>📅 ' + dstr(s.end_date) + '</span>' + (s.frozen ? '<span class="ob-frz" title="Frozen plan (baseline v' + s.base_v + ') ends ' + esc(s.base_end) + '">❄' + (s.slip ? (s.slip > 0 ? '+' : '') + s.slip + 'd' : '') + '</span>' : '') + '<span class="ob-pct">' + s.pct + '%</span></div>' +
    '<div class="ob-progress" style="width:' + s.pct + '%"></div>';
  el.addEventListener('click', (e) => { e.stopPropagation(); DET.hideMenus(); GANTT.select(s.id); });
  el.addEventListener('dblclick', (e) => { e.stopPropagation(); GANTT.sel = null; GANTT.select(s.id); DET.open(s.id); });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); DET.showMenu(e, s.id); });
  el.addEventListener('mouseenter', (e) => GANTT.tip(e, s));
  el.addEventListener('mousemove', GANTT.moveTip);
  el.addEventListener('mouseleave', GANTT.hideTip);
  el.addEventListener('dragstart', (e) => {
    // remember where inside the bar it was grabbed, so the bar lands where the mouse is
    const r = el.getBoundingClientRect();
    e.dataTransfer.setData('schedId', String(s.id));
    e.dataTransfer.setData('grab', String(Math.floor((e.clientX - r.left) / COL_W)));
    GANTT.hideTip();
    setTimeout(() => { el.style.opacity = '0.35'; }, 0);
  });
  el.addEventListener('dragend', () => { el.style.opacity = ''; });
  return el;
};

/* 14-Dec-2026: TNA from Order Entry (live). T = linked; green = no issue, red = a check failed */
GANTT.tnaChip = function (t) {
  if (!t || !t.linked) return '';
  return '<span class="ob-tna ' + (t.ok ? 'ok' : 'bad') + '" title="' + esc(t.ok ? 'TNA OK' + (t.ready_by ? ' - ready by ' + t.ready_by : '') : (t.warns || []).join(' · ')) + '">T</span>';
};
GANTT.tnaTip = function (t) {
  if (!t) return '';
  if (!t.linked) return '<div class="tt-row"><span>TNA</span><span class="tt-val">not linked (old system)</span></div>';
  return '<div class="tt-row"><span>TNA</span><span class="tt-val' + (t.approved ? '' : ' bad') + '">' + esc(t.label || '') + (t.overdue ? ' · ' + t.overdue + ' delayed' : '') + '</span></div>' +
    (t.ready_by ? '<div class="tt-row"><span>Ready for sewing</span><span class="tt-val">' + (t.ready_done ? '✓ done' : dstr(t.ready_by) + ' (' + esc(t.ready_what || '') + ')') + '</span></div>' : '') +
    (t.warns || []).map((w) => '<div class="tt-warn">' + esc(w) + '</div>').join('');
};

/* 14-Dec-2026: material from booking / PI / store receive (live). M = linked; green / amber / red / grey */
GANTT.MAT = { green: 'received', amber: 'booked, not all in', red: 'not booked or late', none: 'nothing booked yet' };
GANTT.matChip = function (m) {
  if (!m || !m.linked) return '';
  return '<span class="ob-mat ' + esc(m.state) + '" title="' + esc('Material: ' + (GANTT.MAT[m.state] || '') + ((m.warns || []).length ? ' · ' + m.warns.join(' · ') : '')) + '">M</span>';
};
GANTT.matTip = function (m) {
  if (!m) return '';
  if (!m.linked) return '<div class="tt-row"><span>Material</span><span class="tt-val">not linked (old system)</span></div>';
  const k = (x, n) => '<div class="tt-row"><span>' + n + '</span><span class="tt-val mat-' + esc(x.state) + '">' + esc(x.text || GANTT.MAT[x.state] || '') + '</span></div>';
  return k(m.fabric, 'Fabric') + k(m.acc, 'Accessories') + (m.need_by ? '<div class="tt-row"><span>Needed by</span><span class="tt-val">' + dstr(m.need_by) + '</span></div>' : '');
};

GANTT.dayAt = function (row, e, first) {
  const r = row.getBoundingClientRect();
  return addDays(first, Math.max(0, Math.floor((e.clientX - r.left) / COL_W)));
};

GANTT.dropZone = function (row, line, first) {
  row.addEventListener('dragover', (e) => { if (!PP.canEdit) return; e.preventDefault(); row.classList.add('drag-over'); });
  row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
  row.addEventListener('drop', async (e) => {
    e.preventDefault();
    row.classList.remove('drag-over');
    if (!PP.canEdit) return;
    const sid = e.dataTransfer.getData('schedId'), card = e.dataTransfer.getData('cardId');
    const day = GANTT.dayAt(row, e, first);
    if (sid) {
      const s = PP.data.schedules.find((x) => String(x.id) === sid);
      if (!s) return;
      const grab = parseInt(e.dataTransfer.getData('grab') || '0', 10) || 0;
      const start = addDays(day, -grab);
      if (start === s.start_date && line.id === s.line_id) return;
      try {
        PP.done(await PP.api('PATCH', '/planning/api/schedules/' + sid, { line_id: line.id, start: start }));
      } catch (err) { /* toast shown */ }
    } else if (card) {
      PR.chain = [];
      PR.open(card, line.id, day);
    }
  });
};

/* ---------- bar colour legend (colour = plan status, set by the server) ---------- */
GANTT.stateLabel = function (k) {
  const x = (PP.data.bar_states || []).find((b) => b.key === k);
  return x ? x.label : '';
};
GANTT.legend = function () {
  const el = $('#bar-legend');
  if (!el) return;
  const n = {};
  (PP.data.schedules || []).forEach((s) => { n[s.state] = (n[s.state] || 0) + 1; });
  el.innerHTML = (PP.data.bar_states || []).map((b) => '<span class="bl-item' + (n[b.key] ? '' : ' bl-none') + '"><i style="background:' + b.color + '"></i>' +
    esc(b.label) + (n[b.key] ? ' <b>' + n[b.key] + '</b>' : '') + '</span>').join('');
};

/* ---------- tooltip ---------- */
GANTT.hr = function (h, w) {            // "(from 3h)" / "(to 3h)" — hours into the day
  h = +h || 0;
  return h > 0.5 ? ' <small>(' + w + ' ' + Math.round(h) + 'h)</small>' : '';
};
const TIP = () => $('#tooltip');
GANTT.tip = function (e, s) {
  TIP().innerHTML =
    '<div class="tt-po">' + esc(s.buyer) + (s.po ? ' · PO ' + esc(s.po) : '') + '</div>' +
    '<div class="tt-style">' + esc(s.style) + (s.color ? ' · ' + esc(s.color) : '') + '</div>' +
    '<div class="tt-state" style="--t:' + s.tint + '"><i></i>' + esc(GANTT.stateLabel(s.state)) + '</div>' +
    '<div class="tt-row"><span>Line</span><span class="tt-val">' + esc(s.line) + '</span></div>' +
    '<div class="tt-row"><span>Plan qty</span><span class="tt-val">' + fmt(s.qty) + '</span></div>' +
    '<div class="tt-row"><span>Per day</span><span class="tt-val">' + fmt(s.per_day) + ' pcs</span></div>' +
    '<div class="tt-row"><span>Sewn on this line</span><span class="tt-val">' + fmt(s.achieved) + ' (' + s.pct + '%)</span></div>' +
    '<div class="tt-row"><span>Plan</span><span class="tt-val">' + dstr(s.start_date) + GANTT.hr(s.start_off, 'from') + ' → ' + dstr(s.end_date) + GANTT.hr(s.fe < 1 ? s.end_off : 0, 'to') + '</span></div>' +
    '<div class="tt-row"><span>Ship date</span><span class="tt-val' + (s.late ? ' bad' : '') + '">' + (s.ship_date ? dstr(s.ship_date) : '—') + '</span></div>' +
    (s.frozen ? '<div class="tt-row"><span>Frozen plan (v' + s.base_v + ')</span><span class="tt-val">' + dstr(s.base_start) + ' → ' + dstr(s.base_end) + ' · ' + fmt(s.base_qty) + '</span></div>' +
      '<div class="tt-row"><span>Promised till yesterday</span><span class="tt-val">' + fmt(s.base_todate) + '</span></div>' +
      '<div class="tt-row"><span>End vs frozen plan</span><span class="tt-val' + (s.slip > 0 ? ' bad' : '') + '">' + (s.slip ? (s.slip > 0 ? '+' : '') + s.slip + ' day(s)' : 'on the frozen date') + '</span></div>'
      : '<div class="tt-row"><span>Frozen plan</span><span class="tt-val">not frozen yet</span></div>') +
    GANTT.tnaTip(s.tna) + GANTT.matTip(s.mat) +
    (s.overlap ? '<div class="tt-warn">Overlaps another plan on this line</div>' : '') +
    (s.late ? '<div class="tt-warn">Ends after the ship date</div>' : '');
  TIP().classList.add('show');
  GANTT.moveTip(e);
};
GANTT.moveTip = function (e) {
  const t = TIP(), w = t.offsetWidth || 220, h = t.offsetHeight || 160;
  let x = e.clientX + 14, y = e.clientY - 40;
  if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
  if (y + h > window.innerHeight - 8) y = window.innerHeight - h - 8;
  t.style.left = x + 'px'; t.style.top = Math.max(8, y) + 'px';
};
GANTT.hideTip = function () { TIP().classList.remove('show'); };

/* the line list scrolls together with the rows */
window.addEventListener('DOMContentLoaded', () => {
  const list = $('#lines-list'), sc = $('#gantt-scroll');
  sc.addEventListener('scroll', () => { list.scrollTop = sc.scrollTop; GANTT.hideTip(); });
  $('#gantt-rows').addEventListener('click', (e) => { if (!e.target.closest('.order-block') && GANTT.sel) GANTT.select(GANTT.sel); });
  list.addEventListener('wheel', (e) => { sc.scrollTop += e.deltaY; e.preventDefault(); }, { passive: false });
});
