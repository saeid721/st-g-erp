/* =====================================================================
   PLANNING · Edit Plan
   Change line, start, qty, SMV, efficiency, man power, hours, learning
   curve or a manual pcs/day. "Apply" keeps the typed End Date,
   "Process & Update" calculates the End Date from the calendar.
   ===================================================================== */
'use strict';

const EP = { s: null, t: null };

EP.open = function (sid) {
  const s = PP.data.schedules.find((x) => x.id === sid);
  if (!s) return;
  EP.s = s;
  $('#ep-title').textContent = s.style;
  $('#ep-subtitle').textContent = 'Edit Plan · ' + s.buyer + (s.po ? ' · PO ' + s.po : '');
  $('#ep-line').innerHTML = PP.data.lines.map((l) => '<option value="' + l.id + '"' + (l.id === s.line_id ? ' selected' : '') + '>' + esc(l.code) + ' · ' + esc(l.floor) + '</option>').join('');
  $('#ep-po').value = s.style + (s.po ? ' / ' + s.po : '');
  $('#ep-buyer').value = s.buyer;
  $('#ep-qty').value = s.qty;
  $('#ep-start').value = s.start_date;
  $('#ep-del').value = s.end_date;
  $('#ep-smv').value = num(s.smv).toFixed(2);
  $('#ep-eff').value = s.eff;
  $('#ep-mp').value = s.mp;
  $('#ep-wh').value = s.wh;
  $('#ep-lc').value = String(s.lc >= 1 ? 1 : s.lc);
  if (!$('#ep-lc').value) $('#ep-lc').value = '1';
  $('#ep-lead').value = s.lead_day || 0;
  $('#ep-sewlead').value = s.sew_lead || 0;
  $('#ep-override-chk').checked = !!s.per_day_manual;
  $('#ep-daily-override').value = s.per_day_manual || '';
  $('#editplan-overlay').classList.add('open');
  EP.recalc();
};

EP.vals = function () {
  const manual = $('#ep-override-chk').checked ? num($('#ep-daily-override').value) : 0;
  return {
    sched_id: EP.s.id, line_id: num($('#ep-line').value), start: $('#ep-start').value, qty: num($('#ep-qty').value),
    smv: num($('#ep-smv').value), eff: num($('#ep-eff').value), mp: num($('#ep-mp').value), wh: num($('#ep-wh').value),
    lc: num($('#ep-lc').value) || 1, lead_day: num($('#ep-lead').value), sew_lead: num($('#ep-sewlead').value), per_day_manual: manual,
  };
};

EP.recalc = function () {
  const on = $('#ep-override-chk').checked;
  $('#ep-daily-override').disabled = !on;
  clearTimeout(EP.t);
  EP.t = setTimeout(async () => {
    if (!EP.s) return;
    const v = EP.vals();
    $('#ep-efficiency').textContent = v.eff ? v.eff + '%' : '—';
    $('#ep-total-qty').textContent = v.qty ? fmt(v.qty) : '—';
    try {
      const r = await fetch('/planning/api/preview', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }).then((x) => x.json());
      if (!EP.s) return;
      $('#ep-auto-daily').value = r.auto ? fmt(r.auto) + ' pcs/day' : '—';
      $('#ep-daily-out').textContent = r.per_day ? fmt(r.per_day) : '—';
      $('#ep-total-days').textContent = r.workdays || '—';
      $('#ep-end-date').textContent = r.end ? dstr(r.end) : '—';
      $('#ep-estend').value = r.end || '';
      $('#ep-workdays').value = r.workdays ? r.workdays + ' working days' : '';
      $('#ep-inputdate').value = r.input_date || '';
      $('#ep-daily-note').textContent = v.lc < 1 ? '· learning curve: day 1 at ' + Math.round(v.lc * 100) + '%, day 2 at ' + Math.round((1 + v.lc) * 50) + '%' : '';
      let cum = 0;
      $('#ep-daily-tbody').innerHTML = (r.days || []).map((x) => {
        cum = x.cum;
        const st = x.date === PP.today ? ['⬤ Today', '#4f46e5', '#eef0ff'] : x.date < PP.today ? ['✓ Past', '#059669', '#f8fafc'] : ['○ Upcoming', '#94a3b8', '#fff'];
        const pct = v.qty ? Math.min(100, Math.round(cum * 100 / v.qty)) : 0;
        return '<tr style="background:' + st[2] + '"><td class="m b">' + dstr(x.date) + '</td><td class="mut">' + x.dow + '</td>' +
          '<td class="r m b acc">' + fmt(x.target) + '</td><td class="r m">' + fmt(x.cum) + '</td>' +
          '<td class="r"><span class="minibar"><i style="width:' + pct + '%"></i></span> ' + pct + '%</td>' +
          '<td style="color:' + st[1] + ';font-weight:600;font-size:10px">' + st[0] + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="mut c">Fill SMV, efficiency, man power and hours.</td></tr>';
    } catch (e) { /* ignore */ }
  }, 180);
};

EP.apply = async function (process) {
  if (!EP.s) return;
  const v = EP.vals();
  if (!v.qty || v.qty <= 0) { PP.toast('Plan qty must be more than 0.', 'warn'); return; }
  const body = { line_id: v.line_id, start: v.start, qty: v.qty, smv: v.smv, eff: v.eff, mp: v.mp, wh: v.wh, lc: v.lc,
    lead_day: v.lead_day, sew_lead: v.sew_lead, per_day_manual: v.per_day_manual, mode: process ? 'process' : 'apply' };
  if (!process) body.end = $('#ep-del').value;
  try {
    const j = await PP.api('PATCH', '/planning/api/schedules/' + EP.s.id, body);
    EP.close();
    PP.done(j);
  } catch (e) { /* toast shown */ }
};

EP.close = function () { $('#editplan-overlay').classList.remove('open'); EP.s = null; };
EP.closeOnBg = function (e) { if (e.target.id === 'editplan-overlay') EP.close(); };

window.addEventListener('DOMContentLoaded', () => {
  ['#ep-line', '#ep-start', '#ep-qty', '#ep-smv', '#ep-eff', '#ep-mp', '#ep-wh', '#ep-lc', '#ep-lead', '#ep-override-chk', '#ep-daily-override'].forEach((s) => {
    $(s).addEventListener('input', EP.recalc); $(s).addEventListener('change', EP.recalc);
  });
});
