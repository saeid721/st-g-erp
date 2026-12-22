/* ST G-ERP - mobile hourly production, QC, NPT and notes.
   Line list  : /m/api/home
   One line   : /production/sewing/hourly/data (same rows as the web Hourly Entry) + /m/api/line/<id> (QC / NPT / notes)
   Save       : /m/api/hour/save - one hour: QC log, NPT, note, manpower (production only by size: size.js -> Sewing Output)
   Summary    : /m/api/summary - every line: target, output, achievement, efficiency, DHU, NPT
   No network : the hour is kept on the phone (localStorage) and sent by itself when the network is back. */
'use strict';
const MB = {};
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => { const n = parseInt(String(v == null ? '' : v).replace(/[^\d]/g, ''), 10); return isNaN(n) ? 0 : n; };
const fmt = (n) => (+n || 0).toLocaleString('en-US');
const pct = (n, d) => (n == null || !isFinite(n) ? '–' : (+n).toFixed(d == null ? 1 : d) + '%');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dd = (d) => { const p = d.split('-'); return p[2] + '-' + MON[+p[1] - 1] + '-' + p[0].slice(2); };
const achCls = (a) => (a == null ? '' : a >= 100 ? 'ok' : a >= 85 ? 'warn' : 'bad');

/* ---------- date bar ---------- */
MB.dateBar = function (input, go) {
  const max = input.max;
  input.addEventListener('change', () => input.value && go(input.value > max ? max : input.value));
  $$('.mb-dbtn').forEach((b) => b.addEventListener('click', () => {
    const t = new Date(input.value + 'T12:00:00');
    t.setDate(t.getDate() + (+b.dataset.shift));
    const v = t.toISOString().slice(0, 10);
    if (v <= max) go(v);
  }));
  $$('.mb-dbtn[data-shift="1"]').forEach((b) => { b.disabled = input.value >= max; });
};

MB.get = async function (url) {
  const r = await fetch(url, { credentials: 'same-origin' });
  if (r.status === 401 || r.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('auth'); }
  return r.json();
};

