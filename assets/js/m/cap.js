/* ST G-ERP - capacity study (line · style · process) with a stopwatch.
   Data: /m/api/cap/<id> ; save one operator: /m/api/cap/<id>/item ; settings: /m/api/cap/<id>/settings
   Formulas: see erp/capacity.py (standard time = average cycle x (1 + allowance %); capacity/hr = 3600 / standard time). */
'use strict';
const CAP = {};
const r1 = (n) => (n == null || !isFinite(n) ? '–' : (+n).toFixed(1).replace(/\.0$/, ''));
CAP.postJ = async function (url, body) {
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (r.status === 401 || r.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname); throw new Error('auth'); }
  return r.json();
};
CAP.calc = function (cycles, skip, smv, allow) {
  const kept = cycles.filter((c, i) => !skip.includes(i) && c > 0);
  if (!kept.length) return { avg: null, cap: null, eff: null, n: 0 };
  const avg = kept.reduce((a, b) => a + b, 0) / kept.length, std = avg * (1 + (+allow || 0) / 100);
  return { avg, cap: 3600 / std, eff: smv ? smv * 60 / avg * 100 : null, n: kept.length };
};
CAP.cls = (cap, tgt) => (cap == null || !tgt ? '' : cap >= tgt ? 'ok' : cap >= tgt * 0.9 ? 'warn' : 'bad');

/* =================== NEW STUDY =================== */
CAP.newPage = function () {
  const sel = $('#cn-line'), st = $('#cn-style'), ob = $('#cn-ob');
  let opt = null;
  const load = async () => {
    st.disabled = ob.disabled = true;
    if (!sel.value) { st.innerHTML = '<option>choose the line first</option>'; ob.innerHTML = ''; return; }
    opt = await MB.get('/m/api/cap/options?line=' + sel.value + '&date=' + $('#cn-date').value);
    if (!opt.ok) { $('#cn-err').textContent = opt.message; return; }
    const seen = new Set();
    let h = '';
    if (opt.styles.length) {
      h += '<optgroup label="On this line">' + opt.styles.map((s) => { seen.add(s.order_id); return '<option value="' + s.order_id + '">' + esc(s.buyer + ' · ' + s.style_no) + (s.today ? ' (today)' : s.running ? ' (running · WIP ' + s.wip + ')' : s.planned ? ' (planned)' : '') + '</option>'; }).join('') + '</optgroup>';
    }
    h += '<optgroup label="Other running styles">' + opt.orders.filter((o) => !seen.has(o.id)).map((o) => '<option value="' + o.id + '">' + esc(o.buyer + ' · ' + o.style_no) + '</option>').join('') + '</optgroup>';
    st.innerHTML = h; st.disabled = false;
    $('#cn-pick').disabled = false;
    pickStyle();
  };
  const label = () => {
    const o = opt && (opt.orders.find((x) => x.id === +st.value) || opt.styles.find((x) => x.order_id === +st.value));
    $('#cn-pick span').textContent = o ? (o.buyer + ' · ' + o.style_no) : 'Choose buyer, then style';
  };
  $('#cn-pick').addEventListener('click', () => {
    if (!opt) return;
    const seen = new Set(), list = [];
    opt.styles.forEach((x) => { seen.add(x.order_id); list.push({ id: x.order_id, buyer: x.buyer, style_no: x.style_no, item: x.today ? 'on this line today' : x.running ? 'running · WIP ' + x.wip : x.planned ? 'planned on this line' : 'on this line' }); });
    opt.orders.forEach((x) => { if (!seen.has(x.id)) list.push({ id: x.id, buyer: x.buyer, style_no: x.style_no }); });
    MB.pickStyle({ orders: list, title: 'Capacity study · style', top: opt.styles.map((x) => x.order_id), onPick: (o) => {
      if (![...st.options].some((x) => +x.value === o.id)) st.insertAdjacentHTML('beforeend', '<option value="' + o.id + '">' + esc(o.buyer + ' · ' + o.style_no) + '</option>');
      st.value = o.id; $('#cn-thr').value = ''; pickStyle(); label();
    } });
  });
  const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pickStyle = () => {
    const oid = +st.value;
    const s = opt.styles.find((x) => x.order_id === oid) || {};
    const o = opt.orders.find((x) => x.id === oid) || s;
    const bid = s.buyer_id || o.buyer_id, sty = norm(s.style_no || o.style_no);
    // the OB that fits best: same order, then same buyer with a matching style number, then same buyer
    const score = (b) => (b.order_id === oid ? 3 : 0) + (b.buyer_id === bid ? 1 : 0) +
      (sty && norm(b.style_no) && (sty.includes(norm(b.style_no).slice(0, 5)) || norm(b.style_no).includes(sty.slice(0, 5))) ? 1.5 : 0);
    const obs = opt.obs.map((b) => ({ ...b, sc: score(b) })).sort((a, b) => b.sc - a.sc);
    ob.innerHTML = '<option value="">No OB — I will add the processes by hand</option>' +
      obs.map((b) => '<option value="' + b.id + '"' + (b.sc >= 2.5 ? '' : '') + '>' + (b.sc >= 2.5 ? '★ ' : '') + esc((b.buyer || '') + ' · ' + b.style_no) + ' — ' + b.n + ' processes</option>').join('');
    const best = obs[0];
    ob.value = best && best.sc >= 2.5 ? best.id : '';
    ob.disabled = false;
    $('#cn-obh').textContent = ob.value ? 'Matched by buyer and style — check it is the right bulletin.' : 'No OB matched this style: choose one, or add processes by hand.';
    if (s.thr && !$('#cn-thr').value) $('#cn-thr').value = Math.round(s.thr);
    label();
  };
  sel.addEventListener('change', () => { $('#cn-thr').value = ''; load(); });
  st.addEventListener('change', () => { $('#cn-thr').value = ''; pickStyle(); });
  $('#cn-date').addEventListener('change', load);
  if (sel.value) load();
  $('#cn-go').addEventListener('click', async () => {
    $('#cn-err').textContent = '';
    if (!sel.value || !st.value) { $('#cn-err').textContent = 'Choose the line and the style.'; return; }
    const j = await CAP.postJ('/m/api/cap/new', { line_id: +sel.value, order_id: +st.value, ob_id: +ob.value || null, date: $('#cn-date').value,
      target_hr: $('#cn-thr').value, allowance_pct: $('#cn-al').value, cycles_n: $('#cn-cy').value, note: $('#cn-note').value });
    if (!j.ok) { $('#cn-err').textContent = j.message; return; }
    location.href = '/m/capacity/' + j.id;
  });
};

