/* Packing List Register: every packing list and where it stands. Filters, search, print and Excel. */
(function () {
  var B = window.PKR, root = document.getElementById('ck'), R = '/production/packing-register';
  var S = { from: B.today.slice(0, 8) + '01', to: B.today, buyer: '', stage: '', mode: '', q: '', d: null, busy: false };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var opt = function (list, v, first) { return '<option value="">' + first + '</option>' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var qs = function () { return ['from', 'to', 'buyer', 'stage', 'mode', 'q'].map(function (k) { return k + '=' + encodeURIComponent(S[k] || ''); }).join('&'); };
  function load() {
    S.busy = true; draw();
    fetch(R + '-data?' + qs(), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { S.busy = false; S.d = j.ok ? j : null; draw(); }).catch(function () { S.busy = false; draw(); });
  }
  function draw() {
    var a = document.activeElement, keep = a && a.id === 'q', d = S.d;
    var h = '<div class="bx"><div class="g" style="--n:9">' + fld('From', '<input type="date" id="from" value="' + esc(S.from) + '">') + fld('To', '<input type="date" id="to" value="' + esc(S.to) + '">') +
      fld('Buyer', '<select id="buyer">' + opt(B.buyers.map(function (x) { return [x.id, x.name]; }), S.buyer, 'All') + '</select>') + fld('Status', '<select id="stage">' + opt(B.stages.map(function (x) { return [x, x]; }), S.stage, 'All') + '</select>') +
      fld('Ship mode', '<select id="mode">' + opt(B.modes.map(function (x) { return [x, x]; }), S.mode, 'All') + '</select>') + '<div style="grid-column:span 2">' + fld('Search', '<input id="q" placeholder="No, Job, PO, buyer, style, destination" value="' + esc(S.q) + '">') + '</div>' +
      '<div style="align-self:end;white-space:nowrap;grid-column:span 2;text-align:right"><button class="b k" id="load" type="button">Load</button> <a class="b" target="_blank" href="' + R + '-print?' + qs() + '">Print</a> <a class="b" href="' + R + '-xlsx?' + qs() + '">Excel</a></div></div></div>';
    h += '<div class="bx rg"><div class="hd"><h3>' + (d ? f(d.total.lists) + ' packing lists' : 'Packing lists') + (S.busy ? ' <span class="s">loading…</span>' : '') + '</h3><div><a class="b" href="/production/packing-list">New packing list</a></div></div><div class="sc"><table><tr><th style="text-align:left">Packing List No</th><th style="text-align:left">Date</th><th style="text-align:left">Job No</th><th style="text-align:left">PO No</th><th style="text-align:left">Buyer</th><th style="text-align:left">Style</th><th>Cartons</th><th>Quantity</th><th style="text-align:left">Destination</th><th style="text-align:left">Del Date</th><th style="text-align:left">Ship mode</th><th style="text-align:left">Status</th></tr>';
    h += d && d.rows.length ? d.rows.map(function (r) {
      return '<tr class="pick" data-open="' + r.id + '"><td class="a n"><b>' + esc(r.no) + '</b></td><td class="a n">' + day(r.date) + '</td><td class="a">' + esc(r.job) + '</td><td class="a">' + esc(r.po) + '</td><td class="a">' + esc(r.buyer || '—') + '</td><td class="a">' + esc(r.style || '—') + '</td><td>' + f(r.cartons) + '</td><td>' + f(r.qty) + '</td><td class="a">' + esc(r.destination || '—') + '</td><td class="a n">' + (r.del_date ? day(r.del_date) : '—') + '</td><td class="a">' + esc(r.ship_mode || '—') + '</td><td class="a"><span class="pill p-' + esc(r.stage.split(' ')[0]) + '">' + esc(r.stage) + '</span></td></tr>';
    }).join('') + '<tr class="tt"><td class="a" colspan="6">' + f(d.total.lists) + ' packing lists</td><td>' + f(d.total.cartons) + '</td><td>' + f(d.total.qty) + '</td><td colspan="4"></td></tr>' : '<tr><td class="a" colspan="12">' + (S.busy ? 'Loading…' : 'No packing list for this choice.') + '</td></tr>';
    root.innerHTML = h + '</table></div><p class="s" style="margin:9px 0 0">Click a row to open the list. Cancelled lists are shown only when Status = Cancelled. Print and Excel give the register as filtered.</p></div>';
    if (keep) { var e = document.getElementById('q'); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
  }
  root.addEventListener('click', function (e) {
    var t = e.target, x = t.closest ? t.closest('[data-open]') : null;
    if (x) { window.location = '/production/packing-list?id=' + x.getAttribute('data-open'); return; }
    if (t.id === 'load') load();
  });
  root.addEventListener('change', function (e) { var t = e.target; if (S.hasOwnProperty(t.id) && t.id !== 'q') { S[t.id] = t.value; load(); } });
  root.addEventListener('input', function (e) { if (e.target.id === 'q') S.q = e.target.value; });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'q') { e.preventDefault(); load(); } });
  load();
})();