/* ---------- offline queue ---------- */
MB.Q = {
  key: 'shl_q2',
  all() { try { return JSON.parse(localStorage.getItem(this.key) || '{}'); } catch (e) { return {}; } },
  put(k, v) { try { const a = this.all(); a[k] = v; localStorage.setItem(this.key, JSON.stringify(a)); } catch (e) { /* storage blocked */ } },
  drop(k) { try { const a = this.all(); delete a[k]; localStorage.setItem(this.key, JSON.stringify(a)); } catch (e) { /* storage blocked */ } },
  count() { return Object.keys(this.all()).length; },
};
MB.post = async function (body) {
  const res = await fetch('/m/api/hour/save', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (res.status === 401 || res.redirected) throw Object.assign(new Error('signed out'), { auth: true });
  let j;
  try { j = await res.json(); } catch (e) { throw Object.assign(new Error('signed out'), { auth: true }); }
  return j;
};
MB.flush = async function () {
  const all = MB.Q.all();
  let sent = 0;
  for (const k of Object.keys(all).sort()) {
    try {
      const j = await MB.post(all[k]);
      MB.Q.drop(k);                          // sent (or refused by a rule: then the server copy shows)
      if (j.ok) sent++;
    } catch (e) { break; }                   // still offline
  }
  return sent;
};
window.addEventListener('online', () => MB.flush().then((n) => { if (n && MB.onFlushed) MB.onFlushed(n); }));
setInterval(() => { if (MB.Q.count() && navigator.onLine) MB.flush().then((n) => { if (n && MB.onFlushed) MB.onFlushed(n); }); }, 30000);

/* =====================================================================
   LINE LIST
   ===================================================================== */
MB.home = function () {
  const box = $('#mh'), input = $('#mh-date');
  MB.dateBar(input, (v) => { location.href = '/m?date=' + v; });
  const load = async () => {
    let j;
    try { j = await MB.get('/m/api/home?date=' + box.dataset.date); } catch (e) {
      if (!$('.mh-card')) $('#mh-list').innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP. Check the WiFi and try again.' +
        '<p><button class="mb-btn" onclick="location.reload()">Try again</button></p></div>';
      return;
    }
    MB.homeRender(j);
  };
  MB.onFlushed = load;
  load();
  MB.flush().then((n) => n && load());
  setInterval(load, 60000);
  $('#mh-find').addEventListener('input', (e) => {
    const t = e.target.value.trim().toLowerCase();
    $$('.mh-card').forEach((c) => { c.hidden = t && !c.dataset.k.includes(t); });
    $$('.mh-floor').forEach((f) => { f.hidden = !f.nextElementSibling || ![...f.nextElementSibling.children].some((c) => !c.hidden); });
  });
};

MB.homeRender = function (j) {
  const q = MB.Q.count();
  const today = j.date === $('#mh-date').max;
  $('#mh-sum').innerHTML =
    (today ? (j.now ? '<span class="pill now"><i></i>Now hour ' + esc(j.now) + '</span>' : '<span class="pill">Outside working hours</span>') : '<span class="pill">' + dd(j.date) + '</span>') +
    (j.due ? '<span class="pill bad">' + j.due + ' line' + (j.due > 1 ? 's' : '') + ' due</span>' : (j.lines.length ? '<span class="pill ok">All entered</span>' : '')) +
    (q ? '<span class="pill warn">' + q + ' waiting to send</span>' : '');
  if (!j.lines.length) {
    $('#mh-list').innerHTML = '<div class="mb-card mb-msg">' + (j.limited ? 'No line is given to you yet. Ask the administrator (Admin Panel → Users → Lines).' : 'No active line.') + '</div>';
    return;
  }
  $('#mh-find').hidden = j.lines.length < 9;
  const n = j.last_done;
  let h = '', fl = null;
  j.lines.forEach((l) => {
    if (l.floor !== fl) { if (fl !== null) h += '</div>'; fl = l.floor; h += '<h3 class="mh-floor">' + esc(fl) + '</h3><div class="mh-grid">'; }
    const upto = Math.max(n, l.filled.length ? Math.max(...l.filled) : 0);
    const pips = j.slot_labels.slice(0, upto).map((lab, i) =>
      '<i class="' + (l.filled.includes(i + 1) ? 'f' : (l.state === 'idle' ? '' : 'm')) + '" title="' + esc(lab) + '"></i>').join('');
    h += '<a class="mh-card st-' + l.state + '" href="/m/line/' + l.id + '?date=' + j.date + '" data-k="' + esc((l.code + ' ' + l.style).toLowerCase()) + '">' +
      '<div class="mh-l"><b>' + esc(l.code) + '</b>' +
      (l.state === 'due' ? '<span class="tag bad">due</span>' : l.state === 'ok' ? '<span class="tag ok">✓</span>' : '<span class="tag">—</span>') + '</div>' +
      '<div class="mh-s">' + (l.style ? esc(l.style) + (l.more ? ' <small>+' + l.more + '</small>' : '') : '<span class="mut">no style yet</span>') + '</div>' +
      '<div class="mh-o"><b>' + fmt(l.out) + '</b><small>pcs' + (l.target ? ' / ' + fmt(l.target) : '') + '</small></div>' +
      (pips ? '<div class="mh-p">' + pips + '</div>' : '') + '</a>';
  });
  $('#mh-list').innerHTML = h + '</div>';
};

/* =====================================================================
   ONE LINE - pick an hour, type production + QC + NPT + note
   ===================================================================== */
MB.line = function () {
  const box = $('#ml'), input = $('#ml-date');
  MB.L = { lid: +box.dataset.line, floor: box.dataset.floor, fac: box.dataset.factory, date: box.dataset.date,
    edit: box.dataset.edit === '1', cur: 0, hour: null, view: (location.hash === '#hours' ? 'hours' : 'entry') };
  MB.dateBar(input, (v) => { location.href = '/m/line/' + MB.L.lid + '?date=' + v + (MB.L.view === 'hours' ? '#hours' : ''); });
  $('#ml-back').href = '/m?date=' + MB.L.date;
  const net = () => { $('#ml-net').hidden = navigator.onLine; };
  window.addEventListener('online', net); window.addEventListener('offline', net); net();
  MB.onFlushed = () => { MB.status('ok', '✓ Sent — saved in the ERP'); MB.lineLoad(true); };
  $$('.ml-seg button').forEach((b) => b.addEventListener('click', () => MB.setView(b.dataset.view)));
  $('#ml-save').addEventListener('click', () => MB.saveHour());
  box.addEventListener('input', MB.onInput);
  box.addEventListener('click', MB.onClick);
  box.addEventListener('focusin', (e) => { if (e.target.matches('input.sel')) setTimeout(() => e.target.select(), 0); });
  window.addEventListener('beforeunload', (e) => { if (MB.dirty) { MB.queueCurrent(); } });
  MB.lineLoad();
};

MB.setView = function (v) {
  MB.L.view = v;
  history.replaceState(null, '', location.pathname + location.search + (v === 'hours' ? '#hours' : ''));
  $$('.ml-seg button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  MB.render();
};

MB.lineLoad = async function (keep) {
  const L = MB.L;
  let j, g;
  try {
    [j, g] = await Promise.all([
      MB.get('/production/sewing/hourly/data?date=' + L.date + '&floor=' + L.floor + (L.fac ? '&factory=' + L.fac : '')),
      MB.get('/m/api/line/' + L.lid + '?date=' + L.date),
    ]);
  } catch (e) {
    if (e.message !== 'auth') $('#ml').innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP. Check the WiFi.<p><button class="mb-btn" onclick="location.reload()">Try again</button></p></div>';
    return;
  }
  L.d = j; L.g = g;
  const prevKey = keep && L.rows && L.rows[L.cur] ? L.rows[L.cur].order_id : null;
  L.rows = j.rows.filter((r) => r.line_id === L.lid).map((r, i) => ({ ...r, key: 'r' + i, logs: (g.logs[String(r.order_id)] || {}) }));
  // hours kept on the phone (no network) win over the server copy until they are sent
  const qd = MB.Q.all();
  Object.keys(qd).forEach((k) => {
    const p = qd[k];
    if (p.date !== L.date || p.row.line_id !== L.lid) return;
    const r = L.rows.find((x) => x.order_id === p.row.order_id);
    if (!r) return;
    Object.assign(r, { operator: p.row.operator, helper: p.row.helper, target_per_hr: p.row.target_per_hr, hours: p.row.hours, ot: p.row.ot });
    r.logs[String(p.hour_no)] = p.log; r.queued = (r.queued || 0) + 1;
  });
  if (prevKey) L.cur = Math.max(0, L.rows.findIndex((r) => r.order_id === prevKey));
  L.cur = Math.min(L.cur, Math.max(0, L.rows.length - 1));
  if (!keep || L.hour == null) L.hour = MB.pickHour();
  $$('.ml-seg button').forEach((b) => b.classList.toggle('on', b.dataset.view === L.view));
  MB.render();
  const r = L.rows[L.cur];
  if (r && r.queued) MB.status('warn', r.queued + ' hour(s) kept on the phone — will send when the network is back');
  else if (MB.Q.count()) MB.flush().then((n) => n && MB.onFlushed());
};

/* the hour to open: today the first finished hour that has no output, else the running hour; another day: the first empty hour */
MB.pickHour = function () {
  const L = MB.L, r = L.rows[L.cur], S = L.d.slots;
  if (!r) return 0;
  const today = MB.isToday();
  const open = S.map((s, i) => i).filter((i) => !today || S[i].state !== 'future');
  // an OT hour counts only when it has OT manpower
  const empty = open.find((i) => !(+r.hours[i]) && (!today || S[i].state === 'done') && (!MB.otKey(i) || MB.hourMp(r, i)));
  if (empty != null) return empty;
  const now = S.findIndex((s) => s.state === 'now');
  if (today && now >= 0) return now;
  const last = open.filter((i) => +r.hours[i]).pop();
  return last != null ? last : 0;
};

MB.isToday = () => MB.L.date === $('#ml-date').max;
MB.otKey = (i) => (MB.L.d.slots[i] || {}).ot_key || null;
MB.regMp = (r) => (+r.ot['08-05'] || 0) || ((+r.operator || 0) + (+r.helper || 0));
MB.hourMp = (r, i) => { const k = MB.otKey(i); return k ? (+r.ot[k] || 0) : MB.regMp(r); };
MB.hourTarget = (r, i) => {
  const reg = MB.regMp(r), mp = MB.hourMp(r, i), t = +r.target_per_hr || 0;
  if (!t) return 0;
  if (!reg) return MB.otKey(i) ? 0 : Math.round(t);
  return Math.round(t * mp / reg);
};
MB.log = (r, i) => r.logs[String(i + 1)] || null;
MB.defTotal = (lg) => (lg ? Object.values(lg.defects || {}).reduce((a, b) => a + (+b || 0), 0) : 0);

MB.render = function () {
  const L = MB.L, box = $('#ml');
  let h = '';
  if (L.rows.length > 1) {
    h += '<div class="ml-tabs">' + L.rows.map((r, i) => '<button class="' + (i === L.cur ? 'on' : '') + '" data-tab="' + i + '">' + esc(r.style) + '<small>' + esc(r.buyer) + '</small></button>').join('') + '</div>';
  }
  const r = L.rows[L.cur];
  if (!r) {
    h += '<div class="mb-card mb-msg"><b>No style on this line for ' + dd(L.date) + '.</b><br>' + (L.edit ? 'Choose the running style to start.' : '') + '</div>' + MB.addBox();
    box.innerHTML = h;
    $('#ml-bar').hidden = true;
    return;
  }
  h += MB.styleCard(r);
  if (L.view === 'hours') {
    h += MB.hoursReport(r);
    box.innerHTML = h;
    $('#ml-bar').hidden = true;
    return;
  }
  h += MB.hourPicker(r) + '<div id="ml-form">' + MB.hourForm(r, L.hour) + '</div>';
  if (L.edit) h += '<p class="ml-addp"><button class="mb-btn ghost sm" data-act="add">+ Another style on this line</button></p>';
  box.innerHTML = h;
  $('#ml-bar').hidden = !L.edit;
  MB.refresh();
  if (typeof MS !== 'undefined' && MS.lineBox) MS.lineBox();
  const chip = $('.hp-chip.on');
  if (chip) chip.scrollIntoView({ inline: 'center', block: 'nearest' });
  MB.dirty = false;
  if (!r.queued) MB.status(MB.log(r, L.hour) || +r.hours[L.hour] ? 'ok' : '', MB.log(r, L.hour) || +r.hours[L.hour] ? 'Saved — change and save again if needed' : (L.edit ? 'Type this hour and press Save' : 'View only'));
  $('#ml-save').textContent = 'Save QC ' + L.d.slots[L.hour].label;
};

MB.styleCard = function (r) {
  const L = MB.L, ed = L.edit ? '' : ' readonly';
  const src = r.id ? '' : r.from_target ? '<span class="tag">from Daily Target</span>' : r.from ? '<span class="tag">style of ' + esc(dd(r.from)) + '</span>' : '<span class="tag">new</span>';
  const need = L.edit && (!(+r.target_per_hr) || !MB.regMp(r));
  return '<section class="mb-card ml-sty">' +
    '<div class="ml-sh"><div><span class="by">' + esc(r.buyer) + '</span><b>' + esc(r.style) + '</b></div>' + src + '</div>' +
    '<div class="ml-chips"><span><small>SMV</small>' + (+r.smv || 0).toFixed(2) + '</span><span><small>MP</small><b id="ml-mpv">' + MB.regMp(r) + '</b></span>' +
    '<span><small>Target/hr</small><b id="ml-thv">' + (+r.target_per_hr ? +(+r.target_per_hr).toFixed(1) : '–') + '</b></span>' +
    (r.day_target ? '<span><small>Day target</small>' + fmt(r.day_target) + '</span>' : '') + '</div>' +
    '<details class="ml-more"' + (need ? ' open' : '') + '><summary>' + (L.edit ? 'Manpower &amp; target' : 'Manpower') + '</summary><div class="ml-f">' +
    '<label>OP<input class="fn sel" data-f="operator" inputmode="numeric" value="' + (r.operator || '') + '"' + ed + '></label>' +
    '<label>HP<input class="fn sel" data-f="helper" inputmode="numeric" value="' + (r.helper || '') + '"' + ed + '></label>' +
    '<label>MP 8–5<input class="fn sel" data-ot="08-05" inputmode="numeric" value="' + (r.ot['08-05'] || '') + '" placeholder="' + ((+r.operator || 0) + (+r.helper || 0) || 'auto') + '"' + ed + '></label>' +
    '<label>Target/hr<input class="fn sel" data-f="target_per_hr" inputmode="decimal" value="' + (r.target_per_hr ? +(+r.target_per_hr).toFixed(2) : '') + '"' + ed + '></label>' +
    '</div><small class="mut">MP 8–5: leave empty = OP + HP. Saved with the next hour you save.</small></details></section>';
};

MB.hourPicker = function (r) {
  const L = MB.L, S = L.d.slots, today = MB.isToday();
  return '<div class="hp-wrap"><div class="hp" id="hp">' + S.map((s, i) => {
    const o = +r.hours[i] || 0, fut = today && s.state === 'future', lg = MB.log(r, i), t = MB.hourTarget(r, i);
    const cls = ['hp-chip', i === L.hour ? 'on' : '', fut ? 'fut' : '', today && s.state === 'now' ? 'now' : '',
      o ? (t && o < t ? 'lo' : 'got') : (!fut && (!today || s.state === 'done') && (t || !MB.otKey(i)) ? 'miss' : ''), MB.otKey(i) ? 'ot' : ''].join(' ');
    return (s.after_lunch ? '<span class="hp-sep"></span>' : '') +
      '<button class="' + cls + '" data-hour="' + i + '"' + (fut ? ' disabled' : '') + '><small>' + esc(s.label) + (MB.otKey(i) ? ' OT' : '') + '</small>' +
      '<b>' + (o ? fmt(o) : fut ? '' : '–') + '</b>' + (lg && (lg.checked || lg.npt_min || lg.note) ? '<i class="dot" title="QC / NPT / note"></i>' : '') + '</button>';
  }).join('') + '</div></div>';
};

MB.hourForm = function (r, i) {
  const L = MB.L, s = L.d.slots[i], ro = L.edit ? '' : ' readonly';
  const lg = MB.log(r, i) || {}, df = lg.defects || {}, ok = MB.otKey(i);
  const o = +r.hours[i] || 0;
  const reasons = L.g.npt.map((x) => '<option value="' + x.id + '"' + (+lg.npt_reason_id === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('');
  return '<section class="mb-card hf">' +
    '<div class="hf-h"><div><small>' + (MB.isToday() && s.state === 'now' ? 'Running hour' : 'Hour') + '</small><b>' + esc(s.label) + (ok ? ' <em>OT</em>' : '') + '</b></div>' +
    '<div class="hf-t"><small>Hour target</small><b id="hf-tg">' + (MB.hourTarget(r, i) || '–') + '</b></div></div>' +
    // ---------------- production
    '<div class="hf-sec"><h4><span class="ic p">▲</span>Production</h4>' +
    '<div class="hf-prod">' +
    // 19-Dec-2026: the hour's output is written only by size (the box below, Sewing Output); this figure shows it
    '<input class="big sel hf-out-ro" id="hf-out" type="text" value="' + (o || '') + '" placeholder="0" readonly>' + '</div>' +
    '<div class="hf-var" id="hf-var"></div>' + (L.edit ? '<div id="hf-size" class="hf-size"><div class="mut">Loading sizes…</div></div>' : '') +
    (ok ? '<label class="hf-mp">Manpower in this OT hour<input class="fn sel" data-ot="' + ok + '" inputmode="numeric" value="' + (r.ot[ok] || '') + '" placeholder="MP"' + ro + '></label>' : '') +
    '</div>' +
    // ---------------- quality
    '<div class="hf-sec"><h4><span class="ic q">✓</span>Quality (end-line QC)' + (L.edit ? '<button class="lnk" data-act="allpass">All passed</button>' : '') + '</h4>' +
    '<div class="hf-q">' +
    '<label>Checked<input class="sel" data-q="checked" inputmode="numeric" value="' + (lg.checked || '') + '" placeholder="' + (o || 0) + '"' + ro + '></label>' +
    '<label>Alter<input class="sel" data-q="alter" inputmode="numeric" value="' + (lg.alter || '') + '" placeholder="0"' + ro + '></label>' +
    '<label>Reject<input class="sel" data-q="reject" inputmode="numeric" value="' + (lg.reject || '') + '" placeholder="0"' + ro + '></label>' +
    '<div class="pass"><small>Pass</small><b id="hf-pass">–</b></div></div>' +
    '<div class="hf-dl"><span>Defects found <small>(tap to add)</small></span><span id="hf-dhu"></span></div>' +
    '<div class="dg">' + L.g.defects.map((x, k) => {
      const n = +df[String(x.id)] || 0;
      return '<div class="dt' + (n ? ' has' : '') + (k >= 8 && !n ? ' more' : '') + '" data-def="' + x.id + '"><button class="dt-a"' + (L.edit ? '' : ' disabled') + '><span>' + esc(x.name) + '</span><b>' + (n || '') + '</b></button>' +
        (L.edit ? '<button class="dt-m" aria-label="minus">−</button>' : '') + '</div>';
    }).join('') + (L.g.defects.length > 8 ? '<button class="dg-more" data-act="more">More defects ▾</button>' : '') + '</div></div>' +
    // ---------------- NPT + note
    '<div class="hf-sec"><h4><span class="ic n">⏸</span>NPT (lost time)</h4><div class="hf-npt">' +
    '<label>Minutes<input class="sel" data-n="npt_min" inputmode="numeric" value="' + (lg.npt_min || '') + '" placeholder="0"' + ro + '></label>' +
    '<label>Reason<select data-n="npt_reason_id"' + (L.edit ? '' : ' disabled') + '><option value="">—</option>' + reasons + '</select></label></div>' + MB.mechHint(s) + '</div>' +
    '<div class="hf-sec"><h4><span class="ic t">✎</span>Note</h4><textarea data-n="note" rows="2" maxlength="500" placeholder="Anything to report this hour…"' + ro + '>' + esc(lg.note || '') + '</textarea></div>' +
    '</section>';
};

/* a mechanic call stopped a machine in this hour: offer its minutes for the NPT */
MB.mechHint = function (s) {
  const L = MB.L;
  if (typeof MECH === 'undefined' || !L.edit || s.clock == null) return '';
  const h = MECH.hourHint(L.date, +s.clock);
  if (!h) return '';
  const lg = MB.log(L.rows[L.cur], L.hour) || {};
  return '<div class="hf-mc"><span>🔧 Machine down <b>' + h.min + ' min</b> this hour · ' + esc(h.what) + '</span>' +
    (+lg.npt_min === h.min ? '<b>✓</b>' : '<button type="button" data-act="mcnpt" data-m="' + h.min + '">Use for NPT</button>') + '</div>';
};

/* the form's numbers -> the row / log being edited */
MB.formLog = function () {
  const r = MB.L.rows[MB.L.cur], i = MB.L.hour;
  const lg = r.logs[String(i + 1)] = r.logs[String(i + 1)] || { checked: 0, alter: 0, reject: 0, npt_min: 0, npt_reason_id: null, note: '', defects: {} };
  return lg;
};

MB.refresh = function () {
  const L = MB.L, r = L.rows[L.cur], i = L.hour;
  if (!r || L.view !== 'entry' || !$('#hf-out')) return;
  const o = +r.hours[i] || 0, t = MB.hourTarget(r, i), lg = MB.log(r, i) || {};
  $('#hf-tg').textContent = t || '–';
  const v = $('#hf-var');
  if (o && t) { const x = o - t; v.innerHTML = '<b class="' + (x >= 0 ? 'ok' : 'bad') + '">' + (x >= 0 ? '+' : '') + x + '</b> vs target · ' + pct(o * 100 / t, 0) + ' achieved'; }
  else v.innerHTML = t ? '<span class="mut">Target ' + t + ' pcs this hour</span>' : '<span class="mut">Set Target/hr above to see the hour target</span>';
  const ck = +lg.checked || 0, al = +lg.alter || 0, rj = +lg.reject || 0, dt = MB.defTotal(lg);
  const chk = ck || ((al || rj || dt) ? o : 0);
  $('#hf-pass').textContent = chk ? fmt(Math.max(0, chk - al - rj)) : '–';
  $('#hf-dhu').innerHTML = chk ? '<b>' + dt + '</b> defects · DHU <b class="' + (dt * 100 / chk > 5 ? 'bad' : 'ok') + '">' + pct(dt * 100 / chk) + '</b>' : (dt ? '<b>' + dt + '</b> defects' : '');
  const q = $('[data-q="checked"]');
  if (q) q.placeholder = o || 0;
  $('#ml-mpv').textContent = MB.regMp(r);
  $('#ml-thv').textContent = +r.target_per_hr ? +(+r.target_per_hr).toFixed(1) : '–';
};

MB.touch = function () {
  MB.dirty = true;
  MB.status('', 'Not saved yet — press Save');
};

MB.onInput = function (e) {
  const inp = e.target, L = MB.L, r = L.rows[L.cur];
  if (!r || !inp.matches('input, select, textarea')) return;
  if (inp.dataset.h != null) { inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 5); r.hours[+inp.dataset.h] = num(inp.value); MB.chip(); }
  else if (inp.dataset.ot) { r.ot[inp.dataset.ot] = num(inp.value); MB.chip(); }
  else if (inp.dataset.f === 'target_per_hr') r.target_per_hr = parseFloat(inp.value) || 0;
  else if (inp.dataset.f) r[inp.dataset.f] = num(inp.value);
  else if (inp.dataset.q) { inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 5); MB.formLog()[inp.dataset.q] = num(inp.value); }
  else if (inp.dataset.n === 'npt_min') { inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 2); MB.formLog().npt_min = Math.min(60, num(inp.value)); }
  else if (inp.dataset.n === 'npt_reason_id') MB.formLog().npt_reason_id = +inp.value || null;
  else if (inp.dataset.n === 'note') MB.formLog().note = inp.value;
  else return;
  MB.refresh();
  MB.touch();
};

MB.chip = function () {           // the selected hour chip follows the typed output
  const L = MB.L, r = L.rows[L.cur], i = L.hour, c = $('.hp-chip[data-hour="' + i + '"]');
  if (!c) return;
  const o = +r.hours[i] || 0, t = MB.hourTarget(r, i);
  c.querySelector('b').textContent = o ? fmt(o) : '–';
  c.classList.toggle('got', !!o && !(t && o < t)); c.classList.toggle('lo', !!o && !!t && o < t); c.classList.toggle('miss', !o);
};

MB.onClick = function (e) {
  const L = MB.L, r = L.rows && L.rows[L.cur];
  const tr = e.target.closest('tr[data-go-hour]');
  if (tr) { L.hour = +tr.dataset.goHour; MB.setView('entry'); window.scrollTo(0, 0); return; }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab != null) { if (MB.dirty) MB.saveHour(); L.cur = +b.dataset.tab; L.hour = MB.pickHour(); MB.render(); return; }
  if (b.dataset.hour != null) {
    const go = +b.dataset.hour;
    if (go === L.hour) return;
    if (MB.dirty && L.edit) MB.saveHour();            // switching hours saves the one being typed
    L.hour = go; MB.render(); return;
  }
  if (b.dataset.step) {
    const inp = $('#hf-out');
    r.hours[L.hour] = Math.max(0, (+r.hours[L.hour] || 0) + (+b.dataset.step));
    inp.value = r.hours[L.hour] || ''; MB.chip(); MB.refresh(); MB.touch(); return;
  }
  const dt = b.closest('.dt');
  if (dt && L.edit) {
    const lg = MB.formLog(), k = dt.dataset.def;
    lg.defects = lg.defects || {};
    lg.defects[k] = Math.max(0, (+lg.defects[k] || 0) + (b.classList.contains('dt-m') ? -1 : 1));
    dt.querySelector('b').textContent = lg.defects[k] || '';
    dt.classList.toggle('has', lg.defects[k] > 0);
    if (navigator.vibrate) navigator.vibrate(12);
    MB.refresh(); MB.touch(); return;
  }
  if (b.dataset.act === 'more') { b.parentElement.classList.add('open'); return; }
  if (b.dataset.act === 'mcnpt') {                    // machine-down minutes of the mechanic calls -> NPT of this hour
    const lg = MB.formLog(), br = L.g.npt.find((x) => /machine/i.test(x.name));
    lg.npt_min = Math.min(60, +b.dataset.m || 0); if (br) lg.npt_reason_id = br.id;
    $('#ml-form').innerHTML = MB.hourForm(r, L.hour); MB.refresh(); if (typeof MS !== 'undefined' && MS.lineBox) MS.lineBox(); MB.touch(); return;
  }
  if (b.dataset.act === 'allpass') {
    const lg = MB.formLog(), o = +r.hours[L.hour] || 0;
    lg.checked = o; lg.alter = 0; lg.reject = 0; lg.defects = {};
    $('#ml-form').innerHTML = MB.hourForm(r, L.hour); MB.refresh(); if (typeof MS !== 'undefined' && MS.lineBox) MS.lineBox(); MB.touch(); return;
  }
  if (b.dataset.act === 'add' || b.dataset.act === 'pick') {
    MB.pickStyle({ orders: L.d.orders, title: 'Line ' + ((L.d.lines || []).find((x) => x.id === L.lid) || {}).code + ' · start a style',
      top: L.rows.map((r) => r.order_id), onPick: (o) => MB.addStyle(o.id) });
    return;
  }
};

