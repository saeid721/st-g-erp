/* Bundle Cards, Bundle Register and Bundle to Line. The server (erp/bundle.py) checks everything again at Save. */
(function () {
  var B = window.BND, root = document.getElementById('ck'), P = '/production/cutting-', S = {}, msg = null, busy = false, tm;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : '—'; };
  var sum = function (a) { return a.reduce(function (x, y) { return x + (y || 0); }, 0); };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + esc(v == null || v === '' ? '—' : v) + '</div>'); };
  var note = function () { return msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : ''; };
  var td = function (v, c) { return '<td class="' + (c || 'a') + '">' + esc(v == null || v === '' ? '—' : v) + '</td>'; };
  var lines = function (v, first) { return '<option value="">' + first + '</option>' + B.lines.map(function (l) { return '<option value="' + l.id + '"' + (String(l.id) === String(v) ? ' selected' : '') + '>' + esc(l.code + ', ' + l.factory) + '</option>'; }).join(''); };
  function call(u, b) { return fetch(P + u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  function tabs() { return '<div class="tabs">' + [['bundles', 'Bundle Cards', 'cards'], ['register-bundle', 'Bundle Register', 'register'], ['outside', 'Print & Embroidery', 'outside'], ['line', 'Bundle to Line', 'line']].map(function (t) { return '<a class="b' + (t[2] === B.mode ? ' k' : '') + '" href="' + P + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>'; }

  /* ---- Bundle Cards */
  function loadCut(id) { return call('bundle/' + id).then(function (j) { if (!j.ok) msg = ['e', j.message]; else { S.c = j.cut; S.v = Object.assign({}, j.settings, { parts: j.settings.parts.join(', ') }); S.only = ''; history.replaceState(null, '', location.pathname + '?cut=' + id); } draw(); }); }
  function cards() {
    var c = S.c, s = c && c.set, n = s ? s.bundles : 0, ok = c && c.status === 'ok' && s, held = c ? c.bundles.filter(function (b) { return b.line; }).length : 0, di = B.may && !s && c && c.status === 'ok' ? '' : ' disabled';
    var h = '<div class="bx"><div class="hd"><h3>Bundle Cards</h3>' + (c ? (s ? '<span class="s">' + (s.printed ? f(s.printed) + ' cards printed, last ' + day(s.print_date) : 'Not printed yet') + '</span>' : '') + (B.may ? (s ? '<button class="b" data-a="delete"' + (held ? ' disabled' : '') + '>Delete Bundles</button>' : '<button class="b k" data-a="make"' + di + '>Create Bundles</button>') : '') + '<button class="b" data-a="summary"' + (s ? '' : ' disabled') + '>Print Summary</button><button class="b k" data-a="print"' + (ok ? '' : ' disabled') + '>Print Cards</button>' : '') + '</div><div class="g" style="--n:8"><div class="pk"><label>Cut<input id="cut" autocomplete="off" placeholder="Job No, style or buyer" value="' + (c ? esc(c.our_ref + ', Cut ' + c.cut_no) : '') + '"></label><div id="dd" class="dd" hidden></div></div>' +
      (c ? ro('Buyer', c.buyer) + ro('Style', c.style) + ro('Colour', c.colour) + ro('PO', c.po_no === '*' ? 'All POs' : c.po_no) + ro('Cut Date', day(c.cut_date)) + ro('Layers', f(c.plies)) + ro('Pieces', f(c.pcs)) : '') + '</div>';
    if (c) h += '<div class="g" style="--n:8"><div style="grid-column:span 3">' + fld('Parts', '<input data-v="parts" maxlength="400" value="' + esc(S.v.parts) + '"' + di + '>') + '</div>' + [['qty', 'Bundle Qty'], ['min', 'Minimum'], ['max', 'Maximum']].map(function (k) { return fld(k[1], '<input data-v="' + k[0] + '" inputmode="numeric" value="' + esc(S.v[k[0]]) + '"' + di + '>'); }).join('') + '<div style="grid-column:span 2">' + fld('Reprint bundle no', '<input data-v="only" placeholder="5, 17, 40-44" value="' + esc(S.only) + '">') + '</div></div>';
    h += '</div>' + note();
    if (!c) return h + '<p class="s">Choose a cut. Its bundles are created on the Cut Entry page, or here.</p>';
    if (c.status === 'wait') h += '<div class="msg e">This cut is above the allowed quantity and waits for approval. Cards can be printed after that.</div>';
    if (held) h += '<div class="msg g">' + f(held) + ' of ' + f(n) + ' bundles are already on a line, so the bundles stay as they are.</div>';
    if (!s) return h + (c.status === 'ok' ? '<div class="msg e">This cut has no bundles yet. Write the parts and press Create Bundles; the cut is locked from then on.</div>' : '');
    var G = []; c.bundles.forEach(function (b) { var k = b.size + (b.stack ? ' (' + b.stack + ')' : ''), g = G[G.length - 1]; if (!g || g.k !== k) G.push(g = { k: k, a: b.no, sl: b.a, n: 0, q: 0 }); g.z = b.no; g.sz = b.b; g.n++; g.q += b.qty; });
    h += '<div class="two"><div class="bx" id="sumb"><h3>Bundle summary</h3><table><tr><th>Part</th><th>Size</th><th>Bundle No</th><th>SL</th><th>Cards</th><th>Pcs</th></tr>' + s.parts.map(function (p, i) { return G.map(function (g, k) { return '<tr>' + td(k ? ' ' : p) + td(g.k) + '<td>' + (i * n + g.a) + ' - ' + (i * n + g.z) + '</td><td>' + g.sl + ' - ' + g.sz + '</td><td>' + g.n + '</td><td>' + f(g.q) + '</td></tr>'; }).join(''); }).join('') + '<tr class="tt"><td class="a">Total</td><td></td><td></td><td></td><td>' + f(n * s.parts.length) + '</td><td>' + f(c.pcs * s.parts.length) + '</td></tr></table></div>' +
      '<div class="bx"><h3>Bundles of garments</h3><p class="s">' + f(n) + ' bundles, ' + f(c.pcs) + ' pcs. Each has ' + s.parts.length + ' card' + (s.parts.length > 1 ? 's' : '') + ': ' + esc(s.parts.join(', ')) + '.</p><div class="sc" style="max-height:640px;overflow:auto"><table><tr><th>No</th><th>Size</th><th>PO</th><th>Shade</th><th>SL</th><th>Qty</th><th>Now at</th></tr>' + c.bundles.map(function (b) { return '<tr><td>' + b.no + '</td>' + td(b.size + (b.stack ? ' (' + b.stack + ')' : '')) + td(b.po, 'w') + td(b.shade) + '<td>' + b.a + '-' + b.b + '</td><td><b>' + b.qty + '</b></td>' + td(b.line ? b.line + ', ' + day(b.sent) : 'Cutting') + '</tr>'; }).join('') + '</table></div></div></div>';
    return h;
  }

  /* ---- Bundle Register */
  function reg() { var q = Object.keys(S.f).map(function (k) { return k + '=' + encodeURIComponent(S.f[k]); }).join('&'); return call('register-data?' + q).then(function (j) { if (j.ok) S.r = j; else msg = ['e', j.message]; draw(); }); }
  function register() {
    var F = S.f, sel = function (k, l) { return '<select data-f="' + k + '">' + l.map(function (x) { return '<option value="' + x[0] + '"' + (F[k] === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; };
    var h = '<div class="bx"><div class="hd"><h3>Bundle Register</h3><button class="b k" data-a="show">Show</button></div><div class="g" style="grid-template-columns:1.25fr 1.25fr 1.3fr .8fr .8fr 1fr 1.1fr">' + fld('Cut from<br>', '<input type="date" data-f="from" value="' + F.from + '">') + fld('Cut to<br>', '<input type="date" data-f="to" value="' + F.to + '">') + fld('Search', '<input data-f="q" placeholder="Job, style, buyer, PO, colour" value="' + esc(F.q) + '">') + fld('Where', sel('where', [['', 'All'], ['cut', 'In cutting'], ['line', 'On a line']])) + fld('Line', '<select data-f="line">' + lines(F.line, 'All lines') + '</select>') + fld('View', sel('view', [['', 'Total of each cut'], ['detail', 'Every bundle']])) + fld('Find a card', '<input id="scan" autocomplete="off" placeholder="Scan or type, B12-1-5">') + '</div></div>' + note();
    var b = S.b;
    if (b) h += '<div class="bx"><div class="hd"><h3>Card ' + esc(b.code) + '</h3><button class="b sm" data-a="close">Close</button></div><div class="g" style="--n:8">' + ro('Job No', b.our_ref) + ro('Buyer', b.buyer) + ro('Style', b.style) + ro('Colour', b.colour) + ro('PO', b.po) + ro('Cut No', b.cut_no) + ro('Cut Date', day(b.cut_date)) + ro('Part / Bundle No', b.part + ' / ' + b.card) + ro('Size', b.size + (b.stack ? ' (' + b.stack + ')' : '')) + ro('Shade', b.shade) + ro('SL', b.a + '-' + b.b) + ro('Pieces', b.qty) + ro('Now at', b.line ? 'Line ' + b.line : 'Cutting') + '</div>' +
      (b.story.length ? '<table><tr><th>Given on</th><th>Line</th><th>By</th><th>Taken back</th><th>Reason</th></tr>' + b.story.map(function (x) { return '<tr>' + td(day(x.date)) + td(x.line) + td(x.user) + td(x.back ? day(x.back) : '') + td(x.why, 'w') + '</tr>'; }).join('') + '</table>' : '<p class="s">Not given to any line yet.</p>') + (b.line && B.give ? '<div class="hd" style="margin-top:12px"><button class="b" data-a="back">Take Back From Line</button></div>' : '') + '</div>';
    if (!S.r) return h;
    var t = S.r.total, R = S.r.rows, dt = S.shown === 'detail';
    h += '<div class="kp" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + [['Bundles', t.bundles, t.qty], ['On a line', t.given, t.given_qty], ['In cutting', t.bundles - t.given, t.qty - t.given_qty]].map(function (k) { return '<div><span>' + k[0] + '</span><b>' + f(k[1]) + '</b><span>' + f(k[2]) + ' pcs</span></div>'; }).join('') + '</div><div class="bx"><div class="sc"><table><tr>' + (dt ? ['Cut Date', 'Factory', 'Job No', 'Buyer', 'Style', 'PO', 'Colour', 'Cut', 'Bundle', 'Size', 'Shade', 'SL', 'Pcs', 'Line', 'Given on'] : ['Cut Date', 'Factory', 'Job No', 'Buyer', 'Style', 'Colour', 'Cut', 'Bundles', 'Pcs', 'On a line', 'Pcs', 'In cutting', 'Pcs']).map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' +
      (R.map(function (r) { return '<tr>' + td(day(r.cut_date)) + td(r.factory) + '<td class="a"><a href="' + P + 'bundles?cut=' + r.lay_id + '"><b>' + esc(r.our_ref) + '</b></a></td>' + td(r.buyer, 'w') + td(r.style, 'w') + (dt ? td(r.po, 'w') : '') + td(r.colour, 'w') + '<td>' + r.cut_no + '</td>' + (dt ? '<td>' + r.no + '</td>' + td(r.size + (r.stack ? ' (' + r.stack + ')' : '')) + td(r.shade) + '<td>' + r.a + '-' + r.b + '</td><td><b>' + r.qty + '</b></td>' + td(r.line || 'Cutting') + td(r.sent ? day(r.sent) : '') : '<td>' + f(r.bundles) + '</td><td>' + f(r.qty) + '</td><td>' + f(r.given) + '</td><td>' + f(r.given_qty) + '</td><td>' + f(r.bundles - r.given) + '</td><td><b>' + f(r.qty - r.given_qty) + '</b></td>') + '</tr>'; }).join('') || '<tr><td class="a" colspan="15">No bundle in this filter.</td></tr>') +
      (R.length && !dt ? '<tr class="tt"><td class="a" colspan="7">Total</td><td>' + f(t.bundles) + '</td><td>' + f(t.qty) + '</td><td>' + f(t.given) + '</td><td>' + f(t.given_qty) + '</td><td>' + f(t.bundles - t.given) + '</td><td>' + f(t.qty - t.given_qty) + '</td></tr>' : R.length ? '<tr class="tt"><td class="a" colspan="12">Total</td><td>' + f(t.qty) + '</td><td></td><td></td></tr>' : '') + '</table></div>' + (R.length >= 3000 ? '<p class="s">The first 3,000 rows are shown; the totals are of all.</p>' : '') + '</div>';
    return h;
  }

  /* ---- Bundle to Line */
  function toLine() {
    var L = S.l, G = {};
    L.forEach(function (b) { var k = [b.our_ref, b.style, b.colour].join('|'); G[k] = G[k] || { b: b, n: 0, q: 0 }; G[k].n++; G[k].q += b.qty; });
    var q = sum(L.map(function (b) { return b.qty; })), di = B.give ? '' : ' disabled';
    return '<div class="bx"><div class="hd"><h3>Bundle to Line</h3><button class="b k" data-a="send"' + (B.give && L.length ? '' : ' disabled') + '>' + (L.length ? 'Save ' + f(L.length) + ' bundles, ' + f(q) + ' pcs' : 'Save') + '</button></div><div class="g" style="--n:4">' + fld('Date<br>', '<input type="date" data-l="date" max="' + B.today + '" value="' + S.date + '"' + di + '>') + fld('Line', '<select data-l="line"' + di + '>' + lines(S.line, 'Choose the line') + '</select>') + '<div style="grid-column:span 2">' + fld('Scan the card', '<input id="scan" autocomplete="off" placeholder="Scan with the scanner, or type B12-1-5 and press Enter"' + di + '>') + '</div></div><p class="s" style="margin:10px 0 0">One card of a bundle is enough: all its parts go to the line together. The pieces go into the Input of that line by themselves.</p></div>' + note() +
      '<div class="two w"><div class="bx"><h3>Scanned bundles</h3><div class="sc"><table><tr><th>Job No</th><th>Style</th><th>Colour</th><th>Cut</th><th>Bundle</th><th>Size</th><th>Shade</th><th>SL</th><th>Pcs</th><th></th></tr>' + (L.map(function (b, i) { return '<tr>' + td(b.our_ref) + td(b.style, 'w') + td(b.colour, 'w') + '<td>' + b.cut_no + '</td><td>' + b.no + '</td>' + td(b.size + (b.stack ? ' (' + b.stack + ')' : '')) + td(b.shade) + '<td>' + b.a + '-' + b.b + '</td><td><b>' + b.qty + '</b></td><td><button class="b sm" data-a="off" data-i="' + i + '" title="Take off the list">×</button></td></tr>'; }).reverse().join('') || '<tr><td class="a" colspan="10">Nothing scanned yet.</td></tr>') + '</table></div></div><div class="bx"><h3>Total</h3><table><tr><th>Job No</th><th>Style</th><th>Colour</th><th>Bundles</th><th>Pcs</th></tr>' + Object.keys(G).map(function (k) { var g = G[k]; return '<tr>' + td(g.b.our_ref) + td(g.b.style, 'w') + td(g.b.colour, 'w') + '<td>' + g.n + '</td><td>' + f(g.q) + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a" colspan="3">Total</td><td>' + f(L.length) + '</td><td>' + f(q) + '</td></tr></table></div></div>';
  }
  function scanned(code) {
    call('scan?code=' + encodeURIComponent(code)).then(function (j) {
      if (!j.ok) msg = ['e', code + ': ' + j.message];
      else if (B.mode === 'register') { S.b = j.bundle; msg = null; }
      else {
        var b = j.bundle;
        if (b.line) msg = ['e', 'Bundle ' + b.no + ' of Job ' + b.our_ref + ', Cut ' + b.cut_no + ' is already on ' + b.line + ', ' + day(b.sent) + '.'];
        else if (!b.counts) msg = ['e', 'This card is ' + b.place + ', not the main fabric. Scan the card of the main fabric.'];
        else if (S.l.some(function (x) { return x.id === b.id; })) msg = ['e', 'Bundle ' + b.no + ' of Cut ' + b.cut_no + ' is already in the list.'];
        else { S.l.push(b); msg = null; }
      }
      draw(); var i = document.getElementById('scan'); if (i) i.focus();
    });
  }

  function draw() { root.innerHTML = tabs() + { cards: cards, register: register, line: toLine }[B.mode](); }
  function find(all) {
    var i = document.getElementById('cut'); if (!i) return;
    call('bundle-cuts?q=' + encodeURIComponent(all === true ? '' : i.value)).then(function (l) { var x = document.getElementById('dd'); if (!x || !l.map) return; x.innerHTML = l.map(function (o) { return '<div data-j="' + o.id + '"><b>' + esc(o.job) + ', Cut ' + o.cut + '</b> &nbsp;' + esc(o.style) + (o.status === 'wait' ? ' <span class="bad">waits for approval</span>' : '') + '<br><span class="s">' + esc(o.buyer) + ', ' + esc(o.colour) + ', ' + esc(o.place) + ', ' + f(o.pcs) + ' pcs</span></div>'; }).join('') || '<div>No cut found.</div>'; x.hidden = false; });
  }
  root.addEventListener('input', function (e) { var d = e.target.dataset; if (e.target.id === 'cut') { clearTimeout(tm); tm = setTimeout(find, 250); } else if (d.v === 'only') S.only = e.target.value; else if (d.v) S.v[d.v] = e.target.value; else if (d.f) S.f[d.f] = e.target.value; else if (d.l) S[d.l] = e.target.value; });
  root.addEventListener('change', function (e) { var d = e.target.dataset; if (d.f) S.f[d.f] = e.target.value; if (d.l) { S[d.l] = e.target.value; if (d.l === 'line') { var i = document.getElementById('scan'); if (i) i.focus(); } } });
  root.addEventListener('focusin', function (e) { if (e.target.id === 'cut') { e.target.select(); find(true); } });
  root.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; if (e.target.id === 'scan') { e.preventDefault(); var v = e.target.value.trim(); e.target.value = ''; if (v) scanned(v); } else if (e.target.dataset.f) show(); });
  document.addEventListener('mousedown', function (e) { var x = document.getElementById('dd'); if (x && !e.target.closest('.pk')) x.hidden = true; });
  function show() { S.shown = S.f.view; msg = null; reg(); }
  root.addEventListener('click', function (e) {
    var j = e.target.closest('[data-j]'); if (j) { msg = null; loadCut(j.dataset.j); return; }
    var b = e.target.closest('[data-a]'); if (!b || b.disabled || busy) return;
    var a = b.dataset.a, go = function (u, body, then) { busy = true; call(u, body).then(function (r) { busy = false; if (!r.ok) { msg = ['e', r.message]; draw(); } else then(r); }); };
    if (a === 'print') window.open(P + 'bundle/' + S.c.id + '/print' + (S.only.trim() ? '?only=' + encodeURIComponent(S.only.trim()) : ''), '_blank');
    else if (a === 'summary') { var w = window.open('', '_blank'); w.document.write('<title>Bundle Summary</title><style>@page{size:A4;margin:12mm}body{font-family:Arial;font-size:13px}h2{margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #999;padding:5px 8px;text-align:right}td.a{text-align:left}th{text-align:center}</style><h2>Bundle Summary</h2>Job ' + esc(S.c.our_ref) + ', ' + esc(S.c.buyer) + ', ' + esc(S.c.style) + '<br>' + esc(S.c.colour) + ', Cut ' + S.c.cut_no + ', ' + day(S.c.cut_date) + ', ' + f(S.c.plies) + ' layers, ' + f(S.c.pcs) + ' pcs' + document.querySelector('#sumb table').outerHTML); w.document.close(); w.focus(); w.print(); }
    else if (a === 'make') { go('bundle-do/make', Object.assign({}, S.v, { cut: S.c.id }), function (r) { loadCut(S.c.id).then(function () { msg = ['g', f(r.done.bundles) + ' bundles created. The cut is locked.']; draw(); }); }); }
    else if (a === 'delete') { var why = prompt('Why are the bundles deleted?' + (S.c.set.printed ? ' Their printed cards will not be taken any more.' : '')); if (why) go('bundle-do/delete', { cut: S.c.id, reason: why }, function () { loadCut(S.c.id).then(function () { msg = ['g', 'Bundles deleted. The cut is open again.']; draw(); }); }); }
    else if (a === 'show') show();
    else if (a === 'close') { S.b = null; draw(); }
    else if (a === 'back') { var why = prompt('Why does this bundle come back?'); if (why) go('bundle-do/back', { id: S.b.id, reason: why }, function () { msg = ['g', 'The bundle is back in cutting, and the Input of the line is corrected.']; var c = S.b.code; call('scan?code=' + c).then(function (r) { S.b = r.ok ? r.bundle : null; reg(); }); }); }
    else if (a === 'off') { S.l.splice(b.dataset.i, 1); draw(); }
    else if (a === 'send') { if (!S.line) { msg = ['e', 'Choose the line.']; draw(); return; } go('bundle-do/send', { date: S.date, line: S.line, codes: S.l.map(function (x) { return x.code; }) }, function (r) { S.l = []; msg = ['g', f(r.done.bundles) + ' bundles, ' + f(r.done.pcs) + ' pcs given to ' + B.lines.filter(function (l) { return String(l.id) === String(S.line); })[0].code + '. The Input has them.']; draw(); document.getElementById('scan').focus(); }); }
  });
  if (B.mode === 'cards') { if (B.lay) loadCut(B.lay); else draw(); }
  if (B.mode === 'register') { S.f = { from: B.week, to: B.today, q: '', where: '', line: '', view: '' }; S.shown = ''; reg(); }
  if (B.mode === 'line') { S.l = []; S.date = B.today; S.line = ''; draw(); }
})();
