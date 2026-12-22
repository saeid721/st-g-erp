/* ST G-ERP - Cutting / Line Input / Finishing entry on the phone.
   /m/api/entry/<kind>        rows of the day + running styles + what each style may still take
   /m/api/entry/<kind>/copy   styles (and lines) of the last day, quantities empty
   /m/api/entry/<kind>/save   the same save as the web sheet (balance checks, 48-hour lock, line limits) */
'use strict';
const EN = {};

EN.init = function () {
  const box = $('#en');
  EN.s = { kind: box.dataset.kind, date: box.dataset.date, fac: box.dataset.factory, edit: box.dataset.edit === '1' };
  MB.dateBar($('#en-date'), (v) => { location.href = '/m/entry?kind=' + EN.s.kind + '&date=' + v; });
  $$('.en-seg button').forEach((b) => b.addEventListener('click', async () => {
    if (EN.s.dirty && EN.ed()) await EN.save();
    EN.s.dirty = false;
    location.href = '/m/entry?kind=' + b.dataset.kind + '&date=' + EN.s.date;
  }));
  box.addEventListener('input', EN.onInput);
  box.addEventListener('change', EN.onChange);
  box.addEventListener('click', EN.onClick);
  box.addEventListener('focusin', (e) => { if (e.target.matches('input.n')) setTimeout(() => e.target.select(), 0); });
  $('#en-save').addEventListener('click', () => EN.save());
  window.addEventListener('beforeunload', (e) => { if (EN.s.dirty) { e.preventDefault(); e.returnValue = ''; } });
  EN.load();
};

EN.q = () => 'date=' + EN.s.date + (EN.s.fac ? '&factory=' + EN.s.fac : '');
EN.ed = () => EN.s.edit && !EN.s.locked;
EN.load = async function () {
  let j;
  try { j = await MB.get('/m/api/entry/' + EN.s.kind + '?' + EN.q()); } catch (e) {
    if (e.message !== 'auth') $('#en').innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP.<p><button class="mb-btn" onclick="location.reload()">Try again</button></p></div>';
    return;
  }
  EN.take(j);
  EN.render();
};
EN.take = function (j) {
  const S = EN.s;
  S.rows = j.rows.map((r, i) => ({ ...r, key: 'r' + i, saved: { qty: r.qty || 0, rcv: r.rcv || 0, poly: r.poly || 0, pack: r.pack || 0, ship: r.ship || 0 } }));
  S.orders = j.orders; S.bal = j.bal; S.lines = j.lines; S.prev = j.prev; S.locked = j.locked; S.lockMsg = j.lock_msg; S.dirty = false;
};

EN.ord = (id) => EN.s.orders.find((o) => o.id === +id) || {};
EN.fields = () => (EN.s.kind === 'finishing' ? [['rcv', 'Received'], ['poly', 'Poly'], ['pack', 'Pack'], ['ship', 'Shipped']] : [['qty', EN.s.kind === 'cutting' ? 'Cut today' : 'Input today']]);

EN.render = function () {
  const S = EN.s, ed = EN.ed();
  const tot = {};
  EN.fields().forEach(([f]) => { tot[f] = S.rows.filter((r) => r.id).reduce((a, r) => a + (+r[f] || 0), 0); });      // saved rows only
  let h = '<div class="pl-sum">' + EN.fields().map(([f, l]) => '<span class="pill">' + l + ' <b>' + fmt(tot[f]) + '</b></span>').join('') +
    '<span class="pill">' + S.rows.length + ' row' + (S.rows.length === 1 ? '' : 's') + '</span></div>';
  if (S.locked && S.lockMsg) h += '<div class="mb-card pl-lock">🔒 ' + esc(S.lockMsg) + '</div>';
  if (ed && !S.rows.length && S.prev) h += '<div class="mb-card mb-msg"><b>Nothing for ' + dd(S.date) + ' yet.</b><br>Bring the styles' + (S.kind === 'input' ? ' and lines' : '') +
    ' of ' + dd(S.prev) + ' and type today\'s quantities.<p><button class="mb-btn big" data-act="copy">⧉ Copy styles from ' + dd(S.prev) + '</button></p></div>';
  S.rows.forEach((r) => { h += EN.card(r, ed); });
  if (ed) h += '<section class="mb-card en-add"><b>+ Add a style</b>' +
    (S.kind === 'input' ? '<select class="en-line" id="en-line"><option value="">1 · Choose the line</option>' + S.lines.map((l) => '<option value="' + l.id + '"' + (+EN.s.line === l.id ? ' selected' : '') + '>' + esc(l.code) + '</option>').join('') + '</select>' : '') +
    '<button class="pick-btn" data-act="add"><span>' + (S.kind === 'input' ? '2 · ' : '') + 'Choose buyer, then style</span><b>›</b></button><p class="ml-st bad en-aerr"></p></section>';
  $('#en').innerHTML = h;
  $('#pl-bar').hidden = !ed;
  EN.status(S.dirty ? '' : 'ok', S.dirty ? 'Not saved yet — press Save' : (S.rows.length ? 'Saved' : ''));
};

