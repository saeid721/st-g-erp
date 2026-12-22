/* Final Packing List: carton rows of one job and PO, checked against Pack by size. The server (erp/packlist.py) checks everything again at Save. */
(function () {
  var B = window.PKL, root = document.getElementById('ck'), P = '/production/packing-list', J = '/production/line-input', msg = null, busy = false;
  var S = { id: 0, head: null, date: B.today, fac: B.factories.length ? B.factories[0].id : '', jobText: '', buyer: '', styles: [], order: '', job: null, po: '', g: null, rows: [], dest: '', mode: '', marks: '', remarks: '', list: [], fmt: 'std', hist: [], I: null };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var f2 = function (v, n) { return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n }); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var num = function (v) { v = parseInt(String(v == null ? '' : v).replace(/,/g, ''), 10); return isNaN(v) || v < 0 ? 0 : v; };
  var dec = function (v) { v = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(v) || v < 0 ? 0 : v; };
  var fld = function (l, h, req) { return '<label>' + l + (req ? ' <span class="bad">*</span>' : '') + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + (v == null || v === '' ? '—' : v) + '</div>'); };
  var opt = function (list, v, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var q = function (o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k] == null ? '' : o[k]); }).join('&'); };
  function call(u, b) { return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  var locked = function () { return !B.may || (S.head && S.head.status !== 'draft'); };
  var blank = function () { return { cartons: '', colour: S.g && S.g.colours.length === 1 ? S.g.colours[0] : '', v: {}, l: '', w: '', h: '', nw: '', gw: '' }; };

  /* ---- load */
  function clearDoc() { S.id = 0; S.head = null; S.hist = []; S.I = null; S.g = null; S.rows = []; S.dest = ''; S.mode = ''; S.marks = ''; S.remarks = ''; S.date = B.today; }
  function clearJob() { S.job = null; S.order = ''; S.po = ''; clearDoc(); }
  function setJob(j, styles) {
    S.job = j.job || j; S.order = S.job.id; S.jobText = S.job.job; S.buyer = S.job.buyer_id; if (styles) S.styles = styles;
    var pos = S.job.pos;
    if (!pos.some(function (p) { return p.po === S.po; })) S.po = pos.length === 1 ? pos[0].po : '';
    if (!pos.length) msg = ['e', 'This job has no PO, colour and size breakdown. Enter the sizes of the order first.'];
  }
  function loadJob(by) {
    msg = null; clearDoc();
    return call(J + '-job?' + q(by)).then(function (j) {
      if (!j.ok) { clearJob(); msg = ['e', j.message]; return draw(); }
      setJob(j, j.styles);
      if (j.more) msg = ['g', 'This Job No has ' + (j.more + 1) + ' styles. The first is shown; choose another from Style if needed.'];
      loadList(); return loadGrid();
    });
  }
  function loadGrid() {
    clearDoc();
    if (!S.order || !S.po) { draw(); return Promise.resolve(); }
    return call(P + '-grid?' + q({ order: S.order, po: S.po })).then(function (j) {
      if (!j.ok) msg = ['e', j.message]; else { S.g = j; S.dest = j.dest || ''; S.rows = [blank()]; }
      draw();
    });
  }
  function loadList() { return call(P + '-list?' + q({ job: S.job ? S.job.job : '' })).then(function (j) { S.list = j.ok ? j.rows : []; draw(); }); }
  function openDoc(id, keep) {
    if (!keep) msg = null;
    return call(P + '-doc/' + id).then(function (d) {
      if (!d.ok) { msg = ['e', d.message]; return draw(); }
      return call(J + '-job?' + q({ order: d.head.order_id })).then(function (x) {
        if (x.ok) { S.po = d.head.po; setJob(x, x.styles); S.po = d.head.po; }
        S.id = d.head.id; S.head = d.head; S.g = d; S.hist = d.history || []; S.I = d.head.insp === 'pending' ? { result: '', inspector: B.user, aql: '2.5', sample: '', found: '', allowed: '', remarks: '', causes: [{ cause: '', qty: '', note: '' }] } : null; S.date = d.head.date; S.fac = d.head.factory_id; S.dest = d.head.destination || ''; S.mode = d.head.ship_mode || ''; S.marks = d.head.marks || ''; S.remarks = d.head.remarks || '';
        S.rows = d.rows.map(function (r) { return { cartons: r.cartons, colour: r.colour, v: r.sizes, l: r.l || '', w: r.w || '', h: r.h || '', nw: r.nw || '', gw: r.gw || '' }; });
        loadList(); draw();
      });
    });
  }

  /* ---- sums */
  function sums() {
    var at = 0, t = { ctn: 0, qty: 0, nw: 0, gw: 0, cbm: 0, by: {}, rows: [] };
    S.rows.forEach(function (r) {
      var c = num(r.cartons), pcs = 0, k;
      for (k in r.v) pcs += num(r.v[k]);
      var cbm = c * dec(r.l) * dec(r.w) * dec(r.h) / 1e6;
      t.rows.push({ from: c ? at + 1 : null, to: c ? at + c : null, pcs: pcs, qty: pcs * c, cbm: cbm, kind: Object.keys(r.v).filter(function (s) { return num(r.v[s]); }).length > 1 ? 'Assort' : 'Solid' });
      at += c; t.ctn += c; t.qty += pcs * c; t.nw += c * dec(r.nw); t.gw += c * dec(r.gw); t.cbm += cbm;
      for (k in r.v) if (num(r.v[k]) && r.colour) { t.by[r.colour] = t.by[r.colour] || {}; t.by[r.colour][k] = (t.by[r.colour][k] || 0) + num(r.v[k]) * c; }
    });
    return t;
  }
  function after() {
    if (!S.g) return;
    var t = sums(), set = function (id, x, c) { var e = document.getElementById(id); if (e) { e.innerHTML = x; if (c != null) e.className = c; } };
    t.rows.forEach(function (r, i) { set('cn' + i, r.from ? (r.from === r.to ? r.from : r.from + ' – ' + r.to) : '—'); set('kd' + i, r.pcs ? r.kind : '—'); set('pc' + i, f(r.pcs)); set('qt' + i, '<b>' + f(r.qty) + '</b>'); set('cb' + i, f2(r.cbm, 2)); });
    set('t_ctn', f(t.ctn)); set('t_qty', f(t.qty)); set('t_nw', f2(t.nw, 1)); set('t_gw', f2(t.gw, 1)); set('t_cbm', f2(t.cbm, 2));
    set('h_wt', f2(t.nw, 1) + ' / ' + f2(t.gw, 1)); set('h_ctn', f(t.ctn) + ' / ' + f2(t.cbm, 2));
    S.g.check.forEach(function (c, ci) {
      var tt = 0, tl = 0;
      S.g.sizes.forEach(function (s, si) {
        var n = (t.by[c.colour] || {})[s] || 0, left = (c.packed[s] || 0) - (c.other[s] || 0) - n; tt += n; tl += left;
        set('th' + ci + '_' + si, f(n)); set('lf' + ci + '_' + si, f(left), left < 0 ? 'bad' : 'ok');
      });
      set('th' + ci + '_t', '<b>' + f(tt) + '</b>'); set('lf' + ci + '_t', '<b>' + f(tl) + '</b>', tl < 0 ? 'bad' : 'ok');
    });
  }

  /* ---- parts */
  function head() {
    var pos = S.job ? S.job.pos.map(function (p) { return [p.po, p.po]; }) : [], h = S.head, st = h ? h.status : 'draft', lk = locked(), dis = lk ? ' disabled' : '';
    var sg = h ? h.stage : 'Draft', btn = '<button class="b" id="new" type="button">New</button> <a class="b" href="/production/packing-register">Register</a> ';
    if (h) btn += '<select id="fmt" title="Format of the print and the Excel file" style="width:auto;display:inline-block;padding:7px 8px">' + opt(B.formats.map(function (x) { return [x.code, x.name]; }), S.fmt) + '</select> <a class="b" id="prn" href="' + P + '-print/' + h.id + '?format=' + S.fmt + '" target="_blank">Print / PDF</a> <a class="b" id="xls" href="' + P + '-xlsx/' + h.id + '?format=' + S.fmt + '">Excel</a> ';
    if (B.may && h && st !== 'void' && !h.shipped) btn += '<button class="b" id="void" type="button">Cancel</button> ';
    if (B.may && h && st === 'final' && !h.insp) btn += '<button class="b" id="reopen" type="button">Open again</button> <button class="b k" id="send" type="button">Send to Final Inspection</button> ';
    if (B.may && h && sg === 'Fail') btn += '<button class="b k" id="recheck" type="button">Start re-check</button> ';
    if (B.may && st === 'draft' && S.g) btn += '<button class="b' + (h ? '' : ' k') + '" id="save" type="button"' + (busy ? ' disabled' : '') + '>Save' + (sg === 'Re-check' ? '' : ' draft') + '</button> ';
    if (B.may && h && st === 'draft') btn += '<button class="b k" id="final" type="button"' + (busy ? ' disabled' : '') + '>' + (sg === 'Re-check' ? 'Re-check done, send again' : 'Make final') + '</button>';
    return '<div class="bx"><div class="hd"><h3>' + (h ? esc(h.no) + '<span class="st ' + st + ' sg-' + sg.split(' ')[0] + '">' + esc(sg) + '</span>' + (h.final_user ? ' <span class="s">made final by ' + esc(h.final_user) + '</span>' : '') : 'New packing list') + '</h3><div>' + btn + '</div></div><div class="g" style="--n:6">' +
      fld('Date', '<input type="date" id="date" value="' + esc(S.date) + '" max="' + esc(B.today) + '"' + dis + '>', 1) +
      fld('Prod. Unit', '<select id="fac"' + dis + '>' + opt(B.factories.map(function (x) { return [x.id, x.name]; }), S.fac) + '</select>', 1) +
      fld('Job No (type and Enter)', '<input id="job" autocomplete="off" value="' + esc(S.jobText) + '" placeholder="Job No"' + (h ? ' disabled' : '') + '>', 1) +
      fld('Buyer', '<select id="buyer"' + (h ? ' disabled' : '') + '>' + opt(B.buyers.map(function (x) { return [x.id, x.name]; }), S.buyer, 'Choose the buyer') + '</select>') +
      '<div style="grid-column:span 2">' + fld('Style', '<select id="style"' + (S.styles.length && !h ? '' : ' disabled') + '>' + opt(S.styles.map(function (x) { return [x.id, x.style + ' (' + x.job + ')']; }), S.order, 'Choose the style') + '</select>') + '</div>' +
      '<div style="grid-column:span 2">' + fld('PO No', '<select id="po"' + (S.job && !h ? '' : ' disabled') + '>' + opt(pos, S.po, 'Choose the PO') + '</select>', 1) + '</div>' +
      fld('Destination', '<input id="dest" maxlength="80" value="' + esc(S.dest) + '"' + dis + '>') +
      fld('Ship mode', '<select id="mode"' + dis + '>' + opt(B.modes.map(function (m) { return [m, m]; }), S.mode, '—') + '</select>') +
      ro('Del Date', S.g && S.g.del_date ? day(S.g.del_date) : null) + ro('GMT Item', S.job && esc(S.job.item)) +
      '<div style="grid-column:span 2">' + fld('Carton marks', '<input id="marks" maxlength="300" value="' + esc(S.marks) + '"' + dis + '>') + '</div>' +
      '<div style="grid-column:span 2">' + fld('Remarks', '<input id="rem" maxlength="300" value="' + esc(S.remarks) + '"' + dis + '>') + '</div>' +
      ro('Net / Gross weight (kg)', '<span id="h_wt"></span>') + ro('Cartons / CBM', '<span id="h_ctn"></span>') + '</div>' +
      (h && st === 'void' ? '<p class="bad" style="margin:9px 0 0">Cancelled: ' + esc(h.void_reason || '') + '</p>' : '<p class="s" style="margin:9px 0 0">Job No fills the rest. Or choose Buyer, then Style, then PO.</p>') + '</div>';
  }
  function cartons() {
    var Z = S.g.sizes, lk = locked(), dis = lk ? ' disabled' : '';
    var inp = function (i, k, v, c) { return '<td><input class="' + c + '" data-r="' + i + '" data-k="' + k + '" inputmode="decimal" value="' + esc(v == null ? '' : v) + '"' + dis + '></td>'; };
    var h = '<div class="bx"><div class="hd"><h3>Cartons</h3></div><div class="sc"><table><tr><th>Carton No</th><th>Cartons <span class="bad">*</span></th><th>Colour <span class="bad">*</span></th><th>Type</th>' + Z.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '<th>Pcs / carton</th><th>Total pcs</th><th>L cm</th><th>W cm</th><th>H cm</th><th>N.W. kg</th><th>G.W. kg</th><th>CBM</th><th></th></tr>';
    h += S.rows.map(function (r, i) {
      return '<tr class="rw"><td class="ro2 a" id="cn' + i + '"></td>' + inp(i, 'cartons', r.cartons, 'n') + '<td><select class="c" data-r="' + i + '" data-k="colour"' + dis + '>' + opt(S.g.colours.map(function (c) { return [c, c]; }), r.colour, S.g.colours.length > 1 ? 'Colour' : null) + '</select></td><td class="ro2 a" id="kd' + i + '"></td>' +
        Z.map(function (s) { return '<td><input class="n" data-r="' + i + '" data-s="' + esc(s) + '" inputmode="numeric" value="' + esc(r.v[s] == null ? '' : r.v[s]) + '"' + dis + '></td>'; }).join('') +
        '<td class="ro2" id="pc' + i + '"></td><td class="ro2" id="qt' + i + '"></td>' + inp(i, 'l', r.l, 'm') + inp(i, 'w', r.w, 'm') + inp(i, 'h', r.h, 'm') + inp(i, 'nw', r.nw, 'm') + inp(i, 'gw', r.gw, 'm') + '<td class="ro2" id="cb' + i + '"></td><td>' + (lk ? '' : '<button class="x" data-del="' + i + '" type="button" title="Remove this row">×</button>') + '</td></tr>';
    }).join('');
    h += '<tr class="tt"><td class="a">Total</td><td id="t_ctn"></td><td colspan="' + (Z.length + 3) + '"></td><td id="t_qty"></td><td colspan="3"></td><td id="t_nw"></td><td id="t_gw"></td><td id="t_cbm"></td><td></td></tr></table></div>';
    return h + '<p class="s" style="margin:9px 0 0">' + (lk ? '' : '<button class="b sm" id="add" type="button">+ Add row</button> <button class="b sm" id="copy" type="button">Copy last row</button> ') + 'A row is a run of the same cartons: write the pieces of each size in one carton. Weights are for one carton. Carton numbers, pieces and CBM are calculated.</p></div>';
  }
  function check() {
    var Z = S.g.sizes, h = '<div class="bx"><div class="hd"><h3>Check against Pack, by size</h3></div><div class="sc"><table>';
    S.g.check.forEach(function (c, ci) {
      var row = function (l, d) { var t = 0; return '<tr><td class="a">' + l + '</td>' + Z.map(function (s) { t += d[s] || 0; return '<td>' + f(d[s] || 0) + '</td>'; }).join('') + '<td><b>' + f(t) + '</b></td></tr>'; };
      h += '<tr><th style="text-align:left">' + esc(c.colour) + '</th>' + Z.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '<th>Total</th></tr>' + row('Order', c.order) + row('Pack (by size)', c.packed) + row('In other packing lists', c.other) +
        '<tr class="in"><td class="a">This packing list</td>' + Z.map(function (s, si) { return '<td id="th' + ci + '_' + si + '"></td>'; }).join('') + '<td id="th' + ci + '_t"></td></tr>' +
        '<tr><td class="a">Left to pack-list</td>' + Z.map(function (s, si) { return '<td id="lf' + ci + '_' + si + '"></td>'; }).join('') + '<td id="lf' + ci + '_t"></td></tr>';
    });
    return h + '</table></div><p class="s" style="margin:9px 0 0">A size cannot go above what is packed and not yet in another packing list. Make final locks the list; only a final list goes on to Final Inspection.</p></div>';
  }
  function insp() {
    var h = S.head, out = '';
    if (h && S.I) {
      out += '<div class="bx"><div class="hd"><h3>Final Inspection ' + (h.round + 1) + ' of ' + esc(h.no) + '</h3><div>' + (B.inspect ? '<a class="b k" href="/quality/final-inspection/' + h.id + '">Enter the inspection result</a>' : '<span class="s">The result is entered by Quality / management.</span>') + '</div></div>' +
        '<p class="s" style="margin:0">This list waits for Final Inspection. The result is worked out from the defects found, class by class (ISO 2859-1 / ANSI-ASQ Z1.4). PASS sends the list to Shipment by Store; FAIL sends it back for re-check. Nothing is shipped before a PASS.</p></div>';
    }
    if (h && h.stage === 'Waiting approval') {
      var last = S.hist.filter(function (e) { return e.action === 'inspect'; }).pop();
      out += '<div class="bx"><div class="hd"><h3>PASS, waiting for the Quality Manager</h3><div>' + (last ? '<a class="b k" href="/production/packing-list-report/' + last.id + '">Open the report</a>' : '') + '</div></div>' +
        '<p class="s" style="margin:0">Final Inspection passed this list. It can be shipped once the Quality Manager approves the Pass (Quality → Quality Desk). If it is returned, the list waits for Final Inspection again.</p></div>';
    }
    if (h && S.hist.length) {
      var pill = function (r) { return r ? '<span class="st sg-' + (r === 'pass' ? 'Pass' : r === 'fail' ? 'Fail' : r === 'recheck' ? 'Re-check' : 'Inspection') + '" style="margin:0">' + (r === 'pass' ? 'Pass' : r === 'fail' ? 'Fail' : r === 'recheck' ? 'Re-check' : 'Inspection pending') + '</span>' : '—'; };
      out += '<div class="bx sd"><div class="hd"><h3>History of ' + esc(h.no) + '</h3></div><div class="sc"><table><tr><th style="text-align:left">What</th><th style="text-align:left">When</th><th style="text-align:left">Who</th><th style="text-align:left">Result</th><th style="text-align:left">Cause / defects</th><th style="text-align:left">Remarks</th><th></th></tr>' +
        S.hist.map(function (e) {
          var cs = e.causes.map(function (c) { return esc(c.cause) + (c.note ? ' (' + esc(c.note) + ')' : '') + (c.qty ? ', ' + f(c.qty) + ' pcs' : ''); }).join(' · '), q2 = e.action === 'inspect' ? [e.aql ? 'AQL ' + esc(e.aql) : '', e.sample ? 'sample ' + f(e.sample) : '', e.sample || e.found ? 'found ' + f(e.found || 0) : '', e.allowed != null ? 'allowed ' + f(e.allowed) : ''].filter(Boolean).join(', ') : '';
          return '<tr><td class="a"><b>' + esc(e.what) + '</b></td><td class="a">' + day(e.at) + ' ' + esc((e.at || '').slice(11, 16)) + '</td><td class="a">' + esc(e.inspector && e.inspector !== e.user ? e.inspector + ' (entered by ' + e.user + ')' : e.user || '—') + '</td><td class="a">' + pill(e.result) + '</td><td class="a">' + (cs || '—') + '</td><td class="a">' + ([q2, esc(e.remarks || '')].filter(Boolean).join(' · ') || '—') + '</td><td class="a">' + (e.action === 'inspect' ? '<a class="b sm" target="_blank" href="' + P + '-report/' + e.id + '">Report</a>' : '') + '</td></tr>';
        }).join('') + '</table></div><p class="s" style="margin:9px 0 0">Every step is kept. Nothing here is overwritten.</p></div>';
    }
    return out;
  }
  function side() {
    var h = '<div class="bx sd"><div class="hd"><h3>Packing lists' + (S.job ? ' of Job ' + esc(S.job.job) : ', latest') + '</h3></div><div class="sc"><table><tr><th>No</th><th>PO</th><th>Cartons</th><th>Pcs</th><th>Status</th></tr>';
    h += S.list.length ? S.list.map(function (r) { return '<tr class="pick' + (S.id === r.id ? ' on' : '') + '" data-open="' + r.id + '"><td class="a">' + esc(r.no) + (S.job ? '' : '<br><span class="s">' + esc(r.job) + '</span>') + '</td><td class="a">' + esc(r.po) + '</td><td>' + f(r.cartons) + '</td><td>' + f(r.qty) + '</td><td class="a">' + esc(r.stage) + '</td></tr>'; }).join('') : '<tr><td class="a" colspan="5">No packing list yet.</td></tr>';
    return h + '</table></div><p class="s" style="margin:9px 0 0">Click a row to open it.</p></div>';
  }
  function draw() {
    var a = document.activeElement, keep = a && a.id === 'job';
    root.innerHTML = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + head() + (S.g ? insp() + cartons() : '') + '<div class="two w"><div>' + (S.g ? check() : '<div class="bx"><p class="s" style="margin:0">Choose the job and the PO. The colours and sizes come by themselves.</p></div>') + '</div><div>' + side() + '</div></div>';
    after();
    if (keep) { var e = document.getElementById('job'); if (e && !e.disabled) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }
  }

  /* ---- do */
  function body() {
    return { id: S.id || null, date: S.date, factory: S.fac, order: S.order, po: S.po, destination: S.dest, ship_mode: S.mode, marks: S.marks, remarks: S.remarks,
      rows: S.rows.map(function (r) { var z = {}, k; for (k in r.v) if (num(r.v[k])) z[k] = num(r.v[k]); return { cartons: num(r.cartons), colour: r.colour, sizes: z, l: r.l, w: r.w, h: r.h, nw: r.nw, gw: r.gw }; }) };
  }
  function save(then) {
    if (busy || !S.g) return;
    busy = true; draw();
    call(P + '-do/save', body()).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      if (then) return then(j.done.id);
      msg = ['g', 'Packing list ' + j.done.no + ' saved as draft: ' + f(j.done.cartons) + ' cartons, ' + f(j.done.qty) + ' pcs.'];
      openDoc(j.done.id, true);
    });
  }
  function act(what, id, reason, text) {
    call(P + '-do/' + what, { id: id, reason: reason }).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return openDoc(id, true); }
      msg = ['g', 'Packing list ' + j.done.no + ' ' + text + '.'];
      openDoc(id, true);
    });
  }

  root.addEventListener('click', function (e) {
    var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; }, x;
    if ((x = c('[data-open]'))) return openDoc(+x.getAttribute('data-open'));
    if ((x = c('[data-del]'))) { S.rows.splice(+x.getAttribute('data-del'), 1); if (!S.rows.length) S.rows.push(blank()); return draw(); }
    if (t.id === 'add') { var nb = blank(), pl = S.rows[S.rows.length - 1]; if (!nb.colour && pl) nb.colour = pl.colour; S.rows.push(nb); return draw(); }
    if (t.id === 'copy') { var l = S.rows[S.rows.length - 1], n = JSON.parse(JSON.stringify(l)); n.cartons = ''; S.rows.push(n); return draw(); }
    if (t.id === 'save') return save();
    if (t.id === 'final') {
      if (S.head.stage === 'Re-check') { var note = window.prompt('Re-check done. What was corrected? (sent again to Final Inspection)'); if (note == null) return; return save(function (id) { act('final', id, note, 'is sent again to Final Inspection'); }); }
      if (!window.confirm('Make this packing list final? It is locked after that.')) return; return save(function (id) { act('final', id, '', 'is final. Send it to Final Inspection when it is ready'); });
    }
    if (t.id === 'send') return act('send', S.id, '', 'waits for Final Inspection');
    if (t.id === 'recheck') { var rn = window.prompt('Start the re-check of ' + S.head.no + '. Note (which cartons are opened):'); if (rn == null) return; return act('recheck', S.id, rn, 'is in re-check. Correct it, then send it again'); }
    if (t.id === 'cadd') { S.I.causes.push({ cause: '', qty: '', note: '' }); return draw(); }
    if ((x = c('[data-cdel]'))) { S.I.causes.splice(+x.getAttribute('data-cdel'), 1); if (!S.I.causes.length) S.I.causes.push({ cause: '', qty: '', note: '' }); return draw(); }
    if (t.id === 'insp') {
      if (!S.I.result) { msg = ['e', 'Choose the result: Pass or Fail.']; return draw(); }
      return call(P + '-do/inspect', { id: S.id, result: S.I.result, inspector: S.I.inspector, aql: S.I.aql, sample: S.I.sample, found: S.I.found, allowed: S.I.allowed, remarks: S.I.remarks, causes: S.I.causes }).then(function (j) {
        if (!j.ok) { msg = ['e', j.message]; return draw(); }
        msg = [j.done.result === 'pass' ? 'g' : 'e', 'Final Inspection ' + j.done.round + ' of ' + j.done.no + ': ' + (j.done.result === 'pass' ? 'PASS. The list goes to Shipment by Store.' : 'FAIL. The list goes back for re-check; nothing of it is shipped.')];
        openDoc(S.id, true);
      });
    }
    if (t.id === 'reopen') return act('reopen', S.id, '', 'is a draft again');
    if (t.id === 'void') { var why = window.prompt('Reason for cancelling ' + S.head.no + ':'); if (why == null) return; return act('void', S.id, why, 'cancelled'); }
    if (t.id === 'new') { clearJob(); S.jobText = ''; S.buyer = ''; S.styles = []; msg = null; loadList(); return draw(); }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, r = t.getAttribute('data-r'), ci = t.getAttribute('data-c');
    if (r != null && t.getAttribute('data-k') === 'colour') { S.rows[+r].colour = t.value; return after(); }
    if (ci != null && t.getAttribute('data-k') === 'cause') { S.I.causes[+ci].cause = t.value; return; }
    if (t.id === 'fmt') { S.fmt = t.value; return draw(); }
    if (t.id === 'i_result') { S.I.result = t.value; return draw(); }
    if (t.id === 'i_aql') { S.I.aql = t.value; return; }
    if (t.id === 'date') { if (!t.value || t.value > B.today) { msg = ['e', 'The date cannot be a coming day.']; return draw(); } S.date = t.value; return; }
    if (t.id === 'fac') { S.fac = t.value; return; }
    if (t.id === 'mode') { S.mode = t.value; return; }
    if (t.id === 'buyer') { S.buyer = t.value; clearJob(); S.jobText = ''; S.styles = []; msg = null; if (!S.buyer) return draw(); return call(J + '-styles?' + q({ buyer: S.buyer })).then(function (j) { S.styles = j.ok ? j.styles : []; draw(); }); }
    if (t.id === 'style') { if (!t.value) { clearJob(); return draw(); } S.po = ''; return loadJob({ order: t.value }); }
    if (t.id === 'po') { S.po = t.value; msg = null; return loadGrid(); }
  });
  root.addEventListener('input', function (e) {
    var t = e.target, r = t.getAttribute('data-r'), ci = t.getAttribute('data-c');
    if (ci != null) { S.I.causes[+ci][t.getAttribute('data-k')] = t.value; return; }
    if (t.id && t.id.slice(0, 2) === 'i_' && S.I) { S.I[t.id.slice(2)] = t.value; return; }
    if (r != null) { if (t.getAttribute('data-s') != null) S.rows[+r].v[t.getAttribute('data-s')] = t.value; else S.rows[+r][t.getAttribute('data-k')] = t.value; return after(); }
    if (t.id === 'job') S.jobText = t.value; if (t.id === 'dest') S.dest = t.value; if (t.id === 'marks') S.marks = t.value; if (t.id === 'rem') S.remarks = t.value;
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'job') { e.preventDefault(); var v = e.target.value.trim(); if (v) { S.po = ''; loadJob({ job: v }); } }
  });
  draw(); if (B.open) openDoc(B.open); else loadList();
})();
