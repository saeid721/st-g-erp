/* Shipment Register: every shipment challan of the store. Filters, search, print and Excel. */
(function () {
  var B = window.SHR, root = document.getElementById('ck'), R = '/store/shipment-register';
  var S = { from: B.today.slice(0, 8) + '01', to: B.today, buyer: '', stage: '', q: '', d: null, busy: false };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v, n) { return v == null ? '—' : Number(v).toLocaleString('en-US', n ? { minimumFractionDigits: n, maximumFractionDigits: n } : {}); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var opt = function (list, v, first) { return '<option value="">' + first + '</option>' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var qs = function () { return ['from', 'to', 'buyer', 'stage', 'q'].map(function (k) { return k + '=' + encodeURIComponent(S[k] || ''); }).join('&'); };
  function load() {
    S.busy = true; draw();
    fetch(R + '-data?' + qs(), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { S.busy = false; S.d = j.ok ? j : null; draw(); }).catch(function () { S.busy = false; draw(); });
  }
  function draw() {
    var a = document.activeElement, keep = a && a.id === 'q', d = S.d;
    var h = '<div class="bx"><div class="g" style="--n:8">' + fld('From', '<input type="date" id="from" value="' + esc(S.from) + '">') + fld('To', '<input type="date" id="to" value="' + esc(S.to) + '">') +
      fld('Buyer', '<select id="buyer">' + opt(B.buyers.map(function (x) { return [x.id, x.name]; }), S.buyer, 'All') + '</select>') + fld('Status', '<select id="stage">' + opt(B.stages.map(function (x) { return [x, x]; }), S.stage, 'All') + '</select>') +
      '<div style="grid-column:span 2">' + fld('Search', '<input id="q" placeholder="Challan, job, packing list, buyer, vehicle" value="' + esc(S.q) + '">') + '</div>' +
      '<div style="align-self:end;white-space:nowrap;grid-column:span 2;text-align:right"><button class="b k" id="load" type="button">Load</button> <a class="b" target="_blank" href="' + R + '-print?' + qs() + '">Print</a> <a class="b" href="' + R + '-xlsx?' + qs() + '">Excel</a></div></div></div>';
    h += '<div class="bx rg"><div class="hd"><h3>' + (d ? f(d.total.challans) + ' shipment challans' : 'Shipment challans') + (S.busy ? ' <span class="s">loading…</span>' : '') + '</h3><div><a class="b" href="/store/shipment-challan">New shipment challan</a></div></div><div class="sc"><table><tr><th style="text-align:left">Challan No</th><th style="text-align:left">Date</th><th style="text-align:left">Buyer</th><th style="text-align:left">Job No</th><th>Lists</th><th>Cartons</th><th>Quantity</th><th>G.W. kg</th><th>CBM</th><th style="text-align:left">Ship mode</th><th style="text-align:left">Place of loading</th><th style="text-align:left">Vehicle</th><th style="text-align:left">Gate pass</th><th style="text-align:left">Export invoice</th><th style="text-align:left">Status</th></tr>';
    h += d && d.rows.length ? d.rows.map(function (r) {
      return '<tr class="pick" data-open="' + r.id + '"><td class="a n"><b>' + esc(r.no) + '</b></td><td class="a n">' + day(r.date) + '</td><td class="a">' + esc(r.buyer || '—') + '</td><td class="a">' + esc(r.jobs || '—') + '</td><td>' + f(r.lists) + '</td><td>' + f(r.cartons) + '</td><td>' + f(r.qty) + '</td><td>' + f(r.gross_wt, 2) + '</td><td>' + f(r.cbm, 3) + '</td><td class="a">' + esc(r.ship_mode || '—') + '</td><td class="a">' + esc(r.loading || '—') + '</td><td class="a">' + esc(r.vehicle_no || '—') + '</td><td class="a">' + esc(r.gatepass || '—') + '</td><td class="a">' + esc(r.invoice || '—') + '</td><td class="a"><span class="pill p-' + esc(r.stage.split(' ')[0]) + '">' + esc(r.stage) + '</span></td></tr>';
    }).join('') + '<tr class="tt"><td class="a" colspan="4">' + f(d.total.challans) + ' shipment challans</td><td>' + f(d.total.lists) + '</td><td>' + f(d.total.cartons) + '</td><td>' + f(d.total.qty) + '</td><td colspan="8"></td></tr>' : '<tr><td class="a" colspan="15">' + (S.busy ? 'Loading…' : 'No shipment challan for this choice.') + '</td></tr>';
    root.innerHTML = h + '</table></div><p class="s" style="margin:9px 0 0">Click a row to open the challan. Cancelled challans are shown only when Status = Cancelled. Print and Excel give the register as filtered.</p></div>';
    if (keep) { var e = document.getElementById('q'); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
  }
  root.addEventListener('click', function (e) {
    var t = e.target, x = t.closest ? t.closest('[data-open]') : null;
    if (x) { window.location = '/store/shipment-challan?id=' + x.getAttribute('data-open'); return; }
    if (t.id === 'load') load();
  });
  root.addEventListener('change', function (e) { var t = e.target; if (S.hasOwnProperty(t.id) && t.id !== 'q') { S[t.id] = t.value; load(); } });
  root.addEventListener('input', function (e) { if (e.target.id === 'q') S.q = e.target.value; });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'q') { e.preventDefault(); load(); } });
  load();
})();
