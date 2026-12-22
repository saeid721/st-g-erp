/* Manpower Budget: grid of section / line / designation / head count / average gross; ladder Draft -> Submitted -> FM -> MD. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('mp-boot').textContent || '{}');
  var root = document.getElementById('mp-root'), D = B.doc, NEW = !D, busy = false;
  var ED = B.can_edit && (NEW || D.status_no === 1);
  var H = NEW ? { company_no: 3, budget_year: B.year + 1, note: '' } : { id: D.id, note: D.note || '' };
  var L = NEW ? [{}] : D.lines.map(function (l) { return Object.assign({}, l); });
  var SEC = {}; B.sections.forEach(function (s) { SEC[s.name] = s; });
  var DES = {}; B.designations.forEach(function (d) { DES[d.name] = d; });
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function tk(v) { return n(v).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function trim(v) { var t = String(v == null ? '' : v); return /^-?\d+\.\d+$/.test(t) ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function tot() { var q = 0, c = 0; L.forEach(function (l) { q += Math.round(n(l.budget_qty)); c += Math.round(n(l.budget_qty)) * n(l.avg_gross); }); return { q: q, c: c }; }
  function lineOpts(l) { return '<option value="">—</option>' + B.lines.map(function (x) { return '<option value="' + x.id + '"' + (String(x.id) === String(l.line_id || '') ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join(''); }
  function row(l, i) {
    var sec = SEC[l.section], des = DES[l.designation], cost = Math.round(n(l.budget_qty)) * n(l.avg_gross);
    if (!ED) return '<tr><td>' + (i + 1) + '</td><td class="small">' + esc(l.department || '') + '</td><td>' + esc(l.section) + '</td><td>' + esc(l.line_name || '') + '</td><td>' + esc(l.designation) + '</td><td class="small">' + esc((l.job_type || '') + (l.grade ? ' · ' + l.grade : '')) + '</td><td class="num"><b>' + (l.budget_qty || 0) + '</b></td><td class="num">' + tk(l.avg_gross) + '</td><td class="num">' + tk(l.monthly_cost) + '</td><td class="small">' + esc(l.remarks || '') + '</td><td></td></tr>';
    return '<tr><td>' + (i + 1) + '</td><td class="small">' + esc(sec ? sec.dept || '' : '') + '</td><td><input list="mp-sec" data-i="' + i + '" data-k="section" value="' + esc(l.section || '') + '" aria-label="Section line ' + (i + 1) + '"></td>' +
      '<td>' + (sec && sec.lines ? '<select data-i="' + i + '" data-k="line_id" aria-label="Line ' + (i + 1) + '">' + lineOpts(l) + '</select>' : '<span class="muted small">—</span>') + '</td>' +
      '<td><input list="mp-des" data-i="' + i + '" data-k="designation" value="' + esc(l.designation || '') + '" aria-label="Designation line ' + (i + 1) + '"></td><td class="small">' + esc(des ? (des.job_type || '') + (des.grade ? ' · ' + des.grade : '') : '') + '</td>' +
      '<td class="num"><input class="num" data-i="' + i + '" data-k="budget_qty" value="' + esc(l.budget_qty == null ? '' : l.budget_qty) + '" inputmode="numeric" aria-label="Head count line ' + (i + 1) + '">' + (l.in_post != null ? '<div class="small muted">now ' + l.in_post + '</div>' : '') + '</td>' +
      '<td class="num"><input class="num" data-i="' + i + '" data-k="avg_gross" value="' + esc(trim(l.avg_gross)) + '" inputmode="decimal" aria-label="Average gross line ' + (i + 1) + '"></td><td class="num" data-cost="' + i + '">' + tk(cost) + '</td>' +
      '<td><input data-i="' + i + '" data-k="remarks" value="' + esc(l.remarks || '') + '" aria-label="Remarks line ' + (i + 1) + '"></td><td><button type="button" class="btn sm" data-act="del" data-i="' + i + '" aria-label="Remove line ' + (i + 1) + '">✕</button></td></tr>';
  }
  function render() {
    var acts = '', t = tot();
    if (ED) acts += '<button type="button" class="btn btn-primary" data-act="save">Save draft</button>';
    if (!NEW && B.step) acts += '<button type="button" class="btn btn-primary" data-act="advance">' + esc(B.step.label) + '</button>';
    if (!NEW && ((D.status_no === 2 && B.role === 'factory_manager') || (D.status_no === 3 && B.role === 'md'))) acts += '<button type="button" class="btn danger" data-act="back">Send back</button>';
    if (!NEW && D.status_no === 4 && B.can_edit) acts += '<button type="button" class="btn" data-act="revise">New revision</button>';
    acts += '<a class="btn" href="/hr/manpower">Register</a>';
    var steps = !NEW ? '<div class="mp-steps">' + [['Draft', D.ent_user], ['Submitted', D.submit_by], ['FM approved', D.fm_by], ['MD approved', D.md_by]].map(function (s, i) {
      return '<span class="' + (D.status_no > i + 1 || (D.status_no === 4 && i === 3) ? 'done' : D.status_no === i + 1 ? 'now' : '') + '">' + s[0] + (s[1] ? ' · ' + esc(s[1]) : '') + '</span>'; }).join('') + '</div>' : '';
    root.innerHTML = '<div class="card"><div class="card-b mp-top"><div><div class="mp-id">' + (NEW ? 'New manpower budget' : esc(D.doc_no) + ' <span class="pill st' + D.status_no + '">' + esc(D.approval_status) + '</span>') + '</div>' +
      (NEW ? '<div class="muted small">Approved head count per section, line and designation for the year. Fill from today\'s head count, then change it.</div>' : steps) + '</div><div class="mp-acts">' + acts + '</div></div>' +
      (!NEW && D.return_note && D.status_no === 1 ? '<div class="card-b"><div class="flash error" style="margin:0">Sent back: ' + esc(D.return_note) + '</div></div>' : '') +
      '<div class="card-b mp-f">' + (NEW ? '<label><span>Company <em>*</em></span><select data-h="company_no">' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (String(H.company_no) === k ? ' selected' : '') + '>' + B.companies[k] + '</option>'; }).join('') + '</select></label>' +
        '<label><span>Year <em>*</em></span><input data-h="budget_year" value="' + esc(H.budget_year) + '" inputmode="numeric"></label>' : '<label><span>Company</span><div class="mp-ro">' + esc(B.companies[D.company_no]) + '</div></label><label><span>Year · revision</span><div class="mp-ro">' + D.budget_year + ' · R' + D.revision_no + '</div></label>') +
        '<label class="span2"><span>Note</span><input data-h="note" value="' + esc(H.note) + '"' + (ED ? '' : ' disabled') + '></label>' +
        '<div class="mp-k"><div><span>Head count</span><b id="mp-q">' + t.q.toLocaleString('en-US') + '</b></div><div><span>Monthly cost (Tk)</span><b id="mp-c">' + tk(t.c) + '</b></div></div></div></div>' +
      '<div class="card"><div class="card-h"><h3>Budget lines</h3>' + (ED ? '<button type="button" class="btn sm" data-act="add">Add line</button><button type="button" class="btn sm" data-act="fill">Fill from today\'s head count</button>' : '') + '</div>' +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid mp-grid"><thead><tr><th>SL</th><th>Department</th><th>Section</th><th>Line</th><th>Designation</th><th>Type · grade</th><th class="num">Head count</th><th class="num">Avg gross</th><th class="num">Monthly cost</th><th>Remarks</th><th></th></tr></thead><tbody>' +
      L.map(row).join('') + '</tbody></table></div></div></div>' +
      (!NEW && D.revisions.length > 1 ? '<div class="card"><div class="card-h"><h3>Revisions</h3></div><div class="card-b">' + D.revisions.map(function (r) { return '<a class="btn sm' + (r.id === D.id ? ' btn-primary' : '') + '" href="/hr/manpower/' + r.id + '">' + esc(r.doc_no) + ' · ' + esc(r.approval_status) + '</a>'; }).join(' ') + '</div></div>' : '') +
      '<datalist id="mp-sec">' + B.sections.map(function (s) { return '<option value="' + esc(s.name) + '">' + esc(s.dept || '') + '</option>'; }).join('') + '</datalist>' +
      '<datalist id="mp-des">' + B.designations.map(function (d) { return '<option value="' + esc(d.name) + '">' + esc((d.job_type || '') + (d.grade ? ' · ' + d.grade : '')) + '</option>'; }).join('') + '</datalist>';
  }
  function retotal() { var t = tot(); var q = document.getElementById('mp-q'), c = document.getElementById('mp-c'); if (q) q.textContent = t.q.toLocaleString('en-US'); if (c) c.textContent = tk(t.c); }
  function post(u, b) { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}), credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  root.addEventListener('input', function (e) {
    var t = e.target, h = t.getAttribute('data-h'), i = t.getAttribute('data-i');
    if (h) { H[h] = t.value; return; }
    if (i == null) return;
    var k = t.getAttribute('data-k'); L[+i][k] = t.value;
    if (k === 'budget_qty' || k === 'avg_gross') { var c = root.querySelector('[data-cost="' + i + '"]'); if (c) c.textContent = tk(Math.round(n(L[+i].budget_qty)) * n(L[+i].avg_gross)); retotal(); }
  });
  root.addEventListener('change', function (e) { var t = e.target, i = t.getAttribute('data-i'); if (i == null) { if (t.getAttribute('data-h')) H[t.getAttribute('data-h')] = t.value; return; } var k = t.getAttribute('data-k'); L[+i][k] = t.value; if (k === 'section' || k === 'designation') { if (k === 'section' && !(SEC[t.value] && SEC[t.value].lines)) L[+i].line_id = ''; render(); } });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || busy) return;
    var act = a.getAttribute('data-act');
    if (act === 'add') { L.push({}); render(); return; }
    if (act === 'del') { L.splice(+a.getAttribute('data-i'), 1); if (!L.length) L.push({}); render(); return; }
    var go = function (u, b, after) { busy = true; post(u, b).then(function (j) { busy = false; if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; } toast(j.msg, 'ok'); setTimeout(function () { if (after) after(j); else location.reload(); }, 700); }).catch(function () { busy = false; toast('No connection to the server.', 'error'); }); };
    if (act === 'fill') {
      var co = NEW ? H.company_no : D.company_no;
      fetch('/hr/manpower/api/headcount?company=' + co, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j.rows.length) { toast('No employee with an HR file in this company yet.', 'error'); return; }
        var have = {}; L.forEach(function (l) { if (l.section) have[l.section + '|' + (l.line_id || '') + '|' + l.designation] = l; });
        j.rows.forEach(function (r) { var k = r.section + '|' + (r.line_id || '') + '|' + r.designation; if (have[k]) have[k].in_post = r.in_post; else L.push(r); });
        L = L.filter(function (l) { return l.section || l.designation || n(l.budget_qty); }); if (!L.length) L.push({});
        render(); toast(j.rows.length + ' group(s) from today\'s head count. Change the head count to the approved plan.', 'ok');
      });
    }
    if (act === 'save') go('/hr/manpower/api/save', Object.assign({}, H, { lines: L }), function (j) { location.href = '/hr/manpower/' + j.id; });
    if (act === 'advance') { var q = window.ShConfirm ? window.ShConfirm(B.step.label + ' this manpower budget?', { title: B.step.label, yes: B.step.label }) : Promise.resolve(confirm(B.step.label + '?')); q.then(function (ok) { if (ok) go('/hr/manpower/' + D.id + '/advance', { seen_status: D.status_no }); }); }
    if (act === 'back') { var note = prompt('Why does it go back to HR?'); if (note) go('/hr/manpower/' + D.id + '/back', { note: note }); }
    if (act === 'revise') go('/hr/manpower/' + D.id + '/revise', {}, function (j) { location.href = '/hr/manpower/' + j.id; });
  });
  var st = document.createElement('style');
  st.textContent = '.mp-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.mp-id{font-size:18px;font-weight:700}.mp-acts{display:flex;gap:8px;flex-wrap:wrap}' +
    '.mp-f{display:grid;grid-template-columns:repeat(5,1fr);gap:10px 12px;align-items:end}.mp-f label{display:flex;flex-direction:column;font-size:12px;color:#475569;gap:3px}.mp-f .span2{grid-column:span 2}.mp-f input,.mp-f select{width:100%}' +
    '.mp-ro{padding:6px 8px;background:#f1f5f9;border-radius:6px;font-size:13px}.mp-k{display:flex;gap:10px;grid-column:1/-1}.mp-k>div{background:#eef2ff;border-radius:8px;padding:8px 14px}.mp-k span{display:block;font-size:12px;color:#64748b}.mp-k b{font-size:20px}' +
    '.mp-grid input,.mp-grid select{width:100%;min-width:90px;padding:4px 6px;font-size:13px}.mp-grid input.num{max-width:90px;min-width:60px;text-align:right}' +
    '.mp-steps{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.mp-steps span{font-size:12px;padding:3px 10px;border-radius:12px;background:#f1f5f9;color:#64748b}.mp-steps .done{background:#dcfce7;color:#166534}.mp-steps .now{background:#eef2ff;color:#3730a3;font-weight:600}' +
    '.pill{padding:2px 8px;border-radius:10px;font-size:12px;background:#eef2ff;color:#3730a3;font-weight:600}.pill.st2{background:#fef9c3;color:#854d0e}.pill.st3{background:#ffedd5;color:#9a3412}.pill.st4{background:#dcfce7;color:#166534}.btn.danger{color:#b91c1c}' +
    '@media(max-width:900px){.mp-f{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
  render();
})();
