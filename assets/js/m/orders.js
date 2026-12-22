/* ST G-ERP - order status, WIP and alerts.
   /m/api/orders   running orders with cut / input / sewn / poly / shipped and ship-date risk
   /m/api/wip      WIP by stage and line by line (days of feeding)
   /m/api/alerts   alerts worked out from the entered data */
'use strict';
const ORD = {};
const pc = (a, b) => (b ? Math.min(100, Math.max(0, a * 100 / b)) : 0);

ORD.init = function () {
  const box = $('#or');
  ORD.s = { date: box.dataset.date, tab: box.dataset.tab, q: box.dataset.q || '', f: box.dataset.ship ? 'week' : box.dataset.q ? 'all' : 'week' };
  MB.dateBar($('#or-date'), (v) => { location.href = '/m/orders?date=' + v + (ORD.s.tab === 'wip' ? '&tab=wip' : ''); });
  box.addEventListener('input', (e) => { if (e.target.id === 'or-q') { ORD.s.q = e.target.value; ORD.list(); } });
  box.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { ORD.s.f = f.dataset.f; $$('[data-f]').forEach((x) => x.classList.toggle('on', x === f)); ORD.list(); return; }
    const c = e.target.closest('.od');
    if (c && !e.target.closest('a')) c.classList.toggle('open');
  });
  (ORD.s.tab === 'wip' ? ORD.wip : ORD.orders)();
};

ORD.orders = async function () {
  let j;
  try { j = await MB.get('/m/api/orders?date=' + ORD.s.date); } catch (e) { return; }
  ORD.s.all = j.orders;
  const n = (fn) => j.orders.filter(fn).length;
  $('#or').innerHTML = '<input id="or-q" class="mh-find" type="search" placeholder="Search buyer or style…" value="' + esc(ORD.s.q) + '">' +
    '<div class="or-f">' + [['week', 'Ships this week', n((o) => o.week)], ['prod', 'In production', n((o) => o.started && o.poly < o.qty)],
      ['new', 'Not started', n((o) => !o.started)], ['all', 'All running', j.orders.length]]
      .map(([k, l, c]) => '<button data-f="' + k + '" class="' + (ORD.s.f === k ? 'on' : '') + (k === 'risk' && c ? ' red' : '') + '">' + l + ' <b>' + c + '</b></button>').join('') + '</div>' +
    '<div id="or-list"></div>';
  ORD.list();
};

