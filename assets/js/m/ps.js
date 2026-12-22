/* ST G-ERP - production study on the phone: one operator, one process, 30 / 60 min.
   The run lives in this phone (localStorage, timestamps) until it is saved, so a locked screen or a reload loses nothing.
   Formulas: erp/prodstudy.py (the server works them out again when saving). */
'use strict';
const PSTUDY = {};
const P = PSTUDY;
P.postJ = async function (url, body) {
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (r.status === 401 || r.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname); throw new Error('auth'); }
  return r.json();
};
const mmss = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); };
const r0 = (n) => (n == null || !isFinite(n) ? '–' : Math.round(n));

/* =================== NEW =================== */
P.newPage = function () {
  const sel = $('#cn-line'), st = $('#cn-style'), pr = $('#pn-proc');
  let opt = null, procs = [], emp = null;
  const load = async () => {
    $('#cn-pick').disabled = true;
    if (!sel.value) return;
    opt = await MB.get('/m/api/cap/options?line=' + sel.value + '&date=' + $('#cn-date').value);
    if (!opt.ok) { $('#cn-err').textContent = opt.message; return; }
    $('#cn-pick').disabled = false;
    if (opt.styles.length && !st.value) setStyle({ id: opt.styles[0].order_id, buyer: opt.styles[0].buyer, style_no: opt.styles[0].style_no });
  };
  const setStyle = async (o) => {
    st.innerHTML = '<option value="' + o.id + '" selected></option>';
    $('#cn-pick span').textContent = o.buyer + ' · ' + o.style_no;
    const j = await MB.get('/m/api/ps/procs?order=' + o.id);
    procs = (j && j.procs) || [];
    pr.innerHTML = '<option value="">— choose the process —</option>' +
      procs.map((p, i) => '<option value="' + i + '">' + esc((p.proc_no ? p.proc_no + ' · ' : '') + p.operation + (p.smv ? ' (' + (+p.smv).toFixed(2) + ')' : '')) + '</option>').join('') +
      '<option value="x">+ Type a process by hand</option>';
    pr.disabled = false;
    $('#pn-obh').textContent = j && j.ob ? 'Processes from the Operation Bulletin ' + j.ob + '.' : 'No Operation Bulletin for this style — type the process.';
    if (!procs.length) { pr.value = 'x'; procPick(); }
  };
  const procPick = () => {
    const v = pr.value;
    $('#pn-man').hidden = v !== 'x';
    if (v !== '' && v !== 'x') {
      const p = procs[+v];
      $('#pn-no').value = p.proc_no || ''; $('#pn-smv').value = p.smv ? (+p.smv).toFixed(2) : ''; $('#pn-mc').value = p.machine || '';
    }
    prevBest();
  };
  const opName = () => (pr.value === 'x' ? $('#pn-op').value.trim() : pr.value !== '' ? procs[+pr.value].operation : '');
  const prevBest = async () => {
    if (!emp || !opName() || $('#pn-prev').value) return;
    const j = await MB.get('/m/api/ps/prev?emp=' + encodeURIComponent(emp.emp_code) + '&op=' + encodeURIComponent(opName()));
    if (j && j.best && !$('#pn-prev').value) $('#pn-prev').value = Math.round(j.best);
  };
  $('#cn-pick').addEventListener('click', () => {
    if (!opt) return;
    const seen = new Set(), list = [];
    opt.styles.forEach((x) => { seen.add(x.order_id); list.push({ id: x.order_id, buyer: x.buyer, style_no: x.style_no, item: 'on this line' }); });
    opt.orders.forEach((x) => { if (!seen.has(x.id)) list.push({ id: x.id, buyer: x.buyer, style_no: x.style_no }); });
    MB.pickStyle({ orders: list, title: 'Production study · style', top: opt.styles.map((x) => x.order_id), onPick: setStyle });
  });
  sel.addEventListener('change', () => { st.innerHTML = ''; load(); });
  pr.addEventListener('change', procPick);
  $('#pn-op').addEventListener('change', prevBest);
  let tm = null;
  $('#pn-emp').addEventListener('input', () => {
    emp = null; clearTimeout(tm);
    const t = $('#pn-emp').value.trim();
    if (!t) { $('#pn-emps').innerHTML = ''; return; }
    tm = setTimeout(async () => {
      const j = await MB.get('/m/api/emp?q=' + encodeURIComponent(t));
      $('#pn-emps').innerHTML = (j.rows || []).map((e, i) => '<button type="button" data-i="' + i + '"><b>' + esc(e.emp_code) + '</b> ' + esc(e.name) +
        '<small>' + esc([e.designation, e.line].filter(Boolean).join(' · ')) + '</small></button>').join('') ||
        '<p class="mut">Not in the manpower list — the typed text is kept as the operator.</p>';
      $('#pn-emps').onclick = (ev) => {
        const b = ev.target.closest('[data-i]'); if (!b) return;
        emp = j.rows[+b.dataset.i]; $('#pn-emp').value = emp.emp_code + ' · ' + emp.name; $('#pn-emps').innerHTML = ''; prevBest();
      };
    }, 250);
  });
  $$('.ps-min button').forEach((b) => b.addEventListener('click', () => {
    $('#pn-min').value = b.dataset.min; $$('.ps-min button').forEach((x) => x.classList.toggle('on', x === b));
  }));
  if (sel.value) load();
  $('#cn-go').addEventListener('click', async () => {
    $('#cn-err').textContent = '';
    if (!sel.value || !st.value) { $('#cn-err').textContent = 'Choose the line and the style.'; return; }
    if (!opName()) { $('#cn-err').textContent = 'Choose or type the process.'; return; }
    const typed = $('#pn-emp').value.trim();
    if (!emp && !typed) { $('#cn-err').textContent = 'Type the operator ID or name.'; return; }
    const j = await P.postJ('/m/api/ps/new', { line_id: +sel.value, order_id: +st.value, date: $('#cn-date').value,
      proc_no: $('#pn-no').value, operation: opName(), machine: $('#pn-mc').value, machine_no: $('#pn-mno').value, smv: $('#pn-smv').value,
      employee_id: emp ? emp.id : null, emp_code: emp ? emp.emp_code : (/^\d+$/.test(typed) ? typed : ''), emp_name: emp ? emp.name : (/^\d+$/.test(typed) ? '' : typed),
      planned_min: $('#pn-min').value, prev_best_hr: $('#pn-prev').value, note: $('#cn-note').value });
    if (!j.ok) { $('#cn-err').textContent = j.message; return; }
    location.href = '/m/pstudy/' + j.id;
  });
};

