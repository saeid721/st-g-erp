/* =====================================================================
   PLANNING · pending orders
   Cards (or a list) of orders in the planning queue that still have qty
   to plan. A card can be a whole order balance, a split piece, or several
   POs / colours of one style merged together.
     drag a card onto a line + day            → Properties pop-up
     tick cards, then click a line + day      → plan starts there (one after another)
     right-click a card                       → Split / Unmerge / order details
     ⇄ Merge / ↩ Return to Pending PO         → work on the ticked cards
   ===================================================================== */
'use strict';

const PEND = { by: 'ship', view: 'card', sel: new Set() };
try { PEND.view = localStorage.getItem('pp-pend-view') || 'card'; } catch (e) { /* ignore */ }

PEND.sort = function (by, btn) {
  PEND.by = by;
  $$('.filter-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  PEND.render();
};
PEND.setView = function (v) {
  PEND.view = v;
  try { localStorage.setItem('pp-pend-view', v); } catch (e) { /* ignore */ }
  PEND.render();
};

PEND.list = function () {
  const arr = (PP.data.pending || []).slice();
  if (PEND.by === 'ship') arr.sort((a, b) => (a.ship_date || '9999').localeCompare(b.ship_date || '9999'));
  if (PEND.by === 'cm') arr.sort((a, b) => num(b.cm) - num(a.cm));
  if (PEND.by === 'qty') arr.sort((a, b) => b.to_plan - a.to_plan);
  return arr;
};
PEND.get = function (key) { return (PP.data.pending || []).find((x) => x.key === key); };

PEND.badge = function (p) {
  if (p.kind === 'merge') return '<span class="pk pk-m" title="' + esc(p.members.map((m) => m.style + (m.po ? ' · PO ' + m.po : '') + ': ' + fmt(m.to_plan)).join('\n')) + '">⇄ ' + p.members.length + ' merged</span>';
  if (p.kind === 'part') return '<span class="pk pk-p" title="A split piece of this order">✂ piece</span>';
  return '';
};

PEND.render = function () {
  const list = PEND.list();
  PEND.sel = new Set([...PEND.sel].filter((k) => list.some((p) => p.key === k)));   // drop ticks of cards that are gone
  $('#pending-count').textContent = list.length;
  $$('.pv-btn').forEach((b) => b.classList.toggle('on', b.dataset.v === PEND.view));
  const el = $('#pending-scroll');
  el.classList.toggle('as-list', PEND.view === 'list');
  if (!list.length) {
    el.innerHTML = '<div class="pend-empty">' + (PP.canEdit
      ? 'No order waiting. Click <b>＋ Pending PO</b> to pick orders from the Order Sheet.'
      : 'No order waiting to be planned.') + '</div>';
    PEND.selBar();
    return;
  }
  el.innerHTML = PEND.view === 'list' ? PEND.table(list) : list.map(PEND.card).join('');
  PEND.selBar();
};

PEND.card = function (p) {
  const days = p.ship_date ? diffDays(PP.today, p.ship_date) : 999;
  const uc = days < 14 ? '#dc2626' : days < 30 ? '#d97706' : '#374151';
  const on = PEND.sel.has(p.key);
  return '<div class="order-card' + (on ? ' picked' : '') + '" draggable="' + (PP.canEdit ? 'true' : 'false') + '" id="card-' + p.key + '" style="--t:' + p.tint + '"' +
    ' data-key="' + p.key + '" data-text="' + esc((p.style + ' ' + p.buyer + ' ' + p.po + ' ' + p.color).toLowerCase()) + '"' +
    ' ondragstart="PEND.dragStart(event,\'' + p.key + '\')" ondragend="PEND.dragEnd(event,\'' + p.key + '\')"' +
    ' onclick="PEND.cardClick(event,\'' + p.key + '\')" oncontextmenu="DET.showCardMenu(event,\'' + p.key + '\')">' +
    '<div class="card-top">' + (PP.canEdit ? '<label class="pick" onclick="event.stopPropagation()" title="Tick, then click a line and day on the board"><input type="checkbox"' + (on ? ' checked' : '') +
      ' onchange="PEND.pick(\'' + p.key + '\',this.checked)"></label>' : '') +
      '<div class="card-po" title="' + esc(p.po || p.item) + '">' + (p.po ? 'PO ' + esc(p.po) : esc(p.item)) + '</div>' + PEND.badge(p) +
      '<div class="card-dot" style="background:' + p.tint + '"></div></div>' +
    '<div class="card-style" title="' + esc(p.style) + '">' + esc(p.style) + (p.color ? ' <small>' + esc(p.color) + '</small>' : '') + '</div>' +
    '<div class="card-meta">' +
      '<span class="card-buyer" style="background:' + p.tint + ';color:#fff" title="' + esc(p.buyer) + '">' + esc(p.buyer.split(' ')[0]) + '</span>' +
      '<span class="card-qty">' + fmt(p.qty) + '</span>' +
      '<span class="card-date" style="color:' + uc + '">📅 ' + (p.ship_date ? dstr(p.ship_date) : '—') + '</span>' +
    '</div>' +
    '<div class="card-badges">' +
      (p.smv ? '<span class="badge badge-pct">SMV ' + num(p.smv).toFixed(2) + '</span>' : '') +
      (p.mat && p.mat.linked ? '<span class="badge ' + (p.mat.state === 'green' ? 'badge-ok' : 'badge-pending') + ' mat-' + esc(p.mat.state) + '" title="' + esc('Fabric: ' + (p.mat.fabric.text || '') + ' · Accessories: ' + (p.mat.acc.text || '')) + '">' + (p.mat.state === 'green' ? '✓' : p.mat.state === 'red' ? '⚑' : '⏳') + ' Material</span>'
        : p.material === 'Ready' ? '<span class="badge badge-ok">✓ Material</span>' : p.material === 'Pending' ? '<span class="badge badge-pending">⏳ Material</span>' : '') +
      (p.tna && p.tna.linked ? '<span class="badge ' + (p.tna.ok ? 'badge-ok' : 'badge-pending') + '" title="' + esc(p.tna.ok ? 'TNA OK' : (p.tna.warns || []).join(' · ')) + '">' + (p.tna.ok ? '✓' : '⚑') + ' TNA' + (p.tna.ready_by && !p.tna.ready_done ? ' ' + dstr(p.tna.ready_by) : '') + '</span>' : '') +
      '<span class="badge badge-price">' + (p.fob ? 'FOB $' + num(p.fob).toFixed(2) : 'CM $' + num(p.cm).toFixed(2)) + '</span>' +
      (days < 14 ? '<span class="badge badge-urgent">🚨 URGENT</span>' : '') +
    '</div>' +
    '<div class="card-progress-bar"><div class="card-progress-fill" style="width:' + p.planned_pct + '%"></div></div>' +
    '<div class="card-footer"><span>' + p.planned_pct + '% planned</span><span class="rem">' + fmt(p.to_plan) + ' to plan</span></div>' +
  '</div>';
};

PEND.table = function (list) {
  const all = list.length && list.every((p) => PEND.sel.has(p.key));
  return '<table class="pend-tbl"><thead><tr>' +
    (PP.canEdit ? '<th class="c"><input type="checkbox"' + (all ? ' checked' : '') + ' onchange="PEND.pickAll(this.checked)" title="Tick all"></th>' : '') +
    '<th>Buyer</th><th>Style</th><th>PO</th><th>Color</th><th>Card</th><th class="r">Order + %</th><th class="r">To plan</th><th>Planned</th>' +
    '<th class="r">SMV</th><th>Ship</th><th>Material</th><th class="r">CM / FOB</th></tr></thead><tbody>' +
    list.map((p) => {
      const days = p.ship_date ? diffDays(PP.today, p.ship_date) : 999;
      const on = PEND.sel.has(p.key);
      return '<tr class="' + (on ? 'picked' : '') + '" draggable="' + (PP.canEdit ? 'true' : 'false') + '" data-key="' + p.key + '" style="--t:' + p.tint + '"' +
        ' data-text="' + esc((p.style + ' ' + p.buyer + ' ' + p.po + ' ' + p.color).toLowerCase()) + '"' +
        ' ondragstart="PEND.dragStart(event,\'' + p.key + '\')" ondragend="PEND.dragEnd(event,\'' + p.key + '\')"' +
        ' onclick="PEND.cardClick(event,\'' + p.key + '\')" oncontextmenu="DET.showCardMenu(event,\'' + p.key + '\')">' +
        (PP.canEdit ? '<td class="c" onclick="event.stopPropagation()"><input type="checkbox"' + (on ? ' checked' : '') + ' onchange="PEND.pick(\'' + p.key + '\',this.checked)"></td>' : '') +
        '<td><i class="pt-dot" style="background:' + p.tint + '"></i>' + esc(p.buyer) + '</td><td class="b">' + esc(p.style) + '</td>' +
        '<td>' + esc(p.po || '—') + '</td><td>' + esc(p.color || '—') + '</td><td>' + (PEND.badge(p) || '<span class="muted">order</span>') + '</td>' +
        '<td class="r m">' + fmt(p.qty) + '</td><td class="r m b">' + fmt(p.to_plan) + '</td>' +
        '<td><div class="pt-bar"><i style="width:' + p.planned_pct + '%"></i></div><small>' + p.planned_pct + '%</small></td>' +
        '<td class="r m">' + (p.smv ? num(p.smv).toFixed(2) : '—') + '</td>' +
        '<td class="' + (days < 14 ? 'bad' : '') + '">' + (p.ship_date ? dstr(p.ship_date) : '—') + '</td>' +
        '<td>' + (p.material === 'Ready' ? '<span class="ok">✓ Ready</span>' : p.material === 'Pending' ? '<span class="warn">⏳ Pending</span>' : '—') + '</td>' +
        '<td class="r m">' + (p.fob ? 'FOB ' + num(p.fob).toFixed(2) : 'CM ' + num(p.cm).toFixed(2)) + '</td></tr>';
    }).join('') + '</tbody></table>';
};

/* ---------- ticking cards ---------- */
PEND.pick = function (key, on) {
  if (on) PEND.sel.add(key); else PEND.sel.delete(key);
  const el = document.querySelector('#pending-scroll [data-key="' + key + '"]');
  if (el) { el.classList.toggle('picked', on); const cb = el.querySelector('input[type=checkbox]'); if (cb) cb.checked = on; }
  PEND.selBar();
};
PEND.pickAll = function (on) { PEND.list().forEach((p) => { if (on) PEND.sel.add(p.key); else PEND.sel.delete(p.key); }); PEND.render(); };
PEND.clearSel = function () { PEND.sel.clear(); PEND.render(); };
PEND.cardClick = function (e, key) {
  if (PP.canEdit && (e.ctrlKey || e.metaKey || e.shiftKey)) { PEND.pick(key, !PEND.sel.has(key)); return; }
  const p = PEND.get(key); if (p) DET.cardCtx('ordersheet', p.id);
};

PEND.selBar = function () {
  const n = PEND.sel.size, bar = $('#pend-selbar');
  document.body.classList.toggle('pp-placing', n > 0 && PP.canEdit);
  if (!bar) return;
  bar.classList.toggle('on', n > 0);
  $('#pend-seln').textContent = n;
  const cards = [...PEND.sel].map(PEND.get).filter(Boolean);
  const styles = new Set(cards.map((c) => c.buyer + '|' + c.base));
  // same style only: split pieces of one order join again, different POs / colours of one style become one card
  const okMerge = styles.size === 1 && cards.length >= 2;
  $('#pend-merge').disabled = !okMerge;
  $('#pend-merge').title = styles.size > 1 ? 'Only the SAME style can be merged — the style no must be exactly the same (only PO / colour different)' : 'Merge the ticked cards of this style into one card (split pieces join again)';
  $('#pend-selhint').textContent = n ? '👉 Now click a line and day on the board — the plan' + (n > 1 ? 's start there one after another' : ' starts there') : '';
};

/* ---------- click on the board with ticked cards → plan starts in that cell ---------- */
PEND.placeAt = function (lineId, day) {
  const order = PEND.list().map((p) => p.key).filter((k) => PEND.sel.has(k));
  if (!order.length) return;
  PR.chain = order.slice(1);
  PR.open(order[0], lineId, day);
};

/* ---------- merge / return / split / unmerge ---------- */
PEND.merge = async function () {
  try { const j = await PP.api('POST', '/planning/api/pending/merge', { keys: [...PEND.sel] }); PEND.sel.clear(); PP.done(j); } catch (e) { /* shown */ }
};
PEND.returnSel = async function (keys) {
  keys = keys || [...PEND.sel];
  if (!keys.length) { PP.toast('Tick the cards to return first.', 'warn'); return; }
  const ok = await PP.confirm(keys.length + ' card(s) go back to the Pending PO list (the orders are not changed). A split piece joins its order card again.', { title: 'Return to Pending PO', yes: 'Return' });
  if (!ok) return;
  try { const j = await PP.api('POST', '/planning/api/pending/return', { keys: keys }); keys.forEach((k) => PEND.sel.delete(k)); PP.done(j); } catch (e) { /* shown */ }
};
PEND.unmerge = async function (key) {
  const p = PEND.get(key); if (!p || p.kind !== 'merge') return;
  try { PP.done(await PP.api('POST', '/planning/api/pending/unmerge', { merge_id: p.merge_id })); } catch (e) { /* shown */ }
};
PEND.split = function (key) {
  const p = PEND.get(key); if (!p) return;
  if (p.kind === 'merge') { PP.toast('Unmerge first, then split one PO.', 'warn'); return; }
  if (p.to_plan < 2) { PP.toast('Nothing to split.', 'warn'); return; }
  SPLIT.open({ title: 'Split pending order', sub: p.buyer + ' · ' + p.style + (p.po ? ' · PO ' + p.po : ''), total: p.to_plan,
    go: async (q) => { PP.done(await PP.api('POST', '/planning/api/pending/split', { key: key, qty: q })); } });
};

/* ---------- drag ---------- */
PEND.dragStart = function (e, key) {
  if (!PP.canEdit) { e.preventDefault(); return; }
  e.dataTransfer.setData('cardId', String(key));
  const c = document.querySelector('#pending-scroll [data-key="' + key + '"]'); if (c) c.classList.add('dragging');
};
PEND.dragEnd = function (e, key) { const c = document.querySelector('#pending-scroll [data-key="' + key + '"]'); if (c) c.classList.remove('dragging'); };

/* ---------- small "split into two" dialog (pending card and plan bar) ---------- */
const SPLIT = { cb: null, total: 0 };
SPLIT.open = function (o) {
  SPLIT.cb = o.go; SPLIT.total = o.total;
  $('#sp2-title').textContent = o.title; $('#sp2-sub').textContent = o.sub;
  $('#sp2-total').textContent = fmt(o.total);
  $('#sp2-qty').value = Math.round(o.total / 2);
  $('#sp2-note').textContent = o.note || 'The new piece becomes its own card in Pending Orders.';
  SPLIT.calc();
  $('#split2').classList.add('open');
  setTimeout(() => { $('#sp2-qty').focus(); $('#sp2-qty').select(); }, 40);
};
SPLIT.calc = function () {
  const q = Math.round(num($('#sp2-qty').value));
  const bad = q <= 0 || q >= SPLIT.total;
  $('#sp2-keep').textContent = bad ? '—' : fmt(SPLIT.total - q);
  $('#sp2-new').textContent = bad ? '—' : fmt(q);
  $('#sp2-go').disabled = bad;
};
SPLIT.part = function (f) { $('#sp2-qty').value = Math.round(SPLIT.total * f); SPLIT.calc(); };
SPLIT.close = function () { $('#split2').classList.remove('open'); SPLIT.cb = null; };
SPLIT.go = async function () {
  const q = Math.round(num($('#sp2-qty').value));
  if (q <= 0 || q >= SPLIT.total || !SPLIT.cb) return;
  const cb = SPLIT.cb; SPLIT.close();
  try { await cb(q); } catch (e) { /* shown */ }
};

/* ---------- hide / show the pending orders panel (remembered on this PC) ---------- */
PEND.toggle = function (force) {
  const a = $('#pending-area');
  const hide = typeof force === 'boolean' ? force : !a.classList.contains('collapsed');
  a.classList.toggle('collapsed', hide);
  try { localStorage.setItem('pp-pend-hidden', hide ? '1' : '0'); } catch (e) { /* private mode */ }
  setTimeout(GANTT.fit, 240);
};
window.addEventListener('DOMContentLoaded', () => {
  let h = false;
  try { h = localStorage.getItem('pp-pend-hidden') === '1'; } catch (e) { /* ignore */ }
  if (h) $('#pending-area').classList.add('collapsed');
});