/* =================== ONE STUDY =================== */
CAP.study = function () {
  CAP.id = +$('#cs').dataset.id;
  CAP.view = location.hash === '#graph' ? 'graph' : 'proc';
  $$('.cs-seg button').forEach((b) => {
    b.classList.toggle('on', b.dataset.view === CAP.view);
    b.addEventListener('click', () => {
      CAP.view = b.dataset.view; history.replaceState(null, '', location.pathname + (CAP.view === 'graph' ? '#graph' : ''));
      $$('.cs-seg button').forEach((x) => x.classList.toggle('on', x === b)); CAP.render();
    });
  });
  $('#cs').addEventListener('click', CAP.onClick);
  $('#cs').addEventListener('change', CAP.onSetting);
  CAP.load();
};

CAP.load = async function () {
  const j = await MB.get('/m/api/cap/' + CAP.id);
  if (!j.ok) { $('#cs').innerHTML = '<div class="mb-card mb-msg">' + esc(j.message) + '</div>'; return; }
  CAP.d = j; CAP.render();
};

CAP.render = function () {
  const j = CAP.d, s = j.study, ed = j.can_edit ? '' : ' readonly';
  let h = '<section class="mb-card cs-set"><div class="cn-3">' +
    '<label>Target / hr<input data-set="target_hr" inputmode="decimal" value="' + (s.target_hr ? r1(s.target_hr) : '') + '"' + ed + '></label>' +
    '<label>Allowance %<input data-set="allowance_pct" inputmode="decimal" value="' + r1(s.allowance_pct) + '"' + ed + '></label>' +
    '<label class="ro">Line capacity<span class="' + CAP.cls(j.line_capacity, s.target_hr) + '">' + r1(j.line_capacity) + '</span></label></div>' +
    '<small class="mut">' + (j.ob ? 'OB: ' + esc((j.ob.buyer || '') + ' · ' + j.ob.style_no) + ' · ' : 'No OB · ') + j.measured + ' of ' + j.total + ' processes measured · ' + j.man + ' operators' + '</small></section>';
  h += CAP.view === 'graph' ? CAP.graph() : CAP.procList();
  $('#cs').innerHTML = h;
};