/* =================== RUN =================== */
P.key = () => 'ps_run_' + P.id;
P.store = () => { try { localStorage.setItem(P.key(), JSON.stringify(P.r)); } catch (e) { /* private mode */ } };
P.now = () => (Date.now() - P.r.start) / 1000;
P.end = () => P.r.start + P.min * 60000;

P.clock = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0'); };
P.laps = function (taps, npt) {          // every pcs: when it was done and its cycle time (lost time inside the gap is shown, not counted)
  let last = 0;
  return taps.map((x, i) => {
    const lost = npt.reduce((a, p) => a + Math.max(0, Math.min(x, p.e) - Math.max(last, p.s)), 0);
    const o = { n: i + 1, at: x, cyc: x - last, lost };
    last = x; return o;
  });
};
P.lapHtml = function (taps, npt, edit, newest) {
  const L = P.laps(taps, npt);
  const ok = L.filter((l) => !l.lost).map((l) => l.cyc), avg = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 0;
  const rows = (newest ? L.slice().reverse() : L).map((l) => '<div class="ps-lap' + (l.lost ? ' lost' : avg && l.cyc > avg * 1.3 ? ' slow' : avg && l.cyc < avg * 0.7 ? ' fast' : '') + '">' +
    '<b>#' + l.n + '</b><span>' + mmss(l.at) + '</span><em>' + l.cyc.toFixed(1) + 's</em>' +
    '<small>' + (l.lost ? 'incl. ' + mmss(l.lost) + ' lost' : '') + '</small>' + (edit ? '<button data-lap="' + (l.n - 1) + '" aria-label="Remove">✕</button>' : '') + '</div>').join('');
  return (L.length ? '<div class="ps-lap hd"><b>Pcs</b><span>At</span><em>Cycle</em><small>' + (avg ? 'avg ' + avg.toFixed(1) + 's' : '') + '</small>' + (edit ? '<i></i>' : '') + '</div>' : '') +
    (rows || '<p class="mut" style="margin:4px">No pcs yet.</p>');
};
P.lapList = function (taps, npt, edit) {
  const el = document.getElementById('ps-laps');
  if (!el) return;
  const k = taps.length + '|' + npt.length;
  if (el.dataset.k === k) return;          // redraw only when a pcs / reason changed
  el.dataset.k = k; el.innerHTML = P.lapHtml(taps, npt, edit, true);
};
P.calc = function (total, taps, npt, cur) {
  const ps = npt.map((p) => ({ ...p })).concat(cur ? [{ r: cur.r, s: cur.s, e: total }] : []);
  const lost = ps.reduce((a, p) => a + Math.max(0, Math.min(total, p.e) - p.s), 0);
  const prod = Math.max(0, total - lost), pcs = taps.length;
  const cyc = []; let last = 0;
  taps.forEach((x) => { if (!ps.some((p) => p.s < x && p.e > last)) cyc.push(x - last); last = x; });
  const by = {};
  ps.forEach((p) => { by[p.r] = (by[p.r] || 0) + Math.max(0, Math.min(total, p.e) - p.s); });
  return { total, lost, prod, pcs, hr: total ? pcs * 3600 / total : null, poss: prod && pcs ? pcs * 3600 / prod : null,
    cyc: cyc.length ? cyc.reduce((a, b) => a + b, 0) / cyc.length : null, by,
    eff: total && P.smv ? pcs * P.smv * 60 / total * 100 : null };
};

