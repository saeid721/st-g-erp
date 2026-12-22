/* ST G-ERP - Shipment Alert on the phone (/m/ship). Ship date = Order Entry. Data: /m/api/ship */
'use strict';
const SHIP = { s: { f: '', q: '', buyer: '' } };
SHIP.B = { over: 'Overdue — ship date passed', week: 'This week (0-7 days)', next: 'Next week (8-14 days)', later: 'Later' };
SHIP.ST = { shipped: ['Shipped', 'mut'], ready: ['Ready to ship', 'ok'], late: ['Will be LATE', 'bad'], norate: ['No production', 'bad'], ok: ['On time', 'ok'] };

SHIP.init = function () {
  const box = $('#sp'), S = SHIP.s;
  S.date = box.dataset.date; S.days = +box.dataset.days || 30; S.f = box.dataset.f || '';
  MB.dateBar($('#sp-date'), (v) => { location.href = '/m/ship?date=' + v + '&days=' + S.days; });
  box.addEventListener('input', (e) => {
    if (e.target.id === 'sp-q') { S.q = e.target.value.trim().toLowerCase(); SHIP.list(); }
  });
  box.addEventListener('change', (e) => { if (e.target.id === 'sp-b') { S.buyer = e.target.value; SHIP.list(); } });
  box.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { S.f = f.dataset.f; $$('[data-f]').forEach((x) => x.classList.toggle('on', x.dataset.f === S.f)); SHIP.list(); return; }
    const d = e.target.closest('[data-days]');
    if (d) { location.href = '/m/ship?date=' + S.date + '&days=' + d.dataset.days; return; }
    const nd = e.target.closest('[data-act="nodate"]');
    if (nd) { $('#sp-nd').hidden = !$('#sp-nd').hidden; }
  });
  SHIP.load();
};

SHIP.load = async function () {
  const S = SHIP.s;
  let j;
  try { j = await MB.get('/m/api/ship?date=' + S.date + '&days=' + S.days); } catch (e) {
    if (e.message !== 'auth') $('#sp').innerHTML = '<div class="mb-card mb-msg">Cannot reach the ERP. Check the WiFi.</div>';
    return;
  }
  S.j = j;
  const O = j.orders, n = (fn) => O.filter(fn).length;
  const buyers = [...new Set(O.map((o) => o.buyer))].sort();
  const late = n((o) => o.status === 'late'), nor = n((o) => o.status === 'norate');
  $('#sp').innerHTML =
    '<div class="sp-days">' + [7, 14, 30, 60].map((d) => '<button data-days="' + d + '" class="' + (d === S.days ? 'on' : '') + '">' + d + ' days</button>').join('') + '</div>' +
    '<div class="sp-k">' +
    '<div class="' + (j.count.over ? 'bad' : '') + '"><small>Overdue</small><b>' + j.count.over + '</b></div>' +
    '<div><small>This week</small><b>' + j.count.week + '</b></div>' +
    '<div class="' + (late ? 'bad' : 'ok') + '"><small>Will be late</small><b>' + late + '</b></div>' +
    '<div class="' + (nor ? 'warn' : '') + '"><small>No production</small><b>' + nor + '</b></div>' +
    '<div class="bad wide"><small>Sewing left</small><b>' + fmt(j.total.sew_left) + '</b></div>' +
    '<div class="warn wide"><small>Finishing left</small><b>' + fmt(j.total.fin_left) + '</b></div></div>' +
    (j.nodate_n ? '<button class="sp-nd" data-act="nodate">⚠ ' + j.nodate_n + ' running order' + (j.nodate_n > 1 ? 's have' : ' has') + ' NO ship date — no alert possible. <u>See list</u></button>' +
      '<div id="sp-nd" class="mb-card" hidden><p class="mut">Fill the Ship Date in Order Entry (PC).</p>' +
      j.nodate.map((o) => '<div class="sp-ndr"><b>' + esc(o.style) + '</b><small>' + esc(o.buyer) + ' · sewn ' + fmt(o.sewn) + ' / ' + fmt(o.qty) + (o.lines.length ? ' · ' + esc(o.lines.join(', ')) : '') + '</small></div>').join('') + '</div>' : '') +
    '<div class="or-f sp-f">' + [['', 'All', O.length], ['risk', 'At risk', late + nor], ['over', 'Overdue', j.count.over], ['week', 'This week', j.count.week],
      ['next', 'Next week', j.count.next], ['later', 'Later', j.count.later], ['ready', 'Ready', n((o) => o.status === 'ready' || o.status === 'shipped')]]
      .map(([k, l, c]) => '<button data-f="' + k + '" class="' + (S.f === k ? 'on' : '') + (k === 'risk' && c ? ' red' : '') + '">' + l + ' <b>' + c + '</b></button>').join('') + '</div>' +
    '<div class="sp-s"><input type="search" id="sp-q" placeholder="Search buyer or style…"><select id="sp-b"><option value="">All buyers</option>' +
    buyers.map((b) => '<option>' + esc(b) + '</option>').join('') + '</select></div>' +
    '<div id="sp-list"></div>';
  SHIP.list();
};