CAP.procList = function () {
  const j = CAP.d, t = j.study.target_hr;
  let h = '<section class="cs-pl">';
  let sec = null;
  j.processes.forEach((p) => {
    if (p.section && p.section !== sec) { sec = p.section; h += '<h4 class="cs-sec">' + esc(sec) + '</h4>'; }
    const c = CAP.cls(p.capacity, t);
    h += '<button class="cs-p ' + c + (p.bottleneck ? ' bn' : '') + '" data-proc="' + esc(p.pkey) + '">' +
      '<span class="no">' + esc(p.proc_no || '·') + '</span>' +
      '<span class="op"><b>' + esc(p.operation) + '</b><small>' + esc(p.machine || '') + (p.smv ? ' · SMV ' + (+p.smv).toFixed(2) : '') +
        (p.theory ? ' · OB ' + r1(p.theory) + '/hr' : '') + '</small></span>' +
      '<span class="cp">' + (p.capacity ? '<b>' + r1(p.capacity) + '</b><small>' + p.man + ' op' + (p.bottleneck ? ' · bottleneck' : '') + '</small>' : '<em>measure</em>') + '</span></button>';
  });
  if (!j.processes.length) h += '<div class="mb-card mb-msg">No process yet. ' + (j.can_edit ? 'Add the processes of this style below.' : '') + '</div>';
  if (j.can_edit) h += '<button class="mb-btn ghost" data-act="addproc" style="width:100%;margin-top:10px">+ Add a process by hand</button>';
  return h + '</section>';
};

CAP.graph = function () {
  const j = CAP.d, t = +j.study.target_hr || 0;
  const ms = j.processes.filter((p) => p.capacity);
  if (!ms.length) return '<div class="mb-card mb-msg">Measure at least one process to see the graph.</div>';
  const mx = Math.max(t * 1.15, ...ms.map((p) => p.capacity)) || 1;
  let h = '<section class="ml-kpi">' +
    '<div class="' + CAP.cls(j.line_capacity, t) + '"><small>Line capacity</small><b>' + r1(j.line_capacity) + '</b></div>' +
    '<div><small>Target/hr</small><b>' + (t ? r1(t) : '–') + '</b></div>' +
    '<div><small>Balancing</small><b>' + (j.balancing == null ? '–' : r1(j.balancing) + '%') + '</b></div>' +
    '<div><small>Avg op. eff</small><b>' + (j.avg_eff == null ? '–' : r1(j.avg_eff) + '%') + '</b></div></section>';
  h += '<section class="mb-card cg"><h4>Process capacity / hr' + (t ? ' <span class="cg-t">┆ target ' + r1(t) + '</span>' : '') + '</h4>' +
    ms.map((p) => '<div class="cg-r' + (p.bottleneck ? ' bn' : '') + '" data-proc="' + esc(p.pkey) + '"><span class="cg-l">' + esc(p.proc_no || '') + ' ' + esc(p.operation) + '</span>' +
      '<div class="cg-b"><i class="' + CAP.cls(p.capacity, t) + '" style="width:' + (p.capacity * 100 / mx) + '%"></i>' +
      (t ? '<s style="left:' + (t * 100 / mx) + '%"></s>' : '') + '<b>' + r1(p.capacity) + (p.man > 1 ? ' <small>(' + p.man + ' op)</small>' : '') + '</b></div></div>').join('') +
    '</section>';
  if (j.tips.length) h += '<section class="mb-card cg-tips"><h4>Suggestions</h4>' + j.tips.map((x) => '<p class="' + x.kind + '">' + (x.kind === 'add' ? '▲ ' : '⇄ ') + esc(x.text) + '</p>').join('') + '</section>';
  const left = j.processes.filter((p) => !p.capacity);
  if (left.length) h += '<p class="mut ctr">' + left.length + ' process' + (left.length > 1 ? 'es' : '') + ' not measured yet.</p>';
  return h;
};

CAP.onSetting = async function (e) {
  const inp = e.target.closest('[data-set]');
  if (!inp) return;
  const body = { target_hr: $('[data-set="target_hr"]').value, allowance_pct: $('[data-set="allowance_pct"]').value };
  const j = await CAP.postJ('/m/api/cap/' + CAP.id + '/settings', body);
  if (j.ok) { CAP.d = j; CAP.render(); }
};

