/* Thread Consumption sheet - the numbers always come from the server (erp/thread.py), so the screen, the print
   and the Excel file can never disagree. Inputs are drawn once; only the computed cells are refreshed. */
(function () {
  const D = window.TH_DATA, CAN = !!D.can_edit, OID = D.ob.id;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { if (v == null || String(v).trim() === '') return null; const n = +String(v).replace(/,/g, ''); return isFinite(n) ? n : null; };
  const f0 = (v) => (v == null ? '—' : Math.round(v).toLocaleString('en-US'));
  const f2 = (v) => (v == null ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const g = (v) => (v == null || v === '' ? '' : String(Math.round(v * 10000) / 10000));
  const KEY = (c) => String(c || '').replace(/\s+/g, '').toUpperCase();

  let procs = D.procs.map((p) => ({ id: p.id, proc_no: p.proc_no, section: p.section, operation: p.operation, machine: p.machine,
    seam_cm: p.seam_cm, n_count: p.n_count, b_count: p.b_count, l_count: p.l_count, t_color: p.t_color,
    r_needle: p.r_needle, r_bobbin: p.r_bobbin, r_looper: p.r_looper }));
  let st = JSON.parse(JSON.stringify({ default_count: D.st.default_count, cones: D.st.cones, colors: D.st.colors, note: D.st.note }));
  let allow = D.ob.thread_allow == null ? 0.15 : +D.ob.thread_allow;
  let M = D.machines, calc = D.calc, dirty = false;

  const counts = () => st.cones.map((c) => c.count).filter(Boolean);
  function setDirty(v) {
    dirty = v; const b = $('#th-save'); if (!b) return;
    b.classList.toggle('pulse', v); b.textContent = v ? '● Save changes' : '✓ Saved';
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- live calculation ---------- */
  let tm = null, seq = 0;
  function recalc() {
    clearTimeout(tm);
    tm = setTimeout(async () => {
      const my = ++seq;
      try {
        const r = await fetch('/ie/thread/api/' + OID + '/calc', { method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ procs, st, thread_allow: allow }) });
        const j = await r.json();
        if (my === seq && j.ok) { calc = j.calc; paint(); }
      } catch (e) { /* offline - keep the last numbers */ }
    }, 180);
  }
  function changed() { setDirty(true); recalc(); }

  /* ---------- setup: allowance, counts, cones, colours ---------- */
  function drawSetup() {
    $('#s-allow').value = g(allow * 100);
    $('#s-allow').disabled = !CAN;
    $('#s-dc').innerHTML = counts().map((c) => '<option' + (c === st.default_count ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
    $('#s-dc').disabled = !CAN;
    $('#t-cones').innerHTML = '<tr><th>Count / TEX</th><th class="r">Cone length (m)</th><th class="r">Used / pc</th><th></th></tr>' +
      st.cones.map((c, i) => '<tr><td><input data-cone="' + i + '" data-k="count" value="' + esc(c.count) + '"' + (CAN ? '' : ' disabled') + '></td>' +
        '<td><input class="n" data-cone="' + i + '" data-k="cone_m" value="' + esc(g(c.cone_m)) + '" inputmode="decimal"' + (CAN ? '' : ' disabled') + '></td>' +
        '<td class="r" data-used="' + esc(c.count) + '">—</td>' +
        '<td>' + (CAN && st.cones.length > 1 ? '<button class="x" type="button" data-del-cone="' + i + '" title="Remove">✕</button>' : '') + '</td></tr>').join('');
    const cs = counts();
    $('#t-colors').innerHTML = '<tr><th>Garment colour</th><th class="r">Order qty</th>' + cs.map((c) => '<th class="r">Booked ' + esc(c) + '</th>').join('') + '<th></th></tr>' +
      (st.colors.length ? '' : '<tr><td colspan="' + (cs.length + 3) + '" class="muted" style="padding:10px 6px">No colour yet — add the garment colours with their order qty.</td></tr>') +
      st.colors.map((c, i) => '<tr><td><input data-col="' + i + '" data-k="color" value="' + esc(c.color) + '"' + (CAN ? '' : ' disabled') + '></td>' +
        '<td><input class="n" data-col="' + i + '" data-k="qty" value="' + esc(c.qty || '') + '" inputmode="numeric"' + (CAN ? '' : ' disabled') + '></td>' +
        cs.map((k) => '<td><input class="n" data-col="' + i + '" data-bk="' + esc(k) + '" value="' + esc(g((c.booked || {})[k])) + '" placeholder="cones" inputmode="decimal"' + (CAN ? '' : ' disabled') + '></td>').join('') +
        '<td>' + (CAN ? '<button class="x" type="button" data-del-col="' + i + '" title="Remove">✕</button>' : '') + '</td></tr>').join('');
    $('#s-qty').value = f0(st.colors.reduce((a, c) => a + (num(c.qty) || 0), 0));
  }
  const setup = $('#th');
  setup.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 's-allow') { allow = (num(el.value) || 0) / 100; changed(); return; }
    if (el.dataset.cone != null) {
      const c = st.cones[+el.dataset.cone];
      if (el.dataset.k === 'count') { const old = c.count; c.count = el.value.trim(); renameCount(old, c.count); }
      else c.cone_m = num(el.value);
      changed(); return;
    }
    if (el.dataset.col != null) {
      const c = st.colors[+el.dataset.col];
      if (el.dataset.bk) { c.booked = c.booked || {}; const v = num(el.value); if (v == null) delete c.booked[el.dataset.bk]; else c.booked[el.dataset.bk] = v; }
      else if (el.dataset.k === 'qty') c.qty = num(el.value) || 0;
      else c.color = el.value;
      $('#s-qty').value = f0(st.colors.reduce((a, x) => a + (num(x.qty) || 0), 0));
      changed();
    }
  });
  // a count renamed in the setup -> every process and booking that used the old name follows (no blank selects)
  function renameCount(old, nw) {
    if (!old || old === nw) return;
    procs.forEach((p) => ['n_count', 'b_count', 'l_count'].forEach((k) => { if (p[k] === old) p[k] = nw; }));
    st.colors.forEach((c) => { if (c.booked && old in c.booked) { c.booked[nw] = c.booked[old]; delete c.booked[old]; } });
    if (st.default_count === old) st.default_count = nw;
    clearTimeout(renameCount.t); renameCount.t = setTimeout(() => { drawSetupKeepFocus(); drawGrid(); }, 600);
  }
  function drawSetupKeepFocus() {
    const a = document.activeElement, sel = a && a.dataset && a.dataset.cone != null ? '[data-cone="' + a.dataset.cone + '"][data-k="' + a.dataset.k + '"]' : null;
    drawSetup(); if (sel) { const n = $(sel); if (n) { n.focus(); n.setSelectionRange && n.setSelectionRange(n.value.length, n.value.length); } }
  }
  $('#s-dc').addEventListener('change', (e) => { st.default_count = e.target.value; drawGrid(); changed(); });
  setup.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.add === 'cone') {
      let n = 'NEW'; let k = 1; while (counts().includes(n)) n = 'NEW' + (++k);
      st.cones.push({ count: n, cone_m: 4000 }); drawSetup(); drawGrid(); changed();
      const ins = document.querySelectorAll('#t-cones input[data-k="count"]'); ins[ins.length - 1].select();
    } else if (t.dataset.add === 'color') {
      st.colors.push({ color: '', qty: 0, booked: {} }); drawSetup(); changed();
      const ins = document.querySelectorAll('#t-colors input[data-k="color"]'); ins[ins.length - 1].focus();
    } else if (t.dataset.delCone != null) {
      const c = st.cones[+t.dataset.delCone];
      const used = procs.some((p) => [p.n_count, p.b_count, p.l_count].includes(c.count));
      const go = () => {
        st.cones.splice(+t.dataset.delCone, 1);
        const keep = st.cones[0].count;
        procs.forEach((p) => ['n_count', 'b_count', 'l_count'].forEach((k) => { if (p[k] === c.count) p[k] = null; }));   // -> main count, never blank
        if (st.default_count === c.count) st.default_count = keep;
        st.colors.forEach((x) => { if (x.booked) delete x.booked[c.count]; });
        drawSetup(); drawGrid(); changed();
      };
      const to = st.default_count === c.count ? st.cones.find((x) => x.count !== c.count).count : st.default_count;
      if (used && window.ShConfirm) ShConfirm('Processes use ' + c.count + ' — they will move to the main count (' + to + '). Remove it?', { title: 'Remove ' + c.count + '?', yes: 'Remove' }).then((ok) => { if (ok) go(); });
      else go();
    } else if (t.dataset.delCol != null) {
      st.colors.splice(+t.dataset.delCol, 1); drawSetup(); changed();
    }
  });

  /* ---------- process grid ---------- */
  function drawGrid() {
    const cs = counts(), dc = st.default_count;
    const opt = (v) => '<option value="" title="main count">' + esc(dc) + '</option>' + cs.filter((c) => c !== dc).map((c) => '<option' + (c === v ? ' selected' : '') + '>' + esc(c) + '</option>').join('') +
      (v && v !== dc && !cs.includes(v) ? '<option selected>' + esc(v) + '</option>' : '');
    let h = '<thead><tr class="top"><th colspan="3"></th><th colspan="1">Seam</th><th colspan="3" class="gn">Ratio · cm thread per cm / unit</th>' +
      '<th colspan="4">Thread count &amp; colour</th><th colspan="4" class="gn">Thread used</th></tr>' +
      '<tr><th>SL</th><th style="text-align:left">Operation</th><th>M/C type · ratio</th><th>cm / units</th>' +
      '<th class="sepL">Needle</th><th>Bobbin</th><th>Looper</th><th class="sepL">Needle</th><th>Bobbin</th><th>Looper</th><th>Colour</th>' +
      '<th class="sepL">Needle cm</th><th>Bobbin cm</th><th>Looper cm</th><th>Total m</th></tr></thead><tbody>';
    let sec = null;
    procs.forEach((p, i) => {
      if ((p.section || '') !== sec) { sec = p.section || ''; h += '<tr class="sec"><td colspan="15">' + esc(sec || '—') + '</td></tr>'; }
      const m = M[KEY(p.machine)];
      const nt = m && m.no_thread, locked = m && m.status === 'approved';
      const cls = !m ? 'p miss' : nt ? 'p nt' : 'p';
      const rat = (k, mk) => {
        if (!m || nt) return '<td' + (k === 'r_needle' ? ' class="sepL"' : '') + '>—</td>';
        if (locked) return '<td' + (k === 'r_needle' ? ' class="sepL"' : '') + '><span class="lk" title="Approved by the IE Manager - fixed">' + g(m[mk]) + '</span></td>';
        const own = p[k] != null;
        return '<td' + (k === 'r_needle' ? ' class="sepL"' : '') + '><input data-i="' + i + '" data-k="' + k + '" class="' + (own ? 'own' : '') + '" value="' + esc(own ? g(p[k]) : '') + '" placeholder="' + g(m[mk]) + '" inputmode="decimal" title="Empty = master ratio ' + g(m[mk]) + '"' + (CAN ? '' : ' disabled') + '></td>';
      };
      const badge = !m ? '<span class="chip bad st" title="This M/C type is not in the ratio master">not in master</span>'
        : nt ? '<span class="chip mut st">no thread</span>'
        : locked ? '<span class="chip ok st">🔒 approved</span>'
        : (p.r_needle != null || p.r_bobbin != null || p.r_looper != null) ? '<span class="chip warn st">own ratio</span>' : '<span class="chip blue st">draft</span>';
      const unit = m && m.unit === 'unit';
      const eff = { n_count: p.r_needle != null && !locked ? p.r_needle : m && m.needle, b_count: p.r_bobbin != null && !locked ? p.r_bobbin : m && m.bobbin, l_count: p.r_looper != null && !locked ? p.r_looper : m && m.looper };
      const cnt = (k) => (nt || !m || !eff[k]) ? '<td' + (k === 'n_count' ? ' class="sepL"' : '') + '></td>' : '<td' + (k === 'n_count' ? ' class="sepL"' : '') + '><select data-i="' + i + '" data-k="' + k + '"' + (CAN ? '' : ' disabled') + '>' + opt(p[k] && p[k] !== dc ? p[k] : '') + '</select></td>';
      h += '<tr class="' + cls + '" data-row="' + i + '"><td class="sl">' + esc(p.proc_no || i + 1) + '</td>' +
        '<td class="op"><b title="' + esc(p.operation) + '">' + esc(p.operation || '') + '</b></td>' +
        '<td><div class="mc">' + esc(p.machine || '—') + '</div>' + badge + '</td>' +
        '<td class="u">' + (nt ? '' : '<input class="seam" data-i="' + i + '" data-k="seam_cm" value="' + esc(g(p.seam_cm)) + '" inputmode="decimal"' + (CAN ? '' : ' disabled') + '>' + (unit ? '<small>units</small>' : '')) + '</td>' +
        rat('r_needle', 'needle') + rat('r_bobbin', 'bobbin') + rat('r_looper', 'looper') +
        cnt('n_count') + cnt('b_count') + cnt('l_count') +
        '<td>' + (nt || !m ? '' : '<input class="clr" list="th-colors" data-i="' + i + '" data-k="t_color" value="' + esc(p.t_color || '') + '" placeholder="Matching"' + (CAN ? '' : ' disabled') + '>') + '</td>' +
        '<td class="sepL cmv" data-cm="0"></td><td class="cmv" data-cm="1"></td><td class="cmv" data-cm="2"></td><td class="tot" data-tot></td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="11" style="text-align:right">Thread per piece (without wastage)</td><td id="ft-0"></td><td id="ft-1"></td><td id="ft-2"></td><td class="tot" id="ft-t"></td></tr></tfoot>';
    $('#t-grid').innerHTML = h;
    if (!$('#th-colors')) { const dl = document.createElement('datalist'); dl.id = 'th-colors'; document.body.appendChild(dl); }
    $('#th-colors').innerHTML = ['Matching', 'White', 'Black', 'Navy', 'Contrast'].map((c) => '<option value="' + c + '">').join('');
    paint();
  }
  const grid = $('#t-grid');
  grid.addEventListener('input', (e) => {
    const el = e.target, i = el.dataset.i; if (i == null) return;
    const k = el.dataset.k, p = procs[+i];
    if (['seam_cm', 'r_needle', 'r_bobbin', 'r_looper'].includes(k)) {
      p[k] = num(el.value);
      if (k !== 'seam_cm') { el.classList.toggle('own', p[k] != null); clearTimeout(grid._r); grid._r = setTimeout(() => { const a = document.activeElement; const key = a && a.dataset ? [a.dataset.i, a.dataset.k] : null; drawGrid(); if (key) { const n = grid.querySelector('[data-i="' + key[0] + '"][data-k="' + key[1] + '"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } }, 900); }
    } else p[k] = el.value || null;
    changed();
  });
  grid.addEventListener('change', (e) => { const el = e.target; if (el.tagName === 'SELECT') { procs[+el.dataset.i][el.dataset.k] = el.value || null; changed(); } });
  grid.addEventListener('keydown', (e) => {          // Enter / arrows move like Excel
    const el = e.target; if (el.tagName !== 'INPUT') return;
    const dir = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!dir) return;
    const all = Array.from(grid.querySelectorAll('input[data-k="' + el.dataset.k + '"]'));
    const n = all[all.indexOf(el) + dir]; if (n) { e.preventDefault(); n.focus(); n.select(); }
  });
  grid.addEventListener('paste', (e) => {             // a column of seam lengths straight from Excel
    const el = e.target; if (el.tagName !== 'INPUT') return;
    const t = (e.clipboardData || window.clipboardData).getData('text'); if (!/\n/.test(t.trim())) return;
    e.preventDefault();
    const vals = t.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((x) => x.split('\t')[0]);
    const all = Array.from(grid.querySelectorAll('input[data-k="' + el.dataset.k + '"]'));
    let at = all.indexOf(el);
    vals.forEach((v) => { const n = all[at++]; if (!n) return; n.value = v.trim(); n.dispatchEvent(new Event('input', { bubbles: true })); });
    window.ShToast && ShToast(vals.length + ' value(s) pasted.', 'ok', 'Pasted', 2500);
  });

  /* ---------- paint the computed numbers ---------- */
  function paint() {
    const c = calc, s = c.summary;
    const rows = grid.querySelectorAll('tr[data-row]'), ft = [0, 0, 0];
    rows.forEach((tr) => {
      const r = c.rows[+tr.dataset.row]; if (!r) return;
      tr.querySelectorAll('[data-cm]').forEach((td) => { const v = r.cm[+td.dataset.cm]; td.textContent = v ? f2(v) : '–'; td.classList.toggle('z', !v); ft[+td.dataset.cm] += v || 0; });
      tr.querySelector('[data-tot]').textContent = r.m && !r.m.no_thread ? f2(r.total_m) : '';
    });
    ['0', '1', '2'].forEach((k) => { $('#ft-' + k).textContent = f2(ft[+k] / 100) + ' m'; });
    $('#ft-t').textContent = f2(s.per_pc) + ' m';
    // KPIs
    $('#h-procs').textContent = procs.length + ' processes · ' + procs.filter((p) => num(p.seam_cm)).length + ' with seam length';
    $('#k-pc').innerHTML = f2(s.per_pc_waste) + '<i>m</i>';
    $('#k-pc2').textContent = f2(s.per_pc) + ' m + ' + g(Math.round(s.allow * 1000) / 10) + '% wastage';
    $('#k-qty').textContent = f0(s.qty);
    $('#k-qty2').textContent = st.colors.length + ' garment colour(s)';
    $('#k-m').innerHTML = f0(s.order_m) + '<i>m</i>';
    $('#k-m2').textContent = 'with wastage, all colours';
    $('#k-cone').textContent = f0(s.cones);
    const v = s.booked ? s.booked - s.cones_exact : null;
    $('#k-cone2').innerHTML = s.booked ? 'booked ' + f0(s.booked) + ' · <span class="chip ' + (v < 0 ? 'bad' : v > s.cones_exact * 0.08 ? 'warn' : 'ok') + '">' + (v < 0 ? 'short ' : 'extra ') + f0(Math.abs(v)) + '</span>' : 'exact ' + f2(s.cones_exact) + ' · nothing booked yet';
    const tot = s.approved + s.draft;
    $('#k-rat').innerHTML = s.approved + '<i>/ ' + tot + ' approved</i>';
    $('#k-rat2').textContent = s.draft ? s.draft + ' process(es) on a draft ratio' + (s.own ? ' · ' + s.own + ' own' : '') : 'all fixed by the IE Manager';
    $('#k-ratbar').innerHTML = tot ? '<i style="width:' + (s.approved / tot * 100) + '%;background:#16a34a"></i><i style="width:' + (s.draft / tot * 100) + '%;background:#f59e0b"></i>' : '';
    // alerts
    const al = [];
    if (s.missing.length) al.push('<div class="alert bad">⚠<div><b>' + s.missing.length + ' M/C type(s) are not in the ratio master:</b> ' + s.missing.map(esc).join(', ') + ' — their thread is 0. <a href="/ie/thread/ratios">Add them in Machine ratios →</a></div></div>');
    const noSeam = procs.filter((p) => { const m = M[KEY(p.machine)]; return m && !m.no_thread && !num(p.seam_cm); });
    if (noSeam.length) al.push('<div class="alert warn">✎<div><b>' + noSeam.length + ' sewing process(es) have no seam length</b> (SL ' + noSeam.slice(0, 12).map((p) => esc(p.proc_no)).join(', ') + (noSeam.length > 12 ? '…' : '') + ') — their thread is 0 until a length is typed.</div></div>');
    if (s.draft) al.push('<div class="alert info">ℹ<div><b>' + s.draft + ' process(es) use a draft ratio.</b> The numbers can still change until the IE Manager approves the ratio' + (D.approver ? ' — <a href="/ie/thread/ratios">approve now →</a>' : '.') + '</div></div>');
    if (!st.colors.length) al.push('<div class="alert warn">＋<div><b>No garment colour yet.</b> Add each colour with its order qty to get the cones.</div></div>');
    $('#th-alerts').innerHTML = al.join('');
    // breakdown by machine
    const by = {};
    c.rows.forEach((r) => { if (r.m && r.total_m) by[r.m.code] = (by[r.m.code] || 0) + r.total_m; });
    const list = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = list.length ? list[0][1] : 1;
    $('#t-brk').innerHTML = list.length ? list.map(([k, val]) => '<div class="it"><span class="nm" title="' + esc(k) + '">' + esc(k) + '</span><span class="tr"><i style="width:' + (val / mx * 100) + '%"></i></span>' +
      '<span class="v">' + f2(val) + ' <small>' + Math.round(val / (s.per_pc || 1) * 100) + '%</small></span></div>').join('') : '<div class="muted">Type seam lengths to see the breakdown.</div>';
    $('#t-lines').innerHTML = '<tr><th>Count</th><th>Colour</th><th class="r">Thread m</th><th class="r">Wastage m</th><th class="r">Total m / pc</th></tr>' +
      c.lines.map((l) => '<tr><td><b>' + esc(l.count) + '</b></td><td>' + (l.color === 'MATCHING' ? '<span class="chip mut">Matching</span>' : '<span class="chip blue">' + esc(l.color) + '</span>') + '</td>' +
        '<td class="r">' + f2(l.m) + '</td><td class="r">' + f2(l.waste_m) + '</td><td class="r"><b>' + f2(l.total_m) + '</b></td></tr>').join('') +
      '<tr><td colspan="2"><b>Total</b></td><td class="r"><b>' + f2(s.per_pc) + '</b></td><td class="r"><b>' + f2(s.per_pc_waste - s.per_pc) + '</b></td><td class="r"><b>' + f2(s.per_pc_waste) + '</b></td></tr>';
    document.querySelectorAll('[data-used]').forEach((td) => { const m = c.lines.filter((l) => l.count === td.dataset.used).reduce((a, l) => a + l.total_m, 0); td.textContent = m ? f2(m) + ' m' : '—'; });
    // booking
    const cs = c.counts.filter((k) => c.booking.some((b) => b.cells.some((x) => x.count === k && (x.metres || x.booked != null))));
    let b = '<thead><tr><th>Garment colour</th><th>Order qty</th>' + cs.map((k) => '<th>' + esc(k) + ' · metres</th><th>Cones exact</th><th>Cones</th><th>Booked</th><th>+ / −</th>').join('') + '</tr></thead><tbody>';
    const tt = {};
    c.booking.forEach((r) => {
      b += '<tr><td><b>' + esc(r.color) + '</b></td><td>' + f0(r.qty) + '</td>';
      cs.forEach((k) => {
        const x = r.cells.find((y) => y.count === k) || {};
        const t = tt[k] = tt[k] || { m: 0, e: 0, c: 0, b: 0, hasB: false };
        t.m += x.metres || 0; t.e += x.cones_exact || 0; t.c += x.cones || 0; if (x.booked != null) { t.b += x.booked; t.hasB = true; }
        b += '<td>' + f0(x.metres) + '</td><td>' + f2(x.cones_exact) + '</td><td><b>' + f0(x.cones) + '</b></td><td>' + (x.booked == null ? '<span class="muted">—</span>' : f0(x.booked)) + '</td>' +
          '<td>' + (x.variance == null ? '' : '<span class="chip ' + (x.variance < 0 ? 'bad' : 'ok') + '">' + (x.variance < 0 ? '' : '+') + f2(x.variance) + '</span>') + '</td>';
      });
      b += '</tr>';
    });
    if (c.booking.length > 1) {
      b += '<tr class="ttl"><td>Total</td><td>' + f0(s.qty) + '</td>' + cs.map((k) => { const t = tt[k]; const v = t.hasB ? t.b - t.e : null; return '<td>' + f0(t.m) + '</td><td>' + f2(t.e) + '</td><td>' + f0(t.c) + '</td><td>' + (t.hasB ? f0(t.b) : '—') + '</td><td>' + (v == null ? '' : '<span class="chip ' + (v < 0 ? 'bad' : 'ok') + '">' + (v < 0 ? '' : '+') + f2(v) + '</span>') + '</td>'; }).join('') + '</tr>';
    }
    c.contrast.forEach((x) => { b += '<tr><td><span class="chip blue">Contrast · ' + esc(x.color) + '</span> ' + esc(x.count) + '</td><td>' + f0(s.qty) + '</td><td colspan="' + (cs.length * 5) + '" style="text-align:left">' + f0(x.metres) + ' m → <b>' + f0(x.cones) + ' cones</b> (' + f2(x.cones_exact) + ')</td></tr>'; });
    if (!c.booking.length && !c.contrast.length) b += '<tr><td colspan="9" class="empty">Add the garment colours and order qty in the setup above.</td></tr>';
    $('#t-book').innerHTML = b + '</tbody>';
  }

  /* ---------- save ---------- */
  async function save() {
    if (!CAN) return;
    const bad = st.cones.filter((c) => !c.count || !(num(c.cone_m) > 0));
    if (bad.length) { window.ShToast && ShToast('Every thread count needs a name and a cone length (m).', 'error', 'Check the cones', 5000); return; }
    const btn = $('#th-save'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const r = await fetch('/ie/thread/api/' + OID + '/save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ procs, st, thread_allow: allow }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.message || 'Not saved');
      M = j.machines; calc = j.calc;
      procs = j.procs.map((p) => ({ id: p.id, proc_no: p.proc_no, section: p.section, operation: p.operation, machine: p.machine, seam_cm: p.seam_cm,
        n_count: p.n_count, b_count: p.b_count, l_count: p.l_count, t_color: p.t_color, r_needle: p.r_needle, r_bobbin: p.r_bobbin, r_looper: p.r_looper }));
      st = { default_count: j.st.default_count, cones: j.st.cones, colors: j.st.colors, note: j.st.note };
      setDirty(false); drawSetup(); drawGrid();
      window.ShToast && ShToast(j.message + ' Thread per piece ' + f2(j.calc.summary.per_pc_waste) + ' m.', 'ok', 'Saved', 4000);
    } catch (e) { window.ShToast ? ShToast(e.message, 'error', 'Not saved', 7000) : alert(e.message); setDirty(true); }
    finally { btn.disabled = false; if (!dirty) btn.textContent = '✓ Saved'; }
  }
  const sb = $('#th-save'); if (sb) sb.addEventListener('click', save);
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });

  drawSetup(); drawGrid();
})();
