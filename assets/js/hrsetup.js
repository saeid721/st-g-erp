/* HR Setup: every list is a table; each row saves on its own (Save), a blank last row adds one. Nothing is deleted: untick Active. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('hs-boot').textContent || '{}');
  var root = document.getElementById('hs-root'), ED = B.can_edit, TAB = B.tab || 'org';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k) { if (window.ShToast) window.ShToast(m, k); else alert(m); }
  var JT = ['Worker', 'Office Staff', 'Management'];
  var depts = B.departments.filter(function (d) { return d.active_flag; }).map(function (d) { return { v: d.id, t: d.dept_name }; });
  var comps = Object.keys(B.companies).map(function (k) { return { v: k, t: B.companies[k] }; });
  var wd = B.weekdays.map(function (w, i) { return { v: i, t: w }; });
  var L = {
    department: { title: 'Departments', rows: B.departments, cols: [['dept_name', 'Department', 'text'], ['sort_order', 'Order', 'num'], ['sections', 'Sections', 'ro'], ['active_flag', 'Active', 'check']] },
    section: { title: 'Sections', note: 'Employees and the manpower budget pick their section from this list. Tick "Has lines" where people are budgeted line by line (sewing).', rows: B.sections,
      cols: [['section_name', 'Section', 'text'], ['department_id', 'Department', 'sel', depts], ['has_lines', 'Has lines', 'check'], ['sort_order', 'Order', 'num'], ['active_flag', 'Active', 'check']] },
    grade: { title: 'Grades', rows: B.grades, cols: [['grade', 'Grade', 'text'], ['job_type', 'Job type', 'sel', JT], ['sort_order', 'Order', 'num'], ['active_flag', 'Active', 'check']] },
    designation: { title: 'Designations', note: 'Each designation carries its job type and grade; the employee file and the budget take them from here.', rows: B.designations,
      cols: [['jobtitle', 'Designation', 'text'], ['job_type_name', 'Job type', 'sel', JT], ['grade', 'Grade', 'sel', [''].concat(B.grades.filter(function (g) { return g.active_flag; }).map(function (g) { return g.grade; }))], ['active_flag', 'Active', 'check']] },
    shift: { title: 'Shifts', rows: B.shifts, cols: [['shift_name', 'Shift', 'text'], ['in_time', 'In', 'time'], ['out_time', 'Out', 'time'], ['break_minutes', 'Break (min)', 'num'], ['late_after_minutes', 'Late after (min)', 'num'], ['night_shift', 'Night shift', 'check'], ['active_flag', 'Active', 'check']] },
    weekly: { title: 'Weekly holiday', note: 'A new row with a later date replaces the earlier one from that date.', rows: B.weekly, addOnly: true,
      cols: [['company_no', 'Company', 'sel', comps], ['weekday', 'Weekly holiday', 'sel', wd], ['effective_from', 'From', 'date']] },
    holiday: { title: 'Holiday calendar', note: 'Festival and public holidays with pay. Company 0 = both companies.', rows: B.holidays,
      cols: [['holiday_date', 'Date', 'date'], ['holiday_name', 'Holiday', 'text'], ['holiday_type', 'Type', 'sel', B.holiday_types], ['company_no', 'Company', 'sel', [{ v: 0, t: 'Both' }].concat(comps)], ['active_flag', 'Active', 'check']] },
    leave: { title: 'Leave types', note: 'Days per year, or "earn 1 day per N days worked" for earned leave. Law reference is a note for the auditor.', rows: B.leaves,
      cols: [['leave_code', 'Code', 'text'], ['leave_name', 'Leave', 'text'], ['days_per_year', 'Days / year', 'num'], ['earn_per_days', 'Earn 1 per N days', 'num'], ['paid', 'Paid', 'check'], ['carry_forward', 'Carry fwd', 'check'],
        ['max_carry_days', 'Max carry', 'num'], ['needs_certificate', 'Certificate', 'check'], ['female_only', 'Women only', 'check'], ['min_service_days', 'Min service (days)', 'num'], ['law_ref', 'Law reference', 'text'], ['active_flag', 'Active', 'check']] },
    head: { title: 'Allowances and deductions', note: 'Leave the amount empty where it differs by person; the pay sheet asks for it each month.', rows: B.heads,
      cols: [['head_code', 'Code', 'text'], ['head_name', 'Name', 'text'], ['head_kind', 'Kind', 'sel', B.head_kinds], ['calc_method', 'Worked out', 'sel', B.calc], ['amount', 'Amount (Tk)', 'num'], ['applies_to', 'For', 'sel', B.applies], ['note', 'Note', 'text'], ['active_flag', 'Active', 'check']] }
  };
  var TABS = [['org', 'Departments & sections', ['department', 'section']], ['jobs', 'Designations & grades', ['grade', 'designation']], ['time', 'Shifts & holidays', ['shift', 'weekly', 'holiday']],
              ['leave', 'Leave policy', ['leave']], ['pay', 'Allowances & deductions', ['head']]];
  var Q = {};
  function cell(kind, c, r, ri) {
    var k = c[0], ty = c[2], v = r[k], dis = ED ? '' : ' disabled', a = ' data-kind="' + kind + '" data-r="' + ri + '" data-k="' + k + '" aria-label="' + esc(c[1]) + '"';
    if (ty === 'ro') return esc(v == null ? '' : v);
    if (ty === 'check') return '<input type="checkbox"' + a + ((ri === 'new' ? (k === 'active_flag' || k === 'paid') : +v) ? ' checked' : '') + dis + '>';
    if (ty === 'sel') return '<select' + a + dis + '>' + c[3].map(function (o) { var ov = o.v != null ? o.v : o, ot = o.t != null ? o.t : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(ot) + '</option>'; }).join('') + '</select>';
    return '<input' + a + ' type="' + (ty === 'num' ? 'text' : ty) + '"' + (ty === 'num' ? ' inputmode="decimal" class="num"' : '') + ' value="' + esc(ty === 'num' ? trim(v) : v) + '"' + dis + '>';
  }
  function table(kind) {
    var cfg = L[kind];
    var rows = cfg.rows.map(function (r, i) { return '<tr class="' + (r.active_flag === 0 ? 'off' : '') + '">' + cfg.cols.map(function (c) { return '<td>' + cell(kind, c, r, i) + '</td>'; }).join('') +
      '<td>' + (ED && !cfg.addOnly ? '<button type="button" class="btn sm" data-save="' + kind + '" data-r="' + i + '">Save</button>' : '') + '</td></tr>'; }).join('');
    var add = ED ? '<tr class="new">' + cfg.cols.map(function (c) { return '<td>' + (c[2] === 'ro' ? '' : cell(kind, c, Q[kind] || {}, 'new')) + '</td>'; }).join('') + '<td><button type="button" class="btn sm btn-primary" data-save="' + kind + '" data-r="new">Add</button></td></tr>' : '';
    return '<div class="card"><div class="card-h"><h3>' + esc(cfg.title) + '</h3><span class="muted small">' + cfg.rows.length + '</span></div>' + (cfg.note ? '<div class="card-b small muted">' + esc(cfg.note) + '</div>' : '') +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid hs-grid"><thead><tr>' + cfg.cols.map(function (c) { return '<th>' + esc(c[1]) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' + rows + add + '</tbody></table></div></div></div>';
  }
  function render() {
    var t = TABS.filter(function (x) { return x[0] === TAB; })[0];
    root.innerHTML = '<div class="card"><div class="hs-tabs" role="tablist">' + TABS.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x[0] === TAB) + '" class="' + (x[0] === TAB ? 'on' : '') + '" data-tab="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<a class="hs-link" href="/hr/salary-rules">Salary rules and grade minimums →</a></div></div>' + t[2].map(table).join('');
  }
  function rowOf(kind, ri) {
    var src = ri === 'new' ? {} : Object.assign({}, L[kind].rows[+ri]);
    root.querySelectorAll('[data-kind="' + kind + '"][data-r="' + ri + '"]').forEach(function (el) { src[el.getAttribute('data-k')] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; });
    if (ri === 'new') delete src.id;
    return src;
  }
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { TAB = tb.getAttribute('data-tab'); history.replaceState(null, '', '?tab=' + TAB); render(); return; }
    var b = e.target.closest('[data-save]'); if (!b) return;
    var kind = b.getAttribute('data-save'), ri = b.getAttribute('data-r'), row = rowOf(kind, ri);
    b.disabled = true;
    fetch('/hr/setup/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: kind, row: row }), credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (j) { b.disabled = false; toast(j.msg, j.ok ? 'ok' : 'error'); if (j.ok) setTimeout(function () { location.reload(); }, 500); else if (ri === 'new') Q[kind] = row; })
      .catch(function () { b.disabled = false; toast('No connection to the server.', 'error'); });
  });
  var st = document.createElement('style');
  st.textContent = '.hs-tabs{display:flex;gap:2px;padding:0 12px;border-bottom:1px solid #e2e8f0;overflow-x:auto;align-items:center}.hs-tabs button{border:0;background:none;padding:12px 14px;font:inherit;font-size:14px;color:#475569;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}' +
    '.hs-tabs button.on{color:#3730a3;border-color:#4f46e5;font-weight:600}.hs-tabs button:focus-visible{outline:2px solid #4f46e5}.hs-link{margin-left:auto;font-size:13px;white-space:nowrap}' +
    '.hs-grid input,.hs-grid select{width:100%;min-width:60px;padding:4px 6px;font-size:13px}.hs-grid input[type=checkbox]{width:auto;min-width:0}.hs-grid input.num{max-width:90px;text-align:right}.hs-grid tr.off td{opacity:.55}.hs-grid tr.new td{background:#f8fafc}';
  document.head.appendChild(st);
  render();
})();
