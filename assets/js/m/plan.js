/* ST G-ERP - morning work on the phone: Daily Manpower and Daily Target per line + style.
   Uses the same APIs as the web sheets:
     /production/manpower/api (+ /copy, /save)     OP, HP, OT manpower
     /production/target/api   (+ /copy, /calc, /save)   target pcs, target / hr (blank = auto), target efficiency */
'use strict';
const PL = {};
const OTK = ['05_06', '06_07', '07_08', '08_09', '09_10', '10_11', '11_12'];
const OTL = { '05_06': '5-6', '06_07': '6-7', '07_08': '7-8', '08_09': '8-9', '09_10': '9-10', '10_11': '10-11', '11_12': '11-12' };

PL.init = function () {
  const box = $('#pl');
  PL.s = { date: box.dataset.date, tab: box.dataset.tab, fac: box.dataset.factory, edit: box.dataset.edit === '1', today: box.dataset.today, del: [] };
  const inp = $('#pl-date');
  MB.dateBar(inp, (v) => { location.href = '/m/plan?date=' + v + '&tab=' + PL.s.tab; });
  $$('.pl-seg button').forEach((b) => b.addEventListener('click', async () => {
    if (PL.s.dirty && PL.s.edit) await PL.save();          // switching sheets saves the one being typed
    PL.s.dirty = false;
    location.href = '/m/plan?date=' + PL.s.date + '&tab=' + b.dataset.tab;
  }));
  box.addEventListener('input', PL.onInput);
  box.addEventListener('click', PL.onClick);
  box.addEventListener('focusin', (e) => { if (e.target.matches('input.n')) setTimeout(() => e.target.select(), 0); });
  $('#pl-save').addEventListener('click', () => PL.save());
  window.addEventListener('beforeunload', (e) => { if (PL.s.dirty) { e.preventDefault(); e.returnValue = ''; } });
  PL.load();
};

PL.q = () => 'date=' + PL.s.date + (PL.s.fac ? '&factory=' + PL.s.fac : '');
PL.isMp = () => PL.s.tab === 'manpower';

PL.load = async function () {
  const S = PL.s;
  let j;
  try { j = await MB.get((PL.isMp() ? '/production/manpower/api?' : '/production/target/api?') + PL.q()); } catch (e) {
    if (e.message !== 'auth') $('#pl').innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP.<p><button class="mb-btn" onclick="location.reload()">Try again</button></p></div>';
    return;
  }
  S.lines = j.lines; S.orders = j.orders; S.prev = j.prev_date; S.locked = j.locked; S.lockMsg = j.lock_msg;
  S.rows = (j.rows || []).map((r, i) => PL.norm(r, 'r' + i));
  S.del = []; S.dirty = false;
  if (PL.isMp() && S.date > S.today) S.locked = true, S.lockMsg = 'Manpower is entered for today or earlier.';
  PL.render();
};

PL.norm = function (r, key) {
  const x = { key, id: r.id || null, line_id: r.line_id, order_id: r.order_id, line: r.line, floor: r.floor, buyer: r.buyer, style: r.style, item: r.item,
    operator: +r.operator || 0, helper: +r.helper || 0, remarks: r.remarks || '', copy: !!r.copy };
  if (PL.isMp()) OTK.forEach((k) => { x['ot_' + k] = +r['ot_' + k] || 0; });
  else Object.assign(x, { target: +r.target || 0, thr: r.thr_manual ? +r.target_hr : null, thr_auto: +r.target_hr_auto || 0,
    teff: +r.target_eff || 0, wh: +r.wh || 0, smv: +r.smv || 0, mp_src: r.mp_src });
  return x;
};

