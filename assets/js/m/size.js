/* ST G-ERP - phone entry by PO, colour and size: Cutting (lay by roll), Sewing Input, Finishing Input / Poly / Pack.
   Every call goes to /m/api/size/<form>/<action>, which runs the desktop form's own code (views/msize.py):
   the same rules, balances and day rows as Cut Entry, Sewing Input and Finishing by Size on the PC.
   Size entry needs the ERP: without network nothing is kept on the phone (the balances are checked on the server). */
'use strict';
const MS = { S: {} };

MS.api = async function (path, body) {
  let r;
  try {
    r = await fetch('/m/api/size/' + path, body ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { credentials: 'same-origin' });
  } catch (e) {
    return { ok: false, message: 'No network. Size entry needs the ERP — connect to the WiFi and try again.', net: true };
  }
  if (r.status === 401 || r.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('auth'); }
  try { return await r.json(); } catch (e) { return { ok: false, message: 'The ERP did not answer (' + r.status + ').' }; }
};
MS.q = (o) => Object.keys(o).filter((k) => o[k] != null && o[k] !== '').map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&');
MS.status = function (cls, txt) { const s = $('#ms-st'); if (s) { s.className = 'ml-st ' + (cls || ''); s.textContent = txt || ''; } };
MS.n = (v) => { const t = String(v == null ? '' : v).replace(/,/g, '').trim(); if (t === '') return 0; const n = Number(t); return Number.isInteger(n) && n >= 0 ? n : -1; };

/* ---------- camera QR (Chrome on Android: BarcodeDetector; needs https or localhost) ---------- */
MS.canCam = () => 'BarcodeDetector' in window && window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
MS.camera = async function (got) {
  if (!MS.canCam()) { alert('The camera scan works on the secure (https) address of the ERP. Here: scan with a QR scanner gun, or type the code in the box.'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { alert('The camera could not open.'); return; }
  const box = document.createElement('div');
  box.className = 'ms-cam';
  box.innerHTML = '<video playsinline muted></video><button type="button">Close</button>';
  document.body.appendChild(box);
  const v = box.querySelector('video'), det = new window.BarcodeDetector({ formats: ['qr_code', 'code_128'] });
  let live = true;
  const stop = () => { live = false; stream.getTracks().forEach((t) => t.stop()); box.remove(); };
  box.querySelector('button').onclick = stop;
  v.srcObject = stream;
  await v.play();
  const look = async () => {
    if (!live) return;
    try { const c = await det.detect(v); if (c.length) { stop(); got(String(c[0].rawValue || '').trim()); return; } } catch (e) { /* next frame */ }
    setTimeout(look, 250);
  };
  look();
};
/* a scan box: a scanner gun types the code and Enter; the camera button fills it the same way */
MS.scanBox = function (id, label, hint) {
  return '<div class="ms-scan"><b>' + esc(label) + '</b>' + (hint ? '<div class="ms-note" style="margin-top:2px">' + esc(hint) + '</div>' : '') +
    '<div class="ms-row"><input class="ms-in" id="' + id + '" autocomplete="off" autocapitalize="characters" placeholder="Scan or type the code"><button class="ms-qr" type="button" data-cam="' + id + '" aria-label="Camera">▦</button></div></div>';
};

/* =====================================================================
   PAGE
   ===================================================================== */
MS.page = async function () {
  const box = $('#ms'), input = $('#ms-date');
  const S = MS.S;
  S.kind = box.dataset.kind; S.date = box.dataset.date; S.step = 'finin';
  MB.dateBar(input, (v) => { location.href = '/m/entry?kind=' + S.kind + '&date=' + v; });
  $$('.en-seg button').forEach((b) => b.addEventListener('click', () => { location.href = '/m/entry?kind=' + b.dataset.kind + '&date=' + S.date; }));
  $('#ms-save').addEventListener('click', () => MS.save());
  box.addEventListener('change', MS.onChange);
  box.addEventListener('input', MS.onInput);
  box.addEventListener('click', MS.onClick);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id && e.target.id.endsWith('-scan')) { e.preventDefault(); MS.scanned(e.target.id, e.target.value); } });
  const j = await MS.api('boot');
  if (!j.ok) { box.innerHTML = '<div class="mb-card mb-msg">' + esc(j.message) + '</div>'; return; }
  S.boot = j;
  S.edit = !!(j.kinds[S.kind] && j.kinds[S.kind].edit);
  S.line = (j.lines[0] || {}).id || 0;
  S.fac = (j.factories[0] || {}).id || 0;
  S.form = S.kind === 'cutting' ? 'cut' : S.kind === 'input' ? 'input' : 'fin';
  S.bundles = []; S.rolls = [];
  MS.render();
  MS.loadDay();
};