ORD.list = function () {
  const S = ORD.s, t = S.q.trim().toLowerCase();
  let rs = S.all.filter((o) => (S.f === 'all' || (S.f === 'prod' && o.started && o.poly < o.qty) || (S.f === 'week' && o.week) || (S.f === 'new' && !o.started)) &&
    (!t || (o.buyer + ' ' + o.style).toLowerCase().includes(t)));
  const more = rs.length > 80;
  rs = rs.slice(0, 80);
  const bar = (lbl, v, of, cls) => '<div class="ob"><span>' + lbl + '</span><div class="pb"><i class="' + cls + '" style="width:' + pc(v, of) + '%"></i></div><b>' + fmt(v) + '</b></div>';
  let head = '';
  if (S.f === 'week') {
    const w = S.all.filter((o) => o.week);
    const late = w.filter((o) => o.fc && o.fc.status !== 'ok' && o.fc.status !== 'done').length;
    head = '<section class="mb-card wk"><h4>Shipment this week · ' + w.length + ' order' + (w.length === 1 ? '' : 's') + (late ? ' · <span class="bad">' + late + ' at risk</span>' : '') + '</h4><div class="wk-k">' +
      '<div><small>Order qty</small><b>' + fmt(w.reduce((a, o) => a + o.qty, 0)) + '</b></div>' +
      '<div class="' + (w.some((o) => o.sew_left) ? 'bad' : 'ok') + '"><small>Sewing left</small><b>' + fmt(w.reduce((a, o) => a + o.sew_left, 0)) + '</b></div>' +
      '<div class="' + (w.some((o) => o.fin_left) ? 'warn' : 'ok') + '"><small>Finishing left</small><b>' + fmt(w.reduce((a, o) => a + o.fin_left, 0)) + '</b></div></div>' +
      (w.length ? '' : '<p class="mut">Nothing ships in the next 7 days with poly still to do.</p>') + '</section>';
  }
  $('#or-list').innerHTML = head + rs.map((o) => {
    const late = o.days != null && o.days < 0 && o.poly < o.qty;
    const shipTxt = o.ship ? dd(o.ship) + (o.days != null ? ' · ' + (o.days < 0 ? Math.abs(o.days) + ' d late' : o.days === 0 ? 'today' : o.days + ' d') : '') : 'no ship date';
    return '<section class="mb-card od' + (o.risk || late ? ' risk' : '') + '">' +
      '<div class="od-h"><div><small>' + esc(o.buyer) + ' · ' + esc(o.item || '') + '</small><b>' + esc(o.style) + '</b></div>' +
      '<div class="od-s ' + (o.risk || late ? 'bad' : '') + '"><small>Ship</small><b>' + shipTxt + '</b></div></div>' +
      '<div class="od-q">Order <b>' + fmt(o.qty) + '</b> · with extra <b>' + fmt(o.q2) + '</b>' + (o.lines.length ? ' · lines <b>' + esc(o.lines.join(', ')) + '</b>' : '') + '</div>' +
      (o.fc ? ORD.fc(o) : '') +
      (o.week ? '<div class="od-left"><span class="' + (o.sew_left ? 'bad' : 'ok') + '">Sewing left <b>' + fmt(o.sew_left) + '</b>' + (o.sew_left && o.days > 0 ? '<small>' + fmt(Math.ceil(o.sew_left / o.days)) + '/day</small>' : '') + '</span>' +
        '<span class="' + (o.fin_left ? 'warn' : 'ok') + '">Finishing left <b>' + fmt(o.fin_left) + '</b>' + (o.fin_left && o.days > 0 ? '<small>' + fmt(Math.ceil(o.fin_left / o.days)) + '/day</small>' : '') + '</span></div>' : '') +
      bar('Cut', o.cut, o.q2, '') + bar('Input', o.input, o.q2, '') + bar('Sewn', o.sewn, o.q2, 'ok') + bar('Poly', o.poly, o.qty, 'ok') + (o.shipped ? bar('Shipped', o.shipped, o.qty, 'ok') : '') +
      '<div class="od-x"><span>Cutting in hand <b>' + fmt(o.cut_inhand) + '</b></span><span>Sewing WIP <b>' + fmt(o.sew_wip) + '</b></span>' +
      '<span>Finishing backlog <b>' + fmt(o.fin_backlog) + '</b></span><span>Poly left <b class="' + (o.qty - o.poly > 0 && o.risk ? 'bad' : '') + '">' + fmt(Math.max(0, o.qty - o.poly)) + '</b></span></div></section>';
  }).join('') + (more ? '<p class="mut ctr">Showing 80 — search to narrow.</p>' : '') + (!rs.length ? '<div class="mb-card mb-msg">No order here.</div>' : '');
};

ORD.wip = async function () {
  let j;
  try { j = await MB.get('/m/api/wip?date=' + ORD.s.date); } catch (e) { return; }
  const T = j.total;
  let h = '<section class="sm-tiles wip3"><div><small>Cutting in hand</small><b>' + fmt(T.cut_inhand) + '</b><em>cut − input</em></div>' +
    '<div><small>Sewing WIP</small><b>' + fmt(T.sew_wip) + '</b><em>input − sewn</em></div>' +
    '<div><small>Finishing backlog</small><b>' + fmt(T.fin_backlog) + '</b><em>sewn − poly</em></div></section>';
  h += '<div class="sm-sort"><span>Line by line — input in hand</span></div>';
  let fl = null;
  j.lines.forEach((l) => {
    if (l.floor !== fl) { if (fl !== null) h += '</section>'; fl = l.floor; h += '<section class="mb-card sm-fl"><div class="sm-fh"><b>' + esc(fl) + '</b><span>days of feeding = WIP ÷ day target</span></div>'; }
    const cls = l.days == null ? '' : l.days < 1 ? 'bad' : l.days < 2 ? 'warn' : 'ok';
    h += '<div class="sm-l"><div class="c"><b>' + esc(l.line) + '</b><small>' + esc(l.style) + '</small></div><div class="m">' +
      '<div class="n"><span>WIP <b>' + fmt(l.wip) + '</b> pcs</span><span class="' + cls + '">' + (l.days == null ? '–' : l.days + ' day' + (l.days === 1 ? '' : 's')) + '</span></div>' +
      '<div class="pb"><i class="' + cls + '" style="width:' + (l.days == null ? 0 : Math.min(100, l.days * 33.3)) + '%"></i></div>' +
      '<div class="x"><span>Input ' + fmt(l.input) + '</span><span>Sewn ' + fmt(l.sewn) + '</span><span>Day target ' + (l.day_target ? fmt(l.day_target) : '–') + '</span>' +
      (l.stale ? '<span>last ' + dd(l.stale) + '</span>' : '') + '</div></div></div>';
  });
  if (fl !== null) h += '</section>';
  $('#or').innerHTML = h;
};