PL.render = function () {
  const S = PL.s, ed = S.edit && !S.locked;
  let h = '';
  const filled = new Set(S.rows.map((r) => r.line_id));
  const tot = S.rows.reduce((a, r) => { a.op += r.operator; a.hp += r.helper; a.t += r.target || 0; return a; }, { op: 0, hp: 0, t: 0 });
  h += '<div class="pl-sum"><span class="pill ' + (filled.size === S.lines.length ? 'ok' : 'warn') + '">' + filled.size + ' / ' + S.lines.length + ' lines</span>' +
    (PL.isMp() ? '<span class="pill">OP ' + fmt(tot.op) + ' · HP ' + fmt(tot.hp) + ' · MP <b>' + fmt(tot.op + tot.hp) + '</b></span>'
      : '<span class="pill">Day target <b>' + fmt(tot.t) + '</b> pcs</span>') + '</div>';
  if (S.locked && S.lockMsg) h += '<div class="mb-card pl-lock">🔒 ' + esc(S.lockMsg) + '</div>';
  if (ed && !S.rows.length) {
    h += '<div class="mb-card mb-msg"><b>Nothing for ' + dd(S.date) + ' yet.</b><br>Start from the last day and change only what is different.' +
      '<p><button class="mb-btn big" data-act="copy">⧉ Copy from the last day</button></p></div>';
  }
  let fl = null;
  S.lines.forEach((l) => {
    if (l.floor !== fl) { if (fl !== null) h += '</div>'; fl = l.floor; h += '<h3 class="mh-floor">' + esc(fl) + '</h3><div>'; }
    const rs = S.rows.filter((r) => r.line_id === l.id);
    h += '<section class="mb-card pl-l' + (rs.length ? '' : ' empty') + '"><div class="pl-lh"><b>' + esc(l.code) + '</b>' +
      (rs.length ? '' : '<span class="tag">not entered</span>') + (ed ? '<button class="lnk" data-act="add" data-line="' + l.id + '">+ style</button>' : '') + '</div>';
    rs.forEach((r) => { h += PL.isMp() ? PL.mpRow(r, ed) : PL.tgRow(r, ed); });
    h += '<div class="pl-add" data-addbox="' + l.id + '"></div></section>';
  });
  if (fl !== null) h += '</div>';
  $('#pl').innerHTML = h;
  $('#pl-bar').hidden = !ed;
  PL.status(S.dirty ? '' : 'ok', S.dirty ? 'Not saved yet' : (S.rows.length ? 'Saved' : ''));
};

PL.styleHead = (r, ed) => '<div class="pl-sh"><span><small>' + esc(r.buyer || '') + '</small><b>' + esc(r.style || '') + '</b></span>' +
  (r.copy && !r.id ? '<span class="tag">copied</span>' : '') + (ed ? '<button class="pl-x" data-act="del" data-key="' + r.key + '" aria-label="Remove">✕</button>' : '') + '</div>';

PL.mpRow = function (r, ed) {
  const ro = ed ? '' : ' readonly';
  const ot = OTK.filter((k) => r['ot_' + k]).length;
  return '<div class="pl-r" data-key="' + r.key + '">' + PL.styleHead(r, ed) +
    '<div class="pl-f">' +
    '<label>OP<input class="n" data-f="operator" inputmode="numeric" value="' + (r.operator || '') + '"' + ro + '></label>' +
    '<label>HP<input class="n" data-f="helper" inputmode="numeric" value="' + (r.helper || '') + '"' + ro + '></label>' +
    '<label class="ro">Total MP<span data-mp>' + (r.operator + r.helper || '–') + '</span></label></div>' +
    '<details class="pl-ot"' + (ot ? ' open' : '') + '><summary>OT manpower' + (ot ? ' · ' + ot + ' hour(s)' : '') + '</summary><div class="pl-otg">' +
    OTK.map((k) => '<label>' + OTL[k] + '<input class="n" data-f="ot_' + k + '" inputmode="numeric" value="' + (r['ot_' + k] || '') + '"' + ro + '></label>').join('') +
    '</div>' + (ed ? '<button class="lnk" data-act="otfill" data-key="' + r.key + '">Fill all OT hours with the 5-6 manpower</button>' : '') + '</details></div>';
};