/* the job: Job No, or Buyer -> Style; then PO -> Colour */
MS.jobCard = function () {
  const S = MS.S, J = S.job;
  const buyers = '<option value="">Buyer</option>' + S.boot.buyers.map((b) => '<option value="' + b.id + '"' + (S.buyer == b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
  const styles = '<option value="">Style</option>' + (S.styles || []).map((x) => '<option value="' + x.id + '"' + (J && J.id === x.id ? ' selected' : '') + '>' + esc(x.style) + ' · ' + esc(x.job) + '</option>').join('');
  let pc = '';
  if (J) {
    const all = S.kind === 'cutting' ? '<option value="*"' + (S.po === '*' ? ' selected' : '') + '>All POs of the colour</option>' : '';
    const pos = '<option value="">PO</option>' + all + J.pos.map((p) => '<option' + (p.po === S.po ? ' selected' : '') + '>' + esc(p.po) + '</option>').join('');
    const cols = MS.colours().map((c) => '<option' + (c === S.colour ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
    pc = '<div class="ms-g2" style="margin-top:6px"><select class="ms-sel" data-k="po">' + pos + '</select><select class="ms-sel" data-k="colour"><option value="">Colour</option>' + cols + '</select></div>' +
      '<div class="ms-info"><b>' + esc(J.buyer) + '</b> · ' + esc(J.style) + (J.item ? ' · ' + esc(J.item) : '') + ' · Order ' + fmt(J.order_qty) + '</div>';
  }
  return '<section class="ms-c"><span class="ms-l">Job No</span><div class="ms-row"><input class="ms-in" id="ms-job" inputmode="numeric" autocomplete="off" value="' + esc(J ? J.job : '') + '" placeholder="Type the Job No"><button class="ms-qr" type="button" data-act="job" aria-label="Find">→</button></div>' +
    '<div class="ms-or">or choose</div><div class="ms-g2"><select class="ms-sel" data-k="buyer">' + buyers + '</select><select class="ms-sel" data-k="style">' + styles + '</select></div>' + pc + '</section>';
};
MS.colours = function () {
  const S = MS.S, J = S.job, seen = [];
  if (!J) return seen;
  J.pos.filter((p) => S.po === '*' || !S.po || p.po === S.po).forEach((p) => p.colours.forEach((c) => { if (!seen.includes(c.colour)) seen.push(c.colour); }));
  return seen;
};

MS.render = function () {
  const S = MS.S, box = $('#ms');
  let h = S.done ? '<div class="ms-done">' + esc(S.done) + '</div>' : '';
  if (!S.boot.kinds[S.kind] || !S.boot.kinds[S.kind].view) { box.innerHTML = '<div class="mb-card mb-msg">Your role cannot open this entry.</div>'; return; }
  if (S.kind === 'input') {
    h += '<section class="ms-c"><span class="ms-l">Line</span><select class="ms-sel" data-k="line">' + S.boot.lines.map((l) => '<option value="' + l.id + '"' + (l.id === S.line ? ' selected' : '') + '>' + esc(l.code) + '</option>').join('') + '</select></section>';
    h += MS.scanBox('ms-b-scan', 'Bundle cards to this line', 'Scan each card; the bundles go to the line with "Give to line" (Bundle to Line).') + MS.bundleList();
  }
  if (S.kind === 'finishing') {
    h += '<div class="ms-steps">' + [['finin', 'Fin. Input'], ['poly', 'Poly'], ['pack', 'Pack']].map((x) => '<button data-step="' + x[0] + '" class="' + (S.step === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>';
    if (S.boot.factories.length > 1) h += '<section class="ms-c"><span class="ms-l">Production unit</span><select class="ms-sel" data-k="fac">' + S.boot.factories.map((f) => '<option value="' + f.id + '"' + (f.id === S.fac ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</select></section>';
  }
  h += MS.jobCard();
  if (S.err) h += '<div class="mb-card ms-err">' + esc(S.err) + '</div>';
  if (S.kind === 'input' && S.grid) h += MS.inputGrid();
  if (S.kind === 'finishing' && S.grid) h += MS.finGrid();
  if (S.kind === 'cutting' && S.cut) h += MS.cutForm();
  h += '<div id="ms-day"></div>';
  box.innerHTML = h;
  if (S.dayHtml) $('#ms-day').innerHTML = S.dayHtml;
  MS.bar();
  if (S.grid && $('#ms-chk')) MS.check();
};

MS.bar = function () {
  const S = MS.S, ready = S.edit && ((S.kind === 'input' && S.grid) || (S.kind === 'finishing' && S.grid && !S.grid.hand && !(S.grid.open && !S.grid.open.ok)) || (S.kind === 'cutting' && S.cut && S.cut.mk));
  $('#ms-bar').hidden = !ready;
  if (!ready) return;
  const t = MS.total();
  $('#ms-save').textContent = S.kind === 'cutting' ? 'Save cut' : 'Save';
  MS.status(t ? 'ok' : '', S.kind === 'cutting' ? (t ? t.toLocaleString('en-US') + ' pcs · ' + MS.plies() + ' layers' : 'Scan the rolls, write the layers') : (t ? t.toLocaleString('en-US') + ' pcs' : 'Write the quantity of each size'));
};
MS.total = function () {
  const S = MS.S;
  if (S.kind === 'cutting') return S.cut && S.cut.mk ? MS.plies() * Object.values(S.cut.mk.ratio).reduce((a, b) => a + (+b || 0), 0) : 0;
  return $$('#ms input[data-size]').reduce((a, i) => a + Math.max(0, MS.n(i.value)), 0);
};

/* ---------- loading ---------- */
MS.findJob = async function (q) {
  const S = MS.S;
  S.err = null; S.done = null;
  const j = await MS.api(S.form + '/job?' + MS.q(q));
  if (!j.ok) { S.err = j.message; S.job = null; S.grid = null; S.cut = null; MS.render(); return; }
  S.job = j.job; S.buyer = j.job.buyer_id; S.styles = j.styles; S.po = ''; S.colour = ''; S.grid = null; S.cut = null;
  if (S.job.pos.length === 1) S.po = S.job.pos[0].po;
  const cs = MS.colours();
  if (S.po && cs.length === 1) S.colour = cs[0];
  if (S.kind === 'cutting') await MS.loadCutJob();
  MS.render();
  if (S.po && S.colour) MS.loadGrid();
};
MS.loadGrid = async function () {
  const S = MS.S;
  S.err = null;
  if (!S.job || !S.po || !S.colour) { S.grid = null; MS.render(); return; }
  if (S.kind === 'cutting') { MS.cutReset(); MS.render(); return; }
  const j = S.kind === 'input'
    ? await MS.api('input/grid?' + MS.q({ order: S.job.id, po: S.po, colour: S.colour, line: S.line, date: S.date }))
    : await MS.api('fin/grid?' + MS.q({ step: S.step, order: S.job.id, po: S.po, colour: S.colour, date: S.date, factory: S.fac }));
  S.grid = j.ok ? j : null;
  if (!j.ok) S.err = j.message;
  MS.render();
};
MS.loadDay = async function () {
  const S = MS.S;
  if (S.kind === 'cutting') { S.dayHtml = ''; return; }
  const j = await MS.api((S.kind === 'input' ? 'input' : 'fin') + '/day?date=' + S.date);
  if (!j.ok) return;
  const rows = j.rows || [];
  S.dayHtml = '<section class="ms-c"><span class="ms-l">Saved on ' + esc(dd(S.date)) + '</span>' + (rows.length ? '<ul class="ms-list ms-papers">' + rows.map((r) =>
    '<li><span><b>' + esc(r.no) + '</b> · ' + (r.line ? esc(r.line) + ' · ' : '') + (r.name ? esc(r.name) + ' · ' : '') + esc(r.job) + ' · ' + esc(r.po) + ' / ' + esc(r.colour) + '</span><b>' + fmt(r.qty) + '</b></li>').join('') + '</ul>' : '<div class="ms-note">Nothing yet.</div>') + '</section>';
  if ($('#ms-day')) $('#ms-day').innerHTML = S.dayHtml;
};

/* ---------- Sewing Input ---------- */
MS.inputGrid = function () {
  const S = MS.S, g = S.grid, ro = S.edit ? '' : ' readonly';
  const k = g.kpi;
  return '<section class="ms-c"><span class="ms-l">Quantity by size <span class="ms-chip">required</span>' + (k.plan != null ? '<span class="ms-chip b">Plan ' + fmt(k.plan) + '</span>' : '') + '</span>' +
    '<table class="ms-sz"><tr><th>Size</th><th>Cut</th><th>Given</th><th>Balance</th><th>Today</th></tr>' +
    g.sizes.map((r) => '<tr><td>' + esc(r.size) + '</td><td>' + fmt(r.cut) + '</td><td>' + fmt(r.before) + '</td><td>' + fmt(r.bal) + '</td><td><input data-size="' + esc(r.size) + '" data-bal="' + r.bal + '" inputmode="numeric" placeholder="0"' + ro + '></td></tr>').join('') +
    (g.old ? '<tr class="old"><td colspan="3">Before size entry (any size)</td><td>' + fmt(g.old) + '</td><td></td></tr>' : '') +
    '<tr class="tot"><td>Total</td><td>' + fmt(k.cut) + '</td><td>' + fmt(k.pre) + '</td><td>' + fmt(k.bal) + '</td><td id="ms-tot">0</td></tr></table><div id="ms-chk"></div>' +
    '<div class="ms-note">Line ' + esc((S.boot.lines.find((l) => l.id === S.line) || {}).code || '') + ' has got ' + fmt(k.pre_line) + ' pcs of this job so far (all days).</div></section>';
};
MS.bundleList = function () {
  const S = MS.S;
  if (!S.bundles.length) return '';
  const t = S.bundles.reduce((a, b) => a + (+b.qty || 0), 0);
  return '<section class="ms-c"><span class="ms-l">Cards scanned (' + S.bundles.length + ')</span><ul class="ms-list">' + S.bundles.map((b, i) =>
    '<li><span><b>' + esc(b.code) + '</b> · ' + esc(b.our_ref) + ' · ' + esc(b.po) + ' / ' + esc(b.colour) + ' · ' + esc(b.size) + (b.part ? ' · ' + esc(b.part) : '') + '</span><span>' + fmt(b.qty) + ' <button data-drop="' + i + '" aria-label="Remove">×</button></span></li>').join('') +
    '</ul><p style="margin:8px 0 0"><button class="mb-btn big" data-act="give">Give ' + S.bundles.length + ' card(s) · ' + fmt(t) + ' pcs to line</button></p></section>';
};

/* ---------- Finishing ---------- */
MS.finGrid = function () {
  const S = MS.S, g = S.grid;
  if (g.hand) return '<section class="ms-c ms-warn">' + esc(g.label || '') + ' of this job for ' + esc(dd(S.date)) + ' was typed on the Finishing sheet (' + fmt(g.hand) + ' pcs). It stays there and cannot be entered here by size.</section>';
  if (g.open && !g.open.ok) return '<section class="ms-c ms-err">' + esc(g.open.why) + '</section>';
  const ro = S.edit ? '' : ' readonly';
  const tot = (k) => g.sizes.reduce((a, r) => a + (+r[k] || 0), 0);
  return '<section class="ms-c"><span class="ms-l">' + esc({ finin: 'Finishing Input', poly: 'Poly', pack: 'Pack' }[S.step]) + ' by size <span class="ms-chip">required</span>' + (g.doc ? '<span class="ms-chip b">' + esc(g.doc.no) + '</span>' : '') + '</span>' +
    (g.open ? '<div class="ms-warn" style="margin:0 0 6px">' + esc(g.open.why) + '</div>' : '') +
    '<table class="ms-sz"><tr><th>Size</th><th>' + esc(g.from) + '</th><th>Done</th><th>Can</th><th>Today</th></tr>' +
    g.sizes.map((r) => '<tr><td>' + esc(r.size) + '</td><td>' + fmt(r.ready) + '</td><td>' + fmt(r.before) + '</td><td>' + fmt(r.bal) + '</td><td><input data-size="' + esc(r.size) + '" data-bal="' + r.bal + '" inputmode="numeric" placeholder="0" value="' + (r.today || '') + '"' + ro + '></td></tr>').join('') +
    (g.room ? '<tr class="old"><td colspan="3">Before size entry (any size)</td><td>' + fmt(g.room) + '</td><td></td></tr>' : '') +
    '<tr class="tot"><td>Total</td><td>' + fmt(tot('ready')) + '</td><td>' + fmt(tot('before')) + '</td><td>' + fmt(tot('bal')) + '</td><td id="ms-tot">0</td></tr></table><div id="ms-chk"></div>' +
    (S.step === 'pack' ? '<div class="ms-g2" style="margin-top:8px"><label class="ms-l" style="align-self:center">Cartons</label><input class="ms-in" id="ms-ctn" inputmode="numeric" value="' + ((g.doc && g.doc.cartons) || '') + '"' + ro + '></div>' : '') +
    '<div class="ms-note">' + (g.doc ? 'This day already has paper ' + esc(g.doc.no) + ': the boxes show its sizes; Save writes them again.' : 'The day\'s total goes to the Finishing sheet by its own save.') + '</div></section>';
};

/* the typed sizes against the balance: a size may pass its balance only out of what was entered before size entry */
MS.check = function () {
  const S = MS.S, g = S.grid;
  if (!g || !$('#ms-chk')) return;
  const room = S.kind === 'input' ? (g.old || 0) : (g.room || 0);
  let over = 0, bad = false;
  $$('#ms input[data-size]').forEach((i) => {
    const n = MS.n(i.value), b = Math.max(0, +i.dataset.bal || 0);
    if (n < 0) bad = true;
    i.classList.toggle('over', n > b);
    if (n > b) over += n - b;
  });
  $('#ms-tot').textContent = fmt(MS.total());
  $('#ms-chk').innerHTML = bad ? '<div class="ms-err">Write whole numbers only.</div>'
    : over > room ? '<div class="ms-err">' + fmt(over) + ' pcs above the balance' + (room ? '; only ' + fmt(room) + ' pcs from before size entry may go to any size' : '') + '. It will not save.</div>'
      : over ? '<div class="ms-warn">' + fmt(over) + ' pcs above the size balance come from the ' + fmt(room) + ' pcs before size entry.</div>' : '';
  MS.bar();
};

/* ---------- Cutting: one lay = marker × layers of the rolls ---------- */
MS.loadCutJob = async function () {
  const S = MS.S;
  const j = await MS.api('cut/detail?order=' + S.job.id);
  if (!j.ok) { S.err = j.message; S.cj = null; return; }
  S.cj = j;
  S.place = (j.order.fabrics[0] || {}).place || '';
};
MS.cutReset = function () {
  const S = MS.S;
  if (!S.cj) { S.cut = null; return; }
  const mks = S.cj.markers.filter((m) => m.place === S.place);
  S.cut = { kind: 'Bulk', table: '', mid: mks.length === 1 ? mks[0].id : '', mk: mks.length === 1 ? mks[0] : null };
  S.rolls = [];
};
MS.plies = () => MS.S.rolls.reduce((a, r) => a + Math.max(0, MS.n(r.plies)), 0);
MS.cutForm = function () {
  const S = MS.S, c = S.cut, o = S.cj.order, ro = S.edit ? '' : ' disabled';
  const mks = S.cj.markers.filter((m) => m.place === S.place);
  const places = o.fabrics.length > 1 ? '<span class="ms-l" style="margin-top:8px">Fabric</span><select class="ms-sel" data-k="place">' + o.fabrics.map((f) => '<option' + (f.place === S.place ? ' selected' : '') + '>' + esc(f.place) + '</option>').join('') + '</select>' : '';
  const ratio = (m) => Object.keys(m.ratio).filter((s) => +m.ratio[s]).map((s) => s + m.ratio[s]).join(' ');
  let h = '<section class="ms-c"><div class="ms-g2"><select class="ms-sel" data-k="ckind"' + ro + '>' + ['Bulk', 'Size Set', 'Short', 'Pilot', 'Recut'].map((k) => '<option' + (k === c.kind ? ' selected' : '') + '>' + k + '</option>').join('') + '</select>' +
    '<input class="ms-in" data-k="table" placeholder="Table No" value="' + esc(c.table) + '"' + ro + '></div>' + places +
    '<span class="ms-l" style="margin-top:8px">Marker</span>' +
    (mks.length ? '<select class="ms-sel" data-k="marker"' + ro + '><option value="">Choose the marker</option>' + mks.map((m) => '<option value="' + m.id + '"' + (m.id === +c.mid ? ' selected' : '') + '>' + esc(m.marker_no) + ' · ' + esc(ratio(m)) + (m.length ? ' · ' + (+m.length).toFixed(2) + ' yd' : '') + '</option>').join('') + '</select>'
      : '<div class="ms-err">No marker for ' + esc(S.place) + ' of this job. The CAD makes the marker on the PC (Cut Plan / Markers).</div>') +
    (S.cj.new_job ? '<div class="ms-note">New job: the cut must follow the approved cut plan.</div>' : '') + '</section>';
  if (!c.mk) return h;
  h += MS.scanBox('ms-r-scan', 'Rolls', 'Scan the roll sticker: shade and yards come by themselves. Then write the layers.');
  h += '<section class="ms-c"><div class="ms-roll h"><span>Roll · shade</span><span>Yds</span><span>Layers</span><span>Left goes</span><span></span></div>' +
    S.rolls.map((r, i) => '<div class="ms-roll"><span><b>' + esc(r.roll_no) + '</b>' + (r.shade ? ' · ' + esc(r.shade) : '') + (r.erp ? '' : ' <span class="ms-chip w">no QR</span>') + '</span><span>' + (r.yards != null && r.yards !== '' ? (+r.yards).toFixed(1) : '—') + '</span>' +
      '<input data-roll="' + i + '" data-f="plies" inputmode="numeric" value="' + esc(r.plies || '') + '"' + ro + '>' +
      (r.erp ? '<select data-roll="' + i + '" data-f="rest"' + ro + '><option value="remnant"' + (r.rest !== 'waste' ? ' selected' : '') + '>Remnant</option><option value="waste"' + (r.rest === 'waste' ? ' selected' : '') + '>Waste</option></select>' : '<span class="mut">—</span>') +
      '<button data-rdrop="' + i + '" aria-label="Remove">×</button></div>').join('') +
    (S.rolls.length ? '' : '<div class="ms-note">No roll yet.</div>') +
    '<p style="margin:8px 0 0"><button class="mb-btn ghost sm" data-act="manroll"' + ro + '>+ Roll without sticker</button></p></section>';
  const named = o.sizes.map((z) => z.size).filter((x, i, a) => a.indexOf(x) === i);           // the order's own size order
  const sizes = named.concat(Object.keys(c.mk.ratio).filter((x) => !named.includes(x))).filter((x) => +c.mk.ratio[x]);
  const P = MS.plies();
  const order = {};
  o.sizes.filter((z) => z.colour === S.colour && (S.po === '*' || z.po === S.po)).forEach((z) => { order[z.size] = (order[z.size] || 0) + (+z.qty || 0); });
  h += '<section class="ms-c"><span class="ms-l">Cut by size (layers × ratio)</span><table class="ms-sz"><tr><th>Size</th><th>Ratio</th><th>Pcs</th><th>Order</th></tr>' +
    sizes.map((s) => '<tr><td>' + esc(s) + '</td><td>' + c.mk.ratio[s] + '</td><td>' + fmt(P * c.mk.ratio[s]) + '</td><td>' + fmt(order[s] || 0) + '</td></tr>').join('') +
    '<tr class="tot"><td>Total</td><td>' + sizes.reduce((a, s) => a + (+c.mk.ratio[s] || 0), 0) + '</td><td>' + fmt(MS.total()) + '</td><td></td></tr></table>' +
    '<div class="ms-note">Bundles of the cut are made on the PC (Cut Entry → Bundles), as before.</div></section>';
  return h;
};

/* ---------- events ---------- */
MS.onChange = async function (e) {
  const S = MS.S, t = e.target, k = t.dataset.k;
  if (t.id === 'ms-job') { if (t.value.trim()) MS.findJob({ job: t.value.trim() }); return; }
  if (t.dataset.roll != null) { S.rolls[+t.dataset.roll][t.dataset.f] = t.value; if (t.dataset.f === 'plies') MS.render(); return; }
  if (!k) return;
  if (k === 'buyer') { S.buyer = t.value; S.job = null; S.grid = null; S.cut = null; const j = await MS.api(S.form + '/styles?buyer=' + t.value); S.styles = j.ok ? j.styles : []; MS.render(); return; }
  if (k === 'style') { if (t.value) MS.findJob({ order: t.value }); return; }
  if (k === 'po') { S.po = t.value; const cs = MS.colours(); if (!cs.includes(S.colour)) S.colour = cs.length === 1 ? cs[0] : ''; MS.loadGrid(); return; }
  if (k === 'colour') { S.colour = t.value; MS.loadGrid(); return; }
  if (k === 'line') { S.line = +t.value; S.done = null; MS.loadGrid(); return; }
  if (k === 'fac') { S.fac = +t.value; MS.loadGrid(); return; }
  if (k === 'place') { S.place = t.value; MS.cutReset(); MS.render(); return; }
  if (k === 'marker') { S.cut.mid = t.value; S.cut.mk = S.cj.markers.find((m) => m.id === +t.value) || null; MS.render(); return; }
  if (k === 'ckind') { S.cut.kind = t.value; return; }
  if (k === 'table') { S.cut.table = t.value; }
};
MS.onInput = function (e) {
  if (e.target.dataset.size != null) MS.check();
  if (e.target.dataset.roll != null && e.target.dataset.f === 'plies') { MS.S.rolls[+e.target.dataset.roll].plies = e.target.value; MS.bar(); }
};
MS.onClick = function (e) {
  const S = MS.S, b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.cam) { MS.camera((code) => { const i = $('#' + b.dataset.cam); i.value = code; MS.scanned(b.dataset.cam, code); }); return; }
  if (b.dataset.step) { S.step = b.dataset.step; S.grid = null; S.done = null; MS.render(); MS.loadGrid(); return; }
  if (b.dataset.drop != null) { S.bundles.splice(+b.dataset.drop, 1); MS.render(); return; }
  if (b.dataset.rdrop != null) { S.rolls.splice(+b.dataset.rdrop, 1); MS.render(); return; }
  const a = b.dataset.act;
  if (a === 'job') { const v = $('#ms-job').value.trim(); if (v) MS.findJob({ job: v }); }
  if (a === 'give') MS.give();
  if (a === 'manroll') {
    const no = (prompt('Roll No') || '').trim().toUpperCase();
    if (!no) return;
    const sh = (prompt('Shade (leave empty if none)') || '').trim().toUpperCase();
    const y = (prompt('Yards on the roll') || '').trim();
    S.rolls.push({ roll_no: no, shade: sh, yards: y, plies: '', erp: false });
    MS.render();
  }
};
MS.scanned = async function (id, code) {
  const S = MS.S;
  code = String(code || '').trim();
  if (!code) return;
  if (id === 'ms-b-scan') {
    if (S.bundles.some((x) => x.code.toUpperCase() === code.toUpperCase())) { MS.status('warn', code + ' is already in the list'); return; }
    const j = await MS.api('input/scan?code=' + encodeURIComponent(code));
    if (!j.ok) { MS.status('bad', j.message); alert(j.message); return; }
    const x = j.bundle;
    if (x.line) { MS.status('bad', 'Already given to ' + x.line + ' on ' + x.sent); alert('This bundle is already given to ' + x.line + ' on ' + x.sent + '.'); return; }
    S.bundles.push(x);
    S.done = null;
    MS.render();
    setTimeout(() => { const i = $('#ms-b-scan'); if (i) i.focus(); }, 0);
    return;
  }
  if (id === 'ms-r-scan') {
    const no = code.replace(/\s+/g, '').toUpperCase();
    if (S.rolls.some((r) => r.roll_no === no)) { alert('Roll ' + no + ' is already in this lay.'); return; }
    const j = await MS.api('cut/roll?' + MS.q({ order: S.job.id, code: no, colour: S.colour, place: S.place }));
    if (!j.ok) { alert(j.message); return; }
    if (!j.roll) { alert('Roll ' + no + ' is not an ERP roll. Use "+ Roll without sticker" to write it by hand.'); return; }
    if (j.roll.why) { alert(j.roll.why); return; }
    S.rolls.push({ roll_no: j.roll.roll_no, shade: j.roll.shade || '', yards: j.roll.balance_yd, plies: '', erp: true, rest: 'remnant' });
    MS.render();
    setTimeout(() => { const i = $('input[data-roll="' + (S.rolls.length - 1) + '"]'); if (i) i.focus(); }, 0);
  }
};

/* ---------- save ---------- */
MS.sizes = function () {
  const out = {};
  $$('#ms input[data-size]').forEach((i) => { const n = MS.n(i.value); if (n) out[i.dataset.size] = n < 0 ? i.value : n; });
  return out;
};
MS.busy = false;
MS.save = async function () {
  const S = MS.S;
  if (MS.busy) return;
  let path, body;
  if (S.kind === 'input') {
    path = 'input/save'; body = { date: S.date, line: S.line, order: S.job.id, po: S.po, colour: S.colour, sizes: MS.sizes() };
  } else if (S.kind === 'finishing') {
    path = 'fin/save'; body = { step: S.step, date: S.date, factory: S.fac, order: S.job.id, po: S.po, colour: S.colour, sizes: MS.sizes(), cartons: $('#ms-ctn') ? $('#ms-ctn').value : '' };
  } else {
    if (!S.rolls.length) { MS.status('bad', 'Scan at least one roll.'); return; }
    path = 'cut/save';
    body = { order_id: S.job.id, po: S.po, colour: S.colour, place: S.place, date: S.date, kind: S.cut.kind, mode: 'Manual', table: S.cut.table, marker: { id: +S.cut.mid },
      rolls: S.rolls.map((r) => ({ roll_no: r.roll_no, shade: r.shade, yards: r.yards == null ? '' : r.yards, plies: r.plies, fault: 0, rest: r.rest || '' })) };
  }
  const pcs = MS.total();
  MS.busy = true;
  MS.status('', 'Saving…');
  const j = await MS.api(path, body);
  MS.busy = false;
  if (!j.ok) { MS.status('bad', j.message || 'Not saved.'); alert(j.message || 'Not saved.'); return; }
  const d = j.done || {};
  if (S.kind === 'cutting') {
    S.done = 'Cut No ' + d.cut_no + ' saved · ' + fmt(pcs) + ' pcs' + (d.status === 'wait' ? ' — ' + fmt(d.over) + ' pcs above the allowed quantity: not counted until management approves.' : '.');
    S.cj = { order: j.order, markers: j.markers, plans: j.plans, cuts: j.cuts, fabric: j.fabric, new_job: j.new_job };
    MS.cutReset();
  } else {
    S.done = (d.no ? d.no + ' saved · ' : 'Saved · ') + fmt(d.qty != null ? d.qty : d.pcs) + ' pcs' + (d.day != null ? ' · day ' + fmt(d.day) : '') + '.';
    S.grid = null;
  }
  MS.render();
  window.scrollTo(0, 0);
  if (S.kind !== 'cutting') { MS.loadGrid(); MS.loadDay(); }
};
MS.give = async function () {
  const S = MS.S;
  if (MS.busy || !S.bundles.length) return;
  MS.busy = true;
  const j = await MS.api('input/send', { codes: S.bundles.map((b) => b.code), line: S.line, date: S.date });
  MS.busy = false;
  if (!j.ok) { alert(j.message || 'Not saved.'); MS.status('bad', j.message); return; }
  const n = S.bundles.length, pcs = S.bundles.reduce((a, b) => a + (+b.qty || 0), 0);
  S.bundles = [];
  S.done = n + ' card(s) · ' + fmt(pcs) + ' pcs given to line ' + ((S.boot.lines.find((l) => l.id === S.line) || {}).code || '') + '.';
  MS.render();
  MS.loadDay();
  if (S.grid) MS.loadGrid();
};

/* =====================================================================
   LINE HOURLY PAGE: the hour's output by size (Sewing Output paper of the date, line, job, PO and colour).
   "Add to this hour": the pieces typed by size are added to the paper's sizes and to this hour.
   "Correct": the day's figure of each size and this hour's figure are written as typed.
   Bundle card scan adds the card's pieces to its size, once. Alter / reject left empty = 0.
   ===================================================================== */
MS.LB = null;
MS.lineBox = async function () {
  const L = MB.L, r = L && L.rows && L.rows[L.cur], box = $('#hf-size');
  if (!box || !r) return;
  const key = L.date + '|' + L.lid + '|' + r.order_id;
  if (!MS.LB || MS.LB.key !== key) {
    MS.LB = { key, oid: r.order_id, po: '', colour: '', p: null, add: {}, scans: [], mode: 'add', err: null };
    const j = await MS.api('out/paper?' + MS.q({ date: L.date, line: L.lid, order: r.order_id }));
    if (MS.LB.key !== key) return;
    if (!j.ok) { MS.LB.err = j.message; MS.lineDraw(); return; }
    MS.LB.combos = j.combos; MS.LB.kpi = j.kpi; MS.LB.hand = j.hand;
    if (j.combos.length === 1) { MS.LB.po = j.combos[0].po; MS.LB.colour = j.combos[0].colour; await MS.linePaper(); return; }
  }
  MS.lineDraw();
};
MS.linePaper = async function () {
  const B = MS.LB, L = MB.L;
  B.p = null; B.add = {}; B.scans = []; B.err = null;
  if (B.po && B.colour) {
    const j = await MS.api('out/paper?' + MS.q({ date: L.date, line: L.lid, order: B.oid, po: B.po, colour: B.colour }));
    if (j.ok) { B.p = j; B.kpi = j.kpi; } else B.err = j.message;
  }
  MS.lineDraw();
};
MS.lineHour = () => MB.L.hour + 1;
MS.lineDraw = function () {
  const B = MS.LB, box = $('#hf-size');
  if (!box || !B) return;
  if (B.err && !B.combos) { box.innerHTML = '<div class="ms-err">' + esc(B.err) + '</div>'; return; }
  if (B.hand) { box.innerHTML = '<div class="ms-warn">The output of this day was typed on the Sewing sheet (' + fmt(B.hand) + ' pcs). It stays there and cannot be entered by size.</div>'; return; }
  const k = B.kpi || {}, n = MS.lineHour(), hn = ((MB.L.d.slots[MB.L.hour] || {}).label || 'hour ' + n);
  let h = '<div class="ms-l">Output by size <span class="ms-chip">required</span></div>' +
    '<select class="ms-sel" id="lb-pc"><option value="">PO · Colour (input on this line)</option>' + (B.combos || []).map((c, i) =>
      '<option value="' + i + '"' + (c.po === B.po && c.colour === B.colour ? ' selected' : '') + '>' + esc(c.po) + ' · ' + esc(c.colour) + (c.input ? ' · in ' + fmt(c.input) : '') + '</option>').join('') + '</select>' +
    '<div class="ms-kv"><div>Line input<b>' + fmt(k.input) + '</b></div><div>Sewn<b>' + fmt(k.output) + '</b></div><div>On line<b>' + fmt(k.bal) + '</b></div></div>';
  if (!(B.combos || []).length) h += '<div class="ms-warn">This line has no input of this job. Give the input first (Sewing Input).</div>';
  if (B.err) h += '<div class="ms-err">' + esc(B.err) + '</div>';
  const P = B.p;
  if (P) {
    const hr = P.hours[n - 1] || { qty: 0, alter: 0, reject: 0 };
    h += '<div class="ms-steps"><button data-lbm="add" class="' + (B.mode === 'add' ? 'on' : '') + '">Add to ' + hn + '</button><button data-lbm="fix" class="' + (B.mode === 'fix' ? 'on' : '') + '">Correct</button></div>' +
      '<table class="ms-sz"><tr><th>Size</th><th>On line</th><th>Day</th><th>' + (B.mode === 'add' ? '+ ' + hn : 'Day =') + '</th></tr>' +
      P.sizes.map((s) => '<tr><td>' + esc(s.size) + '</td><td>' + fmt(s.bal) + '</td><td>' + fmt(s.today) + '</td><td><input data-lbs="' + esc(s.size) + '" data-bal="' + s.bal + '" inputmode="numeric" placeholder="0" value="' +
        (B.mode === 'add' ? (B.add[s.size] || '') : (B.add[s.size] != null ? B.add[s.size] : (s.today || ''))) + '"></td></tr>').join('') +
      (k.room ? '<tr class="old"><td colspan="3">Before size entry (any size)</td><td>' + fmt(k.room) + '</td></tr>' : '') +
      '<tr class="tot"><td>' + (B.mode === 'add' ? hn + ' now ' + fmt(hr.qty) + ' →' : 'Day total') + '</td><td></td><td>' + fmt(P.sizes.reduce((a, s) => a + (+s.today || 0), 0)) + '</td><td id="lb-tot">0</td></tr></table>' +
      (B.mode === 'fix' ? '<div class="ms-g2" style="margin-top:6px"><label class="ms-l" style="align-self:center">' + hn + ' output</label><input class="ms-in" id="lb-hq" inputmode="numeric" value="' + (B.fixq != null ? B.fixq : (hr.qty || '')) + '"></div>' : '') +
      '<div class="ms-g2" style="margin-top:6px"><div><span class="ms-l">Alter (' + hn + ')</span><input class="ms-in" id="lb-alt" inputmode="numeric" placeholder="0" value="' + (hr.alter || '') + '"></div>' +
      '<div><span class="ms-l">Reject (' + hn + ')</span><input class="ms-in" id="lb-rej" inputmode="numeric" placeholder="0" value="' + (hr.reject || '') + '"></div></div>' +
      '<div id="lb-chk"></div>' +
      (B.mode === 'add' ? MS.scanBox('lb-scan', 'Bundle card', 'A card on this line adds its pieces to its size and to ' + hn + ', once.') : '') +
      (B.scans.length ? '<ul class="ms-list">' + B.scans.map((x, i) => '<li><span>' + esc(x.code) + ' · ' + esc(x.size) + '</span><span>' + fmt(x.qty) + ' <button data-lbx="' + i + '">×</button></span></li>').join('') + '</ul>' : '') +
      '<p style="margin:8px 0 0"><button class="mb-btn big" id="lb-save" type="button">Save ' + hn + ' by size</button></p>' +
      (P.doc ? '<div class="ms-note">Paper ' + esc(P.doc.no) + ' · day ' + fmt(P.doc.qty) + ' pcs · alter ' + fmt(P.doc.alter) + ' · reject ' + fmt(P.doc.reject) + '</div>' : '');
  }
  box.innerHTML = h;
  if (!box.dataset.on) {
    box.dataset.on = '1';
    box.addEventListener('change', MS.lineChange);
    box.addEventListener('input', MS.lineInput);
    box.addEventListener('click', MS.lineClick);
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'lb-scan') { e.preventDefault(); MS.lineScan(e.target.value); } });
  }
  MS.lineCheck();
};
/* hourForm() is drawn again when the hour changes: the box element is new, so it is wired again */
MS.lineChange = function (e) {
  const B = MS.LB;
  if (e.target.id === 'lb-pc') { const c = B.combos[+e.target.value]; B.po = c ? c.po : ''; B.colour = c ? c.colour : ''; MS.linePaper(); }
};
MS.lineInput = function (e) {
  const B = MS.LB, t = e.target;
  if (t.dataset.lbs != null) { B.add[t.dataset.lbs] = t.value; MS.lineCheck(); }
  if (t.id === 'lb-hq') { B.fixq = t.value; MS.lineCheck(); }
  e.stopPropagation();
};
MS.lineClick = function (e) {
  const B = MS.LB, b = e.target.closest('button');
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.lbm) { B.mode = b.dataset.lbm; B.add = {}; B.scans = []; B.fixq = null; MS.lineDraw(); return; }
  if (b.dataset.lbx != null) { const x = B.scans.splice(+b.dataset.lbx, 1)[0]; B.add[x.size] = Math.max(0, MS.n(B.add[x.size]) - x.qty) || ''; MS.lineDraw(); return; }
  if (b.dataset.cam) { MS.camera((code) => MS.lineScan(code)); return; }
  if (b.id === 'lb-save') MS.lineSave();
};
MS.lineCheck = function () {
  const B = MS.LB, P = B && B.p;
  if (!P || !$('#lb-chk')) return;
  let over = 0, bad = false, tot = 0;
  P.sizes.forEach((s) => {
    const v = MS.n(B.mode === 'add' ? B.add[s.size] : (B.add[s.size] != null ? B.add[s.size] : s.today));
    if (v < 0) { bad = true; return; }
    const day = B.mode === 'add' ? (+s.today || 0) + v : v;
    over += Math.max(0, day - Math.max(0, +s.bal || 0));           // bal = input of the size less the other papers
    tot += v;
  });
  $('#lb-tot').textContent = fmt(tot);
  const room = (B.kpi || {}).room || 0;
  $('#lb-chk').innerHTML = bad ? '<div class="ms-err">Write whole numbers only.</div>'
    : over > room ? '<div class="ms-err">' + fmt(over) + ' pcs above what the line holds of these sizes. It will not save.</div>'
      : over ? '<div class="ms-warn">' + fmt(over) + ' pcs come from the input before size entry.</div>' : '';
};
MS.lineScan = async function (code) {
  const B = MS.LB, L = MB.L;
  code = String(code || '').trim();
  if (!code || !B || !B.p) return;
  if (B.scans.some((x) => x.code.toUpperCase() === code.toUpperCase())) { alert(code + ' is already added.'); return; }
  const j = await MS.api('out/scan?' + MS.q({ code, line: L.lid, id: B.p.doc ? B.p.doc.id : '' }));
  if (!j.ok) { alert(j.message); return; }
  const x = j.bundle;
  if (x.order_id !== B.oid || String(x.po).toUpperCase() !== B.po.toUpperCase() || String(x.colour).toUpperCase() !== B.colour.toUpperCase()) { alert('Bundle ' + x.code + ' is ' + x.job + ' · ' + x.po + ' · ' + x.colour + ': choose that PO and colour first.'); return; }
  if ((B.p.bundles || []).some((y) => y.id === x.id)) { alert('Bundle ' + x.code + ' is already counted.'); return; }
  B.scans.push({ id: x.id, code: x.code, size: x.size, qty: x.qty });
  B.add[x.size] = MS.n(B.add[x.size]) + x.qty;
  MS.lineDraw();
  setTimeout(() => { const i = $('#lb-scan'); if (i) i.focus(); }, 0);
};
MS.lineSave = async function () {
  const B = MS.LB, P = B.p, L = MB.L, r = L.rows[L.cur], n = MS.lineHour();
  if (MS.busy) return;
  const sizes = {};
  let add = 0;
  for (const s of P.sizes) {
    const v = MS.n(B.mode === 'add' ? B.add[s.size] : (B.add[s.size] != null ? B.add[s.size] : s.today));
    if (v < 0) { alert('Size ' + s.size + ': write a whole number.'); return; }
    add += v;
    sizes[s.size] = B.mode === 'add' ? (+s.today || 0) + v : v;
  }
  const hours = P.hours.map((h) => ({ no: h.no, qty: h.qty, alter: h.alter, reject: h.reject }));
  const hr = hours[n - 1];
  if (B.mode === 'add') {
    if (!add && !MS.n($('#lb-alt').value) && !MS.n($('#lb-rej').value) && !(hr.alter || hr.reject)) { alert('Write the pieces of each size for hour ' + n + '.'); return; }
    hr.qty += add;
  } else {
    const q = MS.n($('#lb-hq').value);
    if (q < 0) { alert('Hour ' + n + ': write a whole number.'); return; }
    hr.qty = q;
  }
  hr.alter = $('#lb-alt').value; hr.reject = $('#lb-rej').value;
  const bundles = (P.bundles || []).map((x) => ({ id: x.id, hour: x.hour })).concat(B.scans.map((x) => ({ id: x.id, hour: n })));
  const body = { date: L.date, line: L.lid, order: B.oid, po: B.po, colour: B.colour, sizes, hours, bundles,
    operator: r.operator, helper: r.helper, target: r.target_per_hr, remarks: P.doc ? P.doc.remarks : '' };
  MS.busy = true;
  const btn = $('#lb-save');
  if (btn) btn.disabled = true;
  MB.status('', 'Saving hour ' + n + ' by size…');
  const j = await MS.api('out/save', body);
  MS.busy = false;
  if (btn) btn.disabled = false;
  if (!j.ok) { MB.status('bad', '✕ ' + (j.message || 'not saved')); alert(j.message || 'Not saved.'); return; }
  MB.status('ok', '✓ ' + j.done.no + ' saved · hour ' + n + ': ' + fmt(hr.qty) + ' · day ' + fmt(j.done.day) + ' pcs');
  if (navigator.vibrate) navigator.vibrate(30);
  MS.LB.key = '';                                         // read the paper again after the page reloads
  MB.lineLoad(true);
};