EN.opts = function (t) {
  t = t.trim().toLowerCase();
  return EN.s.orders.filter((o) => !t || (o.buyer + ' ' + o.label).toLowerCase().includes(t)).slice(0, 60)
    .map((o) => '<option value="' + o.id + '">' + esc(o.buyer + ' · ' + o.label) + '</option>').join('');
};

EN.left = function (r) {
  const b = EN.s.bal[String(r.order_id)];
  if (!b) return null;
  const f = EN.s.kind === 'finishing' ? 'rcv' : 'qty';
  return b.left + (r.saved[f] || 0) - (+r[f] || 0);         // the saved qty is already inside the balance
};

EN.card = function (r, ed) {
  const o = EN.ord(r.order_id), b = EN.s.bal[String(r.order_id)] || {}, ro = ed ? '' : ' readonly', left = EN.left(r);
  let h = '<section class="mb-card en-r' + (r.err ? ' err' : '') + '" data-key="' + r.key + '">' +
    '<div class="pl-sh"><span><small>' + esc(o.buyer || '') + '</small><b>' + (r.line ? '<i class="en-lnb">' + esc(r.line) + '</i>' : '') + esc(o.label || '') + '</b></span>' +
    (r.copy ? '<span class="tag">copied</span>' : '') + (ed ? '<button class="pl-x" data-act="del" aria-label="Remove">✕</button>' : '') + '</div>' +
    '<div class="en-b">' + esc(b.lbl || '') + ' <b>' + fmt(b.plan) + '</b> · ' + esc(b.dlbl || '') + ' <b>' + fmt(b.done) + '</b> · Left <b data-left class="' + (left != null && left < 0 ? 'bad' : '') + '">' + (left == null ? '–' : fmt(left)) + '</b>' +
    (EN.s.kind === 'finishing' ? ' · Poly <b>' + fmt(b.poly) + '</b>' : '') + '</div>';
  h += '<div class="pl-f' + (EN.s.kind === 'finishing' ? '' : ' en-1') + '">' + EN.fields().map(([f, l]) =>
    '<label>' + l + '<input class="n" data-f="' + f + '" inputmode="numeric" value="' + (r[f] || '') + '" placeholder="0"' + ro + '></label>').join('') +
    (EN.s.kind === 'cutting' ? '<label>Lot<input data-f="lot" value="' + esc(r.lot || '') + '"' + ro + '></label>' : '') + '</div>';
  if (r.err) h += '<p class="ml-st bad">✕ ' + esc(r.err) + '</p>';
  return h + '</section>';
};

EN.row = (el) => EN.s.rows.find((r) => r.key === el.closest('[data-key]').dataset.key);
EN.status = function (cls, t) { const s = $('#pl-st'); if (s) { s.className = 'ml-st ' + (cls || ''); s.textContent = t; } };
EN.touch = function () { EN.s.dirty = true; EN.status('', 'Not saved yet — press Save'); };

EN.onInput = function (e) {
  const t = e.target;
  if (t.classList.contains('en-find')) { $('.en-pick').innerHTML = EN.opts(t.value); return; }
  const f = t.dataset.f;
  if (!f) return;
  const r = EN.row(t);
  if (f === 'lot') r.lot = t.value; else { t.value = t.value.replace(/[^\d]/g, '').slice(0, 7); r[f] = +t.value || 0; }
  const left = EN.left(r), el = t.closest('.en-r').querySelector('[data-left]');
  if (el && left != null) { el.textContent = fmt(left); el.className = left < 0 ? 'bad' : ''; }
  EN.touch();
};
EN.onChange = function () {};

