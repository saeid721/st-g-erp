/* Employee file: personal, job, salary (gross -> split by the rule in force), payment; exit. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('hr-boot').textContent || '{}');
  var root = document.getElementById('hr-root'), D = B.doc, NEW = !D, busy = false, ED = B.can_edit && (NEW || D.is_active);
  var H = NEW ? { company_no: 3, job_type: 'Worker', emp_type: 'Probationary', payment_mode: 'CASH', ot_eligible: 1, join_date: B.today } : Object.assign({}, D);
  var SP = null, TAB = 'personal';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function tk(v) { return n(v).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function inp(l, k, o) { o = o || {}; var v = H[k] == null ? '' : (o.num ? trim(H[k]) : H[k]);
    return '<label class="' + (o.cls || '') + '"><span>' + l + (o.req ? ' <em>*</em>' : '') + '</span><input data-h="' + k + '" value="' + esc(v) + '"' + (o.type ? ' type="' + o.type + '"' : '') +
      (o.list ? ' list="' + o.list + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.num ? ' inputmode="decimal"' : '') + (ED ? '' : ' disabled') + '></label>'; }
  function sel(l, k, list, o) { o = o || {}; return '<label class="' + (o.cls || '') + '"><span>' + l + (o.req ? ' <em>*</em>' : '') + '</span><select data-h="' + k + '"' + (ED ? '' : ' disabled') + '>' + (o.empty != null ? '<option value="">' + esc(o.empty) + '</option>' : '') +
    list.map(function (x) { var v = x.v != null ? x.v : x, t = x.t != null ? x.t : x; return '<option value="' + esc(v) + '"' + (String(v) === String(H[k] == null ? '' : H[k]) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>'; }
  var comps = Object.keys(B.companies).map(function (k) { return { v: k, t: B.companies[k] }; });
  var TABS = [['personal', 'Personal'], ['job', 'Job'], ['salary', 'Salary'], ['payment', 'Payment'], ['history', 'Salary history']];
  function body() {
    if (TAB === 'personal') return inp('Employee ID', 'emp_code', { req: 1 }) + inp('Name (English)', 'name', { req: 1, cls: 'span2' }) + inp('নাম (বাংলা)', 'name_bn') +
      sel('Gender', 'gender', B.genders, { req: 1, empty: 'Choose' }) + inp('Date of birth', 'dob', { type: 'date' }) + inp('NID', 'nid', { ph: '10, 13 or 17 digits' }) + inp('Mobile', 'phone', { ph: '01XXXXXXXXX' }) +
      inp("Father's name", 'father_name') + inp("Mother's name", 'mother_name') + inp('Spouse', 'spouse_name') + sel('Blood group', 'blood_group', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], { empty: '—' }) +
      sel('Religion', 'religion', ['Islam', 'Hinduism', 'Christianity', 'Buddhism', 'Other'], { empty: '—' }) + sel('Marital status', 'marital_status', ['Single', 'Married', 'Widowed', 'Divorced'], { empty: '—' }) +
      inp('Present address', 'present_address', { cls: 'span2' }) + inp('Permanent address', 'permanent_address', { cls: 'span2' }) + inp('Emergency contact', 'emergency_contact', { cls: 'span2' });
    if (TAB === 'job') return sel('Company', 'company_no', comps, { req: 1 }) + sel('Job type', 'job_type', B.job_types, { req: 1 }) + sel('Employee type', 'emp_type', B.emp_types, { req: 1 }) +
      inp('Join date', 'join_date', { type: 'date', req: 1 }) + inp('Designation', 'designation', { req: 1, list: 'hr-des', cls: 'span2', ph: 'type to search' }) + inp('Grade', 'grade', { list: 'hr-gr' }) +
      inp('Confirmation date', 'confirm_date', { type: 'date' }) + inp('Section', 'section', { req: 1, list: 'hr-sec' }) + inp('Floor', 'floor') + inp('Line', 'line') +
      inp('Punch machine ID', 'punch_id', { ph: 'user ID on the machine' }) +
      '<label><span>OT</span><div class="hr-rad"><label><input type="checkbox" data-chk="ot_eligible"' + (+H.ot_eligible ? ' checked' : '') + (ED ? '' : ' disabled') + '> Gets overtime</label></div></label>';
    if (TAB === 'salary') {
      var s = SP || (H.current_basic ? H : null);
      return inp('Gross salary (Tk)', 'gross_salary', { req: 1, num: 1 }) + (NEW ? '' : inp('Effective from', 'salary_effective', { type: 'date', ph: 'today' }) + inp('Reason for change', 'salary_reason', { cls: 'span2', ph: 'increment, promotion, correction' })) +
        '<div class="span4 hr-split">' + (s ? [['Basic', s.current_basic], ['House rent', s.house_rent], ['Medical', s.medical], ['Transport', s.transport], ['Food', s.food], ['Gross', s.gross_salary]].map(function (x) {
          return '<div><span>' + x[0] + '</span><b>' + tk(x[1]) + '</b></div>'; }).join('') + (SP && SP.rule_from ? '<p class="small muted">Split by the rule from ' + esc(SP.rule_from) + ' (' + esc(H.job_type) + ').' + (SP.minNote || '') + '</p>' : '') : '<p class="muted">Type the gross to see the split.</p>') + '</div>';
    }
    if (TAB === 'payment') return sel('Salary paid by', 'payment_mode', [{ v: 'BANK', t: 'Bank' }, { v: 'MOBILE', t: 'bKash / Nagad / Rocket' }, { v: 'CASH', t: 'Cash' }], { req: 1 }) +
      (H.payment_mode === 'BANK' ? inp('Bank', 'bank_name', { req: 1 }) + inp('Branch', 'bank_branch') + inp('Account no', 'bank_account', { req: 1 }) : '') +
      (H.payment_mode === 'MOBILE' ? sel('Wallet', 'mfs_type', B.mfs, { req: 1, empty: 'Choose' }) + inp('Wallet number', 'mfs_number', { req: 1, ph: '01XXXXXXXXX' }) : '') +
      (H.payment_mode === 'CASH' ? '<p class="span2 muted">Paid in cash against signature on the pay sheet.</p>' : '');
    if (TAB === 'history') return '<div class="span4"><table class="grid"><thead><tr><th>From</th><th class="num">Gross</th><th class="num">Basic</th><th class="num">House rent</th><th>Grade</th><th>Designation</th><th>Reason</th><th>By</th></tr></thead><tbody>' +
      ((D && D.history) || []).map(function (h) { return '<tr><td>' + esc(h.effective_from) + '</td><td class="num">' + tk(h.gross_salary) + '</td><td class="num">' + tk(h.current_basic) + '</td><td class="num">' + tk(h.house_rent) + '</td><td>' + esc(h.grade || '') + '</td><td>' + esc(h.designation || '') + '</td><td>' + esc(h.reason || '') + '</td><td>' + esc(h.ent_user || '') + '</td></tr>'; }).join('') +
      '</tbody></table>' + (NEW ? '<p class="muted">The joining salary is the first row.</p>' : '') + '</div>';
    return '';
  }
  function render() {
    var acts = '';
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">Save</button>';
    if (!NEW && B.can_edit && D.is_active && D.job_type) acts += '<button type="button" class="btn danger" data-act="exit">Exit (resign / terminate)</button>';
    acts += '<a class="btn" href="/hr/employees">Register</a>';
    root.innerHTML = '<div class="card"><div class="card-b hr-top"><div><div class="hr-id">' + (NEW ? 'New employee' : esc(D.emp_code + ' · ' + D.name)) +
      (!NEW ? ' <span class="pill ' + (D.is_active ? 'ok' : 'no') + '">' + (D.is_active ? 'Active' : esc((D.exit_type || 'Left') + ' ' + (D.resign_date || ''))) + '</span>' : '') + '</div>' +
      '<div class="muted small">' + (!NEW && !D.job_type ? 'This employee is in the Masters list without an HR file yet - fill Job, Salary and Payment and save.' : 'Fields marked * are required. Salary is split by the rule in force on its date.') + '</div></div>' +
      '<div class="hr-acts">' + acts + '</div></div>' + (!NEW && !D.is_active && D.exit_note ? '<div class="card-b small">Exit note: ' + esc(D.exit_note) + '</div>' : '') + '</div>' +
      '<div class="card"><div class="hr-tabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (TAB === t[0]) + '" class="' + (TAB === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card-b hr-f">' + body() + '</div></div>' +
      '<datalist id="hr-des">' + B.jobtitles.map(function (j) { return '<option value="' + esc(j.jobtitle) + '">' + esc((j.job_type_name || '') + (j.grade ? ' · ' + j.grade : '')) + '</option>'; }).join('') + '</datalist>' +
      '<datalist id="hr-sec">' + B.sections.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>' +
      '<datalist id="hr-gr">' + B.grades.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>';
  }
  function get(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function post(u, b) { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  var T;
  function loadSplit() {
    if (!n(H.gross_salary)) { SP = null; return; }
    get('/hr/api/split?gross=' + encodeURIComponent(H.gross_salary) + '&job_type=' + encodeURIComponent(H.job_type || 'Worker') + '&grade=' + encodeURIComponent(H.grade || '') + '&company=' + (H.company_no || '') + '&on=' + (H.salary_effective || (NEW ? H.join_date : B.today) || B.today))
      .then(function (j) { if (!j.ok) { SP = null; toast(j.msg, 'error', 'Salary'); return; } SP = j; if (j.min && j.min[0]) SP.minNote = ' Grade minimum ' + tk(j.min[0]) + (n(H.gross_salary) < n(j.min[0]) ? ' - this gross is BELOW it.' : '.'); if (TAB === 'salary') { var a = document.activeElement && document.activeElement.getAttribute('data-h'); render(); if (a) { var el = root.querySelector('[data-h="' + a + '"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } } });
  }
  root.addEventListener('input', function (e) { var h = e.target.getAttribute('data-h'); if (!h) return; H[h] = e.target.value; if (h === 'gross_salary' || h === 'salary_effective') { clearTimeout(T); T = setTimeout(loadSplit, 300); } });
  root.addEventListener('change', function (e) {
    var t = e.target, h = t.getAttribute('data-h');
    if (t.hasAttribute('data-chk')) { H[t.getAttribute('data-chk')] = t.checked ? 1 : 0; return; }
    if (!h) return; H[h] = t.value;
    if (h === 'designation') { var j = B.jobtitles.filter(function (x) { return x.jobtitle === t.value; })[0]; if (j) { if (j.grade && !H.grade) H.grade = j.grade; if (j.job_type_name && B.job_types.indexOf(j.job_type_name) >= 0) H.job_type = j.job_type_name; render(); } }
    if (h === 'payment_mode') render();
    if (h === 'job_type' || h === 'grade' || h === 'company_no') loadSplit();
  });
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { TAB = tb.getAttribute('data-tab'); render(); return; }
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    var go = function (u, b, after) { busy = true; post(u, b).then(function (j) { busy = false; if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'save') go('/hr/employees/api/save', Object.assign({}, H, { history: undefined }), function (j) { location.href = '/hr/employees/' + j.id; });
    if (act === 'exit') {
      var d = prompt('Last working date (YYYY-MM-DD):', B.today); if (!d) return;
      var ty = prompt('Why does the employee leave? Type one: ' + B.exit_types.join(' / '), 'Resigned'); if (!ty) return;
      var note = prompt('Note (optional):', '') || '';
      go('/hr/employees/' + D.id + '/exit', { resign_date: d, exit_type: ty, exit_note: note });
    }
  });
  var st = document.createElement('style');
  st.textContent = '.hr-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.hr-id{font-size:18px;font-weight:700}.hr-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.hr-tabs{display:flex;gap:2px;border-bottom:1px solid #e2e8f0;padding:0 12px;overflow-x:auto}.hr-tabs button{border:0;background:none;padding:12px 14px;font:inherit;font-size:14px;color:#475569;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}' +
    '.hr-tabs button.on{color:#3730a3;border-color:#4f46e5;font-weight:600}.hr-tabs button:focus-visible{outline:2px solid #4f46e5}' +
    '.hr-f{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 12px}.hr-f>label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.hr-f .span2{grid-column:span 2}.hr-f .span4{grid-column:1/-1}.hr-f input,.hr-f select{width:100%}' +
    '.hr-rad{padding:7px 0;font-size:13px;color:#0f172a}.hr-rad input{width:auto}.hr-split{display:flex;gap:10px;flex-wrap:wrap}.hr-split>div{background:#f1f5f9;border-radius:8px;padding:10px 14px;min-width:120px}.hr-split span{display:block;font-size:12px;color:#64748b}.hr-split b{font-size:18px}' +
    '.hr-split div:last-of-type{background:#eef2ff}.pill{padding:2px 8px;border-radius:10px;font-size:12px;font-weight:600}.pill.ok{background:#dcfce7;color:#166534}.pill.no{background:#fee2e2;color:#991b1b}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.hr-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
  if (H.gross_salary) loadSplit();
})();
