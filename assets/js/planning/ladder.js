/* =====================================================================
   PLANNING · Ladder Plan (Plan Target)
   Plan status of every plan of the order + day-by-day targets.
   Achieved = real sewing output of this line for this order (ERP).
   Targets can be typed per day or set for all coming days; Save stores them
   and the end date follows. Split / Production Settle / Bal. Plan Adjust.
   ===================================================================== */
'use strict';

const LP = { sid: null, d: null, rows: [], modeVal: 'split' };

LP.open = async function (sid) {
  LP.sid = sid;
  try {
    const j = await PP.api('GET', '/planning/api/schedules/' + sid + '/ladder');
    LP.d = j;
    LP.rows = j.days.map((r) => Object.assign({}, r));
    LP.render();
    $('#lp-overlay').classList.add('open');
  } catch (e) { /* toast shown */ }
};

LP.render = function () {
  const j = LP.d, s = j.sched, o = j.order;
  $('#lp-sub').textContent = o.buyer + ' · ' + o.style_no + (o.po_no ? ' · PO ' + o.po_no : '') + ' · line ' + j.line.code;
  const lcTxt = s.lc >= 1 ? (Math.round(s.lc) <= 1 ? '1 day (peak from day 1)' : Math.round(s.lc) + ' days to peak') : Math.round(s.lc * 100) + '% → 100% (old)';
  $('#lp-info-grid').innerHTML = [
    ['Style', o.style_no], ['Color', o.color || '—'], ['Line', j.line.code], ['Plan Qty', fmt(s.qty)],
    ['Pcs / Day', fmt(s.per_day)], ['SMV · Eff', num(s.smv).toFixed(2) + ' · ' + s.eff + '%'], ['Man Power · Hours', s.mp + ' · ' + s.wh + ' h'],
    ['Learning Curve', lcTxt], ['Start Date', dlong(s.start_date)], ['Finish Date', dlong(s.end_date)],
    ['Ship Date', o.ship_date ? dlong(o.ship_date) : '—'], ['Status', s.status === 'settled' ? 'Settled' : 'Planned'],
  ].map((x) => '<div class="lp-info-item"><div class="lp-info-label">' + x[0] + '</div><div class="lp-info-val">' + esc(x[1]) + '</div></div>').join('');

  // plan status: every plan of this order
  const cuttable = o.allowed;
  $('#lp-status-tbody').innerHTML = j.plans.map((p) =>
    '<tr class="' + (p.this ? 'lp-this' : '') + '">' +
      '<td class="b">' + esc(p.line) + (p.this ? ' <span class="lp-me">this</span>' : '') + '</td><td class="num">' + dstr(p.start) + '</td><td class="num">' + dstr(p.end) + '</td>' +
      '<td>' + esc(o.color || '—') + '</td><td>' + (p.status === 'settled' ? '<span class="lp-tag set">Settled</span>' : '<span class="lp-tag">Planned</span>') + '</td>' +
      '<td class="num">' + fmt(o.order_qty) + '</td><td class="num">' + num(o.extra_pct) + '%</td><td class="num lp-blue">' + fmt(cuttable) + '</td>' +
      '<td class="num lp-blue">' + fmt(o.cut) + '</td><td class="num b">' + fmt(p.qty) + '</td><td class="num">' + (p.this ? fmt(o.to_plan) : '') + '</td>' +
      '<td class="num ' + (p.achieved ? 'lp-green' : '') + '">' + (p.achieved ? fmt(p.achieved) : '') + '</td>' +
      '<td class="num ' + (p.bal < 0 ? 'lp-red' : '') + '">' + fmt(p.bal) + '</td>' +
      '<td class="pp-edit">' + (p.this ? '<input class="lp-editable" type="number" id="lp-split" min="1" placeholder="qty" style="width:70px">' : '') + '</td>' +
    '</tr>').join('');
  const tp = j.plans.reduce((a, p) => a + p.qty, 0), ta = j.plans.reduce((a, p) => a + p.achieved, 0);
  $('#lp-status-tfoot').innerHTML = '<tr><td colspan="9" class="r mut">TOTAL (all plans of this order)</td><td class="num b">' + fmt(tp) + '</td><td class="num">' + fmt(o.to_plan) +
    '</td><td class="num lp-green">' + fmt(ta) + '</td><td class="num">' + fmt(tp - ta) + '</td><td class="pp-edit"></td></tr>';
  LP.renderDays();
};