CAP.onClick = function (e) {
  const b = e.target.closest('[data-proc], [data-act]');
  if (!b) return;
  if (b.dataset.proc) CAP.openProc(b.dataset.proc);
  else if (b.dataset.act === 'addproc') CAP.addProc();
};

/* ---------- process sheet: operators + stopwatch ---------- */
CAP.proc = (k) => CAP.d.processes.find((p) => p.pkey === k);
CAP.openProc = function (pkey, focusItem) {
  const p = CAP.proc(pkey);
  if (!p) return;
  CAP.P = { pkey, ops: (p.ops || []).map((o) => ({ ...o })) };
  if (!CAP.P.ops.length && CAP.d.can_edit) CAP.P.ops.push(CAP.blankOp());
  CAP.sheetRender(focusItem);
  const sh = $('#sheet'); sh.hidden = false; document.body.classList.add('noscroll');
};
CAP.blankOp = () => ({ id: null, emp_code: '', emp_name: '', employee_id: null, machine_no: '', cycles: [], skip: [], key: 'k' + Date.now() + Math.random() });
CAP.close = function () {
  if (CAP.T) { clearInterval(CAP.T.iv); CAP.T = null; }
  $('#sheet').hidden = true; document.body.classList.remove('noscroll');
  CAP.render();
};

CAP.sheetRender = function () {
  const p = CAP.proc(CAP.P.pkey), j = CAP.d, ed = j.can_edit, n = j.study.cycles_n;
  let h = '<div class="sh-top"><button class="sh-x" data-sh="close" aria-label="Close">‹</button><div><small>' + esc(p.proc_no ? 'Process ' + p.proc_no : 'Process') +
    (p.section ? ' · ' + esc(p.section) : '') + '</small><b>' + esc(p.operation) + '</b><small>' + esc(p.machine || '') + (p.smv ? ' · SMV ' + (+p.smv).toFixed(2) + ' (' + r1(p.smv * 60) + ' s)' : '') + '</small></div></div>' +
    '<div class="sh-body">';
  CAP.P.ops.forEach((o, i) => {
    o.key = o.key || 'k' + (o.id || i);
    const c = CAP.calc(o.cycles, o.skip, p.smv, j.study.allowance_pct);
    h += '<section class="mb-card op" data-op="' + i + '">' +
      '<div class="op-h"><b>Operator ' + (i + 1) + '</b>' + (ed && (o.id || CAP.P.ops.length > 1) ? '<button class="lnk bad" data-sh="del" data-i="' + i + '">Remove</button>' : '') + '</div>' +
      '<div class="op-emp">' + (o.emp_code || o.emp_name ? '<div class="emp-chip"><b>' + esc(o.emp_code || '') + '</b> ' + esc(o.emp_name || '') + (ed ? '<button data-sh="unemp" data-i="' + i + '" aria-label="change">✕</button>' : '') + '</div>' :
        (ed ? '<input class="emp-q" data-i="' + i + '" placeholder="Type ID or name" autocomplete="off"><button class="op-list" data-sh="list" data-i="' + i + '">☰ List</button><div class="emp-res" data-res="' + i + '"></div>' : '<span class="mut">no operator</span>')) +
      '<input class="op-mc" data-i="' + i + '" placeholder="M/c no" value="' + esc(o.machine_no || '') + '"' + (ed ? '' : ' readonly') + '></div>' +
      '<div class="sw" data-sw="' + i + '"><div class="sw-t" id="swt' + i + '">' + (CAP.T && CAP.T.i === i ? '' : '0.0') + '<small>s</small></div>' +
      (ed ? '<div class="sw-b">' + (CAP.T && CAP.T.i === i ? '<button class="mb-btn big lap" data-sh="lap" data-i="' + i + '">Lap · cycle ' + (o.cycles.length + 1) + '</button><button class="mb-btn ghost" data-sh="stop" data-i="' + i + '">Stop</button>' :
        '<button class="mb-btn big" data-sh="start" data-i="' + i + '">' + (o.cycles.length ? '▶ Time more cycles' : '▶ Start stopwatch') + '</button>') + '</div>' : '') + '</div>' +
      '<div class="cyc">' + o.cycles.map((x, k) => '<button class="cy' + (o.skip.includes(k) ? ' sk' : '') + '" data-sh="skip" data-i="' + i + '" data-k="' + k + '"' + (ed ? '' : ' disabled') + '>' + r1(x) + 's</button>').join('') +
      (ed ? '<span class="cy-add"><input inputmode="decimal" placeholder="+ sec" data-add="' + i + '"><button data-sh="addc" data-i="' + i + '">Add</button></span>' : '') + '</div>' +
      '<div class="op-res"><div><small>Avg cycle</small><b>' + (c.avg ? r1(c.avg) + 's' : '–') + '</b></div><div class="' + CAP.cls(c.cap, j.study.target_hr) + '"><small>Capacity/hr</small><b>' + r1(c.cap) + '</b></div>' +
      '<div><small>Op. eff</small><b>' + (c.eff ? r1(c.eff) + '%' : '–') + '</b></div><div><small>Cycles</small><b>' + c.n + '/' + n + '</b></div></div>' +
      (o.cycles.length ? '<small class="mut">Tap a cycle to leave it out (thread break, etc.).</small>' : '') +
      '</section>';
  });
  if (ed) h += '<button class="mb-btn ghost" data-sh="addop" style="width:100%">+ Another operator on this process</button>';
  h += '</div>' + (ed ? '<div class="sh-bar"><span class="ml-st" id="sh-st">' + esc(CAP.P.msg || '') + '</span><button class="mb-btn" data-sh="save">Save</button></div>' : '');
  const sh = $('#sheet');
  sh.innerHTML = h;
  if (!sh.dataset.bound) {
    sh.dataset.bound = 1;
    sh.addEventListener('click', CAP.onSheet);
    sh.addEventListener('input', CAP.onSheetInput);
  }
  if (CAP.T) CAP.tick();
};

