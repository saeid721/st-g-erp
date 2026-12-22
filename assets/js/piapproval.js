/* PI Approval (16-Dec-2026): the PI of a new order goes Merchant -> A/C Holder -> Audit -> Management -> Commercial.
   The server decides who may press what (erp/pi.py); this page only shows it. */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('pa-boot').textContent || '{}');
  var root = document.getElementById('pa-root'), R = [], D = null, busy = false, sel = B.open || 0;
  var F = { company: '', scope: B.open ? 'all' : 'me', supplier: '', job: '' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function has(v) { return v != null && v !== ''; }
  function f2(v) { return has(v) ? n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'; }
  function f3(v) { return has(v) ? n(v).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 }) : '—'; }
  function pct(v) { return has(v) ? (n(v) > 0 ? '+' : '') + n(v).toFixed(2) + '%' : '—'; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function steps(st) {       /* st = the PI's status; a chip is done when its own status is reached */
    var now = false;
    return '<div class="steps">' + B.steps.map(function (s) {
      var done = st >= s[0], cls = done ? 'd' : (!now ? 'n' : ''); if (!done) now = true;
      return '<i' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(s[1]) + (done ? ' ✓' : '') + '</i>'; }).join('') + '</div>';
  }
  function nextName(st) { for (var i = 0; i < B.steps.length; i++) if (B.steps[i][0] > st) return { me: B.steps[i][1], to: (B.steps[i + 1] || [])[1] }; return {}; }
  function load(keep) {
    var q = Object.keys(F).map(function (k) { return k + '=' + encodeURIComponent(F[k]); }).join('&');
    fetch('/merch/pi-approval/api?' + q, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      R = j.rows || []; if (!keep && !sel && R.length) sel = R[0].id;
      if (sel && !B.open && !R.some(function (x) { return x.id === sel; })) sel = R.length ? R[0].id : 0;
      render(); one();
    }).catch(function () { root.innerHTML = '<p class="flash error">No connection to the ERP.</p>'; });
  }
  function one() {
    if (!sel) { D = null; render(); return; }
    fetch('/merch/pi-approval/api/' + sel, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { D = j.ok ? j : null; if (!j.ok) toast(j.msg, 'warn'); render(); });
  }
  function kv(l, ok, txt) { return '<div class="kv"><span>' + l + '</span><span class="' + (ok ? 'ok' : 'bad') + '">' + txt + '</span></div>'; }
  function detail() {
    if (!D) return '';
    var p = D.pi, c = D.checks, nx = nextName(p.status_no);
    var rows = c.rows.map(function (r) {
      var chip = r.budget_rate == null ? '<span class="chip">no budget rate</span>' : r.over_budget ? '<span class="chip y">above budget rate</span>' : '<span class="chip g">OK</span>';
      return '<tr><td><a href="/merch/booking/' + r.booking_id + '" target="_blank">' + esc(r.booking_no) + '</a></td><td title="' + esc(r.desc || '') + '">' + esc(r.item || '') + '</td><td class="num">' + f2(r.qty) + ' ' + esc(r.uom || '') + '</td><td class="num">' + f3(r.budget_rate) +
        '</td><td class="num">' + f3(r.rate) + '</td><td class="num">' + f3(r.pi_rate) + '</td><td class="num"' + (r.last ? ' title="' + esc(r.last.supplier + ' · ' + r.last.date + ' · per ' + r.last.unit) + '"' : '') + '>' + (r.last ? f3(r.last.rate) : '—') + '</td><td class="num">' + f2(r.amount) + '</td><td>' + chip + '</td></tr>'; }).join('');
    var dec;
    if (D.next && D.can && p.status_no > 1) dec = '<label for="pa-note">Note <span class="muted">(must for Send back)</span></label><textarea id="pa-note" placeholder="Write the reason"></textarea><div class="bar" style="margin-top:10px"><button type="button" class="btn" data-act="pass">' +
      (nx.to ? 'Pass to ' + esc(nx.to) : 'Receive the PI') + '</button><button type="button" class="btn" data-act="back">Send back</button></div>';
    else if (!D.next) dec = '<p class="ok" style="margin:0 0 8px">Received by Commercial. A BBLC can be opened.</p>';
    else if (p.status_no === 1) dec = '<p class="muted" style="margin:0 0 8px">Draft: the merchant submits it from the <a href="/merch/pi/' + p.id + '">PI page</a>.</p>';
    else dec = '<p class="muted" style="margin:0 0 8px">' + (D.maker ? 'You made this PI, so another person must pass this step.' : 'This PI waits for ' + esc(nx.me || '') + '.') + '</p>';
    return '<div class="two"><div class="card"><div class="card-h">' + esc(p.pi_id || p.pi_no) + ' · ' + (p.status_no === 4 ? 'Audit check' : 'Rate check') + '</div><div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Booking</th><th>Item</th><th class="num">Qty</th><th class="num">Budget rate</th><th class="num">Booking rate</th>' +
      '<th class="num" title="The supplier\'s PI value spread over the booking lines">PI rate</th><th class="num">Last purchase</th><th class="num">PI $</th><th>Check</th></tr></thead><tbody>' + (rows || '<tr><td colspan="9" class="muted">No booking line.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card-b">' + kv('PI value against bookings (limit ' + esc(c.limit) + '%)', !c.over, has(c.diff_pct) ? pct(c.diff_pct) + (c.over ? ' · above the limit' : ' · within limit') : '—') +
        (p.diff_reason ? '<div class="kv"><span>Reason for the difference</span><span>' + esc(p.diff_reason) + '</span></div>' : '') +
        kv('Supplier same as the booking', c.same_supplier, c.same_supplier ? 'Yes' : 'No') + kv('PI copy attached', !!c.attach, c.attach ? '<a href="/static/' + esc(c.attach) + '" target="_blank">1 file · View</a>' : 'Not attached') +
        '<div class="kv"><span>Made by</span><span>' + esc(p.ent_user || '—') + '</span></div></div></div>' +
      '<div class="card"><div class="card-h">Decision</div><div class="card-b">' + dec + '<div style="margin-top:14px"><label>History</label>' +
        D.history.map(function (h) { return '<div class="kv"><span>' + esc(h.user_id) + ' · ' + esc(h.action) + '</span><span class="muted">' + esc(String(h.at || '').slice(0, 16)) + '</span></div>'; }).join('') + '</div>' +
        '<p class="muted small">BBLC can be opened only after Commercial receives the PI.</p></div></div></div>';
  }
  function opt(list, v) { return list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function render() {
    root.innerHTML = '<div class="card"><div class="card-b bar"><select data-f="company" style="width:150px" aria-label="Company">' + opt([['', 'All companies']].concat(Object.keys(B.companies).map(function (k) { return [k, B.companies[k]]; })), F.company) + '</select>' +
      '<select data-f="scope" style="width:190px" aria-label="Which PIs">' + opt([['me', 'Waiting for me'], ['open', 'Not received yet'], ['all', 'All']], F.scope) + '</select>' +
      '<input data-f="supplier" style="width:170px" placeholder="Supplier" value="' + esc(F.supplier) + '"><input data-f="job" style="width:120px" placeholder="Job No" value="' + esc(F.job) + '"><button type="button" class="btn" data-act="show">Show</button><span class="sp"></span><span class="muted small">New orders only. Old PIs stay as they are.</span></div>' +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>PI No</th><th>Supplier</th><th>Job No</th><th>Merchant</th><th class="num">Booking $</th><th class="num">PI $</th><th class="num">Diff</th><th>Step</th></tr></thead><tbody>' +
      (R.length ? R.map(function (r) { return '<tr data-row="' + r.id + '" style="cursor:pointer' + (r.id === sel ? ';background:#f3f4f6' : '') + '"><td><b>' + esc(r.pi_id || r.pi_no) + '</b></td><td>' + esc(r.sup_name || '') + '</td><td>' + esc(r.job_nos || '') + '</td><td>' + esc(r.merchandiser || '') + '</td><td class="num">' + f2(r.book_total) +
        '</td><td class="num">' + f2(r.pi_value) + '</td><td class="num' + (r.over ? ' bad' : '') + '">' + pct(r.diff_pct) + '</td><td>' + steps(r.status_no) + '</td></tr>'; }).join('')
        : '<tr><td colspan="8" class="muted">' + (F.scope === 'me' ? 'No PI waits for you.' : 'No PI found.') + '</td></tr>') + '</tbody></table></div></div></div>' + detail();
  }
  function post(u, b) {
    if (busy) return; busy = true;
    fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      busy = false;
      if (!j.ok && j.code === 'NOTE_NEEDED') { toast(j.msg, 'warn', 'Note needed'); var t = document.getElementById('pa-note'); if (t) t.focus(); return; }
      if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
      toast(j.msg, 'ok'); load(true);
    }).catch(function () { busy = false; toast('No connection to the ERP.', 'error'); });
  }
  root.addEventListener('input', function (e) { var k = e.target.getAttribute('data-f'); if (k) F[k] = e.target.value; });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.getAttribute('data-f')) load(); });
  root.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'), r = e.target.closest('[data-row]');
    if (!a && r) { sel = +r.getAttribute('data-row'); D = null; one(); return; }
    if (!a) return;
    var act = a.getAttribute('data-act'), note = (document.getElementById('pa-note') || {}).value || '';
    if (act === 'show') { B.open = 0; sel = 0; load(); return; }
    if (act === 'pass') post('/merch/pi/' + D.pi.id + '/advance', { seen_status: D.pi.status_no, note: note });
    if (act === 'back') { if (!note.trim()) { toast('Write why the PI goes back.', 'warn', 'Note needed'); document.getElementById('pa-note').focus(); return; } post('/merch/pi/' + D.pi.id + '/send-back', { seen_status: D.pi.status_no, note: note }); }
  });
  load();
})();
