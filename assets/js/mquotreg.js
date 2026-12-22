/* Quotation Register (16-Dec-2026). */
(function () {
  'use strict';
  var B = JSON.parse(document.getElementById('qr-boot').textContent || '{}');
  var root = document.getElementById('qr-root'), R = [], busy = false, F = { company: '', status: '', buyer: '', style: '', from: '', to: '' };
  var TABS = [['', 'All'], [1, 'Draft'], [2, 'Waiting Merch Manager'], [3, 'Waiting Management'], [4, 'Approved'], [5, 'Confirmed by buyer'], [0, 'Lost']];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = parseFloat(v); return isFinite(x) ? x : 0; }
  function f3(v) { return v == null || v === '' ? '—' : n(v).toFixed(3); }
  function day(d) { var p = String(d || '').split('-'); return p.length === 3 ? p[2] + '-' + MON[+p[1] - 1] + '-' + p[0] : '—'; }
  function toast(m, k, t) { if (window.ShToast) window.ShToast(m, k, t); else alert(m); }
  function b(a, i, t) { return '<button type="button" class="btn sm" data-act="' + a + '" data-i="' + i + '">' + t + '</button> '; }
  function acts(r, i) {
    var o = '';
    if ((r.status_no === 2 || r.status_no === 3) && r.can) o += b('step', i, 'Approve') + b('back', i, 'Send back');
    if (r.status_no === 4 && r.can) o += b('step', i, 'Buyer confirmed');
    if (r.status_no === 5 && !r.merch_id && B.can_edit) o += b('order', i, 'Make order');
    if ((r.status_no === 4 || r.status_no === 0) && B.can_edit) o += b('offer', i, 'New offer');
    if (r.merch_id) o += '<a href="/order-sheet/merch/entry/' + r.merch_id + '">Job ' + esc(r.our_ref) + '</a>';
    if (r.status_no === 1) o += '<a class="btn sm" href="/merch/quotation/' + r.id + '">Open</a>';
    return o || '—';
  }
  function load() {
    fetch('/merch/quotation/api/register?' + Object.keys(F).map(function (k) { return k + '=' + encodeURIComponent(F[k]); }).join('&'), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (j) { R = j.rows || []; render(); }).catch(function () { toast('No connection to the ERP.', 'error'); });
  }
  function inp(k, w, ph, type) { return '<input data-f="' + k + '" style="width:' + w + 'px" placeholder="' + ph + '" aria-label="' + ph + '"' + (type ? ' type="' + type + '" title="' + ph + '"' : '') + ' value="' + esc(F[k]) + '">'; }
  function render() {
    root.innerHTML = '<div class="card"><div class="card-b tabs" style="padding-bottom:0" role="tablist">' + TABS.map(function (t) { return '<span role="tab" tabindex="0" data-tab="' + t[0] + '"' + (String(F.status) === String(t[0]) ? ' class="on" aria-selected="true"' : '') + '>' + t[1] + '</span>'; }).join('') + '</div>' +
      '<div class="card-b bar"><select data-f="company" style="width:150px" aria-label="Company"><option value="">All companies</option>' + Object.keys(B.companies).map(function (k) { return '<option value="' + k + '"' + (F.company === k ? ' selected' : '') + '>' + esc(B.companies[k]) + '</option>'; }).join('') + '</select>' +
      inp('buyer', 160, 'Buyer') + inp('style', 150, 'Style') + inp('from', 140, 'From date', 'date') + inp('to', 140, 'To date', 'date') + '<button type="button" class="btn" data-act="show">Show</button><span class="sp"></span>' + (B.can_edit ? '<a class="btn" href="/merch/quotation/new">New quotation</a>' : '') + '</div>' +
      '<div class="card-b flush"><div class="tablewrap"><table class="grid"><thead><tr><th>Qtn No</th><th>Date</th><th>Buyer</th><th>Style</th><th class="num">Qty</th><th class="num">Material</th><th class="num">CM</th><th class="num">Quoted FOB</th><th class="num">Target FOB</th><th class="num">Margin</th><th>Offer</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
      (R.length ? R.map(function (r, i) { return '<tr><td><a href="/merch/quotation/' + r.id + '"><b>' + esc(r.doc_no) + '</b></a></td><td>' + day(r.qtn_date) + '</td><td>' + esc(r.buyer_name) + '</td><td>' + esc(r.style_no) + '</td><td class="num">' + (r.gmt_qty ? n(r.gmt_qty).toLocaleString('en-US') : '—') + '</td><td class="num">' + f3(n(r.fabric_cost) + n(r.acc_cost)) + '</td><td class="num">' + f3(r.cm_cost) +
        '</td><td class="num">' + f3(r.quoted_fob) + '</td><td class="num">' + f3(r.target_fob) + '</td><td class="num ' + (r.margin_pct == null ? '' : r.low ? 'bad' : 'ok') + '">' + (r.margin_pct == null ? '—' : esc(r.margin_pct) + '%') + '</td><td>' + r.offer_no + '</td><td><span class="chip ' + (r.status_no >= 4 ? 'g' : r.status_no === 0 ? 'r' : 'y') + '"' + (r.lost_reason ? ' title="' + esc(r.lost_reason) + '"' : '') + '>' + esc(r.approval_status) + '</span></td><td>' + acts(r, i) + '</td></tr>'; }).join('')
        : '<tr><td colspan="13" class="muted">No quotation found.</td></tr>') + '</tbody></table></div></div></div>';
  }
  function post(r, path, body) {
    if (busy) return; busy = true;
    fetch('/merch/quotation/' + r.id + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' }).then(function (x) { return x.json(); }).then(function (j) {
      busy = false;
      if (!j.ok && j.code === 'NOTE_NEEDED') { var t = window.prompt(j.msg + '\n\nNote:'); if (t && t.trim()) { body.note = t.trim(); post(r, path, body); } return; }
      if (!j.ok) { toast(j.msg || 'Not saved.', 'error', 'Not saved'); return; }
      toast(j.msg, 'ok');
      if (path === '/new-offer') location.href = '/merch/quotation/' + r.id; else if (j.merch_id) location.href = '/order-sheet/merch/entry/' + j.merch_id; else load();
    }).catch(function () { busy = false; toast('No connection to the ERP.', 'error'); });
  }
  root.addEventListener('input', function (e) { var k = e.target.getAttribute('data-f'); if (k) F[k] = e.target.value; });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter') { if (e.target.getAttribute('data-f')) load(); else if (e.target.hasAttribute('data-tab')) e.target.click(); } });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]'), a = e.target.closest('[data-act]');
    if (t) { F.status = t.getAttribute('data-tab'); load(); return; }
    if (!a) return; var act = a.getAttribute('data-act'), r = R[+a.getAttribute('data-i')], v;
    if (act === 'show') load();
    if (act === 'step') post(r, '/advance', { seen_status: r.status_no });
    if (act === 'back') { v = window.prompt('Why does it go back?'); if (v && v.trim()) post(r, '/send-back', { seen_status: r.status_no, note: v.trim() }); }
    if (act === 'offer') { v = window.prompt('Why a new offer (what did the buyer ask)?'); if (v && v.trim()) post(r, '/new-offer', { seen_status: r.status_no, note: v.trim() }); }
    if (act === 'order') window.ShConfirm('Make the order from ' + r.doc_no + '? It gets its Job No now.', { title: 'Make order', yes: 'Make order' }).then(function (y) { if (y) post(r, '/make-order', {}); });
  });
  load();
})();
