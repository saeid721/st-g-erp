/* =====================================================================
   PLANNING · Production Properties
   Opens when an order card is dropped on a line + day. Values are filled
   from the ERP (SMV from the Order Sheet, manpower + efficiency from the
   line's last 14 days). Live numbers come from /planning/api/preview, so
   they follow the production calendar exactly like the saved plan will.
   ===================================================================== */
'use strict';

const PR = { st: null, t: null, chain: [] };

PR.open = function (key, lineId, day) {
  const p = PEND.get(String(key));
  const line = PP.lines[lineId];
  if (!p || !line) return;
  PR.st = { order: p, line: line };
  PR.mode(false);
  $('#p-lc').value = PR.lcDefault();
  $('#props-meta-row').innerHTML = [['Line', line.code], ['Buyer', p.buyer], ['Style', p.style], ['PO', p.po || '—'],
    ['Ship', p.ship_date ? dlong(p.ship_date) : '—']].map((x) => '<div class="props-meta-chip">' + x[0] + ': <strong>' + esc(x[1]) + '</strong></div>').join('');
  $('#props-auto-fields').innerHTML = [
    ['Line', line.code + ' · ' + line.floor], ['Buyer', p.buyer], ['Style', p.style + (p.color ? ' · ' + p.color : '')],
    ['PO Number', p.po || '—'], ['Ship Date', p.ship_date ? dlong(p.ship_date) : '—'],
    ['Order Qty + %', fmt(p.qty)], ['Already planned', fmt(p.qty - p.order_to_plan)],
    [p.kind === 'part' ? 'This piece' : p.kind === 'merge' ? 'Merged · to plan' : 'Left to plan', fmt(p.to_plan)],
    p.kind === 'merge' ? ['POs (back to back)', p.members.map((m) => m.style + (m.po ? ' PO ' + m.po : '') + ': ' + fmt(m.to_plan)).join(' · ')] : null,
    ['Line avg (14 days)', (line.out ? fmt(line.out) + ' pcs/d · ' : '') + (line.mp ? line.mp + ' MP · ' : '') + (line.eff ? line.eff + '%' : 'no data')],
  ].filter(Boolean).map((x) => '<div class="props-field"><div class="props-field-label">' + x[0] + '</div><div class="props-field-val">' + esc(x[1]) + '</div></div>').join('');

  $('#p-start').value = day;
  $('#p-qty').value = p.to_plan;
  $('#p-smv').value = p.smv ? num(p.smv).toFixed(2) : '';
  $('#p-mp').value = line.mp || '';
  $('#p-eff').value = line.eff ? Math.round(line.eff) : 65;
  $('#p-wh').value = PP.data.default_hours || 10;
  PR.tmode = 'eff'; PR.sync();
  $('#props-hint').innerHTML = !line.mp ? '⚠ This line has no sewing data in the last 14 days — type the planned man power.' :
    'Man power and efficiency are this line\'s real 14-day average. Change them if the plan is different.';
  $('#props-overlay').classList.add('open');
  PR.recalc();
  PR.focusTarget();
};

/* peak target/day = MP x WH x 60 / SMV x Eff%  — the user types the target OR the efficiency */
PR.tmode = 'eff';
PR.sync = function () {
  const smv = num($('#p-smv').value), mp = num($('#p-mp').value), wh = num($('#p-wh').value);
  const mins = mp * wh * 60;
  if (!smv || !mins) return;
  if (PR.tmode === 'target') {
    const t = num($('#p-target').value);
    $('#p-eff').value = t ? (Math.round(t * smv * 10000 / mins) / 100) : '';
  } else {
    const e = num($('#p-eff').value);
    $('#p-target').value = e ? Math.round(mins / smv * e / 100) : '';
  }
  $('#p-eff').classList.toggle('pr-calc', PR.tmode === 'target');
  $('#p-target').classList.toggle('pr-calc', PR.tmode !== 'target');
};

/* learning curve = days to reach the peak target (1..4); the last one used is the default for new plans */
PR.lcDefault = function () {
  let v = null;
  try { v = localStorage.getItem('pp_lc_days'); } catch (e) { /* no storage */ }
  return ['1', '2', '3', '4'].includes(v) ? v : '1';
};
PR.lcDays = function (lc) {             // old plans kept a factor (0.9 ...): show the nearest day count
  lc = +lc || 1;
  if (lc >= 1) return String(Math.min(4, Math.round(lc)));
  return lc >= 0.95 ? '1' : lc >= 0.85 ? '2' : lc >= 0.7 ? '3' : '4';
};
PR.lcText = function (n) {
  n = +n || 1;
  if (n <= 1) return 'Peak target from day 1';
  const a = [];
  for (let i = 1; i <= n; i++) a.push('D' + i + ' ' + Math.round(i * 100 / n) + '%');
  return a.join(' · ');
};