LP.renderDays = function () {
  let ct = 0, ca = 0;
  LP.rows.forEach((r) => { ct += r.target; ca += r.achieved; r.cum = ct; r.cum_ach = ca; r.bal = r.target - r.achieved; r.cum_bal = ca - ct; });
  $('#lp-daily-tbody').innerHTML = LP.rows.map((r, i) => {
    const cls = r.today ? 'lp-row-today' : r.past ? 'lp-row-achieve' : r.dow === 'SUN' ? 'lp-row-sun' : '';
    const editable = PP.canEdit && !r.past && !r.extra;
    return '<tr class="' + cls + (r.extra ? ' lp-extra' : '') + '">' +
      '<td class="num b">' + dstr(r.date) + '</td><td class="b">' + r.dow + '</td><td class="num">' + (r.extra ? '+' : r.day_no) + '</td><td class="num">' + LP.hrs(r) + '</td>' +
      '<td>' + (editable ? '<input class="lp-editable' + (r.edited ? ' edited' : '') + '" type="number" min="0" value="' + r.target + '" onchange="LP.setT(' + i + ',this.value)">'
        : '<span class="num">' + fmt(r.target) + '</span>') + '</td>' +
      '<td class="num b">' + fmt(r.cum) + '</td>' +
      '<td class="num ' + (r.achieved ? 'lp-green' : '') + '">' + (r.achieved ? fmt(r.achieved) : (r.past ? '0' : '')) + '</td>' +
      '<td class="num ' + (r.cum_ach ? 'lp-green' : '') + '">' + (r.cum_ach ? fmt(r.cum_ach) : '') + '</td>' +
      '<td class="num ' + (r.past || r.today ? (r.bal > 0 ? 'lp-orange' : r.bal < 0 ? 'lp-green' : '') : '') + '">' + (r.past || r.today ? fmt(r.bal) : '') + '</td>' +
      '<td class="num ' + (r.past || r.today ? (r.cum_bal >= 0 ? 'lp-green' : 'lp-red') : '') + '">' + (r.past || r.today ? fmt(r.cum_bal) : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="10" class="c mut">No working day in this plan.</td></tr>';
  const last = LP.rows[LP.rows.length - 1] || { cum: 0, cum_ach: 0 };
  const diff = last.cum - LP.d.sched.qty;
  $('#lp-daily-tfoot').innerHTML = '<tr><td colspan="5" class="r mut">TOTAL</td><td class="num b">' + fmt(last.cum) + '</td><td class="num lp-green">' + fmt(last.cum_ach) +
    '</td><td></td><td colspan="2" class="' + (diff ? 'lp-red' : 'mut') + '">' + (diff ? (diff > 0 ? '+' : '') + fmt(diff) + ' vs plan qty — Save moves the end date' : 'Targets = plan qty') + '</td></tr>';
};

LP.setT = function (i, v) { LP.rows[i].target = Math.max(0, Math.round(num(v))); LP.rows[i].edited = true; LP.renderDays(); };
LP.setAll = function () {
  const v = Math.round(num($('#lp-set-target').value));
  if (v <= 0) { PP.toast('Type the target qty first.', 'warn'); return; }
  LP.rows.forEach((r) => { if (!r.past && !r.extra) { r.target = v; r.edited = true; } });
  LP.renderDays();
};
LP.reset = async function () {
  const ok = await PP.confirm('Remove the typed targets and go back to the calculated ones?', { title: 'Auto targets', yes: 'Reset' });
  if (!ok) return;
  try { const j = await PP.api('POST', '/planning/api/schedules/' + LP.sid + '/targets', { targets: {} }); PP.toast(j.message); await LP.open(LP.sid); PP.load(); } catch (e) { /* shown */ }
};

LP.save = async function () {
  const t = {};
  LP.rows.forEach((r) => { if (r.edited && !r.extra) t[r.date] = r.target; });
  // keep earlier typed targets that are still in the list
  LP.d.days.forEach((r) => { if (r.edited && !(r.date in t)) t[r.date] = r.target; });
  try {
    const j = await PP.api('POST', '/planning/api/schedules/' + LP.sid + '/targets', { targets: t });
    LP.close(); PP.done(j);
  } catch (e) { /* toast shown */ }
};

LP.mode = function (v) { LP.modeVal = v; $('#lp-act-btn').textContent = v === 'settle' ? 'Settle' : 'Split'; };
LP.act = async function () {
  if (LP.modeVal === 'settle') {
    const ok = await PP.confirm('Set this plan to what the line really sewed (' + fmt(LP.d.sched && LP.d.plans.find((p) => p.this).achieved) + ' pcs)? The rest goes back to Pending Orders.', { title: 'Production settle', yes: 'Settle' });
    if (!ok) return;
    try { const j = await PP.api('POST', '/planning/api/schedules/' + LP.sid + '/settle'); LP.close(); PP.done(j); } catch (e) { /* shown */ }
    return;
  }
  const q = Math.round(num(($('#lp-split') || {}).value));
  if (q <= 0) { PP.toast('Type the Split Qty in the highlighted row first.', 'warn'); return; }
  try { const j = await PP.api('POST', '/planning/api/schedules/' + LP.sid + '/split', { qty: q }); LP.close(); PP.done(j); } catch (e) { /* shown */ }
};
LP.adjust = function () { if (!PP.adjOk()) return; const sid = LP.sid; LP.close(); ADJ.open(sid); };
LP.balAdjust = async function () {
  try { const j = await PP.api('POST', '/planning/api/schedules/' + LP.sid + '/baladjust'); LP.close(); PP.done(j); } catch (e) { /* shown */ }
};

LP.print = function () {
  const j = LP.d, s = j.sched, o = j.order;
  const w = window.open('', '_blank');
  if (!w) { PP.toast('Allow pop-ups to print.', 'warn'); return; }
  const rows = LP.rows.map((r) => '<tr><td>' + r.date + '</td><td>' + r.dow + '</td><td>' + LP.hrs(r) + '</td><td class="r">' + fmt(r.target) + '</td><td class="r">' + fmt(r.cum) +
    '</td><td class="r">' + (r.achieved ? fmt(r.achieved) : '') + '</td><td class="r">' + (r.cum_ach ? fmt(r.cum_ach) : '') + '</td></tr>').join('');
  w.document.write('<html><head><title>Daily target · ' + esc(o.style_no) + '</title><style>body{font-family:Segoe UI,Arial;font-size:12px;margin:24px}' +
    'h2{margin:0}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #ccd;padding:4px 8px}th{background:#0f2747;color:#fff}.r{text-align:right}</style></head><body>' +
    '<h2>Daily Sewing Target — line ' + esc(j.line.code) + '</h2><div>' + esc(o.buyer) + ' · ' + esc(o.style_no) + (o.po_no ? ' · PO ' + esc(o.po_no) : '') +
    ' · plan ' + fmt(s.qty) + ' pcs · ' + fmt(s.per_day) + ' pcs/day · ' + s.start_date + ' → ' + s.end_date + '</div>' +
    '<table><tr><th>Date</th><th>Day</th><th>Hours</th><th>Target</th><th>Cum. target</th><th>Achieved</th><th>Cum. achieved</th></tr>' + rows + '</table>' +
    '<script>window.onload=function(){window.print()}<\/script></body></html>');
  w.document.close();
};

LP.close = function () { $('#lp-overlay').classList.remove('open'); LP.sid = null; };
LP.closeOnBg = function (e) { if (e.target.id === 'lp-overlay') LP.close(); };

/* hours are shown as whole numbers; the exact part-day hours are only used in the calculation */
LP.hrs = function (r) { return String(Math.round(+r.hours || 0)); };
