/* Finishing by Size: Finishing Input, Poly and Pack by PO, colour and size. The server (erp/finpaper.py) checks everything again at Save. */
(function () {
  var B = window.FINP, root = document.getElementById('ck'), P = '/production/fin-size', J = '/production/line-input', msg = null, busy = false;
  var STEPS = [['finin', '1. Finishing Input'], ['poly', '2. Poly'], ['pack', '3. Pack']], NAME = { finin: 'Finishing Input', poly: 'Poly', pack: 'Pack' };
  var S = { step: 'finin', date: B.today, fac: B.factories.length ? B.factories[0].id : '', jobText: '', buyer: '', styles: [], order: '', job: null, po: '', colour: '', g: null, v: {}, cartons: '', remarks: '', day: null };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var num = function (v) { v = parseInt(String(v == null ? '' : v).replace(/,/g, ''), 10); return isNaN(v) || v < 0 ? 0 : v; };
  var fld = function (l, h, req) { return '<label>' + l + (req ? ' <span class="bad">*</span>' : '') + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + esc(v == null || v === '' ? '—' : v) + '</div>'); };
  var opt = function (list, v, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var q = function (o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k] == null ? '' : o[k]); }).join('&'); };
  function call(u, b) { return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  var meta = function () { var m = {}; if (S.job) S.job.pos.forEach(function (p) { if (p.po === S.po) p.colours.forEach(function (c) { if (c.colour === S.colour) m = c; }); }); return m; };

  /* ---- load */
  function setJob(j, styles) {
    S.job = j.job || j; S.order = S.job.id; S.jobText = S.job.job; S.buyer = S.job.buyer_id; if (styles) S.styles = styles;
    var pos = S.job.pos;
    if (!pos.some(function (p) { return p.po === S.po; })) S.po = pos.length === 1 ? pos[0].po : '';
    fixColour();
    if (!pos.length) msg = ['e', 'This job has no PO, colour and size breakdown. Enter the sizes of the order first; until then its finishing stays on the Finishing sheet.'];
  }
  function fixColour() {
    var p = S.job && S.job.pos.filter(function (x) { return x.po === S.po; })[0], cs = p ? p.colours : [];
    if (!cs.some(function (c) { return c.colour === S.colour; })) S.colour = cs.length === 1 ? cs[0].colour : '';
  }
  function clearJob() { S.job = null; S.order = ''; S.po = ''; S.colour = ''; S.g = null; S.v = {}; S.cartons = ''; S.remarks = ''; }
  function loadJob(by) {
    msg = null;
    return call(J + '-job?' + q(by)).then(function (j) {
      if (!j.ok) { clearJob(); msg = ['e', j.message]; return draw(); }
      setJob(j, j.styles);
      if (j.more) msg = ['g', 'This Job No has ' + (j.more + 1) + ' styles. The first is shown; choose another from Style if needed.'];
      return loadGrid();
    });
  }
  function loadGrid() {
    S.g = null; S.v = {}; S.cartons = ''; S.remarks = '';
    if (!S.order || !S.po || !S.colour) { draw(); return Promise.resolve(); }
    return call(P + '-grid?' + q({ step: S.step, order: S.order, po: S.po, colour: S.colour, date: S.date, factory: S.fac })).then(function (j) {
      if (!j.ok) msg = ['e', j.message];
      else { S.g = j; j.sizes.forEach(function (r) { if (r.today) S.v[r.size] = r.today; }); if (j.doc) { S.cartons = j.doc.cartons || ''; S.remarks = j.doc.remarks; } }
      draw();
    });
  }
  function loadDay() { return call(P + '-day?' + q({ date: S.date })).then(function (j) { S.day = j.ok ? j : null; draw(); }); }
  function openDoc(r) {
    msg = null; S.step = r.step; S.fac = r.factory_id; S.po = r.po; S.colour = r.colour;
    return call(J + '-job?' + q({ order: r.order_id })).then(function (x) { if (!x.ok) { msg = ['e', x.message]; return draw(); } var po = r.po, c = r.colour; setJob(x, x.styles); S.po = po; S.colour = c; return loadGrid(); });
  }

  /* ---- sums */
  var today = function () { return S.g ? S.g.sizes.reduce(function (a, r) { return a + num(S.v[r.size]); }, 0) : 0; };
  function after() {
    if (!S.g) return;
    var over = 0, t = 0, set = function (id, x, c) { var e = document.getElementById(id); if (e) { e.textContent = x; if (c != null) e.className = c; } };
    S.g.sizes.forEach(function (r, i) { var n = num(S.v[r.size]), a = r.bal - n; t += n; if (a < 0) over += Math.min(n, -a); set('af' + i, f(a), a < 0 ? 'bad' : 'ok'); });
    set('tt', f(t)); set('aft', f(S.g.sizes.reduce(function (a, r) { return a + r.bal; }, 0) - t), over > S.g.room ? 'bad' : 'ok');
  }

  /* ---- parts */
  function head() {
    var pos = S.job ? S.job.pos.map(function (p) { return [p.po, p.po]; }) : [], pp = S.job && S.job.pos.filter(function (x) { return x.po === S.po; })[0], cs = pp ? pp.colours.map(function (c) { return [c.colour, c.colour]; }) : [], m = meta(), d = S.g && S.g.doc;
    return '<div class="bx"><div class="hd"><h3>' + STEPS.map(function (s) { return '<button class="b sm' + (S.step === s[0] ? ' k' : '') + '" data-step="' + s[0] + '" type="button">' + s[1] + '</button> '; }).join('') + (d ? ' <span class="s">' + esc(d.no) + ', saved by ' + esc(d.user || '—') + '</span>' : '') + '</h3><div>' +
      '<a class="b" href="/production/finishing?date=' + esc(S.date) + '&to=' + esc(S.date) + '">Finishing Sheet</a> <button class="b" id="new" type="button">New</button> ' + (d && B.may ? '<button class="b" id="void" type="button">Cancel</button> ' : '') + (B.may ? '<button class="b k" id="save" type="button"' + (busy || !S.g ? ' disabled' : '') + '>Save</button>' : '') + '</div></div><div class="g" style="--n:6">' +
      fld('Date', '<input type="date" id="date" value="' + esc(S.date) + '" max="' + esc(B.today) + '">', 1) +
      fld('Prod. Unit', '<select id="fac">' + opt(B.factories.map(function (x) { return [x.id, x.name]; }), S.fac) + '</select>', 1) +
      fld('Job No (type and Enter)', '<input id="job" autocomplete="off" value="' + esc(S.jobText) + '" placeholder="Job No">', 1) +
      fld('Buyer', '<select id="buyer">' + opt(B.buyers.map(function (x) { return [x.id, x.name]; }), S.buyer, 'Choose the buyer') + '</select>') +
      '<div style="grid-column:span 2">' + fld('Style', '<select id="style"' + (S.styles.length ? '' : ' disabled') + '>' + opt(S.styles.map(function (x) { return [x.id, x.style + ' (' + x.job + ')']; }), S.order, 'Choose the style') + '</select>') + '</div>' +
      '<div style="grid-column:span 2">' + fld('PO No', '<select id="po"' + (S.job ? '' : ' disabled') + '>' + opt(pos, S.po, 'Choose the PO') + '</select>', 1) + '</div>' +
      fld('Colour', '<select id="colour"' + (S.po ? '' : ' disabled') + '>' + opt(cs, S.colour, 'Choose the colour') + '</select>', 1) +
      ro('GMT Item', S.job && S.job.item) + ro('Del Date', m.del_date ? day(m.del_date) : null) + ro('Step before', S.g ? S.g.from : null) + '</div>' +
      '<p class="s" style="margin:9px 0 0">Job No fills the rest. Or choose Buyer, then Style, then PO, then Colour.</p></div>';
  }
  function chain() {
    return '<div class="ch">' + S.g.chain.map(function (c) { return '<div class="' + (c.step === S.step ? 'on' : (c.in_flow || c.step === 'finin' ? '' : 'off')) + '"><span>' + esc(c.name) + (c.in_flow || c.step === 'finin' ? '' : ' (not in the process yet)') + '</span><b>' + f(c.sized) + '</b><span>this PO and colour, by size · job total ' + f(c.job) + '</span></div>'; }).join('') + '</div>';
  }
  function sizes() {
    var R = S.g.sizes, nm = NAME[S.step], row = function (l, k) { return '<tr><td class="a">' + l + '</td>' + R.map(function (r) { return '<td>' + f(r[k]) + '</td>'; }).join('') + '<td><b>' + f(R.reduce(function (a, r) { return a + r[k]; }, 0)) + '</b></td></tr>'; };
    var h = '<div class="bx"><div class="hd"><h3>' + nm + ' today, by size</h3></div>';
    if (S.g.open) h += '<p class="' + (S.g.open.ok ? 's' : 'bad') + '" style="margin:0 0 10px">' + esc(S.g.open.why) + '</p>';
    if (S.g.hand) h += '<p class="bad" style="margin:0 0 10px">' + nm + ' of this job for ' + day(S.date) + ' was typed on the Finishing sheet (' + f(S.g.hand) + ' pcs). It stays there and cannot be entered here by size.</p>';
    h += '<div class="sc"><table><tr><th style="white-space:normal;text-align:left;max-width:230px">' + esc(S.po + ' · ' + S.colour) + '</th>' + R.map(function (r) { return '<th>' + esc(r.size) + '</th>'; }).join('') + '<th>Total</th></tr>' + row('Order', 'order') + row(esc(S.g.from) + ' (ready)', 'ready') + row(nm + ' before', 'before') + row('Balance', 'bal') +
      '<tr class="in"><td class="a"><b>' + nm + ' today</b> <span class="bad">*</span></td>' + R.map(function (r) { return '<td><input data-s="' + esc(r.size) + '" inputmode="numeric" value="' + esc(S.v[r.size] == null ? '' : S.v[r.size]) + '"' + (B.may ? '' : ' disabled') + '></td>'; }).join('') + '<td><b id="tt"></b></td></tr>' +
      '<tr><td class="a">Balance after</td>' + R.map(function (r, i) { return '<td id="af' + i + '"></td>'; }).join('') + '<td id="aft"></td></tr></table></div>' +
      '<div class="g" style="--n:6;margin-top:11px">' + (S.step === 'pack' ? fld('Cartons', '<input id="cartons" inputmode="numeric" value="' + esc(S.cartons) + '"' + (B.may ? '' : ' disabled') + '>') : '') + '<div style="grid-column:span ' + (S.step === 'pack' ? 5 : 6) + '">' + fld('Remarks', '<input id="rem" maxlength="300" value="' + esc(S.remarks) + '"' + (B.may ? '' : ' disabled') + '>') + '</div></div>' +
      '<p class="s" style="margin:9px 0 0">Quantity by size is required. A size cannot go above its Balance.' + (S.g.room ? ' <b>' + f(S.g.room) + ' pcs</b> of ' + esc(S.g.from) + ' of this job were entered before size entry and are not taken yet: they may go to any size.' : '') + ' The total goes to the day\'s row of the job on the Finishing sheet.</p></div>';
    return h;
  }
  function side() {
    var d = S.day, h = '<div class="bx sd"><div class="hd"><h3>Papers of the day, ' + day(S.date) + '</h3></div><div class="sc"><table><tr><th>ID</th><th>Step</th><th>Job No</th><th>Colour</th><th>Qty</th></tr>';
    h += d && d.rows.length ? d.rows.map(function (r, i) { return '<tr class="pick' + (S.g && S.g.doc && S.g.doc.id === r.id ? ' on' : '') + '" data-d="' + i + '"><td class="a">' + esc(r.no) + '</td><td class="a">' + esc(r.name) + '</td><td class="a">' + esc(r.job) + '</td><td class="a">' + esc(r.colour) + '</td><td>' + f(r.qty) + '</td></tr>'; }).join('') +
      '<tr class="tt"><td class="a" colspan="4">Finishing Input ' + f(d.total.finin) + ' · Poly ' + f(d.total.poly) + ' · Pack ' + f(d.total.pack) + '</td><td></td></tr>' : '<tr><td class="a" colspan="5">Nothing entered here on this date.</td></tr>';
    return h + '</table></div><p class="s" style="margin:9px 0 0">Click a row to open it.</p></div>';
  }
  function draw() {
    var foc = document.activeElement && document.activeElement.id === 'job';
    root.innerHTML = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + head() + (S.g ? chain() : '') + '<div class="two w"><div>' + (S.g ? sizes() : '<div class="bx"><p class="s" style="margin:0">Choose the job, the PO and the colour. The sizes come by themselves.</p></div>') + '</div><div>' + side() + '</div></div>';
    after();
    if (foc) { var e = document.getElementById('job'); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }
  }

  /* ---- do */
  function save() {
    if (busy || !S.g) return;
    if (!today()) { msg = ['e', 'Quantity by size is required. Enter the quantity of each size.']; return draw(); }
    var sz = {}; S.g.sizes.forEach(function (r) { if (num(S.v[r.size])) sz[r.size] = num(S.v[r.size]); });
    busy = true; draw();
    call(P + '-do/save', { step: S.step, date: S.date, factory: S.fac, order: S.order, po: S.po, colour: S.colour, sizes: sz, cartons: S.cartons, remarks: S.remarks }).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      msg = ['g', j.done.name + ' ' + j.done.no + ' saved: ' + f(j.done.qty) + ' pcs. Job ' + j.done.job + ' on the Finishing sheet that day: ' + j.done.name + ' ' + f(j.done.day) + ' pcs.' + (j.done.added ? ' ' + j.done.added.steps.join(' and ') + ' added to the process of this job.' : '')];
      loadDay(); loadGrid();
    });
  }
  function cancel() {
    var d = S.g.doc, why = window.prompt('Reason for cancelling ' + d.no + ' (' + f(d.qty) + ' pcs):');
    if (why == null) return;
    call(P + '-do/void', { id: d.id, reason: why }).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      msg = ['g', j.done.name + ' ' + j.done.no + ' cancelled. Job ' + j.done.job + ' on the Finishing sheet that day: ' + j.done.name + ' ' + f(j.done.day) + ' pcs.'];
      loadDay(); loadGrid();
    });
  }

  root.addEventListener('click', function (e) {
    var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; }, x;
    if ((x = c('[data-step]'))) { S.step = x.getAttribute('data-step'); msg = null; return loadGrid(); }
    if ((x = c('[data-d]'))) return openDoc(S.day.rows[+x.getAttribute('data-d')]);
    if (t.id === 'save') return save();
    if (t.id === 'void') return cancel();
    if (t.id === 'new') { clearJob(); S.jobText = ''; S.buyer = ''; S.styles = []; msg = null; return draw(); }
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'date') { if (!t.value || t.value > B.today) { msg = ['e', 'The date cannot be a coming day.']; return draw(); } S.date = t.value; msg = null; loadDay(); return loadGrid(); }
    if (t.id === 'fac') { S.fac = t.value; msg = null; return loadGrid(); }
    if (t.id === 'buyer') { S.buyer = t.value; clearJob(); S.jobText = ''; S.styles = []; msg = null; if (!S.buyer) return draw(); return call(J + '-styles?' + q({ buyer: S.buyer })).then(function (j) { S.styles = j.ok ? j.styles : []; draw(); }); }
    if (t.id === 'style') { if (!t.value) { clearJob(); return draw(); } S.po = ''; S.colour = ''; return loadJob({ order: t.value }); }
    if (t.id === 'po') { S.po = t.value; fixColour(); msg = null; return loadGrid(); }
    if (t.id === 'colour') { S.colour = t.value; msg = null; return loadGrid(); }
  });
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute('data-s') != null) { S.v[t.getAttribute('data-s')] = t.value; return after(); }
    if (t.id === 'job') S.jobText = t.value; if (t.id === 'cartons') S.cartons = t.value; if (t.id === 'rem') S.remarks = t.value;
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'job') { e.preventDefault(); var v = e.target.value.trim(); if (v) { S.po = ''; S.colour = ''; loadJob({ job: v }); } }
  });
  draw(); loadDay();
})();