EN.onClick = async function (e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const S = EN.s;
  if (b.dataset.act === 'del') {
    const r = EN.row(b);
    if (r.id) { r.del = true; S.delRows = (S.delRows || []).concat(r); }
    S.rows = S.rows.filter((x) => x !== r); EN.render(); EN.touch(); return;
  }
  if (b.dataset.act === 'copy') {
    const j = await MB.get('/m/api/entry/' + S.kind + '/copy?' + EN.q());
    if (!j.ok || !j.rows.length) { EN.status('bad', j.message || 'Nothing to copy.'); return; }
    j.orders.forEach((o) => { if (!S.orders.some((x) => x.id === o.id)) S.orders.push(o); });
    Object.assign(S.bal, j.bal);
    S.rows = S.rows.concat(j.rows.map((r, i) => ({ ...r, id: null, key: 'c' + i, copy: true, saved: { qty: 0, rcv: 0, poly: 0, ship: 0 } })));
    EN.render(); EN.touch(); EN.status('', 'Copied ' + j.rows.length + ' style(s) — type today\'s quantities and Save');
    return;
  }
  if (b.dataset.act === 'add') {
    const lid = S.kind === 'input' ? +$('#en-line').value : null;
    const er = $('.en-aerr');
    if (S.kind === 'input' && !lid) { er.textContent = 'Choose the line first.'; return; }
    S.line = lid;
    MB.pickStyle({ orders: S.orders, title: S.kind === 'input' ? 'Line ' + (S.lines.find((x) => x.id === lid) || {}).code + ' · add input' : 'Add a style',
      top: S.rows.map((r) => r.order_id), onPick: (o) => EN.addStyle(o.id, lid) });
  }
};

EN.addStyle = async function (oid, lid) {
  const S = EN.s, er = $('.en-aerr');
  {
    if (S.rows.some((r) => r.order_id === oid && (r.line_id || null) === lid)) { er.textContent = 'This style is already in the list.'; return; }
    if (!S.bal[String(oid)]) { const j = await MB.get('/m/api/entry/' + S.kind + '/balance?order=' + oid + '&' + EN.q()); if (j.bal) S.bal[String(oid)] = j.bal; }
    const l = S.lines.find((x) => x.id === lid);
    S.rows.push({ id: null, key: 'n' + Date.now(), order_id: oid, line_id: lid, line: l ? l.code : null, saved: { qty: 0, rcv: 0, poly: 0, ship: 0 } });
    EN.render(); EN.touch();
    const last = $$('.en-r').pop(); if (last) { last.scrollIntoView({ block: 'center' }); const i = last.querySelector('input.n'); if (i) i.focus(); }
  }
};

EN.save = async function () {
  const S = EN.s;
  const f = EN.fields().map((x) => x[0]);
  // new rows with nothing typed are left out
  const rows = S.rows.filter((r) => r.id || f.some((k) => +r[k] > 0)).concat(S.delRows || []).map((r) => ({ id: r.id, del: !!r.del, order_id: r.order_id,
    line_id: r.line_id, lot: r.lot, qty: r.qty, rcv: r.rcv, poly: r.poly, pack: r.pack, ship: r.ship, target: r.target, remarks: r.remarks }));
  const btn = $('#en-save'); btn.disabled = true;
  EN.status('', 'Saving…');
  try {
    const res = await fetch('/m/api/entry/' + S.kind + '/save?' + EN.q(), { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: S.date, rows }) });
    if (res.status === 401 || res.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); return; }
    const j = await res.json();
    if (!j.rows) { EN.status('bad', '✕ ' + (j.message || 'Not saved')); return; }
    const unsaved = S.rows.filter((r) => !r.id && f.some((k) => +r[k] > 0));
    const oldBal = S.bal, oldOrd = S.orders;
    EN.take(j); S.delRows = [];
    S.bal = { ...oldBal, ...S.bal };
    oldOrd.forEach((o) => { if (!S.orders.some((x) => x.id === o.id)) S.orders.push(o); });
    // rows that were refused come back on the screen in red with the reason
    const pend = unsaved.filter((u) => !S.rows.some((x) => x.order_id === u.order_id && (x.line_id || null) === (u.line_id || null)));
    (j.blocked || []).forEach((msg) => {
      const i = pend.findIndex((r) => { const o = EN.ord(r.order_id); return msg.startsWith((o.buyer || '') + ' · ' + (o.style_no || o.label || '') + ' — '); });
      if (i < 0) return;
      const u = pend.splice(i, 1)[0];
      S.rows.push({ ...u, err: msg.split(' — ').slice(1).join(' — ') || msg, key: 'e' + Math.random() });
    });
    S.dirty = S.rows.some((r) => r.err);
    EN.render();
    EN.status(j.blocked && j.blocked.length ? 'bad' : 'ok', (j.blocked && j.blocked.length ? '✕ ' : '✓ ') + j.message);
    if (navigator.vibrate) navigator.vibrate(30);
  } catch (e) { EN.status('bad', '✕ No network — not saved. Try again.'); } finally { btn.disabled = false; }
};
