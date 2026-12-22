/* Shipment by Store: one truck / one delivery = one Shipment Challan made of whole packing lists that passed Final Inspection. */
(function () {
  var B = window.SHC, root = document.getElementById('ck'), P = '/store/shipment-challan';
  var TX = ['ship_mode', 'loading', 'forwarder', 'vehicle_no', 'driver', 'driver_phone', 'transport', 'seal_no', 'remarks'];
  var S, msg = null, busy = false;
  function blank() { S = { id: 0, head: null, date: B.today, factory: B.factory || (B.factories.length === 1 ? B.factories[0].id : ''), buyer: '', ship_mode: '', loading: '', forwarder: '', vehicle_no: '', driver: '', driver_phone: '', transport: '', seal_no: '', remarks: '', ready: [], not_ready: [], rows: [], pick: {}, gate: null }; }
  blank();
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v, n) { return v == null ? '—' : Number(v).toLocaleString('en-US', n ? { minimumFractionDigits: n, maximumFractionDigits: n } : {}); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : (d || '—'); };
  var fld = function (l, h, req) { return '<label>' + l + (req ? ' <span class="bad">*</span>' : '') + h + '</label>'; };
  var opt = function (list, v, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  function call(u, b) { return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  var pill = function (s) { return '<span class="pill p-' + esc(String(s).split(' ')[0]) + '">' + esc(s) + '</span>'; };
  var st = function () { return S.head ? S.head.status : 'draft'; };
  var edit = function () { return B.may && st() === 'draft'; };

  function choice() {
    if (!S.factory || !S.buyer) { S.ready = []; S.not_ready = []; return draw(); }
    call(P + '-choice?factory=' + S.factory + '&buyer=' + S.buyer + '&id=' + S.id).then(function (j) { if (j.ok) { S.ready = j.ready; S.not_ready = j.not_ready; var ok = {}; j.ready.forEach(function (r) { if (S.pick[r.id]) ok[r.id] = 1; }); S.pick = ok; } draw(); });
  }
  function openDoc(id, keepMsg) {
    call(P + '-doc/' + id).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      var h = j.head; if (!keepMsg) msg = null;
      S.id = h.id; S.head = h; S.date = h.date; S.factory = h.factory_id; S.buyer = h.buyer_id; TX.forEach(function (k) { S[k] = h[k] || ''; });
      S.rows = j.rows; S.ready = j.ready; S.not_ready = j.not_ready; S.gate = j.gate; S.inv = j.invoices || []; S.pick = {}; j.rows.forEach(function (r) { S.pick[r.id] = 1; });
      draw();
    });
  }
  function list() { return st() === 'draft' ? S.ready : S.rows; }
  function total() { var t = { n: 0, c: 0, q: 0, g: 0, v: 0 }; list().forEach(function (r) { if (st() !== 'draft' || S.pick[r.id]) { t.n++; t.c += r.cartons; t.q += r.qty; t.g += r.gross_wt || 0; t.v += r.cbm || 0; } }); return t; }

  function head() {
    var h = S.head, dis = edit() ? '' : ' disabled', lock = S.id ? ' disabled' : dis, btn = '<button class="b" id="new" type="button">New</button> <a class="b" href="/store/shipment-register">Register</a> ';
    if (h) btn += '<a class="b" href="' + P + '-print/' + h.id + '" target="_blank">Print challan</a> ';
    if (h && st() !== 'void' && (B.gp || S.gate)) btn += '<a class="b" id="gp" href="' + P + '-gatepass/' + h.id + '">Gate Pass</a> ';
    if (B.may && h && st() !== 'void') btn += '<button class="b" id="void" type="button">Cancel</button> ';
    if (edit()) btn += '<button class="b' + (h ? '' : ' k') + '" id="save" type="button"' + (busy ? ' disabled' : '') + '>Save draft</button> ';
    if (edit() && h) btn += '<button class="b k" id="out" type="button"' + (busy ? ' disabled' : '') + '>Goods out (final)</button>';
    var inp = function (k, n, ph) { return '<input id="' + k + '" maxlength="' + n + '" value="' + esc(S[k]) + '"' + (ph ? ' placeholder="' + ph + '"' : '') + dis + '>'; };
    return '<div class="bx"><div class="hd"><h3>' + (h ? esc(h.no) + '<span class="st ' + st() + '">' + esc(h.stage) + '</span>' + (h.out_user ? ' <span class="s">goods out by ' + esc(h.out_user) + '</span>' : '') : 'New shipment challan') + '</h3><div>' + btn + '</div></div>' +
      (h && st() === 'void' ? '<p class="msg e">Cancelled: ' + esc(h.void_reason || '') + '</p>' : '') +
      '<div class="g" style="--n:6">' + fld('Shipment date', '<input type="date" id="date" value="' + esc(S.date) + '" max="' + B.today + '"' + dis + '>', 1) +
      fld('Prod. Unit', '<select id="factory"' + (B.factory ? ' disabled' : lock) + '>' + opt(B.factories.map(function (x) { return [x.id, x.name]; }), S.factory, 'Choose') + '</select>', 1) +
      fld('Buyer', '<select id="buyer"' + lock + '>' + opt(B.buyers.map(function (x) { return [x.id, x.name]; }).concat(h && !B.buyers.some(function (x) { return x.id === h.buyer_id; }) ? [[h.buyer_id, h.buyer]] : []), S.buyer, 'Choose') + '</select>', 1) +
      fld('Ship mode', '<select id="ship_mode"' + dis + '>' + opt(B.modes.map(function (m) { return [m, m]; }), S.ship_mode, '—') + '</select>') +
      fld('Port / place of loading', '<input id="loading" maxlength="80" list="places" value="' + esc(S.loading) + '"' + dis + '><datalist id="places">' + B.places.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist>', 1) +
      fld('Depot / forwarder (C&amp;F)', inp('forwarder', 80)) + fld('Vehicle No', inp('vehicle_no', 40), 1) + fld('Driver name', inp('driver', 60), 1) + fld('Driver mobile', inp('driver_phone', 30)) +
      fld('Transport company', inp('transport', 80)) + fld('Seal / lock No', inp('seal_no', 40)) + fld('Remarks', inp('remarks', 300)) + '</div>' +
      (h && st() !== 'void' ? '<div class="gpl"><b>Gate pass:</b> ' + (S.gate ? '<a href="/gatepass/' + S.gate.id + '"><b>' + esc(S.gate.no) + '</b></a> <span class="pill">' + esc(S.gate.status) + '</span> <a class="b sm" href="/gatepass/' + S.gate.id + '/print" target="_blank">Print gate pass</a>'
        : 'not made yet. ' + (B.gp ? 'The Gate Pass button opens the Gate Pass module with this challan filled in; approval and security-out are done there.' : 'It is made in the Gate Pass module by a user with that right.')) + '</div>' : '') +
      (h && st() === 'out' ? '<div class="gpl"><b>Export invoice:</b> ' + ((S.inv || []).length ? S.inv.map(function (x) { return '<a href="/commercial/invoice/' + x.id + '"><b>' + esc(x.no) + '</b></a> <span class="pill">' + esc(x.status) + '</span>'; }).join(' ') : 'not invoiced yet. Commercial adds this challan on the export invoice of its LC.') + '</div>' : '') +
      (S.id ? '' : '<p class="s" style="margin:9px 0 0">Choose the unit and the buyer: the packing lists that passed Final Inspection appear below.</p>') + '</div>';
  }
  function lists() {
    var t = total(), d = st() === 'draft', rows = list();
    var h = '<div class="bx sd"><div class="hd"><h3>' + (d ? 'Packing lists ready for shipment (PASS, not yet shipped)' : 'Packing lists on this challan') + '</h3></div><div class="sc"><table><tr>' + (d ? '<th></th>' : '') + '<th style="text-align:left">Packing List No</th><th style="text-align:left">Job No</th><th style="text-align:left">PO No</th><th style="text-align:left">Style</th><th style="text-align:left">Destination</th><th style="text-align:left">Del Date</th><th>Cartons</th><th>Quantity</th><th>G.W. kg</th><th>CBM</th><th style="text-align:left">Status</th></tr>';
    h += rows.length ? rows.map(function (r) {
      return '<tr class="' + (d && edit() ? 'pk' : '') + (S.pick[r.id] && d ? ' on' : '') + '"' + (d ? ' data-pick="' + r.id + '"' : '') + '>' + (d ? '<td><input type="checkbox" tabindex="-1"' + (S.pick[r.id] ? ' checked' : '') + (edit() ? '' : ' disabled') + '></td>' : '') +
        '<td class="a n"><a href="/production/packing-list?id=' + r.id + '" target="_blank"><b>' + esc(r.no) + '</b></a></td><td class="a">' + esc(r.job) + '</td><td class="a">' + esc(r.po) + '</td><td class="a">' + esc(r.style) + '</td><td class="a">' + esc(r.destination || '—') + '</td><td class="a n">' + (r.del_date ? day(r.del_date) : '—') + '</td><td>' + f(r.cartons) + '</td><td><b>' + f(r.qty) + '</b></td><td>' + f(r.gross_wt, 1) + '</td><td>' + f(r.cbm, 2) + '</td><td class="a">' + pill(r.stage) + '</td></tr>';
    }).join('') : '<tr><td class="a" colspan="12">' + (S.factory && S.buyer ? 'No packing list of this buyer is ready for shipment.' : 'Choose the unit and the buyer.') + '</td></tr>';
    h += '<tr class="tt"><td class="a" colspan="' + (d ? 7 : 6) + '">This challan: ' + f(t.n) + ' packing lists</td><td>' + f(t.c) + '</td><td>' + f(t.q) + '</td><td>' + f(t.g, 1) + '</td><td>' + f(t.v, 2) + '</td><td></td></tr></table></div>';
    return h + '<p class="s" style="margin:9px 0 0">Cartons, quantity, weight and CBM come from the packing lists. A list is shipped whole, never a part of it.</p></div>';
  }
  function side() {
    var h = '<div class="bx sd"><div class="hd"><h3>' + (st() === 'draft' ? 'Not ready' : 'Rules') + '</h3></div>';
    if (st() === 'draft') {
      h += '<div class="sc"><table><tr><th style="text-align:left">Packing List No</th><th style="text-align:left">Job No</th><th>Quantity</th><th style="text-align:left">Status</th><th style="text-align:left">Why it cannot be shipped</th></tr>' +
        (S.not_ready.length ? S.not_ready.map(function (r) { return '<tr><td class="a n"><a href="/production/packing-list?id=' + r.id + '" target="_blank">' + esc(r.no) + '</a></td><td class="a">' + esc(r.job) + '</td><td>' + f(r.qty) + '</td><td class="a">' + pill(r.stage) + '</td><td class="a">' + esc(r.why) + '</td></tr>'; }).join('')
          : '<tr><td class="a" colspan="5">' + (S.factory && S.buyer ? 'Nothing is waiting.' : '—') + '</td></tr>') + '</table></div>';
    }
    return h + '<p class="s" style="margin:9px 0 0;line-height:1.6">Only a list with a PASS of Final Inspection can be ticked.<br>Goods out needs the vehicle, the driver and the place of loading.<br>At Goods out the lists become Shipped and the quantity goes to the Shipment column of the Finishing sheet of that day, job by job. It can then be changed only here.<br>Cancel needs a reason; the lists go back to Pass and the quantity is taken back.</p></div>';
  }
  function draw() {
    root.innerHTML = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + head() + (st() === 'draft' ? '<div class="two w"><div>' + lists() + '</div><div>' + side() + '</div></div>' : lists() + side());
  }
  function body() { var b = { id: S.id || undefined, date: S.date, factory: S.factory, buyer: S.buyer, lists: Object.keys(S.pick).map(Number) }; TX.forEach(function (k) { b[k] = S[k]; }); return b; }
  function save(then) {
    busy = true; draw();
    call(P + '-do/save', body()).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      if (then) return then(j.done.id);
      msg = ['g', 'Shipment challan ' + j.done.no + ' saved as draft: ' + f(j.done.lists) + ' packing lists, ' + f(j.done.cartons) + ' cartons, ' + f(j.done.qty) + ' pcs.']; openDoc(j.done.id, true);
    });
  }
  root.addEventListener('click', function (e) {
    var t = e.target, x = t.closest ? t.closest('[data-pick]') : null;
    if (x && edit() && !(t.closest && t.closest('a'))) { var id = +x.getAttribute('data-pick'); if (S.pick[id]) delete S.pick[id]; else S.pick[id] = 1; return draw(); }
    if (t.id === 'new') { blank(); msg = null; return draw(); }
    if (t.id === 'save') return save();
    if (t.id === 'out') {
      if (!window.confirm('Goods out for ' + S.head.no + '? The packing lists become Shipped and the quantity goes to the Finishing sheet.')) return;
      return save(function (id) {
        call(P + '-do/out', { id: id }).then(function (j) { if (!j.ok) { msg = ['e', j.message]; return openDoc(id, true); } msg = ['g', 'Goods out: ' + j.done.no + ', ' + f(j.done.lists) + ' packing lists, ' + f(j.done.cartons) + ' cartons, ' + f(j.done.qty) + ' pcs. The lists are Shipped.']; openDoc(id, true); });
      });
    }
    if (t.id === 'void') {
      var why = window.prompt('Cancel shipment challan ' + S.head.no + '. Write the reason:'); if (why == null) return;
      return call(P + '-do/void', { id: S.id, reason: why }).then(function (j) { if (!j.ok) { msg = ['e', j.message]; return draw(); } msg = ['g', 'Shipment challan ' + j.done.no + ' is cancelled.' + (j.done.lists ? ' Its packing lists are back to Pass.' : '')]; openDoc(S.id, true); });
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'factory' || t.id === 'buyer') { S[t.id] = t.value; S.pick = {}; return choice(); }
    if (t.id === 'date' || t.id === 'ship_mode') { S[t.id] = t.value; }
  });
  root.addEventListener('input', function (e) { var t = e.target; if (TX.indexOf(t.id) >= 0 && t.tagName === 'INPUT') S[t.id] = t.value; });
  if (B.open) openDoc(B.open); else draw();
})();