PL.tgRow = function (r, ed) {
  const ro = ed ? '' : ' readonly';
  return '<div class="pl-r" data-key="' + r.key + '">' + PL.styleHead(r, ed) +
    '<div class="pl-info">MP <b>' + (r.operator + r.helper || '–') + '</b>' + (r.operator + r.helper ? ' (OP ' + r.operator + ' · HP ' + r.helper + ')' : ' — enter Daily Manpower first') +
    ' · SMV ' + (+r.smv || 0).toFixed(2) + (r.wh ? ' · ' + (+r.wh).toFixed(1) + ' hrs' : '') + '</div>' +
    '<div class="pl-f">' +
    '<label>Day target<input class="n" data-f="target" inputmode="numeric" value="' + (r.target || '') + '"' + ro + '></label>' +
    '<label>Target/hr<input class="n' + (r.thr ? ' man' : '') + '" data-f="thr" inputmode="numeric" value="' + (r.thr || '') + '" placeholder="' + (r.thr_auto || 'auto') + '"' + ro + '></label>' +
    '<label class="ro">Target eff<span data-teff class="' + (r.teff ? (r.teff >= 60 ? 'ok' : r.teff >= 45 ? 'warn' : 'bad') : '') + '">' + (r.teff ? r.teff.toFixed(1) + '%' : '–') + '</span></label></div>' +
    '<small class="mut">Type Target/hr → Day target = Target/hr × working hours' + (r.wh ? ' (' + (+r.wh).toFixed(2) + ')' : '') + '. Empty = target ÷ working hours (' + (r.thr_auto || 0) + ').</small></div>';
};

PL.row = (key) => PL.s.rows.find((r) => r.key === key);

PL.onInput = function (e) {
  const inp = e.target.closest('input[data-f]');
  if (!inp) return;
  const r = PL.row(inp.closest('[data-key]').dataset.key), f = inp.dataset.f;
  inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 6);
  if (f === 'thr') { r.thr = +inp.value || null; inp.classList.toggle('man', !!r.thr); } else r[f] = +inp.value || 0;
  if (f === 'target' && r.thr) {                   // day target typed by hand: target / hr back to auto
    r.thr = null; const th = inp.closest('.pl-r').querySelector('[data-f="thr"]'); if (th) { th.value = ''; th.classList.remove('man'); }
  }
  const box = inp.closest('.pl-r');
  if (PL.isMp()) { const m = box.querySelector('[data-mp]'); if (m) m.textContent = r.operator + r.helper || '–'; } else { clearTimeout(PL.ct); PL.ct = setTimeout(PL.calc, 500); }
  PL.touch();
};

PL.touch = function () { PL.s.dirty = true; PL.status('', 'Not saved yet — press Save'); };
PL.status = function (cls, t) { const s = $('#pl-st'); if (s) { s.className = 'ml-st ' + (cls || ''); s.textContent = t; } };

/* target: efficiency and auto target / hr from the server (same formula as the web sheet) */
PL.calc = async function () {
  const S = PL.s;
  const res = await fetch('/production/target/api/calc', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: S.date, rows: S.rows.map((r) => ({ line_id: r.line_id, order_id: r.order_id, target: r.target, thr: r.thr, key: r.key })) }) });
  const j = await res.json();
  (j.rows || []).forEach((x) => {
    const r = PL.row(x.key);
    if (!r) return;
    Object.assign(r, { thr_auto: +x.target_hr_auto || 0, teff: +x.target_eff || 0, wh: +x.wh || 0, operator: +x.operator || 0, helper: +x.helper || 0 });
    const box = $('.pl-r[data-key="' + r.key + '"]');
    if (!box) return;
    const te = box.querySelector('[data-teff]');
    te.textContent = r.teff ? r.teff.toFixed(1) + '%' : '–';
    te.className = r.teff ? (r.teff >= 60 ? 'ok' : r.teff >= 45 ? 'warn' : 'bad') : '';
    box.querySelector('[data-f="thr"]').placeholder = r.thr_auto || 'auto';
    if (r.thr && x.thr_manual && +x.target) {       // target / hr typed: day target = target / hr x working hour
      r.target = +x.target;
      const tg = box.querySelector('[data-f="target"]');
      if (tg && document.activeElement !== tg) tg.value = r.target;
    }
  });
};

