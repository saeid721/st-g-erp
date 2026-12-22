/* Sewing Output: what a line sewed by hour and by size, out of what was given to it. The server (erp/sewout.py) checks everything again at Save. */
(function () {
  var B = window.SOUT, root = document.getElementById('ck'), P = '/production/line-output', msg = null, busy = false;
  var S = { date: B.today, fac: '', line: '', lines: [], papers: [], jobs: null, order: '', P: null, po: '', colour: '', hrs: [], v: {}, scan: [], tab: 'size', hour: 1, op: '', hp: '', tg: '', remarks: '' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var num = function (v) { v = parseInt(String(v == null ? '' : v).replace(/,/g, ''), 10); return isNaN(v) || v < 0 ? 0 : v; };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var opt = function (list, v, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var q = function (o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k] == null ? '' : o[k]); }).join('&'); };
  function call(u, b) { return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  var facs = function () { var seen = {}, out = []; S.lines.forEach(function (l) { if (!seen[l.factory_id]) { seen[l.factory_id] = 1; out.push([l.factory_id, l.factory]); } }); return out; };
  var ln = function () { return S.lines.filter(function (l) { return String(l.id) === String(S.line); })[0]; };

  /* ---- load */
  function clearJob() { S.order = ''; S.P = null; S.po = ''; S.colour = ''; S.hrs = []; S.v = {}; S.scan = []; S.remarks = ''; }
  function loadLines() {
    return call(P + '-lines?' + q({ date: S.date })).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; S.lines = []; S.papers = []; return draw(); }
      S.lines = j.lines; S.papers = j.papers;
      if (!S.fac && S.lines.length) S.fac = S.lines[0].factory_id;
      if (S.line && !ln()) { S.line = ''; S.jobs = null; clearJob(); }
      draw();
    });
  }
  function loadLine() {
    S.jobs = null;
    if (!S.line) { draw(); return Promise.resolve(); }
    return call(P + '-line?' + q({ line: S.line, date: S.date })).then(function (j) {
      if (!j.ok) msg = ['e', j.message]; else S.jobs = j.jobs;
      draw();
    });
  }
  function loadPaper() {
    if (!S.order) { S.P = null; draw(); return Promise.resolve(); }
    return call(P + '-paper?' + q({ line: S.line, date: S.date, order: S.order, po: S.po, colour: S.colour })).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; S.P = null; return draw(); }
      S.P = j;
      if (!j.sizes && j.combos.length === 1) { S.po = j.combos[0].po; S.colour = j.combos[0].colour; return loadPaper(); }
      S.op = j.man.operator || ''; S.hp = j.man.helper || ''; S.tg = j.man.target || '';
      S.hrs = []; S.v = {}; S.scan = []; S.remarks = '';
      if (j.sizes) {
        S.hrs = j.hours.map(function (h) { return { qty: h.qty || '', alter: h.alter || '', reject: h.reject || '' }; });
        j.sizes.forEach(function (r) { if (r.today) S.v[r.size] = r.today; });
        S.scan = j.bundles.map(function (b) { return { id: b.id, hour: b.hour, qty: b.qty, size: b.size, code: b.code }; });
        S.remarks = j.doc ? j.doc.remarks : '';
        S.hour = j.now || 1;
      }
      draw();
    });
  }
  function pickLine(id) { msg = null; S.line = id; clearJob(); loadLine(); }
  function pickJob(id) { msg = null; clearJob(); S.order = id; loadPaper(); }
  function openPaper(p) { msg = null; S.line = p.line_id; clearJob(); S.order = p.order_id; S.po = p.po; S.colour = p.colour; var l = ln(); if (l) S.fac = l.factory_id; loadLine().then(loadPaper); }
  function setDate(d) { if (!d || d > B.today) { msg = ['e', 'The production date cannot be a coming day.']; return draw(); } msg = null; S.date = d; var o = S.order, po = S.po, c = S.colour; clearJob(); loadLines().then(loadLine).then(function () { if (o && S.jobs && S.jobs.some(function (x) { return x.order_id === o; })) { S.order = o; S.po = po; S.colour = c; return loadPaper(); } }); }

  /* ---- sums */
  var tot = function (k) { return S.hrs.reduce(function (a, h) { return a + num(h[k]); }, 0); };
  var sized = function () { return S.P && S.P.sizes ? S.P.sizes.reduce(function (a, r) { return a + num(S.v[r.size]); }, 0) : 0; };
  function after() {
    if (!S.P || !S.P.sizes) return;
    var set = function (id, t, c) { var e = document.getElementById(id); if (e) { e.textContent = t; if (c != null) e.className = c; } };
    var over = 0, t = sized(), h = tot('qty');
    S.P.sizes.forEach(function (r, i) { var n = num(S.v[r.size]), a = r.bal - n; if (a < 0) over += Math.min(n, -a); set('af' + i, f(a), a < 0 ? 'bad' : 'ok'); });
    set('st', f(t)); set('hq', f(h)); set('ha', f(tot('alter'))); set('hr', f(tot('reject')));
    set('aft', f(S.P.sizes.reduce(function (a, r) { return a + r.bal; }, 0) - t), over > S.P.kpi.room ? 'bad' : 'ok');
    set('eq', t === h ? (h ? 'Size total = hourly total (' + f(h) + ').' : 'Type the hours and the sizes.') : 'Size total ' + f(t) + ' is not the hourly total ' + f(h) + '.', t === h ? 's' : 'bad');
    set('k_today', f(h)); set('k_ar', f(tot('alter')) + ' / ' + f(tot('reject')));
  }

  /* ---- parts */
  function head() {
    var fs = facs();
    return '<div class="bx"><div class="hd"><h3>Sewing Output</h3><div><a class="b" href="/production/sewing?date=' + esc(S.date) + '&to=' + esc(S.date) + '">Sewing Sheet</a> <a class="b" href="/production/sewing/hourly">Hourly Entry</a></div></div><div class="g" style="--n:6">' +
      fld('Production Date', '<input type="date" id="date" value="' + esc(S.date) + '" max="' + esc(B.today) + '">') +
      fld('Prod. Unit', '<select id="fac">' + opt(fs, S.fac) + '</select>') +
      fld('Lines holding goods', '<div class="ro">' + S.lines.filter(function (l) { return String(l.factory_id) === String(S.fac) && l.jobs; }).length + ' of ' + S.lines.filter(function (l) { return String(l.factory_id) === String(S.fac); }).length + '</div>') +
      fld('Output of the day', '<div class="ro">' + f(S.lines.filter(function (l) { return String(l.factory_id) === String(S.fac); }).reduce(function (a, l) { return a + l.today; }, 0)) + ' pcs</div>') +
      '</div></div>';
  }
  function lineList() {
    var ls = S.lines.filter(function (l) { return String(l.factory_id) === String(S.fac); });
    return '<div class="bx ll"><div class="hd"><h3>List of Lines</h3></div>' + (ls.length ? ls.map(function (l) {
      return '<div class="ln' + (String(l.id) === String(S.line) ? ' on' : '') + (l.jobs || l.today ? '' : ' no') + '" data-line="' + l.id + '"><b>' + esc(l.code) + '</b><span>' + (l.today ? f(l.today) + ' pcs' : (l.jobs ? l.jobs + (l.jobs === 1 ? ' job' : ' jobs') : 'no input')) + '</span></div>';
    }).join('') : '<p class="s">No line.</p>') + '<p class="s" style="margin:9px 0 0">A line without input cannot give output.</p></div>';
  }
  function jobs() {
    var l = ln();
    if (!l) return '<div class="bx"><p class="s" style="margin:0">Choose a line on the left. The jobs given to it come by themselves.</p></div>';
    var h = '<div class="bx"><div class="hd"><h3>Sewing, line ' + esc(l.code) + ' <span class="s">jobs given to this line</span></h3></div>';
    if (!S.jobs) return h + '<p class="s" style="margin:0">Loading…</p></div>';
    if (!S.jobs.length) return h + '<p class="s" style="margin:0">Line ' + esc(l.code) + ' holds no input on ' + day(S.date) + '. Give the input first (Sewing Input); then the job shows here.</p></div>';
    h += '<div class="sc" style="max-height:262px;overflow:auto"><table><tr><th>Job No</th><th>Buyer</th><th>Style</th><th>First input</th><th>Line Input</th><th>Output before</th><th>Output today</th><th>Line Balance</th></tr>' + S.jobs.map(function (r) {
      return '<tr class="' + (r.job ? 'pick' : '') + (r.order_id === S.order ? ' on' : '') + '"' + (r.job ? ' data-job="' + r.order_id + '"' : ' title="No Job No: enter this style on the Sewing sheet"') + '><td class="a">' + esc(r.job || '—') + '</td><td class="a">' + esc(r.buyer) + '</td><td class="a">' + esc(r.style) + '</td><td class="a">' + day(r.first) + '</td><td>' + f(r.input) + '</td><td>' + f(r.before) + '</td><td>' + (r.today ? '<b>' + f(r.today) + '</b>' : '0') + '</td><td>' + f(r.bal) + '</td></tr>';
    }).join('') + '</table></div><p class="s" style="margin:9px 0 0">Only the jobs that this line received are listed. Click a job to enter its output.</p></div>';
    return h;
  }
  function kpis() {
    var k = S.P.kpi, c = function (l, v, n, id) { return '<div><span>' + l + '</span><b' + (id ? ' id="' + id + '"' : '') + '>' + v + '</b>' + (n ? '<span>' + n + '</span>' : '') + '</div>'; };
    return '<div class="kp k6">' + c('Line Input Qty', f(k.input)) + c('Line Output Qty', f(k.output), 'all days') + c('Line Balance', f(k.bal), 'input − output') + c('Input before size entry', f(k.room), 'may go to any size') + c('Output today, this paper', f(tot('qty')), '', 'k_today') + c('Alter / Reject', f(tot('alter')) + ' / ' + f(tot('reject')), '', 'k_ar') + '</div>';
  }
  function pick() {
    var p = S.P, pos = [], seen = {}, dis = B.may ? '' : ' disabled';
    p.combos.forEach(function (c) { if (!seen[c.po]) { seen[c.po] = 1; pos.push([c.po, c.po]); } });
    var cs = p.combos.filter(function (c) { return c.po === S.po; }).map(function (c) { return [c.colour, c.colour + (c.input ? ' (input ' + f(c.input) + ')' : '')]; });
    return '<div class="bx"><div class="hd"><h3>Job ' + esc(p.job.job) + ' <span class="s">' + esc(p.job.buyer) + ' · ' + esc(p.job.style) + (p.doc ? ' · ' + esc(p.doc.no) + ', saved by ' + esc(p.doc.user || '—') : '') + '</span></h3><div>' +
      (p.doc && B.may ? '<button class="b" id="void" type="button">Cancel Output</button> ' : '') + (B.may && p.sizes ? '<button class="b k" id="save" type="button"' + (busy ? ' disabled' : '') + '>Save</button>' : '') + '</div></div><div class="g" style="--n:6">' +
      '<div style="grid-column:span 2">' + fld('PO No', '<select id="po">' + opt(pos, S.po, 'Choose the PO') + '</select>') + '</div>' +
      '<div style="grid-column:span 2">' + fld('Colour', '<select id="colour"' + (S.po ? '' : ' disabled') + '>' + opt(cs, S.colour, 'Choose the colour') + '</select>') + '</div>' +
      fld('Operator', '<input id="op" inputmode="numeric" value="' + esc(S.op) + '"' + dis + '>') + fld('Helper', '<input id="hp" inputmode="numeric" value="' + esc(S.hp) + '"' + dis + '>') +
      fld('Target / Hour', '<input id="tg" inputmode="decimal" value="' + esc(S.tg) + '"' + dis + '>') + '<div style="grid-column:span 5">' + fld('Remarks', '<input id="rem" maxlength="300" value="' + esc(S.remarks) + '"' + dis + '>') + '</div></div>' +
      (p.hand ? '<p class="bad" style="margin:10px 0 0">The output of this line and job for ' + day(S.date) + ' was typed on the Sewing sheet (' + f(p.hand) + ' pcs). It stays there and cannot be entered here by size.</p>' : '') + '</div>';
  }
  function hours() {
    var dis = B.may ? '' : ' disabled', cell = function (i, k) { return '<td><input data-h="' + i + '" data-k="' + k + '" inputmode="numeric" value="' + esc(S.hrs[i][k]) + '"' + dis + '></td>'; };
    return '<div class="bx"><div class="hd"><h3>Sewing Details, by hour</h3></div><div class="sc"><table class="hh"><tr><th>Hour</th><th>Production Qty</th><th>Alter Qty</th><th>Reject Qty</th></tr>' +
      S.P.slots.map(function (lab, i) { return '<tr class="in"><td class="a">' + esc(lab) + '</td>' + cell(i, 'qty') + cell(i, 'alter') + cell(i, 'reject') + '</tr>'; }).join('') +
      '<tr class="tt"><td class="a">Total</td><td id="hq"></td><td id="ha"></td><td id="hr"></td></tr></table></div><p class="s" style="margin:9px 0 0">Alter and reject left empty count as 0.</p></div>';
  }
  function sizes() {
    var R = S.P.sizes, row = function (l, k) { return '<tr><td class="a">' + l + '</td>' + R.map(function (r) { return '<td>' + f(r[k]) + '</td>'; }).join('') + '<td><b>' + f(R.reduce(function (a, r) { return a + r[k]; }, 0)) + '</b></td></tr>'; };
    return '<div class="sc"><table><tr><th style="white-space:normal;text-align:left;max-width:200px">' + esc(S.po + ' · ' + S.colour) + '</th>' + R.map(function (r) { return '<th>' + esc(r.size) + '</th>'; }).join('') + '<th>Total</th></tr>' + row('Input of this line', 'input') + row('Output before', 'before') + row('Balance in the line', 'bal') +
      '<tr class="in"><td class="a"><b>Output today</b> <span class="bad">*</span></td>' + R.map(function (r) { return '<td><input data-s="' + esc(r.size) + '" inputmode="numeric" value="' + esc(S.v[r.size] == null ? '' : S.v[r.size]) + '"' + (B.may ? '' : ' disabled') + '></td>'; }).join('') + '<td><b id="st"></b></td></tr>' +
      '<tr><td class="a">Balance after</td>' + R.map(function (r, i) { return '<td id="af' + i + '"></td>'; }).join('') + '<td id="aft"></td></tr></table></div>' +
      '<p style="margin:9px 0 0" id="eq" class="s"></p><p class="s" style="margin:6px 0 0">Output by size is required. A size cannot go above what the line holds of it.' + (S.P.kpi.room ? ' <b>' + f(S.P.kpi.room) + ' pcs</b> of this line\'s input were typed before size entry: they may be sewn in any size.' : '') + '</p>';
  }
  function scan() {
    return '<div class="g" style="--n:4">' + fld('Hour', '<select id="hour">' + opt(S.P.slots.map(function (l, i) { return [i + 1, l]; }), S.hour) + '</select>') + '<div style="grid-column:span 3">' + fld('Bundle card (QR)', '<input id="code" autocomplete="off" placeholder="Scan or type the card and press Enter"' + (B.may ? '' : ' disabled') + '>') + '</div></div>' +
      '<div class="sc"><table><tr><th>Card</th><th>Size</th><th>Hour</th><th>Qty</th><th></th></tr>' + (S.scan.length ? S.scan.map(function (b, i) { return '<tr><td class="a">' + esc(b.code) + '</td><td class="a">' + esc(b.size) + '</td><td class="a">' + esc(S.P.slots[b.hour - 1] || b.hour) + '</td><td>' + f(b.qty) + '</td><td>' + (B.may ? '<button class="b sm" data-x="' + i + '" type="button">Remove</button>' : '') + '</td></tr>'; }).join('') : '<tr><td class="a" colspan="5">No card scanned yet.</td></tr>') +
      '<tr class="tt"><td class="a" colspan="3">' + S.scan.length + ' bundles</td><td>' + f(S.scan.reduce(function (a, b) { return a + b.qty; }, 0)) + '</td><td></td></tr></table></div><p class="s" style="margin:9px 0 0">Each card adds its pieces to its size and to the chosen hour. A bundle that is not on this line, or was counted before, is refused. Save keeps them.</p>';
  }
  function side() {
    var h = '<div class="bx sd"><div class="hd"><h3>Output papers, ' + day(S.date) + '</h3></div><div class="sc"><table><tr><th>ID</th><th>Line</th><th>Job No</th><th>Colour</th><th>Qty</th></tr>';
    h += S.papers.length ? S.papers.map(function (r, i) { return '<tr class="pick' + (S.P && S.P.doc && S.P.doc.id === r.id ? ' on' : '') + '" data-p="' + i + '"><td class="a">' + esc(r.no) + '</td><td class="a">' + esc(r.line) + '</td><td class="a">' + esc(r.job) + '</td><td class="a">' + esc(r.colour) + '</td><td>' + f(r.qty) + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a" colspan="4">Total</td><td>' + f(S.papers.reduce(function (a, r) { return a + r.qty; }, 0)) + '</td></tr>' : '<tr><td class="a" colspan="5">No output entered here on this date.</td></tr>';
    return h + '</table></div><p class="s" style="margin:9px 0 0">Click a row to open it.</p></div>';
  }
  function draw() {
    var act = document.activeElement && document.activeElement.id === 'code';
    var h = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + head() + '<div class="lo">' + lineList() + '<div>' + jobs();
    if (S.P) {
      h += pick();
      if (S.P.sizes) h += kpis() + '<div class="two w"><div>' + hours() + '</div><div><div class="bx"><div class="hd"><h3>' + (S.tab === 'size' ? 'Output today by size' : 'Scan bundle cards') + '</h3><div><button class="b sm' + (S.tab === 'size' ? ' k' : '') + '" data-tab="size" type="button">Type size quantity</button> <button class="b sm' + (S.tab === 'scan' ? ' k' : '') + '" data-tab="scan" type="button">Scan bundle cards (QR)</button></div></div>' + (S.tab === 'size' ? sizes() : scan()) + '</div>' + side() + '</div></div>';
      else h += '<div class="bx"><p class="s" style="margin:0">' + (S.P.combos.length ? 'Choose the PO and the colour.' : 'This job has no PO, colour and size breakdown. Enter the sizes of the order first; until then its output stays on the Sewing sheet.') + '</p></div>' + side();
    } else if (S.line) h += side();
    root.innerHTML = h + '</div></div>';
    after();
    if (act) { var c = document.getElementById('code'); if (c) c.focus(); }
  }

  /* ---- do */
  function save() {
    if (busy) return;
    var t = sized(), h = tot('qty');
    if (!h) { msg = ['e', 'Enter the production quantity of at least one hour.']; return draw(); }
    if (!t) { msg = ['e', 'Output by size is required. Enter the quantity of each size.']; return draw(); }
    if (t !== h) { msg = ['e', 'The size total ' + f(t) + ' must be the same as the hourly total ' + f(h) + '.']; return draw(); }
    var sz = {}; S.P.sizes.forEach(function (r) { if (num(S.v[r.size])) sz[r.size] = num(S.v[r.size]); });
    busy = true; draw();
    call(P + '-do/save', { date: S.date, line: S.line, order: S.order, po: S.po, colour: S.colour, operator: S.op, helper: S.hp, target: S.tg, remarks: S.remarks, sizes: sz,
      hours: S.hrs.map(function (x, i) { return { no: i + 1, qty: num(x.qty), alter: num(x.alter), reject: num(x.reject) }; }), bundles: S.scan.map(function (b) { return { id: b.id, hour: b.hour }; }) }).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      msg = ['g', 'Output ' + j.done.no + ' saved: ' + f(j.done.qty) + ' pcs. Line ' + j.done.line + ', Job ' + j.done.job + ' on the Sewing sheet today: ' + f(j.done.day) + ' pcs.'];
      loadLines().then(loadLine).then(loadPaper);
    });
  }
  function cancel() {
    var why = window.prompt('Reason for cancelling output ' + S.P.doc.no + ' (' + f(S.P.doc.qty) + ' pcs):');
    if (why == null) return;
    busy = true;
    call(P + '-do/void', { id: S.P.doc.id, reason: why }).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      msg = ['g', 'Output ' + j.done.no + ' cancelled. Line ' + j.done.line + ', Job ' + j.done.job + ' on the Sewing sheet that day: ' + f(j.done.day) + ' pcs.'];
      loadLines().then(loadLine).then(loadPaper);
    });
  }
  function addCard(code) {
    if (!code) return;
    call(P + '-scan?' + q({ code: code, line: S.line, id: S.P.doc ? S.P.doc.id : '' })).then(function (j) {
      var b = j.bundle;
      if (!j.ok) msg = ['e', j.message];
      else if (b.order_id !== S.order || b.po.trim().toUpperCase() !== S.po.trim().toUpperCase() || b.colour.trim().toUpperCase() !== S.colour.trim().toUpperCase()) msg = ['e', 'Bundle ' + b.code + ' is of Job ' + b.job + ', PO ' + b.po + ', ' + b.colour + ': not the job, PO and colour chosen here.'];
      else if (S.scan.some(function (x) { return x.id === b.id; })) msg = ['e', 'Bundle ' + b.code + ' is already in the list.'];
      else if (!S.P.sizes.some(function (r) { return r.size === b.size; })) msg = ['e', 'Size ' + b.size + ' of bundle ' + b.code + ' is not a size of this PO and colour.'];
      else {
        S.scan.push({ id: b.id, hour: S.hour, qty: b.qty, size: b.size, code: b.code });
        S.v[b.size] = num(S.v[b.size]) + b.qty; S.hrs[S.hour - 1].qty = num(S.hrs[S.hour - 1].qty) + b.qty;
        msg = ['g', 'Bundle ' + b.code + ': size ' + b.size + ', ' + f(b.qty) + ' pcs added to ' + S.P.slots[S.hour - 1] + '.'];
      }
      draw(); var c = document.getElementById('code'); if (c) c.focus();
    });
  }
  function dropCard(i) {
    var b = S.scan[i]; if (!b) return;
    S.scan.splice(i, 1);
    S.v[b.size] = Math.max(0, num(S.v[b.size]) - b.qty) || ''; S.hrs[b.hour - 1].qty = Math.max(0, num(S.hrs[b.hour - 1].qty) - b.qty) || '';
    msg = null; draw();
  }

  root.addEventListener('click', function (e) {
    var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; }, x;
    if ((x = c('[data-line]'))) return pickLine(+x.getAttribute('data-line'));
    if ((x = c('[data-job]'))) return pickJob(+x.getAttribute('data-job'));
    if ((x = c('[data-p]'))) return openPaper(S.papers[+x.getAttribute('data-p')]);
    if ((x = c('[data-tab]'))) { S.tab = x.getAttribute('data-tab'); return draw(); }
    if ((x = c('[data-x]'))) return dropCard(+x.getAttribute('data-x'));
    if (t.id === 'save') return save();
    if (t.id === 'void') return cancel();
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'date') return setDate(t.value);
    if (t.id === 'fac') { S.fac = t.value; S.line = ''; S.jobs = null; clearJob(); msg = null; return draw(); }
    if (t.id === 'po') { S.po = t.value; var cs = S.P.combos.filter(function (c) { return c.po === S.po; }); S.colour = cs.length === 1 ? cs[0].colour : ''; msg = null; return loadPaper(); }
    if (t.id === 'colour') { S.colour = t.value; msg = null; return loadPaper(); }
    if (t.id === 'hour') { S.hour = +t.value || 1; }
  });
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute('data-h') != null) { S.hrs[+t.getAttribute('data-h')][t.getAttribute('data-k')] = t.value; return after(); }
    if (t.getAttribute('data-s') != null) { S.v[t.getAttribute('data-s')] = t.value; return after(); }
    if (t.id === 'op') S.op = t.value; if (t.id === 'hp') S.hp = t.value; if (t.id === 'tg') S.tg = t.value; if (t.id === 'rem') S.remarks = t.value;
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'code') { e.preventDefault(); var v = e.target.value.trim(); e.target.value = ''; addCard(v); }
  });
  draw(); loadLines();
})();