CAP.tick = function () {
  const el = $('#swt' + CAP.T.i);
  if (el) el.innerHTML = r1((performance.now() - CAP.T.last) / 1000) + '<small>s</small>';
};

CAP.onSheetInput = function (e) {
  const t = e.target, i = +t.dataset.i;
  if (t.classList.contains('op-mc')) { CAP.P.ops[i].machine_no = t.value; CAP.P.dirty = true; return; }
  if (t.classList.contains('emp-q')) {
    clearTimeout(CAP.qt);
    const v = t.value.trim(), box = $('[data-res="' + i + '"]');
    if (!v) { box.innerHTML = ''; return; }
    CAP.qt = setTimeout(async () => {
      const j = await MB.get('/m/api/emp?q=' + encodeURIComponent(v));
      box.innerHTML = (j.rows || []).map((r) => '<button data-sh="pick" data-i="' + i + '" data-emp=\'' + esc(JSON.stringify(r)) + '\'><b>' + esc(r.emp_code) + '</b> ' + esc(r.name) +
        '<small>' + esc([r.designation, r.line].filter(Boolean).join(' · ')) + '</small></button>').join('') +
        '<button data-sh="free" data-i="' + i + '" class="free">Use “' + esc(v) + '” (not in the list)</button>';
    }, 250);
  }
};