/* edit mode: the same pop-up opens for a plan bar (right-click → Edit Plan) */
PR.mode = function (edit) {
  document.querySelectorAll('#props-panel .pr-edit-only').forEach((e) => { e.style.display = edit ? '' : 'none'; });
  $('#props-title').textContent = edit ? 'Edit Plan' : 'Production Properties';
  $('#props-sub').textContent = edit ? 'Change the values — the plan is recalculated with the production calendar'
    : 'Check the values, then place the order on the line';
  $('#pr-go').innerHTML = edit ? '💾 Update Plan' : '⚙ Process → Place on Gantt';
};

PR.edit = function (sid) {
  const s = PP.data.schedules.find((x) => x.id === sid);
  if (!s) return;
  const line = PP.lines[s.line_id] || { id: s.line_id, code: s.line, floor: '' };
  PR.chain = [];
  PR.st = { edit: s, line: line, order: { id: s.order_id, to_plan: (s.to_plan || 0) + s.qty, ship_date: s.ship_date, kind: 'order' } };
  PR.mode(true);
  $('#props-meta-row').innerHTML = [['Line', s.line], ['Buyer', s.buyer], ['Style', s.style], ['PO', s.po || '—'],
    ['Ship', s.ship_date ? dlong(s.ship_date) : '—']].map((x) => '<div class="props-meta-chip">' + x[0] + ': <strong>' + esc(x[1]) + '</strong></div>').join('');
  $('#props-auto-fields').innerHTML = [
    ['Buyer', s.buyer], ['Style', s.style + (s.color ? ' · ' + s.color : '')], ['PO Number', s.po || '—'],
    ['Ship Date', s.ship_date ? dlong(s.ship_date) : '—'], ['Order Qty + %', fmt(s.allowed || s.order_qty)],
    ['This plan', fmt(s.qty) + ' pcs · ' + dstr(s.start_date) + ' → ' + dstr(s.end_date)],
    ['Sewn on this line', fmt(s.achieved) + ' (' + s.pct + '%)'], ['Still to plan (order)', fmt(s.to_plan || 0)],
  ].map((x) => '<div class="props-field"><div class="props-field-label">' + x[0] + '</div><div class="props-field-val">' + esc(x[1]) + '</div></div>').join('');
  $('#p-line').innerHTML = PP.data.lines.map((l) => '<option value="' + l.id + '"' + (l.id === s.line_id ? ' selected' : '') + '>' + esc(l.code) + ' · ' + esc(l.floor) + '</option>').join('');
  $('#p-start').value = s.start_date;
  $('#p-qty').value = s.qty;
  $('#p-smv').value = num(s.smv).toFixed(2);
  $('#p-eff').value = s.eff;
  $('#p-mp').value = s.mp;
  $('#p-wh').value = s.wh;
  $('#p-lc').value = PR.lcDays(s.lc);
  PR.tmode = s.per_day_manual ? 'target' : 'eff';
  if (s.per_day_manual) $('#p-target').value = s.per_day_manual;
  PR.sync();
  $('#props-hint').innerHTML = '';
  $('#props-overlay').classList.add('open');
  PR.recalc();
  PR.focusTarget();
};

PR.vals = function () {
  const ed = PR.st.edit;
  return {
    sched_id: ed ? ed.id : null,
    order_id: PR.st.order.id, line_id: ed ? num($('#p-line').value) : PR.st.line.id, start: $('#p-start').value,
    part_id: PR.st.order.part_id || null, merge_id: PR.st.order.merge_id || null, _key: PR.st.order.key,
    qty: num($('#p-qty').value), smv: num($('#p-smv').value), eff: num($('#p-eff').value), mp: num($('#p-mp').value),
    wh: num($('#p-wh').value), lc: num($('#p-lc').value) || 1,
    per_day_manual: PR.tmode === 'target' ? Math.round(num($('#p-target').value)) : 0,
  };
};