MB.addStyle = function (oid) {
  const L = MB.L;
  {
    const o = L.d.orders.find((x) => x.id === oid);
    const ln = (L.d.lines || []).find((x) => x.id === L.lid) || {};
    const have = L.rows.findIndex((x) => x.order_id === oid);
    if (have >= 0) { L.cur = have; MB.render(); return; }
    const base = L.rows[L.cur] || {};
    L.rows.push({ key: 'n' + Date.now(), id: null, line_id: L.lid, line: ln.code || '', floor_id: ln.floor_id, order_id: oid, buyer: o.buyer, style: o.label, po: '',
      operator: base.operator || 0, helper: base.helper || 0, target_per_hr: 0, smv: o.smv, cm: o.cm, hours: Array(15).fill(0), ot: {}, hourly: false, logs: {} });
    L.cur = L.rows.length - 1; L.hour = MB.pickHour();
    MB.render();
  }
};

MB.addBox = function () {
  if (!MB.L.edit) return '';
  return '<section class="mb-card ml-add"><button class="pick-btn" data-act="pick"><span>Choose buyer, then style</span><b>›</b></button></section>';
};

MB.status = function (cls, txt) {
  const st = $('#ml-st');
  if (st) { st.className = 'ml-st ' + (cls || ''); st.textContent = txt; }
};

