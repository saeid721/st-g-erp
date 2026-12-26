/* Hourly Dashboard: the data is the HTML table; phone/tablet cards are built from it */
(function () {
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var date = $('#hd-date'), floor = $('#hd-floor'), table = $('#hd-t'), body = table.tBodies[0], DATA = date.value, KEY = 'hd-view';
  var rows = [].slice.call(body.rows), metric = 'out', status = '', open = {};
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function num(s) { return parseFloat(String(s).replace(/[^\d.-]/g, '')) || 0; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var hours = all('#hd-t th.hh').map(function (t) { return t.textContent; });
  var lines = rows.filter(function (r) { return r.cells.length > 12 && !r.className; }).map(function (r, i) {
    var c = [].map.call(r.cells, function (x) { return x.textContent.trim(); }), by = r.cells[1].querySelector('.by');
    return { tr: r, i: i, floor: r.dataset.floor, c: c, line: r.cells[0].firstChild.textContent.trim(), buyer: by.textContent, style: c[1].slice(by.textContent.length).trim(), ach: num(c[8]), eff: num(c[9]), teff: num(c[5]), pl: num(c[12]) };
  });

  var tools = el('div', 'hd-tools no-print');
  tools.innerHTML = '<input type="search" id="hd-q" placeholder="Search line, buyer or style" aria-label="Search lines"><select id="hd-sort" aria-label="Sort lines"><option value="line">Line order</option><option value="low">Lowest achievement</option><option value="high">Highest achievement</option><option value="loss">Lowest profit</option></select><div class="hd-chips" id="hd-chips"></div>';
  var cards = el('div', 'hd-cards no-print'), card = $('.hd-card');
  card.insertBefore(tools, $('#hd-note')); card.insertBefore(cards, $('.hd-scroll'));
  var q = $('#hd-q'), sort = $('#hd-sort'), note = $('#hd-note'), warn = note.querySelector('.warn');
  if (warn) { var d = el('details'); d.appendChild(el('summary', '', 'Hourly output not entered for some lines')); d.appendChild(warn); note.appendChild(d); }

  function level(a) { return a >= 100 ? 'good' : a >= 90 ? 'warn' : 'bad'; }
  function buildCard(x) {
    var c = x.c, d = el('details', 'hd-line'), s = el('summary'), top = el('div', 'hd-top'), id = el('div', 'hd-id'), val = el('div', 'hd-val');
    var tone = metric === 'pl' ? (x.pl < 0 ? 'bad' : 'good') : level(metric === 'eff' ? x.eff / (x.teff || 1) * 100 : x.ach);
    d.dataset.tone = tone; d.open = !!open[x.line]; d.ontoggle = function () { open[x.line] = d.open; };
    id.appendChild(el('b', '', x.line)); id.appendChild(el('span', '', x.buyer)); id.appendChild(el('small', '', x.style));
    val.appendChild(el('b', '', metric === 'out' ? c[6] : metric === 'eff' ? c[9] : '$' + c[12]));
    val.appendChild(el('small', '', metric === 'out' ? 'of ' + c[7] + ' pcs' : metric === 'eff' ? 'target ' + c[5] : (x.pl < 0 ? 'loss' : 'profit')));
    top.appendChild(id); top.appendChild(val); s.appendChild(top);
    var bar = el('div', 'hd-prog'), fill = el('i'); fill.style.width = Math.min(x.ach, 100) + '%'; bar.appendChild(fill); s.appendChild(bar);
    var gap = num(c[7]) - num(c[6]), f = el('div', 'hd-foot');
    f.appendChild(el('span', '', x.ach + '% achieved')); f.appendChild(el('span', '', gap > 0 ? gap.toLocaleString() + ' pcs short' : 'Target met')); s.appendChild(f); d.appendChild(s);
    var dl = el('dl');
    [['SMV', c[2]], ['Manpower', c[3]], ['Target/hr', c[4]], ['Efficiency', c[9]], ['Target eff.', c[5]], ['CM earned', '$' + c[10]], ['Cost', '$' + c[11]], ['Profit / loss', '$' + c[12]]].forEach(function (p) {
      var w = el('div'); w.appendChild(el('dt', '', p[0])); w.appendChild(el('dd', '', p[1])); dl.appendChild(w); });
    d.appendChild(dl);
    var h = el('div', 'hd-hours'); hours.forEach(function (n, i) { var v = c[13 + i]; if (v && v !== '·') { var w = el('span'); w.appendChild(el('small', '', n)); w.appendChild(el('b', '', v)); h.appendChild(w); } });
    d.appendChild(h.children.length ? h : el('p', 'hd-nohr', 'No hour-by-hour entry. This is the day total.'));
    return d;
  }
  function show() {
    var has = date.value === DATA, f = floor.value, t = q.value.trim().toLowerCase(), s = sort.value;
    var pool = lines.filter(function (x) { return has && (!f || x.floor === f) && (!t || (x.line + ' ' + x.buyer + ' ' + x.style).toLowerCase().indexOf(t) > -1); });
    var list = pool.filter(function (x) { return !status || level(x.ach) === status; });
    list.sort(function (a, b) { return s === 'low' ? a.ach - b.ach : s === 'high' ? b.ach - a.ach : s === 'loss' ? a.pl - b.pl : a.i - b.i; });
    var chips = $('#hd-chips'); chips.textContent = '';
    [['', 'All'], ['bad', 'Below 90%'], ['warn', '90–99%'], ['good', 'On target']].forEach(function (k) {
      var b = el('button', status === k[0] ? 'on' : '', k[1] + ' '); b.type = 'button'; b.dataset.s = k[0];
      b.appendChild(el('b', '', pool.filter(function (x) { return !k[0] || level(x.ach) === k[0]; }).length)); chips.appendChild(b); });
    var plain = s === 'line', whole = !t && !status;
    (plain ? rows : list.map(function (x) { return x.tr; }).concat(rows)).forEach(function (r, i) { if (plain || i < list.length || list.every(function (x) { return x.tr !== r; })) body.appendChild(r); });
    rows.forEach(function (r) {
      var x = lines.filter(function (l) { return l.tr === r; })[0];
      r.hidden = x ? list.indexOf(x) < 0 : !(has && plain && whole && (!f || r.dataset.floor === f));
    });
    cards.textContent = '';
    var last = null;
    list.forEach(function (x) {
      if (plain && x.floor !== last) { last = x.floor; cards.appendChild(el('h4', '', floor.querySelector('[value="' + last + '"]').textContent)); }
      cards.appendChild(buildCard(x));
    });
    if (!list.length) {
      var e = el('div', 'hd-none-card', has ? 'No line matches this filter.' : 'No sewing entry for this date yet.');
      var b = el('button', '', has ? 'Clear filters' : 'Show ' + DATA.split('-').reverse().join('-')); b.type = 'button';
      b.onclick = function () { if (has) { q.value = ''; status = ''; floor.value = ''; } else date.value = DATA; show(); };
      e.appendChild(b); cards.appendChild(e);
    }
    all('[data-kpi]').forEach(function (x) { x.hidden = !has || x.dataset.kpi !== f; });
    $('#hd-t tfoot').hidden = !has || !!f || !whole;
    $('#hd-none').hidden = has; note.hidden = !has;
    table.dataset.m = metric;
    all('#hd-metric button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === metric); b.setAttribute('aria-pressed', b.dataset.m === metric); });
    all('[data-legend]').forEach(function (x) { x.hidden = (x.dataset.legend === 'pl') !== (metric === 'pl'); });
    $('#hd-clock').textContent = date.value.split('-').reverse().join('-');
    $('.hd-step [data-step="1"]').disabled = date.value >= iso(new Date());
    try { sessionStorage.setItem(KEY, JSON.stringify({ d: date.value, f: f, m: metric, s: status, q: q.value, o: s, a: $('#hd-auto').checked })); } catch (x) {}
  }
  try { var v = JSON.parse(sessionStorage.getItem(KEY)); if (v) { date.value = v.d || DATA; floor.value = v.f; metric = v.m; status = v.s; q.value = v.q; sort.value = v.o; $('#hd-auto').checked = v.a; } } catch (x) {}
  all('.hd-step button').forEach(function (b) { b.onclick = function () { var d = new Date((date.value || DATA) + 'T00:00'); d.setDate(d.getDate() + +b.dataset.step); date.value = iso(d); show(); }; });
  $('#hd-today').onclick = function () { date.value = iso(new Date()); show(); };
  date.onchange = function () { if (!date.value) date.value = DATA; show(); };
  floor.onchange = sort.onchange = q.oninput = $('#hd-auto').onchange = show;
  $('#hd-chips').onclick = function (e) { var b = e.target.closest('button'); if (b) { status = b.dataset.s; show(); } };
  all('#hd-metric button').forEach(function (b) { b.onclick = function () { metric = b.dataset.m; show(); }; });
  $('#hd-refresh').onclick = function () { location.reload(); };
  $('#hd-print').onclick = function () { print(); };
  setInterval(function () { if ($('#hd-auto').checked && !document.hidden && date.value === iso(new Date())) location.reload(); }, 60000);
  show();
})();