PL.onClick = async function (e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const S = PL.s, act = b.dataset.act;
  if (act === 'copy') {
    const j = await MB.get((PL.isMp() ? '/production/manpower/api/copy?' : '/production/target/api/copy?') + PL.q());
    if (!j.ok || !(j.rows || []).length) { PL.status('bad', 'Nothing to copy from an earlier day.'); return; }
    S.orders = j.orders && j.orders.length ? j.orders : S.orders;
    S.rows = S.rows.concat(j.rows.map((r, i) => PL.norm({ ...r, copy: true }, 'c' + i)));
    PL.render(); PL.touch();
    PL.status('', 'Copied ' + j.rows.length + ' line(s) from ' + dd(j.src) + ' — check and Save');
    return;
  }
  if (act === 'del') {
    const r = PL.row(b.dataset.key);
    if (r.id) S.del.push(r.id);
    S.rows = S.rows.filter((x) => x !== r); PL.render(); PL.touch(); return;
  }
  if (act === 'otfill') {
    const r = PL.row(b.dataset.key), v = r.ot_05_06 || 0;
    OTK.forEach((k) => { r['ot_' + k] = v; });
    PL.render(); PL.touch(); return;
  }
  if (act === 'add') {
    const lid = +b.dataset.line, l = S.lines.find((x) => x.id === lid) || {};
    MB.pickStyle({ orders: S.orders, title: 'Line ' + (l.code || '') + ' · add a style', top: S.rows.filter((r) => r.line_id === lid).map((r) => r.order_id),
      onPick: (o) => PL.addStyle(lid, o.id) });
  }
};

PL.addStyle = function (lid, oid) {
  const S = PL.s;
  {
    if (S.rows.some((r) => r.line_id === lid && r.order_id === oid)) return;
    const l = S.lines.find((x) => x.id === lid), o = S.orders.find((x) => x.id === oid);
    S.rows.push(PL.norm({ line_id: lid, order_id: oid, line: l.code, floor: l.floor, buyer: o.buyer, style: o.label || o.style, smv: o.smv }, 'n' + Date.now()));
    PL.render(); PL.touch();
    if (!PL.isMp()) PL.calc();
  }
};

PL.save = async function () {
  const S = PL.s;
  const rows = S.rows.filter((r) => PL.isMp() ? (r.operator + r.helper > 0) : true).map((r) => {
    const x = { id: r.id, line_id: r.line_id, order_id: r.order_id, line: r.line, style: r.style, remarks: r.remarks };
    if (PL.isMp()) { x.operator = r.operator; x.helper = r.helper; OTK.forEach((k) => { x['ot_' + k] = r['ot_' + k]; }); } else { x.target = r.target; x.thr = r.thr; }
    return x;
  });
  const skipped = S.rows.length - rows.length;
  const btn = $('#pl-save'); btn.disabled = true;
  PL.status('', 'Saving…');
  try {
    const res = await fetch(PL.isMp() ? '/production/manpower/api/save' : '/production/target/api/save', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: S.date, rows, deleted: S.del }) });
    if (res.status === 401 || res.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); return; }
    const j = await res.json();
    if (j.message && !j.saved && !j.blocked) { PL.status('bad', '✕ ' + j.message); return; }
    S.dirty = false;
    await PL.load();
    PL.status(j.blocked && j.blocked.length ? 'bad' : 'ok', (j.blocked && j.blocked.length ? '✕ ' + j.blocked[0] : '✓ ' + j.message) +
      (skipped ? ' · ' + skipped + ' style(s) without manpower left out' : ''));
    if (navigator.vibrate) navigator.vibrate(30);
  } catch (e) { PL.status('bad', '✕ No network — not saved. Try again.'); } finally { btn.disabled = false; }
};
