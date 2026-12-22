/* Remnants and Cutting Closing (erp/cutclose.py, C7 17-Dec-2026). The server checks everything again. */
(function () {
  var B = window.CCL, root = document.getElementById('ck'), P = '/production/cutting-', S = { f: {}, wo: {} }, msg = null, busy = false, tm;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v, d) { return v == null ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : '—'; };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var td = function (v, c) { return '<td class="' + (c || 'a') + '">' + esc(v == null || v === '' ? '—' : v) + '</td>'; };
  var note = function () { return msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : ''; };
  var pill = function (t, c) { return '<span class="pl ' + c + '">' + esc(t) + '</span>'; };
  function call(u, b) { return fetch(P + u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  function tabs() { return '<div class="tabs">' + [['plan', 'Cut Plan'], ['entry', 'Cut Entry'], ['remnants', 'Remnants'], ['closing', 'Cutting Closing'], ['reports', 'Cutting Reports']].map(function (t) { return '<a class="b' + (t[0] === B.mode ? ' k' : '') + '" href="' + P + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>'; }

  /* ---- Remnants */
  function loadRem() { var q = Object.keys(S.f).filter(function (k) { return S.f[k]; }).map(function (k) { return k + '=' + encodeURIComponent(S.f[k]); }).join('&'); return call('remnants-data?' + q).then(function (j) { S.r = j.ok ? j : { rows: [], groups: [] }; draw(); }); }
  function rem() {
    var h = '<div class="bx"><div class="hd"><h3>Remnants</h3><span class="s">What is left on rolls after cuts. Live from the rolls and the cuts; nothing is typed.</span></div><div class="g" style="--n:6">' +
      fld('Buyer', '<select data-f="buyer"><option value="">All</option>' + B.buyers.map(function (b) { return '<option value="' + b[0] + '"' + (String(S.f.buyer) === String(b[0]) ? ' selected' : '') + '>' + esc(b[1]) + '</option>'; }).join('') + '</select>') +
      fld('Job No', '<input data-f="job" value="' + esc(S.f.job || '') + '">') + fld('Colour', '<input data-f="colour" value="' + esc(S.f.colour || '') + '">') + fld('Shade', '<input data-f="shade" maxlength="3" value="' + esc(S.f.shade || '') + '">') +
      fld('Last cut older than', '<select data-f="days"><option value="">Any</option>' + [3, 7, 15, 30].map(function (d) { return '<option value="' + d + '"' + (String(S.f.days) === String(d) ? ' selected' : '') + '>' + d + ' days</option>'; }).join('') + '</select>') +
      '<label>&nbsp;<button class="b k" data-a="show" style="width:100%;height:37px;margin-top:4px">Show</button></label></div></div>' + note();
    if (!S.r) return h + '<p class="s">Loading…</p>';
    var R = S.r.rows, tot = R.reduce(function (a, x) { return a + (x.yds || 0); }, 0);
    h += '<div class="bx"><div class="hd"><h3>' + f(R.length) + ' rolls, ' + f(tot, 2) + ' yds</h3></div>' + (R.length ? '<div class="sc"><table><tr><th>Roll</th><th>Buyer</th><th>Job</th><th>Colour</th><th>Place</th><th>Shade</th><th>Left</th><th>Yds</th><th>Last cut</th><th>Age</th><th></th><th></th></tr>' + R.map(function (x) {
      var w = S.wo[x.roll_no], st = x.left_over ? pill('Left-over', 'b') : x.qc !== 'PASS' ? pill('QC ' + x.qc, 'r') : x.closing ? pill('Closing ' + x.closing, 'y') : pill('Remnant', 'g');
      var act = !B.may || (x.closing && !x.left_over) ? '' : w ? '<input data-wo="' + esc(x.roll_no) + '" placeholder="why it is waste" value="' + esc(w.reason) + '" style="min-width:180px"> <button class="b sm k" data-a="wo" data-r="' + esc(x.roll_no) + '">Write off ' + f(x.balance, 2) + ' ' + esc(x.uom || '') + '</button> <button class="b sm" data-a="nowo" data-r="' + esc(x.roll_no) + '">✕</button>' : '<button class="b sm" data-a="askwo" data-r="' + esc(x.roll_no) + '">Write off as waste</button>';
      return '<tr>' + td(x.roll_no) + td(x.buyer) + td(x.our_ref) + td(x.colour) + td(x.place) + td(x.shade) + '<td>' + f(x.balance, 2) + ' ' + esc(x.uom || '') + '</td><td><b>' + f(x.yds, 2) + '</b></td>' + td(x.cut_no ? 'Cut ' + x.cut_no + ', ' + day(x.cut_date) : '') + '<td>' + (x.age == null ? '—' : x.age + ' d') + '</td><td class="a">' + st + '</td><td class="w">' + act + '</td></tr>';
    }).join('') + '</table></div>' : '<p class="s">No roll has fabric left after a cut.</p>') + '</div>';
    var G = S.r.groups;
    h += '<div class="bx"><div class="hd"><h3>Short cut from remnants</h3><span class="s">By Job, colour, place and shade. Pieces ≈ yds ÷ yds/dz of the cuts made × 12.</span></div>' + (G.length ? '<table><tr><th>Job</th><th>Colour</th><th>Place</th><th>Shade</th><th>Rolls</th><th>Yds</th><th>yds/dz</th><th>Can cut ≈ pcs</th><th>Order still needs</th><th></th></tr>' + G.map(function (g) {
      var go = g.closing ? pill('Closing ' + g.closing, 'y') : g.need === 0 ? pill('Order is cut: Left-over at closing', 'n') : '<a class="b sm k" href="' + P + 'entry?order=' + g.order_id + '" title="Cut type Short; scan ' + esc(g.ids.join(', ')) + '">Cut Entry (Short)</a>';
      return '<tr>' + td(g.our_ref) + td(g.colour) + td(g.place) + td(g.shade) + '<td>' + g.rolls + '</td><td>' + f(g.yds, 2) + '</td><td>' + f(g.dz, 2) + '</td><td><b>' + f(g.pcs) + '</b></td><td class="' + (g.need === 0 ? 'ok' : '') + '">' + f(g.need) + '</td><td class="a">' + go + '</td></tr>';
    }).join('') + '</table><p class="s">Cut Entry (Short): choose cut type Short there and scan these rolls; it is checked and posted like every cut.</p>' : '<p class="s">No remnant of a QC-passed roll.</p>') + '</div>';
    return h;
  }

  /* ---- Cutting Closing */
  function loadJob(id, col) { return call('closing-data/' + id + (col ? '?colour=' + encodeURIComponent(col) : '')).then(function (j) { if (!j.ok) { msg = ['e', j.message]; S.d = null; } else { S.d = j; S.oid = id; history.replaceState(null, '', location.pathname + '?order=' + id + '&colour=' + encodeURIComponent(j.colour || '')); } draw(); }); }
  function loadList() { return call('closing-list?waiting=1').then(function (j) { S.list = j.ok ? j.rows : []; draw(); }); }
  function steps(doc) {
    var over = doc ? doc.doc_type === 'CUT_CLOSE_OVER' : S.d.fig.over, st = doc ? doc.status_no : 0;
    var L = [['Cutting closes', st >= 1], ['Store Manager checks fabric', st >= (over ? 2 : 9)]].concat(over ? [['COO (above booking)', st === 9]] : []).concat([['Closed', st === 9]]);
    var first = L.findIndex(function (x) { return !x[1]; });
    return '<div class="hd" style="margin-top:10px">' + L.map(function (x, i) { return '<span class="pl ' + (x[1] ? 'g' : st > 0 && i === first ? 'b' : 'n') + '">' + x[0] + (x[1] ? ' ✓' : '') + '</span>'; }).join(' → ') + '</div>';
  }
  function closing() {
    var h = '';
    if (S.list && S.list.length) h += '<div class="bx"><div class="hd"><h3>Waiting closings</h3></div><table><tr><th>No</th><th>Buyer</th><th>Job</th><th>Colour</th><th>Cut pcs</th><th>Actual yds/dz</th><th>Booking</th><th>Waiting</th><th></th></tr>' + S.list.map(function (r) { return '<tr>' + td(r.doc_no) + td(r.buyer) + td(r.our_ref) + td(r.colour) + '<td>' + f(r.cut_pcs) + '</td><td class="' + (r.doc_type === 'CUT_CLOSE_OVER' ? 'bad' : '') + '">' + f(r.actual_dz, 2) + '</td><td>' + f(r.book_dz, 2) + '</td>' + td(r.approval_status) + '<td class="a"><button class="b sm' + (r.mine ? ' k' : '') + '" data-open="' + r.order_id + '" data-c="' + esc(r.colour) + '">' + (r.mine ? 'Open, my step' : 'Open') + '</button></td></tr>'; }).join('') + '</table></div>';
    var d = S.d;
    h += '<div class="bx"><div class="hd"><h3>Cutting Closing</h3><span class="s">Job and colour. Store Manager checks the fabric; the COO only when the real consumption is above booking.</span></div><div class="g" style="--n:6"><div class="pk" style="grid-column:span 2"><label>Job<input id="job" autocomplete="off" placeholder="Job No, style or buyer" value="' + (d && d.fig ? esc(d.fig.our_ref + ', ' + d.fig.style) : '') + '"></label><div id="dd" class="dd" hidden></div></div>' +
      (d ? '<div style="grid-column:span 4"><label>Colour</label><div class="hd" style="margin-top:6px">' + d.colours.map(function (c) { var cl = c.closing, t = cl ? (cl.status_no === 9 ? ' ✓' : cl.status_no ? ' …' : '') : ''; return '<button class="b sm' + (c.colour === d.colour ? ' k' : '') + '" data-col="' + esc(c.colour) + '">' + esc(c.colour) + t + '</button>'; }).join('') + '</div></div>' : '') + '</div></div>' + note();
    if (!d) return h + '<p class="s">Choose a job.</p>';
    if (!d.fig) return h + '<div class="msg e">This job has no cut in Cut Entry yet.</div>';
    var F = d.fig, P2 = F.pieces, doc = d.doc && d.doc.status_no > 0 ? d.doc : null;
    h += '<div class="bx"><div class="hd"><h3>' + esc(F.our_ref + ' · ' + F.colour) + '</h3><a class="b sm" href="' + P + 'closing-print?job=' + F.order_id + '&colour=' + encodeURIComponent(F.colour) + '">Print: size wise, colour wise</a> <a class="b sm" href="' + P + 'closing-print?job=' + F.order_id + '">Whole job</a>' + (doc ? pill(doc.doc_no + ' · ' + doc.approval_status, doc.status_no === 9 ? 'g' : 'y') : d.doc ? pill(d.doc.doc_no + ' ' + d.doc.approval_status + (d.doc.back_reason ? ': ' + d.doc.back_reason : ''), 'n') : pill('Open', 'n')) + '</div>' + steps(doc);
    var rows = [['Received on rolls (' + F.rolls + ' rolls)', F.rcv_roll], ['− Cut (layers × marker + end loss)', F.cut_yd], ['− Fault cut out', F.fault_yd], ['− Waste (at the cut and written off)', F.waste_yd], ['− Remnant on QC-passed rolls', F.remnant_yd], ['− Not cut: rolls on hold / pending', F.held_yd]];
    h += '<div class="two" style="margin-top:12px"><div><table><tr><th style="text-align:left">Fabric</th><th>Yds</th></tr>' + rows.map(function (r) { return '<tr><td class="a">' + r[0] + '</td><td>' + f(r[1], 2) + '</td></tr>'; }).join('') +
      '<tr class="tt"><td class="a">Rolls check (always 0)</td><td>' + f(F.check, 2) + '</td></tr><tr><td class="a">Received in store, MRR</td><td>' + f(F.mrr_yd, 2) + '</td></tr><tr><td class="a"><b>Not on rolls</b> (MRR − rolls)</td><td class="' + (F.not_rolled && Math.abs(F.not_rolled) > .5 ? 'bad' : 'ok') + '">' + f(F.not_rolled, 2) + '</td></tr></table>' +
      (F.by_weight.length ? '<p class="s">Rolls by weight are not in yards and are left out: ' + esc(F.by_weight.join(', ')) + '.</p>' : '') + '</div><div>' +
      '<table><tr><th style="text-align:left">Pieces (main fabric)</th><th>Pcs</th></tr><tr><td class="a">Order</td><td>' + f(P2.order) + '</td></tr><tr><td class="a">Most allowed (+ extra %)</td><td>' + f(P2.most) + '</td></tr><tr><td class="a">Cut</td><td>' + f(P2.cut) + '</td></tr><tr><td class="a">Given to lines (bundles)</td><td>' + f(P2.given) + '</td></tr><tr><td class="a">Short against order</td><td class="' + (P2.order && P2.cut < P2.order ? 'bad' : 'ok') + '">' + f(P2.order == null ? null : Math.max(P2.order - P2.cut, 0)) + '</td></tr></table>' +
      '<table><tr><th style="text-align:left">Consumption yds/dz</th><th>Pcs</th><th>Booking</th><th>Marker</th><th>Actual</th><th>Over</th></tr>' + F.places.map(function (x) { return '<tr>' + td(x.place) + '<td>' + f(x.pcs) + '</td><td>' + f(x.book, 2) + '</td><td>' + f(x.marker, 2) + '</td><td class="' + (x.is_over ? 'bad' : 'ok') + '">' + f(x.actual, 2) + '</td><td class="' + (x.is_over ? 'bad' : '') + '">' + (x.over == null ? (x.is_over ? 'no booking' : '—') : (x.over > 0 ? '+' : '') + f(x.over, 2) + '%') + '</td></tr>'; }).join('') + '</table>' +
      '<p class="s">Actual = fabric used by the cuts (+ remnants written off later) ÷ pieces × 12. Above booking by any amount → the COO approves.</p></div></div>';
    if (!doc) {
      h += '<div class="g" style="--n:4"><div style="grid-column:span 3">' + fld('Remarks (needed when pieces are short or fabric is not on rolls)', '<input data-v="remarks" maxlength="300" value="' + esc(S.remarks || '') + '"' + (B.may ? '' : ' disabled') + '>') + '</div><label>&nbsp;<button class="b k" data-a="start" style="width:100%;height:37px;margin-top:4px"' + (B.may ? '' : ' disabled') + '>Close cutting of this colour</button></label></div>' +
        '<p class="s">After closing: no new cut, recut or write-off for this Job and colour. The ' + f(F.remnant_yd, 2) + ' yds of remnant become Left-over stock that any job may cut.</p>';
    } else {
      if (doc.remarks) h += '<p class="s">Remarks: ' + esc(doc.remarks) + '</p>';
      if (doc.status_no === 9) h += '<p class="s">Closed ' + day(doc.close_date) + '. Left-over rolls: ' + (doc.rolls_left.length ? esc(doc.rolls_left.map(function (r) { return r[0] + ' ' + f(r[1], 2) + ' ' + (r[2] || ''); }).join(', ')) : 'none') + '.</p>';
      var can = doc.status_no !== 9 && !doc.why_not, coo = doc.status_no === 9 && /^(COO|ADMIN)$/i.test(B.role || '');
      if (can || coo) h += '<div class="g" style="--n:4"><div style="grid-column:span 2">' + fld('Reason / remarks', '<input data-v="reason" maxlength="200" value="' + esc(S.reason || '') + '">') + '</div>' + (can ? '<label>&nbsp;<button class="b k" data-a="approve" style="width:100%;height:37px;margin-top:4px">Approve</button></label><label>&nbsp;<button class="b" data-a="back" style="width:100%;height:37px;margin-top:4px">Send back</button></label>' : '<label>&nbsp;<button class="b" data-a="reopen" style="width:100%;height:37px;margin-top:4px">Reopen (COO)</button></label>') + '</div>';
      else if (doc.status_no !== 9) h += '<p class="s">' + esc(doc.why_not || '') + '</p>';
    }
    return h + '</div>';
  }

  function draw() { root.innerHTML = '<style>.ck .pl{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}.ck .pl.g{background:#d1fae5;color:#065f46}.ck .pl.y{background:#fef3c7;color:#92400e}.ck .pl.r{background:#fee2e2;color:#991b1b}.ck .pl.n{background:#e5e7eb;color:#374151}.ck .pl.b{background:#dbeafe;color:#1e40af}</style>' + tabs() + (B.mode === 'remnants' ? rem() : closing()); }
  function find(all) { var i = document.getElementById('job'); if (!i) return; call('jobs?q=' + encodeURIComponent(all === true ? '' : i.value)).then(function (l) { var x = document.getElementById('dd'); if (!x || !l.map) return; x.innerHTML = l.map(function (o) { return '<div data-j="' + o.id + '"><b>' + esc(o.job) + '</b> &nbsp;' + esc(o.style) + '<br><span class="s">' + esc(o.buyer) + ', ' + f(o.qty) + ' pcs</span></div>'; }).join('') || '<div>No job found.</div>'; x.hidden = false; }); }
  function act(a, el) {
    if (busy) return;
    if (a === 'show') return loadRem();
    if (a === 'askwo') { S.wo[el.dataset.r] = { reason: '' }; return draw(); }
    if (a === 'nowo') { delete S.wo[el.dataset.r]; return draw(); }
    var u, body;
    if (a === 'wo') { u = 'closing-do/writeoff'; body = { code: el.dataset.r, reason: (S.wo[el.dataset.r] || {}).reason }; }
    else if (a === 'start') { u = 'closing-do/start'; body = { order_id: S.oid, colour: S.d.colour, remarks: S.remarks }; }
    else { u = 'closing-do/' + a; body = { id: S.d.doc.id, reason: S.reason, seen: S.d.doc.status_no }; }
    busy = true;
    call(u, body).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      if (a === 'wo') { msg = ['g', 'Roll ' + j.done.roll_no + ': ' + f(j.done.qty, 2) + ' ' + (j.done.uom || '') + ' written off as waste.']; delete S.wo[body.code]; return loadRem(); }
      msg = ['g', a === 'start' ? 'Closing sent to the Store Manager.' : a === 'back' ? 'Sent back: ' + j.done.label + '.' : a === 'reopen' ? 'Reopened. New cuts are allowed again.' : 'Approved: ' + j.done.label + '.'];
      S.reason = ''; S.remarks = ''; loadList(); loadJob(S.oid, S.d.colour);
    });
  }
  root.addEventListener('input', function (e) { var d = e.target.dataset; if (e.target.id === 'job') { clearTimeout(tm); tm = setTimeout(find, 250); } else if (d.f) S.f[d.f] = e.target.value; else if (d.wo) S.wo[d.wo].reason = e.target.value; else if (d.v) S[d.v] = e.target.value; });
  root.addEventListener('change', function (e) { var d = e.target.dataset; if (d.f) { S.f[d.f] = e.target.value; if (e.target.tagName === 'SELECT') loadRem(); } });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.f) loadRem(); });
  root.addEventListener('focusin', function (e) { if (e.target.id === 'job') { e.target.select(); find(true); } });
  document.addEventListener('mousedown', function (e) { var x = document.getElementById('dd'); if (x && !e.target.closest('.pk')) x.hidden = true; });
  root.addEventListener('click', function (e) {
    var j = e.target.closest('[data-j]'); if (j) { document.getElementById('dd').hidden = true; msg = null; return loadJob(+j.dataset.j); }
    var c = e.target.closest('[data-col]'); if (c) { msg = null; return loadJob(S.oid, c.dataset.col); }
    var o = e.target.closest('[data-open]'); if (o) { msg = null; return loadJob(+o.dataset.open, o.dataset.c); }
    var a = e.target.closest('[data-a]'); if (a && !a.disabled) act(a.dataset.a, a);
  });
  if (B.mode === 'remnants') { draw(); loadRem(); }
  else { draw(); loadList(); if (B.order) loadJob(B.order, B.colour); }
})();