CAP.onSheet = async function (e) {
  const b = e.target.closest('[data-sh]');
  if (!b) return;
  const i = +b.dataset.i, o = CAP.P.ops[i], act = b.dataset.sh;
  if (act === 'close') { if (CAP.P.dirty && CAP.d.can_edit) await CAP.saveOps(); CAP.close(); return; }
  if (act === 'list') { CAP.empPicker(i); return; }
  if (act === 'pick') { const r = JSON.parse(b.dataset.emp); Object.assign(o, { employee_id: r.id, emp_code: r.emp_code, emp_name: r.name }); CAP.P.dirty = true; CAP.sheetRender(); return; }
  if (act === 'free') { const v = $('.emp-q[data-i="' + i + '"]').value.trim(); Object.assign(o, { employee_id: null, emp_code: /^\d+$/.test(v) ? v : '', emp_name: /^\d+$/.test(v) ? '' : v }); CAP.P.dirty = true; CAP.sheetRender(); return; }
  if (act === 'unemp') { Object.assign(o, { employee_id: null, emp_code: '', emp_name: '' }); CAP.P.dirty = true; CAP.sheetRender(); return; }
  if (act === 'start') {
    if (CAP.T) clearInterval(CAP.T.iv);
    CAP.T = { i, last: performance.now() };
    CAP.T.iv = setInterval(CAP.tick, 100);
    CAP.sheetRender(); return;
  }
  if (act === 'lap' && CAP.T) {
    const now = performance.now();
    o.cycles.push(Math.round((now - CAP.T.last) / 100) / 10);
    CAP.T.last = now; CAP.P.dirty = true;
    if (navigator.vibrate) navigator.vibrate(25);
    if (o.cycles.length - o.skip.length >= CAP.d.study.cycles_n) { clearInterval(CAP.T.iv); CAP.T = null; CAP.sheetRender(); await CAP.saveOps(); return; }
    CAP.sheetRender(); return;
  }
  if (act === 'stop' && CAP.T) { clearInterval(CAP.T.iv); CAP.T = null; CAP.sheetRender(); if (CAP.P.dirty) await CAP.saveOps(); return; }
  if (act === 'skip') { const k = +b.dataset.k; o.skip = o.skip.includes(k) ? o.skip.filter((x) => x !== k) : o.skip.concat(k); CAP.P.dirty = true; CAP.sheetRender(); return; }
  if (act === 'addc') {
    const inp = $('[data-add="' + i + '"]'), v = parseFloat(inp.value);
    if (v > 0) { o.cycles.push(v); CAP.P.dirty = true; CAP.sheetRender(); }
    return;
  }
  if (act === 'addop') { CAP.P.ops.push(CAP.blankOp()); CAP.sheetRender(); $('#sheet .sh-body').scrollTop = 1e6; return; }
  if (act === 'del') {
    if (o.id) { const j = await CAP.postJ('/m/api/cap/' + CAP.id + '/item/' + o.id + '/delete'); if (j.ok) CAP.d = j; }
    CAP.P.ops.splice(i, 1);
    if (!CAP.P.ops.length) CAP.P.ops.push(CAP.blankOp());
    CAP.sheetRender(); return;
  }
  if (act === 'save') { await CAP.saveOps(); }
};

CAP.saveOps = async function () {
  const st = $('#sh-st');
  if (st) { st.className = 'ml-st'; st.textContent = 'Saving…'; }
  let j = null;
  for (const o of CAP.P.ops) {
    if (!o.id && !o.cycles.length && !o.emp_code && !o.emp_name) continue;          // empty operator card
    j = await CAP.postJ('/m/api/cap/' + CAP.id + '/item', { id: o.id, pkey: CAP.P.pkey, employee_id: o.employee_id, emp_code: o.emp_code, emp_name: o.emp_name,
      machine_no: o.machine_no, cycles: o.cycles, skip: o.skip });
    if (!j.ok) { if (st) { st.className = 'ml-st bad'; st.textContent = '✕ ' + j.message; } return; }
    o.id = o.id || j.item_id;
  }
  if (j) CAP.d = j;
  CAP.P.dirty = false;
  const p = CAP.proc(CAP.P.pkey);
  CAP.P.msg = p && p.capacity ? '✓ Saved · process capacity ' + r1(p.capacity) + '/hr' + (p.bottleneck ? ' · bottleneck' : '') : '✓ Saved';
  if (st) { st.className = 'ml-st ok'; st.textContent = CAP.P.msg; }
};

CAP.addProc = function () {
  const sh = $('#sheet');
  sh.innerHTML = '<div class="sh-top"><button class="sh-x" data-x aria-label="Close">‹</button><div><b>Add a process</b><small>for a style without an Operation Bulletin</small></div></div>' +
    '<div class="sh-body"><section class="mb-card cn-f"><label>Process no<input id="ap-no" placeholder="e.g. 12"></label>' +
    '<label>Operation *<input id="ap-op" placeholder="e.g. Side seam join"></label><label>Machine<input id="ap-mc" placeholder="SNLS / OL / FL / HP"></label>' +
    '<label>SMV<input id="ap-smv" inputmode="decimal" placeholder="0.00"></label><button class="mb-btn big" id="ap-go">Add and time it</button><p class="ml-st bad" id="ap-err"></p></section></div>';
  sh.hidden = false; document.body.classList.add('noscroll');
  sh.querySelector('[data-x]').onclick = () => { sh.hidden = true; document.body.classList.remove('noscroll'); };
  $('#ap-go').onclick = async () => {
    const j = await CAP.postJ('/m/api/cap/' + CAP.id + '/item', { pkey: 'new', proc_no: $('#ap-no').value, operation: $('#ap-op').value, machine: $('#ap-mc').value, smv: $('#ap-smv').value, cycles: [] });
    if (!j.ok) { $('#ap-err').textContent = j.message; return; }
    CAP.d = j; sh.innerHTML = ''; delete sh.dataset.bound;
    const nsh = sh.cloneNode(false); sh.replaceWith(nsh);
    CAP.openProc(j.pkey);
  };
};


