/* Sewing Input: cut goods given to a line by PO, colour and size. The server (erp/sewinput.py) checks everything again at Save. */
(function () {
  var B = window.SIN, root = document.getElementById('ck'), P = '/production/line-input', msg = null, busy = false;
  var S = { date: B.today, fac: '', line: '', jobText: '', buyer: '', styles: [], order: '', job: null, po: '', colour: '', g: null, v: {}, tab: 'size', scan: [], doc: null, day: null, remarks: '' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var num = function (v) { v = parseInt(String(v == null ? '' : v).replace(/,/g, ''), 10); return isNaN(v) || v < 0 ? 0 : v; };
  var fld = function (l, h, req) { return '<label>' + l + (req ? ' <span class="bad">*</span>' : '') + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + esc(v == null || v === '' ? '—' : v) + '</div>'); };
  var opt = function (list, v, first) { return '<option value="">' + first + '</option>' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var q = function (o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k] == null ? '' : o[k]); }).join('&'); };
  function call(u, b) { return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  var facs = function () { var seen = {}, out = []; B.lines.forEach(function (l) { if (!seen[l.factory_id]) { seen[l.factory_id] = 1; out.push([l.factory_id, l.factory]); } }); return out; };
  var locked = function () { return !!S.doc; };
  var meta = function () { var m = {}; if (S.job) S.job.pos.forEach(function (p) { if (p.po === S.po) p.colours.forEach(function (c) { if (c.colour === S.colour) m = c; }); }); return m; };

  /* ---- load */
  function setJob(j, styles) {
    S.job = j.job || j; S.order = S.job.id; S.jobText = S.job.job; S.buyer = S.job.buyer_id; if (styles) S.styles = styles;
    var pos = S.job.pos;
    if (!pos.some(function (p) { return p.po === S.po; })) S.po = pos.length === 1 ? pos[0].po : '';
    fixColour();
    if (!pos.length) msg = ['e', 'This job has no PO, colour and size breakdown. Enter its input on the Input sheet.'];
  }
  function fixColour() {
    var p = S.job && S.job.pos.filter(function (x) { return x.po === S.po; })[0], cs = p ? p.colours : [];
    if (!cs.some(function (c) { return c.colour === S.colour; })) S.colour = cs.length === 1 ? cs[0].colour : '';
  }
  function clearJob() { S.job = null; S.order = ''; S.po = ''; S.colour = ''; S.g = null; S.v = {}; S.scan = []; }
  function loadJob(by) {
    msg = null;
    return call(P + '-job?' + q(by)).then(function (j) {
      if (!j.ok) { clearJob(); msg = ['e', j.message]; return draw(); }
      setJob(j, j.styles);
      if (j.more) msg = ['g', 'This Job No has ' + (j.more + 1) + ' styles. The first is shown; choose another from Style if needed.'];
      return loadGrid();
    });
  }
  function loadGrid() {
    S.g = null;
    if (!S.order || !S.po || !S.colour) { draw(); return Promise.resolve(); }
    return call(P + '-grid?' + q({ order: S.order, po: S.po, colour: S.colour, line: S.line, date: S.date, id: S.doc ? S.doc.id : '' })).then(function (j) {
      if (!j.ok) msg = ['e', j.message]; else S.g = j;
      draw();
    });
  }
  function loadDay() { return call(P + '-day?' + q({ date: S.date })).then(function (j) { S.day = j.ok ? j : null; draw(); }); }
  function openDoc(id) {
    msg = null;
    return call(P + '-doc/' + id).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      var d = j.doc; S.doc = d; S.date = d.date; S.line = d.line_id; S.fac = d.factory_id; S.po = d.po; S.colour = d.colour; S.v = {}; S.remarks = d.remarks || ''; S.tab = 'size'; S.scan = [];
      Object.keys(d.sizes).forEach(function (k) { S.v[k] = d.sizes[k]; });
      history.replaceState(null, '', P + '?id=' + d.id);
      return call(P + '-job?' + q({ order: d.order_id })).then(function (x) { if (x.ok) { setJob(x, x.styles); S.po = d.po; S.colour = d.colour; } loadDay(); return loadGrid(); });
    });
  }
  function fresh(keep) { S.doc = null; S.v = {}; S.scan = []; S.remarks = ''; if (!keep) { clearJob(); S.jobText = ''; S.buyer = ''; S.styles = []; } history.replaceState(null, '', P); }

  /* ---- draw */
  function head() {
    var lk = locked() ? ' disabled' : '', j = S.job, m = meta(), po = j ? j.pos.map(function (p) { return [p.po, p.po]; }) : [], p = j && j.pos.filter(function (x) { return x.po === S.po; })[0];
    var lines = B.lines.filter(function (l) { return !S.fac || String(l.factory_id) === String(S.fac); }).map(function (l) { return [l.id, l.code]; });
    var bt = '<a class="b" href="/production/input">Input Sheet</a><a class="b" href="/reports/input">Input Register</a>' + (S.doc ? '<a class="b" href="' + P + '-print/' + S.doc.id + '">Print Challan</a>' + (B.may ? '<button class="b" data-a="void">Cancel Input</button>' : '') : '') + '<button class="b" data-a="new">New</button>' + (B.may ? '<button class="b k" data-a="save">Save</button>' : '');
    return '<div class="bx"><div class="hd"><h3>Line Input' + (S.doc ? ' <span class="s">' + esc(S.doc.no) + ', saved by ' + esc(S.doc.user || '—') + '</span>' : '') + '</h3>' + bt + '</div><div class="g" style="--n:6">' +
      fld('Input Date', '<input type="date" data-k="date" max="' + B.today + '" value="' + esc(S.date) + '"' + lk + '>', 1) +
      fld('Prod. Unit', '<select data-k="fac"' + lk + '>' + opt(facs(), S.fac, 'All units') + '</select>') +
      fld('Line Name', '<select data-k="line"' + lk + '>' + opt(lines, S.line, 'Choose') + '</select>', 1) +
      fld('Job No', '<input data-k="jobText" autocomplete="off" placeholder="Type and press Enter" value="' + esc(S.jobText) + '"' + lk + '>', 1) +
      fld('Buyer', '<select data-k="buyer"' + lk + '>' + opt(B.buyers.map(function (b) { return [b.id, b.name]; }), S.buyer, 'Choose') + '</select>') +
      fld('Style', '<select data-k="order"' + lk + '>' + opt(S.styles.map(function (s) { return [s.id, s.style + ' · ' + s.job]; }), S.order, S.buyer ? 'Choose' : 'Choose the buyer first') + '</select>') +
      fld('PO No', '<select data-k="po"' + lk + '>' + opt(po, S.po, j ? 'Choose' : '—') + '</select>', 1) +
      fld('Colour', '<select data-k="colour"' + lk + '>' + opt(p ? p.colours.map(function (c) { return [c.colour, c.colour]; }) : [], S.colour, p ? 'Choose' : '—') + '</select>', 1) +
      ro('GMT Item', j && j.item) + ro('Del Date', day(m.del_date)) + ro('PCD', day(m.pcd)) + ro('Lot', m.lot) +
      ro('Line Input ID', S.doc ? S.doc.no : 'auto on Save') + ro('Step before input', j ? (j.in_flow ? (j.before || '—') : 'Input is not in this style\'s process') : '') +
      '<div style="grid-column:span 4">' + fld('Remarks', '<input data-k="remarks" maxlength="300" value="' + esc(S.remarks) + '">') + '</div></div></div>';
  }
  function kpis() {
    var k = S.g ? S.g.kpi : {}, c = function (l, v, s) { return '<div><span>' + l + '</span><b>' + (S.g ? f(v) : '—') + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>'; };
    return '<div class="kp k7">' + c('GMT Qty (PO, colour)', k.gmt) + c('Cutting Qty', k.cut) + c('Pre Input Qty', k.pre) + c('Balance', k.bal, 'cut − input') + c('Plan Qty', k.plan, 'of this line') + c('Pre Line Input Qty', S.line ? k.pre_line : null) + c('Plan Balance', k.plan_bal) + '</div>';
  }
  function today() { var t = 0; if (S.g) S.g.sizes.forEach(function (r) { t += num(S.v[r.size]); }); return t; }
  function sizes() {
    if (!S.g) return '<p class="s" style="margin:12px 0 0">Give the Job No, or choose Buyer, Style, PO and Colour. The sizes come here.</p>';
    var R = S.g.sizes, row = function (l, k, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td class="a">' + l + '</td>' + R.map(function (r) { return '<td>' + f(r[k]) + '</td>'; }).join('') + '<td><b>' + f(R.reduce(function (a, r) { return a + r[k]; }, 0)) + '</b></td></tr>'; };
    var ln = B.lines.filter(function (l) { return String(l.id) === String(S.line); })[0];
    var h = '<div class="sc"><table><tr><th style="white-space:normal;text-align:left;max-width:230px">' + esc(S.po + ' · ' + S.colour) + '</th>' + R.map(function (r) { return '<th>' + esc(r.size) + '</th>'; }).join('') + '<th>Total</th></tr>' + row('Order', 'order') + row('Cut (ready for input)', 'cut') + row('Input before, all lines', 'before') + row('Balance to input', 'bal') +
      '<tr class="in"><td class="a"><b>Input today' + (ln ? ', line ' + esc(ln.code) : '') + '</b></td>' + R.map(function (r) { return '<td><input data-s="' + esc(r.size) + '" inputmode="numeric" value="' + esc(S.v[r.size] == null ? '' : S.v[r.size]) + '"' + (B.may ? '' : ' disabled') + '></td>'; }).join('') + '<td><b id="tt">' + f(today()) + '</b></td></tr>' +
      '<tr><td class="a">Balance after</td>' + R.map(function (r, i) { return '<td id="af' + i + '"></td>'; }).join('') + '<td id="aft"></td></tr></table></div>';
    h += '<p class="s" style="margin:9px 0 0">A size cannot go above its Balance to input.' + (S.g.old ? ' <b>' + f(S.g.old) + ' pcs</b> of this job were cut before size entry and are not given yet: they may go to any size.' : '') + (S.g.kpi.job_room != null ? ' The whole job can still take <b>' + f(S.g.kpi.job_room) + ' pcs</b> from ' + esc(S.g.job.before || 'the step before') + '.' : '') + ' The total goes to today\'s Input of the line on the Input sheet.</p>';
    return h;
  }
  function after() {
    if (!S.g) return;
    var t = 0, over = 0;
    S.g.sizes.forEach(function (r, i) { var n = num(S.v[r.size]), a = r.bal - n, e = document.getElementById('af' + i); t += n; if (a < 0) over += Math.min(n, -a); if (e) { e.textContent = f(a); e.className = a < 0 ? 'bad' : 'ok'; } });
    var e = document.getElementById('aft'), tt = document.getElementById('tt');
    if (e) { e.textContent = f(S.g.kpi.bal - t); e.className = over > S.g.old ? 'bad' : 'ok'; }
    if (tt) tt.textContent = f(t);
  }
  function scan() {
    var h = '<div class="g" style="--n:4"><div style="grid-column:span 2">' + fld('Bundle card', '<input id="code" autocomplete="off" placeholder="Scan or type the card and press Enter"' + (S.order && S.line ? '' : ' disabled') + '>') + '</div></div>';
    if (!S.order || !S.line) return h + '<p class="s" style="margin:9px 0 0">Choose the line and the job first.</p>';
    h += '<div class="sc"><table><tr><th>Card</th><th>PO</th><th>Colour</th><th>Cut No</th><th>Bundle</th><th>Size</th><th>Shade</th><th>Serial</th><th>Qty</th><th></th></tr>' + (S.scan.length ? S.scan.map(function (b, i) { return '<tr><td class="a">' + esc(b.code) + '</td><td class="a">' + esc(b.po) + '</td><td class="a">' + esc(b.colour) + '</td><td>' + esc(b.cut_no) + '</td><td>' + esc(b.no) + '</td><td>' + esc(b.size) + '</td><td>' + esc(b.shade || '—') + '</td><td>' + b.a + '–' + b.b + '</td><td>' + f(b.qty) + '</td><td><button class="b sm" data-x="' + i + '">×</button></td></tr>'; }).join('') : '<tr><td class="a" colspan="10">No card scanned yet.</td></tr>') +
      '<tr class="tt"><td class="a" colspan="8">' + S.scan.length + ' bundles</td><td>' + f(S.scan.reduce(function (a, b) { return a + b.qty; }, 0)) + '</td><td></td></tr></table></div><p class="s" style="margin:9px 0 0">Save gives these bundles to the line (the same as Bundle to Line). A bundle already given, or not back from print / embroidery, is refused.</p>';
    return h;
  }
  function side() {
    var d = S.day, h = '<div class="bx sd"><div class="hd"><h3>Line Input List, ' + day(S.date) + '</h3></div><div class="sc"><table><tr><th>Input ID</th><th>Line</th><th>Job No</th><th>PO</th><th>Colour</th><th>Qty</th></tr>';
    h += d && d.rows.length ? d.rows.map(function (r) { return '<tr class="' + (r.id ? 'pick' : '') + (S.doc && S.doc.id === r.id ? ' on' : '') + '"' + (r.id ? ' data-d="' + r.id + '"' : '') + '><td class="a">' + esc(r.no) + '</td><td class="a">' + esc(r.line) + '</td><td class="a">' + esc(r.job) + '</td><td class="a">' + esc(r.po) + '</td><td class="a">' + esc(r.colour) + '</td><td>' + f(r.qty) + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a" colspan="5">Total of the day</td><td>' + f(d.total) + '</td></tr>' : '<tr><td class="a" colspan="6">No input on this date yet.</td></tr>';
    h += '</table></div><p class="s" style="margin:9px 0 0">Click a row to open it.</p></div>';
    if (S.g) h += '<div class="bx sd"><div class="hd"><h3>This job on the lines</h3></div><div class="sc"><table><tr><th>Line</th><th>First input</th><th>Plan</th><th>Input</th><th>Output</th><th>WIP</th></tr>' + (S.g.lines.length ? S.g.lines.map(function (r) { return '<tr><td class="a">' + esc(r.line) + '</td><td class="a">' + day(r.first) + '</td><td>' + f(r.plan) + '</td><td>' + f(r.input) + '</td><td>' + f(r.output) + '</td><td>' + f(r.wip) + '</td></tr>'; }).join('') : '<tr><td class="a" colspan="6">No line has this job yet.</td></tr>') + '</table></div></div>';
    return h;
  }
  function draw() {
    var keep = document.activeElement && document.activeElement.id === 'code';
    root.innerHTML = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + head() + kpis() + '<div class="two w"><div><div class="bx"><div class="hd"><h3>PO &amp; Colour wise, by size</h3>' +
      (S.doc ? '' : '<button class="b' + (S.tab === 'size' ? ' k' : '') + '" data-t="size">Type size quantity</button><button class="b' + (S.tab === 'scan' ? ' k' : '') + '" data-t="scan">Scan bundle cards</button>') + '</div>' + (S.tab === 'scan' && !S.doc ? scan() : sizes()) + '</div></div><div>' + side() + '</div></div>';
    after();
    if (keep || (S.tab === 'scan' && !S.doc)) { var c = document.getElementById('code'); if (c && !c.disabled) c.focus(); }
  }

  /* ---- do */
  function addCard(code) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return;
    if (S.scan.some(function (b) { return b.code === code; })) { msg = ['e', 'Card ' + code + ' is already in the list.']; return draw(); }
    call('/production/cutting-scan?' + q({ code: code })).then(function (j) {
      var b = j.bundle;
      if (!j.ok) msg = ['e', j.message];
      else if (String(b.order_id) !== String(S.order)) msg = ['e', 'Card ' + code + ' belongs to Job ' + b.our_ref + ', not to this job.'];
      else if (S.scan.some(function (x) { return x.id === b.id; })) msg = ['e', 'Bundle ' + b.no + ' of Cut ' + b.cut_no + ' is already in the list (another part of the same bundle).'];
      else if (b.line) msg = ['e', 'Bundle ' + b.no + ' of Cut ' + b.cut_no + ' is already given to ' + b.line + ' on ' + day(b.sent) + '.'];
      else { msg = null; S.scan.push(b); }
      draw();
    });
  }
  function save() {
    if (busy) return;
    var body, url;
    if (S.tab === 'scan' && !S.doc) {
      if (!S.scan.length) { msg = ['e', 'Scan at least one card.']; return draw(); }
      url = '/production/cutting-bundle-do/send'; body = { codes: S.scan.map(function (b) { return b.code; }), line: S.line, date: S.date };
    } else {
      if (!S.g) { msg = ['e', 'Choose the line, Job No, PO and colour first.']; return draw(); }
      if (!S.line) { msg = ['e', 'Choose the line.']; return draw(); }
      url = P + '-do/save'; body = { id: S.doc ? S.doc.id : 0, date: S.date, line: S.line, order: S.order, po: S.po, colour: S.colour, sizes: S.v, remarks: S.remarks };
    }
    busy = true;
    call(url, body).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      if (body.codes) { msg = ['g', j.done.bundles + ' bundles, ' + f(j.done.pcs) + ' pcs given to the line.']; S.scan = []; loadDay(); return loadGrid(); }
      var note = ['g', 'Input ' + j.done.no + ' saved: ' + f(j.done.pcs) + ' pcs. Print Challan is at the top.'];
      openDoc(j.done.id).then(function () { msg = note; draw(); });
    });
  }
  function cancel() {
    var why = window.prompt('Why is input ' + S.doc.no + ' cancelled?');
    if (why == null) return;
    call(P + '-do/void', { id: S.doc.id, reason: why }).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      fresh(true); msg = ['g', 'Input ' + j.done.no + ' cancelled: ' + f(j.done.pcs) + ' pcs taken off the line.']; loadDay(); loadGrid();
    });
  }
  root.addEventListener('change', function (e) {
    var k = e.target.getAttribute('data-k'), v = e.target.value;
    if (!k) return;
    if (k === 'remarks') { S.remarks = v; return; }
    if (k === 'jobText') { if (v.trim() !== String(S.job ? S.job.job : '')) { S.jobText = v.trim(); if (S.jobText) loadJob({ job: S.jobText }); else { clearJob(); draw(); } } return; }
    msg = null; S[k] = v;
    if (k === 'date') { loadDay(); return loadGrid(); }
    if (k === 'fac') { if (S.line && !B.lines.some(function (l) { return String(l.id) === String(S.line) && String(l.factory_id) === String(v); }) && v) S.line = ''; return loadGrid(); }
    if (k === 'line') { var l = B.lines.filter(function (x) { return String(x.id) === String(v); })[0]; if (l) S.fac = l.factory_id; return loadGrid(); }
    if (k === 'buyer') { clearJob(); S.jobText = ''; S.styles = []; draw(); if (v) call(P + '-styles?' + q({ buyer: v })).then(function (j) { S.styles = j.ok ? j.styles : []; draw(); }); return; }
    if (k === 'order') { if (v) return loadJob({ order: v }); clearJob(); S.jobText = ''; return draw(); }
    if (k === 'po') { S.colour = ''; fixColour(); S.v = {}; return loadGrid(); }
    if (k === 'colour') { S.v = {}; return loadGrid(); }
  });
  root.addEventListener('input', function (e) { var s = e.target.getAttribute('data-s'); if (s != null) { S.v[s] = e.target.value; after(); } });
  root.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'code') { e.preventDefault(); var c = e.target.value; e.target.value = ''; addCard(c); }
    else if (e.target.getAttribute('data-k') === 'jobText') { e.preventDefault(); e.target.blur(); }
  });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-a],[data-t],[data-x],[data-d]');
    if (!t) return;
    if (t.hasAttribute('data-t')) { S.tab = t.getAttribute('data-t'); msg = null; return draw(); }
    if (t.hasAttribute('data-x')) { S.scan.splice(+t.getAttribute('data-x'), 1); return draw(); }
    if (t.hasAttribute('data-d')) return openDoc(+t.getAttribute('data-d'));
    var a = t.getAttribute('data-a');
    if (a === 'save') save(); else if (a === 'void') cancel(); else if (a === 'new') { fresh(false); msg = null; draw(); }
  });
  draw(); loadDay();
  if (B.id) openDoc(B.id);
})();