MB.body = function (r, i) {
  const lg = MB.log(r, i) || {};
  const o = +r.hours[i] || 0;
  const dt = MB.defTotal(lg);
  const checked = +lg.checked || ((+lg.alter || +lg.reject || dt) ? o : 0);
  return { date: MB.L.date, hour_no: i + 1,
    row: { id: r.id, line_id: r.line_id, order_id: r.order_id, operator: r.operator, helper: r.helper,
      target_per_hr: r.target_per_hr, smv: r.smv, cm: r.cm, hours: r.hours.slice(), ot: { ...r.ot } },
    log: { checked, alter: +lg.alter || 0, reject: +lg.reject || 0, npt_min: +lg.npt_min || 0, npt_reason_id: lg.npt_reason_id || null,
      note: lg.note || '', defects: { ...(lg.defects || {}) } } };
};
MB.qkey = (b) => b.date + '|' + b.row.line_id + '|' + b.row.order_id + '|' + String(b.hour_no).padStart(2, '0');
MB.queueCurrent = function () {
  const L = MB.L, r = L.rows[L.cur];
  if (r && L.edit) MB.Q.put(MB.qkey(MB.body(r, L.hour)), MB.body(r, L.hour));
};

MB.saveHour = async function () {
  const L = MB.L, r = L.rows[L.cur], i = L.hour;
  if (!r || !L.edit) return;
  const body = MB.body(r, i), label = L.d.slots[i].label;
  const btn = $('#ml-save');
  btn.disabled = true;
  MB.status('', 'Saving ' + label + '…');
  try {
    const j = await MB.post(body);
    if (!j.ok) { MB.status('bad', '✕ ' + label + ': ' + (j.message || 'not saved')); return; }
    MB.Q.drop(MB.qkey(body));
    if (r.queued) r.queued = 0;
    if (j.id) r.id = j.id;
    if (body.log.checked) MB.formLogFor(r, i).checked = body.log.checked;
    if (i === L.hour) MB.dirty = false;
    MB.status('ok', '✓ ' + label + ' saved' + (j.day_output != null ? ' · ' + fmt(j.day_output) + ' pcs today' : ''));
    const c = $('.hp-chip[data-hour="' + i + '"]');
    if (c && (body.log.checked || body.log.npt_min || body.log.note) && !c.querySelector('.dot')) c.insertAdjacentHTML('beforeend', '<i class="dot"></i>');
    const src = $('.ml-sh .tag'); if (src) src.remove();
    if (navigator.vibrate) navigator.vibrate(30);
  } catch (err) {
    if (err.auth) { MB.status('bad', 'Signed out — sign in again'); setTimeout(() => { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); }, 1200); return; }
    MB.Q.put(MB.qkey(body), body);           // no network: keep it on the phone
    r.queued = (r.queued || 0) + 1;
    if (i === L.hour) MB.dirty = false;
    MB.status('warn', 'No network — ' + label + ' kept on the phone, will send by itself');
  } finally { btn.disabled = false; }
};
MB.formLogFor = (r, i) => (r.logs[String(i + 1)] = r.logs[String(i + 1)] || { defects: {} });