/* operator list: the study line's operators first, or the whole factory; searchable */
CAP.empPicker = function (i) {
  const line = CAP.d.study.line;
  let el = document.getElementById('mb-pick');
  if (!el) { el = document.createElement('div'); el.id = 'mb-pick'; el.className = 'sheet pick'; document.body.appendChild(el); }
  const st = { scope: 'line', t: '', rows: [] };
  const load = async () => {
    const j = await MB.get('/m/api/emp?list=1&' + (st.scope === 'line' ? 'line=' + encodeURIComponent(line) : 'all=1') + '&q=' + encodeURIComponent(st.t));
    st.rows = j.rows || []; list();
  };
  const list = () => {
    const box = el.querySelector('#pk-list');
    if (box) box.innerHTML = st.rows.length ? st.rows.map((r) => '<button class="pk-s" data-emp=\'' + esc(JSON.stringify(r)) + '\'><b>' + esc(r.emp_code) + ' · ' + esc(r.name) + '</b><small>' +
      esc([r.designation, r.line].filter(Boolean).join(' · ')) + '</small></button>').join('') : '<p class="mut">' + (st.scope === 'line' ? 'Nobody on line ' + esc(line) + ' in the Manpower list — try All factory.' : 'Nobody matches.') + '</p>';
  };
  el.innerHTML = '<div class="sh-top"><button class="sh-x" data-pk="close" aria-label="Close">‹</button><div><small>Operator ' + (i + 1) + ' · ' + esc(CAP.proc(CAP.P.pkey).operation) + '</small><b>Choose the operator</b></div></div>' +
    '<div class="sh-body"><div class="pk-f"><button data-scope="line" class="on">Line ' + esc(line) + '</button><button data-scope="all">All factory</button></div>' +
    '<input class="pk-q" id="pk-q" type="search" placeholder="Search ID or name…" autocomplete="off"><div id="pk-list"><p class="mut">Loading…</p></div></div>';
  el.querySelector('#pk-q').addEventListener('input', (e) => { st.t = e.target.value.trim(); clearTimeout(CAP.pt); CAP.pt = setTimeout(load, 250); });
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pk === 'close') { el.hidden = true; return; }
    if (b.dataset.scope) { st.scope = b.dataset.scope; el.querySelectorAll('[data-scope]').forEach((x) => x.classList.toggle('on', x === b)); load(); return; }
    if (b.dataset.emp) {
      const r = JSON.parse(b.dataset.emp), o = CAP.P.ops[i];
      Object.assign(o, { employee_id: r.id, emp_code: r.emp_code, emp_name: r.name }); CAP.P.dirty = true;
      el.hidden = true; CAP.sheetRender();
    }
  };
  el.hidden = false;
  load();
};