PR.recalc = function () {
  clearTimeout(PR.t);
  PR.t = setTimeout(async () => {
    if (!PR.st) return;
    const v = PR.vals();
    if (!v.smv || !v.mp || !v.eff || !v.wh || !v.qty || !v.start) {
      ['#pc-qty-day', '#pc-end-date', '#pc-input-days', '#pc-start-date'].forEach((s) => { $(s).textContent = '—'; });
      $('#pc-warn').textContent = 'Fill SMV, man power, efficiency, hours and qty.';
      $('#pr-go').disabled = true;
      return;
    }
    try {
      const r = await fetch('/planning/api/preview', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }).then((x) => x.json());
      if (!PR.st) return;
      $('#pc-qty-day').textContent = r.per_day ? fmt(r.per_day) + ' pcs' : '—';
      $('#pc-end-date').textContent = r.end ? dlong(r.end) : '—';
      $('#pc-input-days').textContent = r.workdays ? r.workdays + ' working days' : '—';
      $('#pc-start-date').textContent = PR.lcText(v.lc);
      $('#pc-days').innerHTML = (r.days || []).length ? '<table><tr><th>Day</th>' + r.days.map((x) => '<td>' + dstr(x.date) + '</td>').join('') + '</tr>' +
        '<tr><th>Target</th>' + r.days.map((x) => '<td><b>' + fmt(x.target) + '</b></td>').join('') + '</tr>' +
        '<tr><th>Hours</th>' + r.days.map((x) => '<td>' + Math.round(x.hours) + '</td>').join('') + '</tr></table>' : '';
      const w = [];
      if (r.start_off > 0) w.push('Hour plan: the previous style ends part-way through ' + dlong(r.start) + ' — this style starts right after it, same day.');
      else if (r.start && r.start !== v.start) w.push('The previous style uses the whole of ' + dlong(v.start) + ' — this style starts on ' + dlong(r.start) + '.');
      if (r.cal_status && r.cal_status.status !== 'Working Day') w.push('The start day is a ' + r.cal_status.status.toLowerCase() + (r.cal_status.reason ? ' (' + r.cal_status.reason + ')' : '') + ' — work starts the next working day.');
      if (r.end && PR.st.order.ship_date && r.end > PR.st.order.ship_date) w.push('Ends after the ship date (' + dlong(PR.st.order.ship_date) + ').');
      if (!PR.st.edit && v.qty > PR.st.order.to_plan) w.push('Plan qty is more than ' + (PR.st.order.kind === 'part' ? 'this piece' : 'the balance to plan') + ' (' + fmt(PR.st.order.to_plan) + ').');
      if (PR.chain.length) w.push('Next: ' + PR.chain.length + ' more ticked card(s) will follow on this line.');
      $('#pc-warn').innerHTML = w.map((x) => '⚠ ' + esc(x)).join('<br>');
      $('#pr-go').disabled = !r.per_day;
    } catch (e) { /* ignore - next input retries */ }
  }, 180);
};

PR.process = async function () {
  if (!PR.st) return;
  const v = PR.vals();
  if (!v.qty || v.qty <= 0) { PP.toast('Plan qty must be more than 0.', 'warn'); return; }
  try { localStorage.setItem('pp_lc_days', String(v.lc)); } catch (e) { /* no storage */ }
  if (PR.st.edit) {                     // Edit Plan: recalculate this bar with the calendar
    try {
      const j = await PP.api('PATCH', '/planning/api/schedules/' + PR.st.edit.id, { line_id: v.line_id, start: v.start, qty: v.qty,
        smv: v.smv, eff: v.eff, mp: v.mp, wh: v.wh, lc: v.lc, per_day_manual: v.per_day_manual, mode: 'process' });
      PR.close();
      PP.done(j);
    } catch (e) { /* toast shown */ }
    return;
  }
  try {
    const j = await PP.api('POST', '/planning/api/schedules', v);
    const line = PR.st.line.id, next = PR.chain.shift();
    PR.st = null; $('#props-overlay').classList.remove('open');
    PEND.sel.delete(v._key);
    await PP.done(j);
    // ticked cards: the next one starts the day after this one ends, on the same line
    if (next && PEND.get(next)) PR.open(next, line, j.end || v.start)   /* same day: it starts at the hour the last one ends */;
    else { PR.chain = []; PEND.sel.clear(); PEND.render(); }
  } catch (e) { /* toast shown */ }
};

/* the cursor goes straight to Plan Target (text selected, so typing replaces it) */
PR.focusTarget = function () {
  setTimeout(() => { const t = $('#p-target'); t.focus(); t.select(); }, 80);
};

PR.close = function () { $('#props-overlay').classList.remove('open'); PR.st = null; PR.chain = []; };
PR.closeOnBg = function (e) { if (e.target.id === 'props-overlay') PR.close(); };

window.addEventListener('DOMContentLoaded', () => {
  // plan target <-> plan efficiency: type either one, the other is worked out
  $('#p-eff').addEventListener('input', () => { PR.tmode = 'eff'; PR.sync(); });
  $('#p-target').addEventListener('input', () => { PR.tmode = 'target'; PR.sync(); });
  ['#p-smv', '#p-mp', '#p-wh'].forEach((s) => $(s).addEventListener('input', () => PR.sync()));
  ['#p-line', '#p-start', '#p-qty', '#p-smv', '#p-eff', '#p-target', '#p-mp', '#p-wh', '#p-lc'].forEach((s) => {
    $(s).addEventListener('input', PR.recalc); $(s).addEventListener('change', PR.recalc);
  });
  $('#props-panel').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); PR.process(); } });
});