SHIP.list = function () {
  const S = SHIP.s, pc = (a, b) => (b ? Math.min(100, Math.max(0, a * 100 / b)) : 0);
  const rs = S.j.orders.filter((o) => (!S.f || (S.f === 'risk' ? (o.status === 'late' || o.status === 'norate') : S.f === 'ready' ? (o.status === 'ready' || o.status === 'shipped') : o.bucket === S.f)) &&
    (!S.buyer || o.buyer === S.buyer) && (!S.q || (o.buyer + ' ' + o.style + ' ' + o.po + ' ' + o.item).toLowerCase().includes(S.q)));
  const bar = (l, v, of, c) => '<div class="ob"><span>' + l + '</span><div class="pb"><i class="' + c + '" style="width:' + pc(v, of) + '%"></i></div><b>' + fmt(v) + '</b></div>';
  let h = '', cur = null;
  rs.forEach((o) => {
    if (o.bucket !== cur) {
      cur = o.bucket;
      const g = rs.filter((x) => x.bucket === cur);
      h += '<h4 class="sp-g ' + cur + '">' + SHIP.B[cur] + ' <small>' + g.length + ' · sewing left ' + fmt(g.reduce((a, x) => a + x.sew_left, 0)) + '</small></h4>';
    }
    const st = SHIP.ST[o.status] || ['', ''], f = o.fc;
    const when = o.days < 0 ? (-o.days) + ' d late' : o.days === 0 ? 'today' : o.days === 1 ? '1 day' : o.days + ' days';
    let fc = '';
    if (o.days < 0 && o.ship_left) fc = '<div class="fc bad"><b>Ship date passed · ' + fmt(o.ship_left) + ' pcs not shipped</b>' + (f && f.finish ? '<small>Forecast finish ' + dd(f.finish).slice(0, 6) + ' · now ' + fmt(f.sew_rate) + ' sewn/day</small>' : '') + '</div>';
    else if (f && typeof ORD !== 'undefined') fc = ORD.fc(o);
    h += '<section class="mb-card od sp-c ' + o.status + ((o.status === 'late' || o.status === 'norate') ? ' risk' : '') + '">' +
      '<div class="od-h"><div><small>' + esc([o.buyer, o.po ? 'PO ' + o.po : '', o.item, o.color].filter(Boolean).join(' · ')) + '</small><b>' + esc(o.style) + '</b></div>' +
      '<div class="od-s ' + (o.days <= 3 ? 'bad' : '') + '"><small>Ship · ' + when + '</small><b>' + dd(o.ship) + '</b></div></div>' +
      '<div class="sp-tg"><span class="tag ' + st[1] + '">' + st[0] + '</span> <span class="mut">Order ' + fmt(o.qty) + ' · ' + o.work_days + ' working days left</span></div>' +
      bar('Cut', o.cut, o.qty, '') + bar('Sewn', o.sewn, o.qty, 'ok') + bar('Poly', o.poly, o.qty, 'ok') + (o.shipped ? bar('Shipped', o.shipped, o.qty, 'ok') : '') +
      '<div class="sp-left"><div class="' + (o.sew_left ? 'bad' : 'ok') + '"><small>Sewing left</small><b>' + (o.sew_left ? fmt(o.sew_left) : '✓') + '</b></div>' +
      '<div class="' + (o.fin_left ? 'warn' : 'ok') + '"><small>Finishing left</small><b>' + (o.fin_left ? fmt(o.fin_left) : '✓') + '</b></div>' +
      '<div><small>Lines</small><b class="sm">' + (o.lines.length ? esc(o.lines.join(', ')) : '–') + '</b></div></div>' +
      fc + '</section>';
  });
  $('#sp-list').innerHTML = h || '<div class="mb-card mb-msg">No order here.' + (S.j.orders.length ? '' : ' No running order ships within ' + S.days + ' days.') + '</div>';
};