/* ---------- this line, hour by hour (report) ---------- */
MB.hoursReport = function (r) {
  const L = MB.L, S = L.d.slots, today = MB.isToday(), names = {};
  L.g.defects.forEach((x) => { names[x.id] = x.name; });
  let cum = 0, ctg = 0, h = '', T = { o: 0, t: 0, ck: 0, al: 0, rj: 0, df: 0, npt: 0 };
  const dfx = {};
  S.forEach((s, i) => {
    const o = +r.hours[i] || 0, t = MB.hourTarget(r, i), lg = MB.log(r, i) || {}, fut = today && s.state === 'future';
    if (fut && !o) return;
    if (!o && !t && !lg.checked && !lg.npt_min && MB.otKey(i)) return;          // unused OT hour
    cum += o; ctg += t;
    const dt = MB.defTotal(lg), ck = +lg.checked || 0;
    T.o += o; T.t += t; T.ck += ck; T.al += +lg.alter || 0; T.rj += +lg.reject || 0; T.df += dt; T.npt += +lg.npt_min || 0;
    Object.entries(lg.defects || {}).forEach(([k, v]) => { dfx[k] = (dfx[k] || 0) + (+v || 0); });
    const w = t ? Math.min(100, o * 100 / t) : (o ? 100 : 0);
    h += '<tr' + (L.edit ? ' data-go-hour="' + i + '"' : '') + '><td class="hl"><b>' + esc(s.label) + '</b>' + (MB.otKey(i) ? '<small>OT</small>' : '') + '</td>' +
      '<td>' + (t || '–') + '</td><td class="ob"><b>' + (o ? fmt(o) : '–') + '</b><i style="width:' + w + '%" class="' + achCls(t ? o * 100 / t : null) + '"></i></td>' +
      '<td class="' + (o && t ? (o >= t ? 'ok' : 'bad') : '') + '">' + (o && t ? (o - t >= 0 ? '+' : '') + (o - t) : '') + '</td>' +
      '<td>' + fmt(cum) + '</td>' +
      '<td class="' + (ck && dt * 100 / ck > 5 ? 'bad' : '') + '">' + (ck ? pct(dt * 100 / ck) : '–') + '</td>' +
      '<td>' + (lg.npt_min ? lg.npt_min + "'" : '') + '</td></tr>' +
      (lg.note || lg.npt_min ? '<tr class="nt"><td colspan="7">' + (lg.npt_min ? '<span class="tag">NPT ' + lg.npt_min + ' min · ' + esc((L.g.npt.find((x) => x.id === +lg.npt_reason_id) || {}).name || '') + '</span> ' : '') + esc(lg.note || '') + '</td></tr>' : '');
  });
  const top = Object.entries(dfx).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return '<section class="ml-kpi">' +
    '<div><small>Output</small><b>' + fmt(T.o) + '</b></div><div><small>Target</small><b>' + fmt(T.t) + '</b></div>' +
    '<div class="' + achCls(T.t ? T.o * 100 / T.t : null) + '"><small>Achieved</small><b>' + (T.t ? pct(T.o * 100 / T.t) : '–') + '</b></div>' +
    '<div class="' + (T.ck && T.df * 100 / T.ck > 5 ? 'bad' : '') + '"><small>DHU</small><b>' + (T.ck ? pct(T.df * 100 / T.ck) : '–') + '</b></div></section>' +
    '<section class="mb-card hr"><table><thead><tr><th>Hour</th><th>Tgt</th><th>Output</th><th>+/−</th><th>Cum.</th><th>DHU</th><th>NPT</th></tr></thead><tbody>' +
    (h || '<tr><td colspan="7" class="mut">Nothing entered yet.</td></tr>') + '</tbody>' +
    '<tfoot><tr><td>Total</td><td>' + fmt(T.t) + '</td><td><b>' + fmt(T.o) + '</b></td><td class="' + (T.o >= T.t ? 'ok' : 'bad') + '">' + (T.t ? (T.o - T.t >= 0 ? '+' : '') + fmt(T.o - T.t) : '') + '</td><td></td>' +
    '<td>' + (T.ck ? pct(T.df * 100 / T.ck) : '–') + '</td><td>' + (T.npt ? T.npt + "'" : '') + '</td></tr></tfoot></table></section>' +
    '<section class="mb-card hr-q"><h4>Quality today</h4><div class="qrow"><span>Checked <b>' + fmt(T.ck) + '</b></span><span>Pass <b>' + fmt(Math.max(0, T.ck - T.al - T.rj)) + '</b></span>' +
    '<span>Alter <b>' + fmt(T.al) + '</b></span><span>Reject <b>' + fmt(T.rj) + '</b></span><span>Defects <b>' + fmt(T.df) + '</b></span></div>' +
    (top.length ? '<div class="topd">' + top.map(([k, v]) => '<span>' + esc(names[k] || '?') + ' <b>' + v + '</b></span>').join('') + '</div>' : '') +
    (T.npt ? '<p class="mut">NPT today: <b>' + T.npt + ' min</b></p>' : '') + '</section>' +
    (L.edit ? '<p class="mut ctr">Tap an hour to open it.</p>' : '');
};