/* =================== ALERTS =================== */
const ALR = {};
ALR.ICON = { missing: '⏰', behind: '▼', dhu: '✖', npt: '⏸', feeding: '⚠', nomp: '☷', ship: '🚚', mech: '🔧' };
ALR.init = function () {
  ALR.load();
  setInterval(ALR.load, 120000);
  $('#al-ref').addEventListener('click', ALR.load);
  const sv = $('#al-save');
  if (sv) sv.addEventListener('click', async () => {
    const body = {};
    $$('[data-lim]').forEach((i) => { body[i.dataset.lim] = i.value; });
    const r = await fetch('/m/api/alerts/settings', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    $('#al-st').textContent = j.ok ? ' ✓ Saved' : ' ✕ ' + j.message;
    if (j.ok) ALR.load();
  });
};
ALR.load = async function () {
  const box = $('#al');
  let j;
  const at = new URLSearchParams(location.search).get('at');
  try { j = await MB.get('/m/api/alerts?date=' + box.dataset.date + (at ? '&at=' + at : '')); } catch (e) { return; }
  try { sessionStorage.removeItem('shl_bell'); } catch (e) { /* */ }
  MB.bell();
  if (!j.alerts.length) { box.innerHTML = '<div class="mb-card mb-msg"><b style="font-size:28px">✓</b><br>No alert right now · checked ' + j.at + '</div>'; return; }
  const hi = j.alerts.filter((a) => a.level === 'high').length;
  box.innerHTML = '<div class="pl-sum">' + (hi ? '<span class="pill bad">' + hi + ' urgent</span>' : '') + '<span class="pill">' + j.alerts.length + ' alert' + (j.alerts.length > 1 ? 's' : '') + '</span><span class="pill">checked ' + j.at + '</span></div>' +
    j.alerts.map((a) => '<a class="mb-card al-r ' + a.level + '"' + (a.link ? ' href="' + esc(a.link) + '"' : '') + '><span class="al-i k-' + a.kind + '">' + (ALR.ICON[a.kind] || '!') + '</span>' +
      '<span class="al-t"><b>' + (a.line ? '<i class="en-lnb">' + esc(a.line) + '</i>' : '') + esc(a.title) + '</b><small>' + esc(a.text) + '</small></span>' + (a.link ? '<span class="al-go">›</span>' : '') + '</a>').join('');
};

ORD.fc = function (o) {
  const f = o.fc, d2 = (x) => (x ? dd(x).slice(0, 6) : '');
  if (f.status === 'norate') return '<div class="fc bad"><b>⚠ No production in the last 14 days</b><small>Cannot forecast — start the style or check the entries.</small></div>';
  if (f.status === 'late') return '<div class="fc bad"><b>Forecast: ' + f.late + ' day' + (f.late > 1 ? 's' : '') + ' LATE · finish ' + d2(f.finish) + '</b><small>Now ' + fmt(f.sew_rate) + ' sewn/day, ' + fmt(f.poly_rate) + ' poly/day · need ' + fmt(f.need_sew) + ' sewn & ' + fmt(f.need_poly) + ' poly per working day</small></div>';
  return '<div class="fc ok"><b>Forecast: on time · finish ' + d2(f.finish) + '</b><small>Now ' + fmt(f.sew_rate) + ' sewn/day, ' + fmt(f.poly_rate) + ' poly/day · need ' + fmt(f.need_sew || 0) + ' & ' + fmt(f.need_poly || 0) + '</small></div>';
};