/* =================== SKILL MATRIX =================== */
const SK = {};
SK.gr = (g) => '<i class="gr g' + (g || '-') + '">' + (g || '–') + '</i>';
SK.init = async function () {
  const j = await MB.get('/m/api/skills');
  $('#sk-item').insertAdjacentHTML('beforeend', j.items.map((x) => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join(''));
  $('#sk-procs').innerHTML = j.processes.map((p) => '<option value="' + esc(p) + '"></option>').join('');
  $$('.sk-seg button').forEach((b) => b.addEventListener('click', () => {
    $$('.sk-seg button').forEach((x) => x.classList.toggle('on', x === b));
    $('#sk-proc').hidden = b.dataset.m !== 'proc'; $('#sk-op').hidden = b.dataset.m !== 'op';
    $('#sk-out').innerHTML = ''; if (b.dataset.m === 'proc') SK.proc();
  }));
  $('#sk-item').addEventListener('change', SK.proc);
  $('#sk-q').addEventListener('input', () => { clearTimeout(SK.t); SK.t = setTimeout(SK.proc, 300); });
  $('#sk-emp').addEventListener('input', () => {
    clearTimeout(SK.t);
    SK.t = setTimeout(async () => {
      const v = $('#sk-emp').value.trim();
      if (!v) { $('#sk-res').innerHTML = ''; return; }
      const r = await MB.get('/m/api/emp?q=' + encodeURIComponent(v));
      $('#sk-res').innerHTML = (r.rows || []).map((x) => '<button data-emp="' + esc(x.emp_code) + '" data-lbl="' + esc(x.emp_code + ' · ' + x.name) + '"><b>' + esc(x.emp_code) + '</b> ' + esc(x.name) + '<small>' + esc([x.designation, x.line].filter(Boolean).join(' · ')) + '</small></button>').join('');
    }, 250);
  });
  $('#sk-res').addEventListener('click', (e) => { const b = e.target.closest('[data-emp]'); if (b) { $('#sk-res').innerHTML = ''; $('#sk-emp').value = b.dataset.lbl; SK.op(b.dataset.emp); } });
  SK.proc();
};
SK.proc = async function () {
  const j = await MB.get('/m/api/skills?mode=proc&item=' + $('#sk-item').value + '&q=' + encodeURIComponent($('#sk-q').value));
  const it = $('#sk-item').selectedOptions[0].textContent, q = $('#sk-q').value.trim();
  $('#sk-out').innerHTML = '<div class="pl-sum"><span class="pill">' + esc(it) + (q ? ' · “' + esc(q) + '”' : '') + '</span><span class="pill">' + j.rows.length + ' operator(s) · ' + j.measured + ' measurement(s)</span></div>' +
    (j.rows.length ? j.rows.map((x, i) => '<section class="mb-card sk-r"><span class="sk-n">' + (i + 1) + '</span><div class="sk-m"><b>' + esc(x.emp_code || '') + ' · ' + esc(x.name || '') + '</b>' +
      '<small>' + esc([x.designation, x.line].filter(Boolean).join(' · ')) + '</small><small class="sk-ops">' + esc(x.ops.slice(0, 3).join(' · ')) + (x.ops.length > 3 ? ' +' + (x.ops.length - 3) : '') + '</small></div>' +
      '<div class="sk-v">' + SK.gr(x.grade) + '<b>' + x.avg_eff + '%</b><small>' + r1(x.best_cap) + ' pcs/hr best · ' + x.times + '×</small></div></section>').join('')
      : '<div class="mb-card mb-msg">No capacity study matches yet.<br>Do capacity studies on the lines — the matrix fills by itself.</div>');
};
SK.op = async function (code) {
  const j = await MB.get('/m/api/skills?mode=op&emp=' + encodeURIComponent(code));
  if (!j.found) { $('#sk-out').innerHTML = '<div class="mb-card mb-msg">This operator has no capacity study yet.</div>'; return; }
  const o = j.op;
  let h = '<section class="mb-card sk-p"><div><b>' + esc(o.emp_code) + ' · ' + esc(o.name) + '</b><small>' + esc([o.designation, o.line].filter(Boolean).join(' · ')) + '</small></div>' +
    '<div class="sk-v">' + SK.gr(o.grade) + '<b>' + (o.avg_eff == null ? '–' : o.avg_eff + '%') + '</b><small>' + o.processes + ' process(es) · ' + o.studies + ' study(ies)</small></div></section>';
  h += '<h3 class="mh-floor">Processes — best first</h3>' + j.skills.map((x) => '<section class="mb-card sk-r"><div class="sk-m"><b>' + esc(x.operation) + '</b><small>' + esc(x.machine || '') +
    (x.items.length ? ' · ' + esc(x.items.join(', ')) : '') + '</small></div><div class="sk-v">' + SK.gr(x.grade) + '<b>' + x.avg_eff + '%</b><small>' + r1(x.best_cap) + ' pcs/hr · ' + x.times + '×</small></div></section>').join('');
  h += '<h3 class="mh-floor">Every measurement</h3><section class="mb-card hr sk-hist"><table><thead><tr><th>Date</th><th>Process</th><th>Style</th><th>Avg s</th><th>Pcs/hr</th><th>Eff</th></tr></thead><tbody>' +
    j.history.map((r) => '<tr><td>' + dd(r.date).slice(0, 6) + '</td><td style="white-space:normal">' + esc(r.operation) + '<br><small class="mut">' + esc(r.line) + ' · ' + esc(r.machine || '') + '</small></td><td style="white-space:normal">' +
      esc(r.style_no || '') + '<br><small class="mut">' + esc(r.item || '') + '</small></td><td>' + r1(r.avg_sec) + '</td><td><b>' + r1(r.capacity_hr) + '</b></td><td>' + r1(r.eff_pct) + '%</td></tr>').join('') + '</tbody></table></section>';
  $('#sk-out').innerHTML = h;
};