/* =====================================================================
   SUMMARY (management) - every line: target, output, achievement
   ===================================================================== */
MB.summary = function () {
  const box = $('#ms'), input = $('#ms-date');
  MB.dateBar(input, (v) => { location.href = '/m/summary?date=' + v; });
  MB.S = { sort: 'line' };
  const load = async () => {
    let j;
    try { j = await MB.get('/m/api/summary?date=' + box.dataset.date); } catch (e) {
      if (e.message !== 'auth' && !MB.S.j) box.innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP.<p><button class="mb-btn" onclick="location.reload()">Try again</button></p></div>';
      return;
    }
    MB.S.j = j; MB.sumRender();
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sort]');
    if (b) { MB.S.sort = b.dataset.sort; MB.sumRender(); }
  });
  load();
  setInterval(load, 60000);
};

MB.sumRender = function () {
  const j = MB.S.j, T = j.total, box = $('#ms');
  const ring = (v) => { const a = Math.max(0, Math.min(100, v || 0)); return '<div class="ring ' + achCls(v) + '" style="--p:' + a + '"><b>' + (v == null ? '–' : Math.round(v) + '%') + '</b><small>achieved</small></div>'; };
  let h = '<section class="mb-card sm-top">' + ring(T.ach) +
    '<div class="sm-k"><div><small>Output</small><b>' + fmt(T.out) + '</b></div>' +
    '<div><small>' + (j.is_today ? 'Target so far' : 'Hourly target') + ' <em>(tgt/hr)</em></small><b>' + fmt(T.target) + '</b></div>' +
    '<div><small>Day target <em>(sheet)</em></small><b>' + (T.day_target ? fmt(T.day_target) : '–') + '</b></div>' +
    '<div><small>Day achieved</small><b class="' + achCls(T.day_ach) + '">' + pct(T.day_ach) + '</b></div></div></section>';
  h += '<section class="sm-tiles">' +
    '<div><small>Efficiency</small><b>' + pct(T.eff) + '</b></div>' +
    '<div><small>DHU</small><b class="' + (T.qc.dhu > 5 ? 'bad' : '') + '">' + pct(T.qc.dhu) + '</b></div>' +
    '<div><small>NPT</small><b>' + (T.qc.npt ? T.qc.npt + "'" : '0') + '</b></div>' +
    '<div><small>Lines behind</small><b class="' + (T.behind ? 'bad' : 'ok') + '">' + T.behind + '/' + T.lines + '</b></div></section>';
  // factory, hour by hour
  const hs = j.slots.map((s, i) => ({ s, h: T.hours[i] })).filter((x) => x.h.out || (x.s.state !== 'future' && x.h.target));
  if (hs.length && hs.some((x) => x.h.out)) {
    const mx = Math.max(1, ...hs.map((x) => Math.max(x.h.out, x.h.target)));
    h += '<section class="mb-card sm-hr"><h4>Hour by hour' + (j.cur_slot && j.is_today ? ' <span class="pill now"><i></i>' + esc(j.cur_slot) + '</span>' : '') + '</h4><div class="bars">' +
      hs.map((x) => '<div class="bc"><div class="bw"><i class="t" style="height:' + (x.h.target * 100 / mx) + '%"></i><i class="o ' + achCls(x.h.target ? x.h.out * 100 / x.h.target : null) + '" style="height:' + (x.h.out * 100 / mx) + '%"></i></div>' +
        '<b>' + (x.h.out ? fmt(x.h.out) : '') + '</b><small>' + esc(x.s.label) + '</small></div>').join('') +
      '</div><div class="lg"><span><i class="t"></i>Target</span><span><i class="o"></i>≥100%</span><span><i class="o w"></i>85–99%</span><span><i class="o b"></i>&lt;85%</span></div></section>';
  }
  if (j.top_defects.length) h += '<section class="mb-card"><h4 class="sm-h4">Top defects</h4><div class="topd">' + j.top_defects.map((x) => '<span>' + esc(x[0]) + ' <b>' + x[1] + '</b></span>').join('') + '</div></section>';
  h += '<div class="sm-sort"><span>Lines</span><button data-sort="line" class="' + (MB.S.sort === 'line' ? 'on' : '') + '">By line</button><button data-sort="ach" class="' + (MB.S.sort === 'ach' ? 'on' : '') + '">Lowest first</button></div>';
  j.floors.forEach((f) => {
    let ls = f.lines.filter((l) => l.active);
    if (!ls.length) return;
    if (MB.S.sort === 'ach') ls = ls.slice().sort((a, b) => (a.ach == null ? 999 : a.ach) - (b.ach == null ? 999 : b.ach));
    h += '<section class="mb-card sm-fl"><div class="sm-fh"><b>' + esc(f.name) + '</b><span>' + fmt(f.tot.out) + ' / ' + fmt(f.tot.target) + ' · <b class="' + achCls(f.tot.ach) + '">' + pct(f.tot.ach) + '</b></span></div>';
    ls.forEach((l) => {
      const w = l.target ? Math.min(100, l.out * 100 / l.target) : 0;
      h += '<a class="sm-l" href="/m/line/' + l.id + '?date=' + j.date + '#hours"><div class="c"><b>' + esc(l.code) + '</b><small>' + esc((l.styles[0] || '').split(' · ').pop()) + '</small></div>' +
        '<div class="m"><div class="n"><span><b>' + fmt(l.out) + '</b> / ' + fmt(l.target) + '</span><span class="' + achCls(l.ach) + '">' + pct(l.ach) + '</span></div>' +
        '<div class="pb"><i class="' + achCls(l.ach) + '" style="width:' + w + '%"></i></div>' +
        '<div class="x"><span>Eff ' + pct(l.eff) + '</span><span>DHU ' + pct(l.qc.dhu) + '</span>' + (l.qc.npt ? '<span>NPT ' + l.qc.npt + "'</span>" : '') +
        (l.day_target ? '<span>Day ' + fmt(l.day_target) + '</span>' : '') + '</div></div></a>';
    });
    h += '</section>';
  });
  if (!T.lines) h += '<div class="mb-card mb-msg">No production on ' + dd(j.date) + ' yet.</div>';
  box.innerHTML = h;
};