P.run = function () {
  const box = $('#ps');
  P.id = +box.dataset.id; P.min = +box.dataset.min || 60; P.smv = +box.dataset.smv || 0; P.edit = box.dataset.edit === '1';
  P.reasons = JSON.parse(box.dataset.reasons || '[]');
  P.prev = box.dataset.prev;
  try { P.r = JSON.parse(localStorage.getItem(P.key()) || 'null'); } catch (e) { P.r = null; }
  if (!P.r && box.dataset.status === 'done') { P.saved(); return; }
  P.draw();
  box.addEventListener('click', P.onClick);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) P.tick(); });
  setInterval(P.tick, 250);
};

P.wake = async function () { try { if (navigator.wakeLock) P.lock = await navigator.wakeLock.request('screen'); } catch (e) { /* not on http */ } };
P.beep = function (f, ms) {
  try { const c = P.ac || (P.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = f || 880; o.connect(g); g.connect(c.destination); g.gain.value = 0.15; o.start(); o.stop(c.currentTime + (ms || 120) / 1000); } catch (e) { /* no audio */ }
};

P.draw = function () {
  const r = P.r, box = $('#ps');
  if (!r || !r.start) {
    box.innerHTML = '<section class="mb-card ps-ready"><div class="ps-big">' + P.min + ':00</div><p>Stand at the operator. Press <b>START</b> when the operator starts the first piece.<br>' +
      'Tap <b>+1 PCS</b> every time a piece is finished — each tap is a lap (the cycle time of that pcs). When work stops, tap the reason (waiting, alter, bobbin…); tap it again when work starts.</p>' +
      (P.edit ? '<button class="ps-start" data-act="start">▶ START</button>' : '<p class="mut">View only.</p>') +
      '<p class="mut" style="font-size:12.5px">The study runs until you press <b>END</b>. At ' + P.min + ' min the phone beeps.</p></section>';
    return;
  }
  if (r.end) { P.result(); return; }
  box.innerHTML =
    '<section class="ps-clock"><div><small>Start ' + P.clock(r.start) + ' · elapsed</small><b id="ps-el">0:00</b></div><div><small id="ps-lefth">Left of ' + P.min + ' min</small><b id="ps-left">0:00</b></div>' +
    '<div class="ps-bar"><i id="ps-pr"></i></div></section>' +
    '<section class="ps-kpi"><div><small>Pcs</small><b id="ps-pcs">0</b></div><div><small>Pcs / hr</small><b id="ps-hr">–</b></div>' +
    '<div><small>Last cycle</small><b id="ps-lc">–</b></div><div class="bad"><small>Lost time</small><b id="ps-lost">0:00</b></div></section>' +
    '<button class="ps-tap" data-act="tap"><b>+1 PCS</b><small id="ps-tapn">tap when a piece is done</small></button>' +
    '<div class="ps-row"><button class="mb-btn" data-act="undo">↶ Undo last pcs</button><button class="mb-btn bad" data-act="finish">■ END study</button></div>' +
    '<h4 class="ps-h">Laps — cycle time of each pcs <small>newest first · ✕ removes a wrong tap</small></h4><div class="ps-laps" id="ps-laps"></div>' +
    '<h4 class="ps-h">Non-productive time <small>tap to start · tap again to stop</small></h4>' +
    '<div class="ps-npt">' + P.reasons.map((x) => '<button data-r="' + esc(x) + '"><span>' + esc(x) + '</span><em></em></button>').join('') + '</div>';
  P.tick();
};

P.tick = function () {
  const r = P.r;
  if (!r || !r.start || r.end) return;
  const t = P.now(), c = P.calc(t, r.taps, r.npt, r.cur);
  if (t >= P.min * 60 && !r.alerted) {        // planned time reached: tell the IE, keep running until END
    r.alerted = true; P.store(); P.beep(880, 300); setTimeout(() => P.beep(660, 400), 350); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('ps-el', mmss(t));
  const over = t > P.min * 60;
  set('ps-left', (over ? '+' : '') + mmss(Math.abs(P.min * 60 - t))); set('ps-lefth', over ? P.min + ' min done — press END' : 'Left of ' + P.min + ' min');
  const lb = document.getElementById('ps-left'); if (lb) lb.style.color = over ? '#fca5a5' : '';
  P.lapList(r.taps, r.npt.concat(r.cur ? [{ r: r.cur.r, s: r.cur.s, e: t }] : []), true); set('ps-pcs', c.pcs); set('ps-hr', c.pcs ? r0(c.hr) : '–');
  set('ps-lost', mmss(c.lost));
  const lt = r.taps.length ? (r.taps.length > 1 ? r.taps[r.taps.length - 1] - r.taps[r.taps.length - 2] : r.taps[0]) : null;
  set('ps-lc', lt != null ? lt.toFixed(1) + 's' : '–');
  set('ps-tapn', r.taps.length ? 'last piece at ' + mmss(r.taps[r.taps.length - 1]) : 'tap when a piece is done');
  const pr = document.getElementById('ps-pr'); if (pr) pr.style.width = Math.min(100, t / (P.min * 60) * 100) + '%';
  $$('.ps-npt button').forEach((b) => {
    const on = r.cur && r.cur.r === b.dataset.r;
    b.classList.toggle('on', !!on);
    const tot = (c.by[b.dataset.r] || 0);
    b.querySelector('em').textContent = tot ? mmss(tot) : '';
  });
};

P.onClick = async function (e) {
  const r = P.r;
  const a = e.target.closest('[data-act]'), rb = e.target.closest('[data-r]');
  if (a && a.dataset.act === 'start') {
    P.r = { start: Date.now(), taps: [], npt: [], cur: null, end: null }; P.store(); P.wake(); P.beep(660, 150); P.draw(); return;
  }
  if (!r) return;
  if (rb && r.start && !r.end) {
    const t = +P.now().toFixed(1);
    if (r.cur) { r.npt.push({ r: r.cur.r, s: r.cur.s, e: t }); const same = r.cur.r === rb.dataset.r; r.cur = null; if (same) { P.store(); P.tick(); return; } }
    r.cur = { r: rb.dataset.r, s: t }; P.store(); P.tick(); if (navigator.vibrate) navigator.vibrate(40); return;
  }
  const lp = e.target.closest('[data-lap]');
  if (lp && r.start && !r.end) {
    const i = +lp.dataset.lap;
    if (confirm('Remove pcs #' + (i + 1) + ' (at ' + mmss(r.taps[i]) + ')? Its time joins the next pcs.')) { r.taps.splice(i, 1); P.store(); P.tick(); }
    return;
  }
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'tap') {
    const t = +P.now().toFixed(1);
    if (r.cur) { r.npt.push({ r: r.cur.r, s: r.cur.s, e: t }); r.cur = null; }     // a finished piece means work is on again
    r.taps.push(t); P.store(); P.tick(); if (navigator.vibrate) navigator.vibrate(25); P.beep(1200, 40);
  } else if (act === 'undo') {
    if (r.taps.length && confirm('Remove the last piece (' + mmss(r.taps[r.taps.length - 1]) + ')?')) { r.taps.pop(); P.store(); P.tick(); }
  } else if (act === 'finish') {
    if (confirm('END the study now? (' + mmss(P.now()) + ' · ' + r.taps.length + ' pcs)')) P.finish(false);
  } else if (act === 'save') {
    P.save();
  } else if (act === 'discard') {
    if (confirm('Throw this run away and start again?')) { localStorage.removeItem(P.key()); P.r = null; P.draw(); }
  } else if (act === 'redo') {
    if (confirm('Study this operator again? The saved result is replaced when you save the new run.')) { P.r = null; $('#ps').dataset.status = 'draft'; P.draw(); }
  } else if (act === 'delete') {
    if (!confirm('Delete this production study?')) return;
    const j = await P.postJ('/m/api/ps/' + P.id + '/delete', {});
    if (j.ok) { localStorage.removeItem(P.key()); location.href = '/m/pstudy'; } else alert(j.message);
  }
};

P.finish = function (auto) {
  const r = P.r;
  const t = +P.now().toFixed(1);
  if (r.cur) { r.npt.push({ r: r.cur.r, s: r.cur.s, e: t }); r.cur = null; }
  r.end = r.start + t * 1000; r.total = t; P.store();
  if (auto) { P.beep(880, 300); setTimeout(() => P.beep(660, 400), 350); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  try { if (P.lock) P.lock.release(); } catch (e) { /* ok */ }
  P.draw();
};

P.card = function (c, prev) {
  const imp = c.hr && prev ? (c.hr - prev) / c.hr * 100 : null;
  const by = Object.entries(c.by).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  return '<section class="ps-kpi ps-res"><div><small>Total time</small><b>' + mmss(c.total) + '</b></div><div class="ok"><small>Productive</small><b>' + mmss(c.prod) +
    '</b></div><div class="bad"><small>Non-productive</small><b>' + mmss(c.lost) + '</b></div><div><small>Pcs</small><b>' + c.pcs + '</b></div></section>' +
    '<section class="ps-kpi ps-res"><div><small>Previous best / hr</small><b class="bad">' + (prev ? r0(prev) : '–') + '</b></div>' +
    '<div><small>After study / hr</small><b class="ok">' + r0(c.hr) + '</b></div><div><small>Improvement</small><b>' + (imp != null ? r0(imp) + '%' : '–') + '</b></div>' +
    '<div><small>No lost time / hr</small><b>' + r0(c.poss) + '</b></div></section>' +
    '<section class="mb-card"><div class="ps-kv"><span>Average cycle</span><b>' + (c.cyc ? c.cyc.toFixed(1) + ' s' : '–') + '</b></div>' +
    (P.smv ? '<div class="ps-kv"><span>Operator efficiency (SMV ' + P.smv.toFixed(2) + ')</span><b>' + (c.eff ? c.eff.toFixed(1) + '%' : '–') + '</b></div>' : '') +
    (by.length ? '<h4 class="ps-h">Non-productive time</h4>' + by.map((x) => '<div class="ps-kv"><span>' + esc(x[0]) + '</span><b>' + mmss(x[1]) + ' · ' + (x[1] / c.total * 100).toFixed(1) + '%</b></div>').join('') : '') +
    '</section>';
};

P.result = function () {
  const r = P.r, c = P.calc(r.total, r.taps, r.npt, null);
  $('#ps').innerHTML = '<div class="mb-card ps-done">Study finished — check and <b>Save</b>.<br><small>Start ' + P.clock(r.start) + ' · End ' + P.clock(r.end) + '</small></div>' + P.card(c, +P.prev || null) +
    '<section class="mb-card"><h4 class="ps-h">Laps — cycle time of each pcs</h4><div class="ps-laps">' + P.lapHtml(r.taps, r.npt, false, false) + '</div></section>' +
    (P.edit ? '<section class="mb-card cn-f"><label>Previous best production / hr<input id="ps-prev" inputmode="decimal" value="' + esc(P.prev || '') + '"></label>' +
      '<label>Note<input id="ps-note" placeholder="what was improved, method change…"></label>' +
      '<button class="mb-btn big" data-act="save">Save study</button><p class="ml-st" id="ps-msg"></p>' +
      '<button class="mb-btn" data-act="discard" style="margin-top:8px">Discard and start again</button></section>' : '');
  const pv = $('#ps-prev');
  if (pv) pv.addEventListener('change', () => { P.prev = pv.value; P.result(); });
};

P.save = async function () {
  const r = P.r;
  $('#ps-msg').textContent = 'Saving…';
  try {
    const j = await P.postJ('/m/api/ps/' + P.id + '/save', { start_ms: r.start, end_ms: r.end, total_sec: r.total, taps: r.taps, npt: r.npt,
      prev_best_hr: $('#ps-prev').value, note: $('#ps-note').value });
    if (!j.ok) { $('#ps-msg').textContent = j.message; return; }
    localStorage.removeItem(P.key());
    location.reload();
  } catch (e) {
    if (e.message !== 'auth') $('#ps-msg').textContent = 'Cannot reach the ERP — the study is kept on this phone; press Save again on the factory WiFi.';
  }
};

P.saved = async function () {
  const j = await MB.get('/m/api/ps/' + P.id);
  if (!j.ok) { $('#ps').innerHTML = '<div class="mb-card mb-msg">' + esc(j.message) + '</div>'; return; }
  const m = j.m, by = {};
  m.npt_by.forEach((x) => { by[x.r] = x.sec; });
  const c = { total: m.total_sec, prod: m.productive_sec, lost: m.npt_sec, pcs: m.pcs, hr: m.after_hr, poss: m.possible_hr, cyc: m.cyc_avg, eff: m.eff_pct, by };
  const se = (j.study.start_at || '').slice(11, 19), ee = (j.study.end_at || '').slice(11, 19);
  $('#ps').innerHTML = '<div class="mb-card ps-done ok">Saved study · ' + esc(j.study.date) + (se ? ' · ' + se + ' – ' + ee : '') + (j.study.note ? '<br>' + esc(j.study.note) : '') + '</div>' +
    P.card(c, j.study.prev_best_hr) +
    '<section class="mb-card"><h4 class="ps-h">Laps — cycle time of each pcs</h4><div class="ps-laps">' + P.lapHtml(m.taps, m.npt, false, false) + '</div></section>' +
    '<a class="mb-btn big" href="/ie/pstudy/' + P.id + '">⎙ Full report with graphs</a>' +
    '<a class="mb-btn" style="margin-top:8px;display:block;text-align:center" href="/ie/pstudy/' + P.id + '/sheet">📄 Production study sheet (print)</a>' +
    (P.edit ? '<div class="ps-row" style="margin-top:10px"><button class="mb-btn" data-act="redo">⟳ Study again</button><button class="mb-btn bad" data-act="delete">Delete</button></div>' : '');
  $('#ps').addEventListener('click', P.onClick);
};
