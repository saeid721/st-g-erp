/* =====================================================================
   PLANNING · Production Calendar
   Working day / Weekend / Holiday + hours, for all lines or one line.
   "Save & Apply" stores the changed days and re-plans every bar in that
   period (start stays, end date follows the new calendar).
   ===================================================================== */
'use strict';

const CAL = { rows: [], lines: [] };

CAL.open = function () {
  if (!$('#cal-from').value) { $('#cal-from').value = PP.today; $('#cal-to').value = addDays(PP.today, 90); }
  $('#cal-overlay').classList.add('open');
  CAL.generate();
};

CAL.generate = async function () {
  const f = $('#cal-from').value, t = $('#cal-to').value;
  if (!f || !t || f > t) { PP.toast('Choose a valid From / To.', 'warn'); return; }
  const line = $('#cal-line-filter').value || '0';
  try {
    const j = await PP.api('GET', '/planning/api/calendar?' + new URLSearchParams({ from: f, to: t, line }).toString());
    CAL.rows = j.rows;
    if (!CAL.lines.length) {
      CAL.lines = j.lines;
      const opts = '<option value="0">All Lines</option>' + j.lines.map((l) => '<option value="' + l.id + '">' + esc(l.code) + '</option>').join('');
      $('#cal-line-filter').innerHTML = opts; $('#ah-line').innerHTML = opts;
      $('#cal-line-filter').value = line;
    }
    $('#bulk-hours-val').value = j.default_hours;
    CAL.render();
  } catch (e) { /* toast shown */ }
};

CAL.render = function () {
  const ro = !PP.canEdit ? ' disabled' : '';
  $('#cal-tbody').innerHTML = CAL.rows.map((r, i) => {
    const cls = r.status === 'Weekend' ? 'cal-row-weekend' : r.status === 'Holiday' ? 'cal-row-holiday' : 'cal-row-working';
    return '<tr class="' + cls + '">' +
      '<td class="cal-d">' + dlong(r.date) + '</td>' +
      '<td style="font-weight:600;color:' + (r.dow === 'Fri' ? '#f97316' : 'inherit') + '">' + r.dow + '</td>' +
      '<td><select class="cal-status-select" onchange="CAL.set(' + i + ',\'status\',this.value)"' + ro + '>' +
        ['Working Day', 'Weekend', 'Holiday'].map((s) => '<option' + (r.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td>' +
      '<td>' + (r.status === 'Working Day'
        ? '<input type="number" class="cal-hours-input" value="' + r.hours + '" min="1" max="24" step="0.5" onchange="CAL.set(' + i + ',\'hours\',this.value)"' + ro + '>'
        : '<span class="mut">—</span>') + '</td>' +
      '<td><input type="text" class="cal-reason-input" value="' + esc(r.reason || '') + '" placeholder="Optional note" onchange="CAL.set(' + i + ',\'reason\',this.value)"' + ro + '></td>' +
      '<td>' + (r.dirty ? '<span class="cal-tag new">changed</span>' : r.custom ? '<span class="cal-tag">saved</span>' : '') + '</td>' +
    '</tr>';
  }).join('');
};

CAL.set = function (i, k, v) {
  const r = CAL.rows[i];
  if (k === 'status') { r.status = v; r.hours = v === 'Working Day' ? (num($('#bulk-hours-val').value) || PP.data.default_hours || 10) : 0; }
  if (k === 'hours') r.hours = num(v);
  if (k === 'reason') r.reason = v;
  r.dirty = true;
  CAL.render();
};

CAL.bulkHours = function () {
  const h = num($('#bulk-hours-val').value);
  if (h <= 0) return;
  CAL.rows.forEach((r) => { if (r.status === 'Working Day' && r.hours !== h) { r.hours = h; r.dirty = true; } });
  CAL.render();
};

CAL.save = async function () {
  const changed = CAL.rows.filter((r) => r.dirty);
  if (!changed.length) { PP.toast('Nothing changed.', 'info'); return; }
  try {
    const j = await PP.api('POST', '/planning/api/calendar', {
      line_id: num($('#cal-line-filter').value),
      rows: changed.map((r) => ({ date: r.date, status: r.status, hours: r.hours, reason: r.reason })),
    });
    CAL.close();
    await PP.done(j);
    const g = $('#gantt-inner'); g.classList.add('flash'); setTimeout(() => g.classList.remove('flash'), 1100);
  } catch (e) { /* toast shown */ }
};

CAL.close = function () { $('#cal-overlay').classList.remove('open'); CAL.closeAddHoliday(); };
CAL.closeOnBg = function (e) { if (e.target.id === 'cal-overlay') CAL.close(); };

/* ---------- add holiday ---------- */
CAL.openAddHoliday = function () {
  $('#ah-date').value = addDays(PP.today, 1);
  $('#ah-name').value = '';
  $('#ah-line').value = $('#cal-line-filter').value || '0';
  $('#add-holiday-popup').classList.add('open');
  setTimeout(() => $('#ah-name').focus(), 40);
};
CAL.closeAddHoliday = function () { $('#add-holiday-popup').classList.remove('open'); };
CAL.confirmAddHoliday = async function () {
  const d = $('#ah-date').value, name = $('#ah-name').value.trim();
  if (!d || !name) { PP.toast('Fill the date and the holiday name.', 'warn'); return; }
  try {
    const j = await PP.api('POST', '/planning/api/calendar', { line_id: num($('#ah-line').value), rows: [{ date: d, status: 'Holiday', hours: 0, reason: name }] });
    CAL.closeAddHoliday();
    PP.toast(j.message);
    await CAL.generate();
    PP.load();
  } catch (e) { /* toast shown */ }
};