/* ---------- alert bell (header / sub-tabs): count of today's alerts, refreshed every 2 minutes ---------- */
MB.bell = async function () {
  const els = $$('[data-bell]');
  if (!els.length) return;
  let j = null;
  try { const c = JSON.parse(sessionStorage.getItem('shl_bell') || 'null'); if (c && Date.now() - c.t < 60000) j = c.j; } catch (e) { /* storage blocked */ }
  if (!j) {
    try { j = await (await fetch('/m/api/alerts?count=1', { credentials: 'same-origin' })).json(); } catch (e) { return; }
    try { sessionStorage.setItem('shl_bell', JSON.stringify({ t: Date.now(), j })); } catch (e) { /* storage blocked */ }
  }
  els.forEach((el) => { el.hidden = !j.n; el.textContent = j.n > 99 ? '99+' : j.n; el.classList.toggle('hi', !!j.high); });
};
document.addEventListener('DOMContentLoaded', () => { MB.bell(); setInterval(() => { try { sessionStorage.removeItem('shl_bell'); } catch (e) { /* */ } MB.bell(); }, 120000); });

/* ---------- Buyer -> Style picker (like the PC filters): first the buyer, then its styles, both searchable ----------
   MB.pickStyle({ orders: [{id, buyer, label|style_no|style, item, po}], top: [ids shown first], title, onPick(order) }) */
MB.pickStyle = function (o) {
  const all = (o.orders || []).map((x) => ({ ...x, _l: x.label || x.style_no || x.style || '', _b: x.buyer || '—' }));
  const top = new Set(o.top || []);
  const buyers = {};
  all.forEach((x) => { buyers[x._b] = (buyers[x._b] || 0) + 1; });
  let el = document.getElementById('mb-pick');
  if (!el) { el = document.createElement('div'); el.id = 'mb-pick'; el.className = 'sheet pick'; document.body.appendChild(el); }
  const st = { buyer: null, t: '' };
  const close = () => { el.hidden = true; document.body.classList.remove('noscroll'); };
  const row = (x) => '<button class="pk-s" data-id="' + x.id + '"><b>' + esc(x._l) + '</b><small>' + esc([x._b, x.item, x.po ? 'PO ' + x.po : ''].filter(Boolean).join(' · ')) + '</small></button>';
  const draw = () => {
    const t = st.t.trim().toLowerCase();
    let h = '<div class="sh-top"><button class="sh-x" data-pk="close" aria-label="Close">‹</button><div><small>' + esc(o.title || 'Add a style') + '</small><b>' +
      (st.buyer ? esc(st.buyer) : 'Choose the buyer') + '</b></div></div><div class="sh-body">' +
      '<div class="pk-steps"><span class="' + (st.buyer ? 'done' : 'on') + '">1 · Buyer</span><span class="' + (st.buyer ? 'on' : '') + '">2 · Style</span></div>' +
      '<input class="pk-q" id="pk-q" type="search" autocomplete="off" placeholder="' + (st.buyer ? 'Search style of ' + esc(st.buyer) + '…' : 'Search buyer (or type a style)…') + '" value="' + esc(st.t) + '">';
    if (!st.buyer) {
      const tops = all.filter((x) => top.has(x.id));
      if (tops.length && !t) h += '<h4 class="pk-h">On this line / recent</h4>' + tops.map(row).join('');
      const bs = Object.keys(buyers).sort().filter((b) => !t || b.toLowerCase().includes(t));
      h += '<h4 class="pk-h">Buyers</h4>' + (bs.length ? bs.map((b) => '<button class="pk-b" data-b="' + esc(b) + '"><b>' + esc(b) + '</b><span>' + buyers[b] + ' style' + (buyers[b] > 1 ? 's' : '') + ' ›</span></button>').join('') : '<p class="mut">No buyer matches.</p>');
      if (t.length >= 2) {
        const ss = all.filter((x) => x._l.toLowerCase().includes(t)).slice(0, 30);
        if (ss.length) h += '<h4 class="pk-h">Styles matching “' + esc(st.t) + '”</h4>' + ss.map(row).join('');
      }
    } else {
      h += '<button class="pk-back" data-pk="buyers">‹ All buyers</button>';
      const ss = all.filter((x) => x._b === st.buyer && (!t || (x._l + ' ' + (x.item || '') + ' ' + (x.po || '')).toLowerCase().includes(t)));
      h += ss.length ? ss.map(row).join('') : '<p class="mut">No style matches.</p>';
    }
    el.innerHTML = h + '</div>';
    const q = el.querySelector('#pk-q');
    q.addEventListener('input', () => { st.t = q.value; const pos = q.selectionStart; draw(); const n = el.querySelector('#pk-q'); n.focus(); n.setSelectionRange(pos, pos); });
  };
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pk === 'close') { close(); return; }
    if (b.dataset.pk === 'buyers') { st.buyer = null; st.t = ''; draw(); return; }
    if (b.dataset.b) { st.buyer = b.dataset.b; st.t = ''; draw(); return; }
    if (b.dataset.id) { const x = all.find((y) => String(y.id) === b.dataset.id); close(); if (x && o.onPick) o.onPick(x); }
  };
  draw();
  el.hidden = false; document.body.classList.add('noscroll');
};
