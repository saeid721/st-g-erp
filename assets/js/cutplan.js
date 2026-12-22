/* Cut Plan, Markers and Cut Entry. The server (erp/cutplan.py) checks and works out everything again at Save. */
(function () {
  var B = window.CUT, root = document.getElementById('ck'), J = null, S = {}, opts = null, msg = null, busy = false;
  var P = '/production/cutting-', ALL = '*';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var num = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; };
  var f = function (v, d) { return v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var sg = function (v, d, pre) { if (v == null || !isFinite(v)) return '—'; var t = f(Math.abs(v), d), z = num(t) === 0; return '<span class="' + (v < 0 && !z ? 'bad' : 'ok') + '">' + (z ? '' : v < 0 ? '-' : '+') + (pre || '') + t + '</span>'; };
  var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
  var sum = function (a) { return a.reduce(function (x, y) { return x + (y || 0); }, 0); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : '—'; };
  var len = function (m) { return num(m.len_yd) + num(m.len_in) / 36 || null; };
  var yi = function (m) { return len(m) ? num(m.len_yd) + ' yd ' + (+num(m.len_in).toFixed(2)) + ' in' : '—'; };
  var split = function (p, mx) { var n = Math.ceil(p / mx), o = []; for (var i = 0; i < n; i++) o.push(Math.floor(p / n) + (i < p % n ? 1 : 0)); return o; };
  var top = function (q, pct) { return Math.floor(q * (1 + pct / 100) + 1e-9); };
  var opt = function (list, v) { return list.map(function (x) { var a = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(a[0]) + '"' + (String(a[0]) === String(v) ? ' selected' : '') + '>' + esc(a[1]) + '</option>'; }).join(''); };
  var dis = '', may = B.may;

  function get(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function post(u, b) { return fetch(P + u, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not saved. Check the network and try again.' }; }); }

  /* ---- the chosen PO, colour and fabric */
  function colours() { return uniq(J.order.sizes.map(function (r) { return r.colour; })); }
  function pos() { return uniq(J.order.sizes.filter(function (r) { return r.colour === S.colour; }).map(function (r) { return r.po; })); }
  function fab() { return J.order.fabrics.filter(function (x) { return x.place === S.place; })[0] || {}; }
  function pctOf(po) { var r = J.order.pct.filter(function (x) { return x.po === po && x.colour === S.colour; })[0]; return r ? r.pct : J.order.extra; }
  function rows() { return J.order.sizes.filter(function (r) { return r.colour === S.colour && (S.po === ALL || r.po === S.po); }); }
  function sizes() { return uniq(rows().map(function (r) { return r.size; })); }
  function maxPct() { return Math.max.apply(null, uniq(rows().map(function (r) { return r.po; })).map(pctOf)); }
  function need(cap) { return sizes().map(function (z) { return sum(rows().filter(function (r) { return r.size === z; }).map(function (r) { return cap == null ? r.qty : top(r.qty, Math.min(cap, pctOf(r.po))); })); }); }
  function done(skip) { var d = {}; J.cuts.forEach(function (c) { if (c.status === 'ok' && c.kind !== 'Recut' && c.colour === S.colour && c.place === S.place && c.id !== skip) c.sizes.forEach(function (z) { if (S.po === ALL || z.po === S.po) d[z.size] = (d[z.size] || 0) + z.qty; }); }); return sizes().map(function (z) { return d[z] || 0; }); }
  function mks() { var z = sizes(); return J.markers.filter(function (m) { return m.place === S.place && Object.keys(m.ratio).every(function (s) { return z.indexOf(s) >= 0; }); }); }
  function mk(id) { return J.markers.filter(function (m) { return String(m.id) === String(id); })[0]; }
  function curPlan(st) { return J.plans.filter(function (p) { return p.po === S.po && p.colour === S.colour && p.place === S.place && (!st || p.status === st); })[0]; }
  function rowOf(m, plies) { return { id: m.id || null, no: m.marker_no || '', plies: plies || '', ratio: Object.assign({}, m.ratio), len_yd: m.len_yd, len_in: m.len_in, end_loss: m.end_loss == null ? 0.06 : m.end_loss, width: m.width == null ? fab().width : m.width, eff: m.eff }; }

  function choose(what, v) {
    S[what] = v;
    if (what === 'colour' && pos().indexOf(S.po) < 0 && !(S.po === ALL && pos().length > 1)) S.po = pos()[0];
    fresh();
  }
  function fresh() {
    opts = null; msg = null;
    var p = curPlan();
    S.pl = p ? { extra_pct: p.extra_pct, ss_pcs: p.ss_pcs || '', max_ply: p.max_ply, min_ply: p.min_ply, max_pcs: p.max_pcs } : { extra_pct: maxPct(), ss_pcs: '', max_ply: 200, min_ply: 30, max_pcs: 10 };
    S.opt = p && p.opt || 'plain';
    S.rows = p ? p.markers.map(function (x, i) { var r = rowOf(mk(x.marker_id), x.plies); r.use = x.use || (i ? 'Balance' : 'Bulk'); r.keep = r.use === 'Bulk' && !!len(r); return r; }) : [];
    S.rolls = p && p.rolls ? p.rolls.slice() : []; S.al = null; S.paste = null;
    S.lays = p && p.lays && p.lays.length ? p.lays.map(function (l) { return { marker: p.markers.findIndex(function (x) { return x.marker_id === l.marker_id; }), shade: l.shade, plies: l.plies, rolls: l.rolls }; }) : null;
    S.dirty = false;
    S.cut = blank(); S.b = null;
  }
  function blank() { var m = mks()[0]; var l = J.cuts[0] || {}; return { id: null, date: B.today, table: '', floor: l.floor || '', mode: l.cut_mode || 'Manual', start: '', end: '', pattern: '', kind: 'Bulk', remarks: '', mid: m ? m.id : 'new', m: rowOf(m || { ratio: {} }), rolls: [{}, {}, {}] }; }

  function load(id) {
    return get(P + 'job/' + id).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      take(j); S = {};
      var c = colours();
      S.colour = c[0]; S.place = (J.order.fabrics[0] || {}).place; S.po = c.length ? pos()[0] : '';
      if (c.length) fresh(); else msg = null;
      history.replaceState(null, '', location.pathname + '?order=' + id);
      var at = B.cut; B.cut = 0;
      if (at && B.mode === 'entry' && J.cuts.some(function (c) { return c.id === at && c.status !== 'cancelled'; })) return openCut(at);
      draw();
    });
  }
  function take(j) { J = { order: j.order, markers: j.markers, plans: j.plans, cuts: j.cuts, fabric: j.fabric || [], new_job: !!j.new_job }; }

  /* a saved cut on the page, with its bundles */
  function openCut(id) {
    var x = J.cuts.filter(function (y) { return y.id === id; })[0];
    S.colour = x.colour; S.po = x.po_no; S.place = x.place; fresh();
    S.cut = { id: x.id, no: x.cut_no, status: x.status, over: x.over_pcs, date: x.cut_date, table: x.table_no || '', floor: x.floor || '', mode: x.cut_mode || '', start: x.start_time || '', end: x.end_time || '', pattern: x.pattern_no || '', kind: x.kind, remarks: x.remarks || '', locked: !!x.bundles, mid: x.marker_id, m: rowOf(mk(x.marker_id)), rolls: x.rolls.map(function (r) { return Object.assign({}, r, { erp: !!r.roll_id }); }) };
    draw(); window.scrollTo(0, 0);
    if (x.kind === 'Recut') return;
    return get(P + 'bundle/' + id).then(function (j) { if (!j.ok || !S.cut || S.cut.id !== id) return; S.b = { c: j.cut, v: Object.assign({}, j.settings, { parts: j.settings.parts.join(', ') }) }; draw(); });
  }
  /* ---- C4: the live fabric of this colour, and ERP rolls (Roll ID on the sticker) */
  function fabPanel(C) {
    var L = (J.fabric || []).filter(function (x) { return x.colour === S.colour && x.place === S.place; })[0];
    if (!L) return '';
    var take_ = C.used || 0, after = L.store - take_, left = L.left == null ? null : Math.max(L.left - (S.cut.kind === 'Recut' ? 0 : C.n || 0), 0), need_ = left == null || !L.cons ? null : left / 12 * L.cons;
    var row = function (a, b, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td class="a">' + a + '</td><td>' + b + '</td></tr>'; };
    return '<h3>Fabric, live (' + esc(L.unit) + ')</h3><table>' + row('Booked', f(L.book)) + row('Booking yds/dz', '<b>' + f(L.cons, 2) + '</b>') + row('Received', f(L.rcv, 1)) + row('In store now', f(L.store, 1)) +
      row('<span style="color:#1e40af">This cut takes</span>', '<span style="color:#1e40af">' + (take_ ? '− ' + f(take_, 1) : '—') + '</span>') + row('<b>In store after</b>', '<b>' + f(after, 1) + '</b>', 'tt') +
      (left == null ? '' : row('Still to cut after', f(left) + ' pcs' + (need_ == null ? '' : ' · needs ' + f(need_) + ' yds'))) + '</table>' +
      (L.rolls ? '<div class="s">Rolls: ' + f(L.roll_pass, 1) + ' passed, ' + f(L.roll_hold, 1) + ' on hold, ' + f(L.roll_pending, 1) + ' waiting QC.</div>' : '') + '<div class="s"><a href="/fabric-status/' + encodeURIComponent(J.order.our_ref) + '">Fabric Status</a></div>';
  }
  function rollLookup(i, code) {
    var r = S.cut.rolls[i]; if (!r) return;
    code = String(code || '').trim(); if (!code) { r.erp = false; r.why = null; return; }
    get(P + 'roll?order=' + J.order.id + '&colour=' + encodeURIComponent(S.colour) + '&place=' + encodeURIComponent(S.place) + '&code=' + encodeURIComponent(code) + (S.cut.id ? '&lay=' + S.cut.id : '')).then(function (j) {
      var x = j && j.roll; r = S.cut.rolls[i]; if (!r) return;
      if (!x) { r.erp = false; r.why = null; draw(); return; }
      r.roll_no = x.roll_no;
      if (x.why) { r.erp = false; r.why = x.why; msg = ['e', x.why]; draw(); return; }
      var lay = len(S.cut.m) ? len(S.cut.m) + num(S.cut.m.end_loss) : null;
      r.erp = true; r.why = null; r.shade = x.shade; r.yards = x.balance_yd; r.rest = r.rest || 'remnant';
      if (!num(r.plies) && lay) r.plies = Math.floor(x.balance_yd / lay);
      msg = null; draw();
    });
  }
  function bundleBox() {
    var c = S.cut, s = S.b && S.b.c.set, d = s || !may ? ' disabled' : '', v = S.b && S.b.v;
    if (!c.id) return '<div class="bx"><h3>Bundles</h3><p class="s">Save the cut first. Its bundles are created here after that.</p></div>';
    if (c.kind === 'Recut') return '<div class="bx"><h3>Bundles</h3><p class="s">A recut has no bundles: its pieces go into the bundles they replace.</p></div>';
    if (!S.b) return '<div class="bx"><h3>Bundles</h3><p class="s">Loading…</p></div>';
    if (c.status === 'wait') return '<div class="bx"><h3>Bundles</h3><div class="msg e" style="margin:11px 0 0">This cut is ' + f(c.over) + ' pcs above the allowed quantity. Create its bundles after management approves it.</div></div>';
    var held = S.b.c.bundles.filter(function (b) { return b.line; }).length, Z = [];
    S.b.c.bundles.forEach(function (b) { var k = b.size + (b.stack ? ' (' + b.stack + ')' : ''), g = Z.filter(function (x) { return x.k === k; })[0]; if (!g) Z.push(g = { k: k, a: b.no, n: 0, q: 0, g: 0 }); g.z = b.no; g.n++; g.q += b.qty; if (b.line) g.g++; });
    return '<div class="bx"><div class="hd"><h3>Bundles</h3>' + (s ? '<span class="s">' + (s.printed ? f(s.printed) + ' cards printed' : 'Cards not printed yet') + '</span>' + (B.may ? '<button class="b" data-a="drop"' + (held ? ' disabled' : '') + '>Delete Bundles</button>' : '') + '<a class="b" href="' + P + 'bundles?cut=' + c.id + '">All Bundles</a><button class="b k" data-a="cards">Print Cards</button>' : B.may ? '<button class="b k" data-a="bundle">Create Bundles</button>' : '') + '</div><div class="g" style="--n:8"><div style="grid-column:span 5">' + fld('Parts, with a comma between them', '<input data-b="parts" maxlength="400" value="' + esc(v.parts) + '"' + d + '>') + '</div>' + [['qty', 'Bundle Qty'], ['min', 'Minimum'], ['max', 'Maximum']].map(function (k) { return fld(k[1], '<input data-b="' + k[0] + '" inputmode="numeric" value="' + esc(v[k[0]]) + '"' + d + '>'); }).join('') + '</div>' +
      (s ? '<div class="sc"><table><tr><td class="a">Size</td>' + Z.map(function (g) { return '<th>' + esc(g.k) + '</th>'; }).join('') + '<th>Total</th></tr><tr><td class="a">Bundle No of ' + esc(s.parts[0]) + '</td>' + Z.map(function (g) { return '<td>' + g.a + (g.z > g.a ? ' - ' + g.z : '') + '</td>'; }).join('') + '<td></td></tr><tr><td class="a">Bundles</td>' + Z.map(function (g) { return '<td>' + f(g.n) + '</td>'; }).join('') + '<td><b>' + f(s.bundles) + '</b></td></tr><tr><td class="a">Pieces</td>' + Z.map(function (g) { return '<td>' + f(g.q) + '</td>'; }).join('') + '<td><b>' + f(sum(Z.map(function (g) { return g.q; }))) + '</b></td></tr><tr><td class="a">On a line</td>' + Z.map(function (g) { return '<td>' + f(g.g) + '</td>'; }).join('') + '<td><b>' + f(held) + '</b></td></tr></table></div><p class="s">Each bundle has ' + s.parts.length + ' cards, one for each part: ' + f(s.bundles * s.parts.length) + ' cards in all.</p>'
        : '<p class="s">Check the cut before this: once the bundles are created, the cut is locked.</p>') + '</div>';
  }

  /* ---- pieces of the page */
  var fld = function (l, html) { return '<label>' + l + html + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + esc(v == null || v === '' ? '—' : v) + '</div>'); };
  var inp = function (l, k, v, more) { return fld(l, '<input data-k="' + k + '" value="' + esc(v) + '" ' + (more || 'inputmode="decimal"') + dis + '>'); };
  function tabs() { var q = J ? '?order=' + J.order.id : ''; return '<div class="tabs">' + (B.mode === 'entry' ? [['entry', 'Cut Entry'], ['register', 'Cutting Register'], ['bundles', 'Bundle Cards'], ['register-bundle', 'Bundle Register'], ['line', 'Bundle to Line']] : [['plan', 'Cut Plan'], ['markers', 'Markers']]).map(function (t) { return '<a class="b' + (t[0] === B.mode ? ' k' : '') + '" href="' + P + t[0] + (B.mode === 'entry' ? '' : q) + '">' + t[1] + '</a>'; }).join('') + '</div>'; }
  function head(btns) {
    var o = J && J.order, F = o && S.colour ? fab() : {};
    return '<div class="hd"><h3>' + { plan: 'Cut Plan', markers: 'Markers', entry: S.cut && S.cut.id ? 'Cut No ' + S.cut.no : 'Cut Entry' }[B.mode] + '</h3>' + (btns || '') + '</div><div class="g" style="--n:8"><div class="pk"><label>Job No<input id="job" autocomplete="off" placeholder="Job No, style or buyer" value="' + esc(o ? o.our_ref : '') + '"></label><div id="dd" class="dd" hidden></div></div>' +
      (o ? ro('Buyer', o.buyer) + ro('Style', o.style) : '') + (o && S.colour ? fld('Colour', '<select data-c="colour">' + opt(colours(), S.colour) + '</select>') + (B.mode === 'markers' ? '' : fld('PO', '<select data-c="po">' + opt((pos().length > 1 ? [[ALL, 'All POs (' + pos().length + ')']] : []).concat(pos()), S.po) + '</select>')) +
        fld('Fabric', '<select data-c="place">' + opt(o.fabrics.map(function (x) { return [x.place, x.place + (x.fabric ? ', ' + x.fabric : '')]; }), S.place) + '</select>') + ro('Budget', F.budget ? f(F.budget, 2) + ' yds/dz' : F.more ? 'Several fabrics' : '—') + ro('Fabric price', F.price ? '$' + f(F.price, 2) + ' / yd' : '—') : '') + '</div>';
  }
  var note = function () { return msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : ''; };
  var ratioCells = function (m, i) { return sizes().map(function (z) { return '<td><input data-r="' + i + '" data-z="' + esc(z) + '" value="' + esc(m.ratio[z] || '') + '" inputmode="numeric"' + dis + '></td>'; }).join(''); };
  var mkCells = function (m, i) { return [['len_yd', 'numeric'], ['len_in', 'decimal'], ['end_loss', 'decimal'], ['width', 'decimal'], ['eff', 'decimal']].map(function (k) { return '<td><input data-r="' + i + '" data-f="' + k[0] + '" value="' + esc(m[k[0]]) + '" inputmode="' + k[1] + '"' + dis + '></td>'; }).join(''); };
  var MH = '<th>Yards</th><th>Inches</th><th>End loss</th><th>Width</th><th>Eff. %</th>';
  var zh = function () { return sizes().map(function (z) { return '<th>' + esc(z) + '</th>'; }).join(''); };
  var pcsOf = function (m) { return sum(sizes().map(function (z) { return num(m.ratio[z]); })); };

  /* ---- Cut Plan */
  var USES = ['Size Set', 'Bulk', 'Balance', 'Roll End'];
  function offLays() { S.lays = null; S.al = null; }
  function keptBulk() { var r = S.rows.filter(function (x) { return x.use === 'Bulk' && x.keep; })[0]; if (!r) return null; var t = {}; sizes().forEach(function (z) { t[z] = num(r.ratio[z]); }); return t; }
  function endLoss() { return S.rows.length ? num(S.rows[0].end_loss) : 0.06; }
  function rowNo(r) { if (r.no) return esc(r.no); return 'MKR-' + (J.markers.length + 1 + S.rows.filter(function (x) { return !x.no; }).indexOf(r)); }
  function planBody() { return base(Object.assign({}, S.pl, { opt: S.opt, markers: S.rows.map(function (r) { return mBody(r, sizes()); }) }, S.opt === 'roll' ? { rolls: S.rolls, lays: S.lays || [] } : {})); }
  function planSums() {
    var z = sizes(), cut = z.map(function (s) { return sum(S.rows.map(function (r) { return num(r.plies) * num(r.ratio[s]); })); }), all = S.rows.length > 0 && S.rows.every(function (r) { return len(r) || !num(r.plies); });
    var fb = all ? sum(S.rows.map(function (r) { return num(r.plies) * ((len(r) || 0) + num(r.end_loss)); })) : null, n = sum(cut), F = fab();
    var lays = [];
    if (S.opt === 'roll') (S.lays || []).forEach(function (l) { lays.push([S.rows[l.marker], l.plies, l.shade, l.rolls]); });
    else S.rows.forEach(function (r) { if (num(r.plies) > 0) split(num(r.plies), Math.max(1, num(S.pl.max_ply))).forEach(function (p) { lays.push([r, p]); }); });
    var bud = F.budget && n ? n / 12 * F.budget : null;
    return { cut: cut, n: n, fab: fb, bud: bud, lays: lays, save: fb != null && bud != null ? bud - fb : null };
  }
  /* what each roll gives to the lays, and the same by shade */
  function rollSums() {
    var on = S.rolls.map(function () { return { lays: [], yds: 0 }; }), by = {};
    (S.lays || []).forEach(function (l, i) { var r = S.rows[l.marker], L = (len(r) || 0) + num(r.end_loss); l.rolls.forEach(function (x) { on[x[0]].lays.push([i + 1, x[1]]); on[x[0]].yds += x[1] * L; }); });
    S.rolls.forEach(function (r, i) { var g = by[r.shade] = by[r.shade] || { shade: r.shade, all: 0, n: 0, y: 0, use: 0, plies: S.rows.map(function () { return 0; }) }; g.all++; if (on[i].lays.length) { g.n++; g.y += num(r.yards); g.use += on[i].yds; } });
    (S.lays || []).forEach(function (l) { by[l.shade].plies[l.marker] += l.plies; });
    return { on: on, by: Object.keys(by).sort().map(function (k) { return by[k]; }) };
  }
  function planCalc() {
    var z = sizes(), o = need(), h = need(num(S.pl.extra_pct)), d = done(), T = planSums(), F = fab(), roll = S.opt === 'roll', q = function (a) { return a.map(function (v) { return '<td>' + f(v) + '</td>'; }).join('') + '<td><b>' + f(sum(a)) + '</b></td>'; };
    var kp = '<div class="kp"><div><span>Planned cut</span><b>' + f(T.n) + ' pcs</b><span>order ' + f(sum(o)) + '</span></div><div><span>Lays / Markers</span><b>' + (roll && !S.lays ? '—' : T.lays.length) + ' / ' + S.rows.length + '</b><span>' + f(sum(S.rows.map(function (r) { return num(r.plies); }))) + ' plies</span></div><div><span>Fabric needed</span><b>' + (T.fab == null ? '—' : f(T.fab) + ' yds') + '</b><span>' + (T.fab == null ? 'write the marker lengths' : 'budget ' + f(T.bud)) + '</span></div><div><span>Consumption</span><b>' + (T.fab == null || !T.n ? '—' : f(T.fab / T.n * 12, 2)) + '</b><span>yds/dz, budget ' + f(F.budget, 2) + '</span></div><div><span>Saving in the plan</span><b>' + (T.save == null ? '—' : f(T.save) + ' yds') + '</b><span>' + (T.save == null || !F.price ? '—' : (T.save < 0 ? '-' : '') + '$' + f(Math.abs(T.save * F.price))) + '</span></div></div>';
    var over = T.cut.map(function (c, i) { return c - o[i]; }), bad = T.cut.map(function (c, i) { return c > h[i]; });
    var size = '<div class="bx"><h3>Size balance (pcs)</h3><div class="sc"><table><tr><th></th>' + zh() + '<th>Total</th></tr><tr><td class="a">Order</td>' + q(o) + '</tr><tr><td class="a">Most allowed</td>' + q(h) + '</tr>' + S.rows.map(function (r) { return '<tr><td class="a">' + rowNo(r) + ' <span class="s">' + esc(r.use || '') + '</span></td>' + q(z.map(function (s) { return num(r.plies) * num(r.ratio[s]); })) + '</tr>'; }).join('') + '<tr><td class="a"><b>Planned cut</b></td>' + T.cut.map(function (c, i) { return '<td class="' + (bad[i] ? 'bad' : '') + '"><b>' + f(c) + '</b></td>'; }).join('') + '<td><b>' + f(T.n) + '</b></td></tr><tr><td class="a">Over / Short</td>' + over.map(function (v) { return '<td>' + sg(v) + '</td>'; }).join('') + '<td>' + sg(T.n - sum(o)) + '</td></tr><tr><td class="a">Cut so far</td>' + q(d) + '</tr></table></div>' + (J.order.old_cut ? '<p class="s">' + f(J.order.old_cut) + ' pcs of this order were cut before without size.</p>' : '') + '</div>';
    var st = J.order.store.filter(function (x) { return x.colour === S.colour.toUpperCase() && x.place === String(S.place).toUpperCase(); })[0];
    var sto = '<div class="bx"><h3>Fabric of this colour (yds)</h3><table><tr><th>Booked</th><th>Received</th><th>Issued to cutting</th><th>In store</th><th>Plan needs</th></tr><tr><td>' + f(st && st.booked) + '</td><td>' + f(st && st.received) + '</td><td>' + f(st && st.issued) + '</td><td>' + f(st && st.stock) + '</td><td><b>' + f(T.fab) + '</b></td></tr></table>' + (st ? '' : '<p class="s">The store has no booking under this colour name.</p>') + '</div>';
    var left = sum(o), lays = T.lays.length ? '<div class="bx"><h3>Lays</h3><div class="sc"><table><tr><th>Lay</th><th>Marker</th><th>Use</th>' + (roll ? '<th>Shade</th><th>Rolls</th>' : '') + '<th>Plies</th>' + zh() + '<th>Pieces</th><th>Still to cut after</th><th>Marker length</th><th>Fabric (yds)</th></tr>' + T.lays.map(function (l, i) { var r = l[0]; left -= l[1] * pcsOf(r); return '<tr><td class="a"><b>' + (i + 1) + '</b></td><td class="a">' + rowNo(r) + '</td><td class="a">' + esc(r.use || '') + '</td>' + (roll ? '<td class="a"><b>' + esc(l[2]) + '</b></td><td>' + l[3].length + '</td>' : '') + '<td>' + l[1] + '</td>' + z.map(function (s) { return '<td>' + f(l[1] * num(r.ratio[s])) + '</td>'; }).join('') + '<td><b>' + f(l[1] * pcsOf(r)) + '</b></td><td>' + (left < 0 ? f(-left) + ' over' : f(left)) + '</td><td>' + yi(r) + '</td><td>' + (len(r) ? f(l[1] * (len(r) + num(r.end_loss)), 1) : '—') + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a">Total</td><td></td><td></td>' + (roll ? '<td></td><td></td>' : '') + '<td>' + f(sum(T.lays.map(function (l) { return l[1]; }))) + '</td>' + T.cut.map(function (c) { return '<td>' + f(c) + '</td>'; }).join('') + '<td>' + f(T.n) + '</td><td></td><td></td><td>' + f(T.fab, 1) + '</td></tr></table></div></div>' : '';
    return { kp: kp, low: (roll ? rollResult() : '') + '<div class="two">' + size + sto + '</div>' + lays };
  }
  function rollResult() {
    if (!S.rolls.length) return '';
    var R = rollSums(), A = S.al, h = '', tot = function (k) { return sum(R.by.map(function (g) { return g[k]; })); };
    if (A && sum(A.short)) h += '<div class="msg e">The rolls are short: ' + S.rows.map(function (r, i) { return A.short[i] ? rowNo(r) + ' ' + esc(r.use) + ' needs ' + f(A.short[i]) + ' more layers (' + f(A.need[i]) + ' yds)' : ''; }).filter(Boolean).join(', ') + '. Add rolls, or plan only what these rolls hold. <button class="b sm" data-a="fit">Plan for these rolls only</button></div>';
    if (S.lays) {
      var open = tot('y'), used = tot('use');
      h += '<div class="bx"><h3>By shade</h3><div class="sc"><table><tr><th>Shade</th><th>Rolls used</th><th>Yards on them</th>' + S.rows.map(function (r) { return '<th>' + rowNo(r) + '<br>' + esc(r.use) + '</th>'; }).join('') + '<th>Laid (yds)</th><th>Left on the rolls</th><th>%</th><th>Rolls not used</th></tr>' + R.by.map(function (g) { return '<tr><td class="a"><b>' + esc(g.shade) + '</b></td><td>' + f(g.n) + '</td><td>' + f(g.y, 1) + '</td>' + g.plies.map(function (p) { return '<td>' + (p ? f(p) : '—') + '</td>'; }).join('') + '<td>' + f(g.use, 1) + '</td><td>' + f(g.y - g.use, 1) + '</td><td>' + (g.y ? f((g.y - g.use) / g.y * 100, 1) : '—') + '</td><td>' + f(g.all - g.n) + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a">Total</td><td>' + f(tot('n')) + '</td><td>' + f(open, 1) + '</td>' + S.rows.map(function (r, i) { return '<td>' + f(sum(R.by.map(function (g) { return g.plies[i]; }))) + '</td>'; }).join('') + '<td>' + f(used, 1) + '</td><td>' + f(open - used, 1) + '</td><td>' + (open ? f((open - used) / open * 100, 1) : '—') + '</td><td>' + f(tot('all') - tot('n')) + '</td></tr></table></div><p class="s">Layers of each marker by shade. A lay has one shade; a layer comes from one roll. What is left on a roll goes back as remnant.</p></div>';
    } else if (!A) h += '<div class="msg e">The rolls are not on the lays yet. Press Put Rolls on Lays.</div>';
    return h;
  }
  function rollCard() {
    if (S.opt !== 'roll') return '';
    var R = rollSums(), MAX = 60, ends = S.rows.some(function (r) { return r.use === 'Roll End'; });
    return '<div class="bx"><div class="hd"><h3>Rolls and shade</h3>' + (B.may ? '<button class="b" data-a="store-rolls">Take from Store</button><button class="b" data-a="paste">Paste Packing List</button>' + (ends ? '' : '<button class="b" data-a="ends" title="Two half markers for the fabric a roll has left after its bulk layers">+ Roll End Markers</button>') + '<button class="b k" data-a="allot"' + (S.rolls.length && S.rows.length ? '' : ' disabled') + '>Put Rolls on Lays</button>' : '') + '</div>' +
      (S.paste == null ? '' : '<div style="margin-top:11px"><label>One roll in a line: Roll No, Shade, Yards (copy the three columns from Excel)</label><textarea id="rpaste" rows="6" style="width:100%;border:1px solid #9ca3af;border-radius:7px;padding:8px 10px;font-size:14px;margin-top:4px">' + esc(S.paste) + '</textarea><div style="display:flex;gap:8px;margin-top:7px"><button class="b k" data-a="add-rolls">Add Rolls</button><button class="b" data-a="paste-off">Close</button></div></div>') +
      (S.rolls.length ? '<div class="sc" style="max-height:330px;overflow:auto"><table><tr><th>Roll</th><th>Shade</th><th>Yards</th><th>On lays (layers)</th><th>Left (yds)</th><th></th></tr>' + S.rolls.slice(0, MAX).map(function (r, i) { var x = R.on[i]; return '<tr><td class="a">' + esc(r.roll_no) + (r.roll_id ? ' <span class="s">store</span>' : '') + '</td><td class="a"><b>' + esc(r.shade) + '</b></td><td>' + f(num(r.yards), 1) + '</td><td class="w">' + (x.lays.map(function (l) { return 'Lay ' + l[0] + ' (' + l[1] + ')'; }).join(', ') || '—') + '</td><td>' + (x.lays.length ? f(Math.max(0, num(r.yards) - x.yds), 2) : '—') + '</td><td>' + (B.may ? '<button class="b sm" data-a="del-roll" data-i="' + i + '" title="Take off">×</button>' : '') + '</td></tr>'; }).join('') + '</table></div><p class="s">' + f(S.rolls.length) + ' rolls, ' + f(sum(S.rolls.map(function (r) { return num(r.yards); })), 1) + ' yds' + (S.rolls.length > MAX ? '; the first ' + MAX + ' are shown, the printed report has all that are used' : '') + '.' + (B.may ? ' <button class="b sm" data-a="no-rolls">Remove All</button>' : '') + '</p>' : '<p class="s" style="margin-top:9px">No roll yet. Take the QC-passed rolls from the store, or paste the packing list while the store has none.</p>') + '</div>';
  }
  function planPage() {
    var p = curPlan(), st = !p ? 'New plan' : { draft: 'Saved, waits for approval', approved: 'Approved', old: 'Old' }[p.status] + ', plan ' + p.rev + (S.dirty ? ' (changed, not saved)' : '');
    var btn = '<span class="s">' + st + '</span>' + (B.may ? '<button class="b" data-a="make">Calculate</button><button class="b" data-a="save-plan">Save</button>' : '') + (p && !S.dirty ? '<a class="b" data-p="1" target="_blank" href="' + P + 'plan-print/' + p.id + '">Print</a>' : '') + (B.may ? '<button class="b k" data-a="approve-plan"' + (p && p.status === 'draft' && !S.dirty ? '' : ' disabled') + '>Shade &amp; approval</button>' : '');
    var L = S.pl, C = planCalc();
    var top_ = '<div class="bx">' + head(btn) + '<div style="display:flex;gap:8px;margin-top:13px">' + [['plain', 'Without Roll and Shade'], ['roll', 'With Roll and Shade']].map(function (x) { return '<button class="b' + (S.opt === x[0] ? ' k' : '') + '" data-a="opt" data-i="' + x[0] + '"' + dis + '>' + x[1] + '</button>'; }).join('') + '</div><div class="g" style="--n:5">' + inp('Size set, pcs (Cutting Manager decides)', 'ss_pcs', L.ss_pcs, 'inputmode="numeric" placeholder="0 = no size set"') + inp('Most plies in a lay', 'max_ply', L.max_ply) + inp('Fewest plies', 'min_ply', L.min_ply) + inp('Most pieces in a marker', 'max_pcs', L.max_pcs) + inp('Extra cut allowed, %', 'extra_pct', L.extra_pct) + '</div></div>';
    var known = function (m) { var k = JSON.stringify(m.ratio), g = function (r) { return len(r) && JSON.stringify(sizes().map(function (s) { return num(r.ratio[s]); })) === k; }, r = S.rows.filter(g)[0] || mks().filter(g)[0]; return r ? len(r) + num(r.end_loss) : null; };
    var cmp = opts ? '<div class="bx"><h3>Plans compared</h3><div class="sc"><table><tr><th>Plan</th><th>Best for</th><th>Markers (' + sizes().map(esc).join(':') + ')</th><th>Lays</th><th>Plies</th><th>Cut</th><th>Over</th><th>Short</th><th>Over + end loss (yds)</th><th>Fabric (yds)</th><th></th></tr>' + opts.map(function (x, i) { var y = x.markers.map(known), all = y.every(function (v) { return v; }); return '<tr><td class="a"><b>' + (i + 1) + '</b></td><td class="w">' + esc(x.name) + '</td><td class="a">' + x.markers.map(function (m) { return '<span class="s">' + esc(m.use) + '</span> <b>' + m.ratio.join(':') + '</b> × ' + f(m.plies); }).join('<br>') + '</td><td>' + x.lays + '</td><td>' + f(x.plies) + '</td><td>' + f(x.total) + '</td><td>' + f(x.over) + '</td><td>' + (x.short ? '<span class="bad">-' + f(x.short) + '</span>' : '0') + '</td><td>' + (x.over_yds == null ? f(x.end_yds) + ' end loss' : f(x.over_yds + x.end_yds)) + '</td><td>' + (all ? f(sum(x.markers.map(function (m, j) { return m.plies * y[j]; }))) : '—') + '</td><td>' + (B.may ? '<button class="b sm" data-a="use" data-i="' + i + '">Use</button>' : '') + '</td></tr>'; }).join('') + '</table></div><p class="s">Best plans found within these limits. Fabric shows when the length of every marker is written.' + (opts[0] && opts[0].short ? ' Some sizes stay short: try fewer plies or more extra cut.' : '') + '</p></div>' : '';
    var mr = '<div class="bx"><div class="hd"><h3>Markers of the plan</h3>' + (B.may ? '<button class="b" data-a="add">+ Marker</button>' : '') + '</div><div class="sc"><table class="mkt"><tr><th>Marker</th><th>Use</th><th>CAD<br>approved</th><th>Plies</th>' + zh() + '<th>Pcs</th>' + MH + '<th></th></tr>' + (S.rows.map(function (r, i) { return '<tr><td class="a"><b>' + rowNo(r) + '</b></td><td><select data-use="' + i + '" style="width:112px;margin:0;height:32px;padding:3px 6px"' + dis + '>' + opt(USES, r.use) + '</select></td><td style="text-align:center">' + (r.use === 'Bulk' ? '<input type="checkbox" data-keep="' + i + '" style="width:18px;min-width:0;height:18px" title="Calculate keeps this ratio"' + (r.keep ? ' checked' : '') + dis + '>' : '') + '</td><td><input data-r="' + i + '" data-f="plies" value="' + esc(r.plies) + '" inputmode="numeric" style="min-width:62px"' + dis + '></td>' + ratioCells(r, i) + '<td data-o="rp' + i + '">' + pcsOf(r) + '</td>' + mkCells(r, i) + '<td>' + (B.may ? '<button class="b sm" data-a="del" data-i="' + i + '" title="Take off">×</button>' : '') + '</td></tr>'; }).join('') || '<tr><td class="a" colspan="' + (11 + sizes().length) + '">Press Calculate, or add a marker by hand.</td></tr>') + '</table></div><p class="s">Tick CAD approved on the bulk marker and press Calculate: its ratio stays, and the layers, lays and balance markers are worked out around it.</p></div>';
    return top_ + note() + '<div id="kp">' + C.kp + '</div>' + cmp + mr + rollCard() + '<div id="low">' + C.low + '</div>';
  }
  /* the buttons of the two options; true = handled */
  function planDo(a, i) {
    if (a === 'opt') { if (S.opt !== i) { S.opt = i; S.dirty = true; msg = null; if (i === 'plain') foldEnds(); } }
    else if (a === 'paste') S.paste = S.paste == null ? '' : null;
    else if (a === 'paste-off') S.paste = null;
    else if (a === 'no-rolls') { S.rolls = []; offLays(); S.dirty = true; }
    else if (a === 'del-roll') { S.rolls.splice(+i, 1); offLays(); S.dirty = true; }
    else if (a === 'add-rolls') addRolls();
    else if (a === 'ends') addEnds();
    else if (a === 'fit') { takeLays(S.al); return true; }
    else if (a === 'store-rolls') {
      busy = true; get(P + 'plan/rolls?order=' + J.order.id + '&po=' + encodeURIComponent(S.po) + '&colour=' + encodeURIComponent(S.colour) + '&place=' + encodeURIComponent(S.place)).then(function (j) {
        busy = false; var x = j.off || {}, why = [[x.waiting, 'wait for roll QC'], [x.other_plan, 'are in another plan'], [x.no_yards, 'are not in yards']].filter(function (w) { return w[0]; }).map(function (w) { return w[0] + ' ' + w[1]; }).join(', ');
        var n = merge(j.rolls || []);
        msg = !j.ok ? ['e', j.message] : (j.rolls || []).length ? ['g', n + ' rolls added from the store.' + (why ? ' Not taken: ' + why + '.' : '')] : ['e', 'The store has no QC-passed roll of this colour' + (why ? ' (' + why + ')' : '') + '. Paste the packing list.'];
        draw();
      });
      return true;
    }
    else if (a === 'allot') {
      busy = true; post('plan/allot', planBody()).then(function (j) {
        busy = false; if (!j.ok) { msg = ['e', j.message]; draw(); window.scrollTo(0, 0); return; }
        S.rolls = j.list; S.lays = null; S.al = j; S.dirty = true; msg = null;
        if (!sum(j.short)) takeLays(j); else draw();
      });
      return true;
    }
    else return false;
    draw(); return true;
  }
  function merge(L) { var have = {}, n = 0; S.rolls.forEach(function (r) { have[String(r.roll_no).toUpperCase()] = 1; }); L.forEach(function (r) { var k = String(r.roll_no).toUpperCase(); if (have[k]) return; have[k] = 1; S.rolls.push(r); n++; }); if (n) { offLays(); S.dirty = true; } return n; }
  function addRolls() {
    var L = [], bad = [];
    String(S.paste || '').split(/\r?\n/).filter(function (x) { return x.trim(); }).forEach(function (t, i) {
      var c = (/[\t;]/.test(t) ? t.split(/[\t;]/) : t.indexOf(',') >= 0 ? t.split(',') : t.trim().split(/\s+/)).map(function (x) { return x.trim(); }), y = num(c[2]);
      if (c.length >= 3 && c[0] && c[1] && y > 0) L.push({ roll_no: c[0], shade: c[1].replace(/\s+/g, '').toUpperCase(), yards: y }); else if (i || /\d/.test(c[2] || '')) bad.push(i + 1);      // the first line may be the heading
    });
    var n = merge(L), same = L.length - n;
    msg = bad.length ? ['e', n + ' rolls added. Not read: line ' + bad.slice(0, 8).join(', ') + '. Each line needs Roll No, Shade and Yards.'] : n ? ['g', n + ' rolls added.' + (same ? ' ' + same + ' were already in the list.' : '')] : ['e', same ? 'These rolls are already in the list.' : 'No roll was read. Each line needs Roll No, Shade and Yards.'];
    if (!bad.length && n) S.paste = null;
  }
  function addEnds() {
    var b = S.rows.filter(function (r) { return r.use === 'Bulk'; })[0];
    if (!b || pcsOf(b) < 2) { msg = ['e', 'Make the bulk marker first.']; return; }
    var x = {}, y = {}, n = [0, 0];
    sizes().forEach(function (s) { var r = num(b.ratio[s]), h = Math.floor(r / 2), odd = r % 2, one = odd && n[0] <= n[1] ? 1 : 0; x[s] = h + one; y[s] = h + odd - one; n[0] += x[s]; n[1] += y[s]; });
    [x, y].forEach(function (r) { var e = rowOf({ ratio: r }); e.use = 'Roll End'; S.rows.push(e); });
    offLays(); S.dirty = true; msg = ['g', 'Two half markers are added. Write their lengths, then Put Rolls on Lays.'];
  }
  /* half markers belong to the rolls: without rolls their layers go back into the bulk */
  function foldEnds() {
    var e = S.rows.filter(function (r) { return r.use === 'Roll End'; }), b = S.rows.filter(function (r) { return r.use === 'Bulk'; })[0];
    if (e.length && b) b.plies = num(b.plies) + Math.min.apply(null, e.map(function (r) { return num(r.plies); }));
    S.rows = S.rows.filter(function (r) { return r.use !== 'Roll End'; }); offLays();
  }
  function takeLays(j) {
    S.rows.forEach(function (r, i) { r.plies = j.plies[i]; });
    var at = [], n = 0, gone = [];
    S.rows.forEach(function (r, i) { if (num(r.plies) > 0) at[i] = n++; else { at[i] = -1; gone.push(r.use); } });
    S.rows = S.rows.filter(function (r) { return num(r.plies) > 0; });
    S.lays = j.lays.map(function (l) { return { marker: at[l.marker], shade: l.shade, plies: l.plies, rolls: l.rolls }; });
    S.al = null; S.dirty = true;
    msg = ['g', f(j.rolls) + ' rolls are on ' + f(j.lays.length) + ' lays, ' + f(j.rest, 1) + ' yds stay on the rolls.' + (gone.length ? ' Without layers, so taken off: ' + uniq(gone).join(', ') + '.' : '') + ' Now Save.'];
    draw(); window.scrollTo(0, 0);
  }

  /* ---- Markers */
  function markerPage() {
    var F = fab(), m = J.markers.filter(function (x) { return x.place === S.place; }), z = uniq(J.order.sizes.map(function (r) { return r.size; }));
    S.mz = z; S.mr = S.mr || m.map(function (x) { return rowOf(x); });
    var body = S.mr.map(function (r, i) {
      var x = r.id ? mk(r.id) : {}, n = sum(z.map(function (s) { return num(r.ratio[s]); })), L = len(r), lock = x.cuts ? ' disabled' : dis;
      return '<tr><td class="a"><b>' + esc(r.no || 'New') + '</b></td>' + z.map(function (s) { return '<td><input data-m="' + i + '" data-z="' + esc(s) + '" value="' + esc(r.ratio[s] || '') + '" inputmode="numeric"' + lock + '></td>'; }).join('') + ['len_yd', 'len_in', 'end_loss', 'width', 'eff'].map(function (k) { return '<td><input data-m="' + i + '" data-f="' + k + '" value="' + esc(r[k]) + '" inputmode="decimal"' + lock + '></td>'; }).join('') +
        '<td data-o="n' + i + '">' + n + '</td><td data-o="c' + i + '">' + (L && n ? f((L + num(r.end_loss)) / n * 12, 2) : '—') + '</td><td>' + f(x.plies || 0) + '</td><td>' + (x.cuts || 0) + '</td><td>' + (lock ? '' : '<button class="b sm" data-a="save-marker" data-i="' + i + '">Save</button>') + '</td></tr>';
    }).join('');
    return '<div class="bx">' + head(B.may ? '<button class="b k" data-a="add-marker">+ Marker</button>' : '') + '</div>' + note() + '<div class="bx"><h3>Markers of this job</h3><div class="sc"><table><tr><th>Marker</th>' + z.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + MH + '<th>Pcs</th><th>Yds/dz</th><th>Plies cut</th><th>Cuts</th><th></th></tr>' + (body || '<tr><td class="a" colspan="' + (z.length + 11) + '">No marker yet.</td></tr>') + '</table></div><p class="s">A marker used in a cut keeps its figures. Budget ' + f(F.budget, 2) + ' yds/dz.</p></div>';
  }

  /* ---- Cut Entry */
  function cutCalc() {
    var c = S.cut, m = c.m, L = len(m), E = num(m.end_loss), z = sizes(), F = fab(), R = c.rolls.map(function (r) { var p = num(r.plies), y = String(r.yards == null ? '' : r.yards).trim() === '' ? null : num(r.yards), a = L ? p * L : null, e = p * E, x = num(r.fault); return { p: p, y: y, a: a, e: e, x: x, left: y != null && p && L ? y - a - e - x : null, used: r.erp ? (L ? a + e + x + (r.rest === 'waste' && y != null ? Math.max(0, y - a - e - x) : 0) : null) : y != null ? y : L ? a + e + x : null, erp: !!r.erp, rest: r.rest }; }).filter(function (r) { return r.p; });
    var P_ = sum(R.map(function (r) { return r.p; })), q = z.map(function (s) { return P_ * num(m.ratio[s]); }), n = sum(q), used = L && R.length ? sum(R.map(function (r) { return r.used; })) : null, cons = used && n ? used / n * 12 : null, bud = F.budget && n ? n / 12 * F.budget : null;
    var h = need(99), d = done(c.id), al = z.map(function (s, i) { return sum(rows().filter(function (r) { return r.size === s; }).map(function (r) { return top(r.qty, pctOf(r.po)); })); }), o = need();
    var inM = L ? P_ * L : null, eff = num(m.eff), wi = inM != null && eff ? inM * (1 - eff / 100) : null, en = L ? P_ * E : null, fa = sum(R.map(function (r) { return r.x; })), re = used == null ? null : sum(R.map(function (r) { return r.left || 0; }));
    var recut = c.kind === 'Recut', main = F.main && !recut;
    var td = function (a) { return a.map(function (v) { return '<td>' + f(v) + '</td>'; }).join('') + '<td><b>' + f(sum(a)) + '</b></td>'; };
    var size = '<tr><td class="a">This cut (' + f(P_) + ' layers)</td>' + td(q) + '</tr><tr><td class="a">Order</td>' + td(o) + '</tr><tr><td class="a">Most allowed</td>' + td(al) + '</tr><tr><td class="a">Cut before</td>' + td(d) + '</tr><tr><td class="a"><b>Still to cut after this</b></td>' + (recut ? z.map(function () { return '<td>—</td>'; }).join('') + '<td>—</td>' : z.map(function (s, i) { var v = o[i] - d[i] - q[i]; return '<td class="' + (d[i] + q[i] > al[i] ? 'bad' : '') + '">' + (d[i] + q[i] > al[i] ? '+' + f(d[i] + q[i] - al[i]) + ' over' : f(Math.max(0, v))) + '</td>'; }).join('') + '<td><b>' + f(sum(z.map(function (s, i) { return Math.max(0, o[i] - d[i] - q[i]); }))) + '</b></td>') + '</tr>';
    var res = '<table><tr><th></th><th>Budget</th><th>This cut</th><th>Saved</th></tr><tr><td class="a">Yards per dozen</td><td>' + f(F.budget, 2) + '</td><td>' + f(cons, 2) + '</td><td>' + (F.budget && cons ? sg(F.budget - cons, 2) : '—') + '</td></tr><tr><td class="a">Fabric, ' + f(n) + ' pcs (yds)</td><td>' + f(bud, 1) + '</td><td>' + f(used, 1) + '</td><td>' + (bud && used ? sg(bud - used, 1) : '—') + '</td></tr><tr><td class="a">Value</td><td>' + (bud && F.price ? '$' + f(bud * F.price, 2) : '—') + '</td><td>' + (used && F.price ? '$' + f(used * F.price, 2) : '—') + '</td><td>' + (bud && used && F.price ? sg((bud - used) * F.price, 2, '$') : '—') + '</td></tr></table>';
    if (recut) res = '<p class="s" style="margin-top:10px">A recut uses fabric and adds no garment, so it has no budget of its own. Fabric used: <b>' + f(used, 1) + ' yds' + (used && F.price ? ', $' + f(used * F.price, 2) : '') + '</b></p>';
    else if (!main) res += '<p class="s">This fabric is not the main one, so these pieces are not added to the day\'s cutting.</p>';
    if (used && wi != null) {
      var g = (inM - wi) / used * 100, w = wi / used * 100, t = 100 - g - w;
      res += '<div class="bar"><div style="width:' + g + '%;background:#047857">In garment ' + f(g, 1) + '%</div><div style="width:' + w + '%;background:#b45309">' + f(w, 1) + '%</div><div style="width:' + t + '%;background:#b91c1c"></div></div><span class="s">Green: in the garment. Brown: waste inside the marker. Red: end loss, fault and remnant ' + f(t, 1) + '%.</span>';
    }
    if (used) res += '<table><tr><th>Waste</th><th>Inside marker</th><th>End loss</th><th>Fault</th><th>Remnant</th><th>Total</th></tr><tr><td class="a">Yards</td>' + [wi, en, fa, re].map(function (v) { return '<td>' + f(v, 1) + '</td>'; }).join('') + '<td><b>' + f((wi || 0) + en + fa + re, 1) + '</b></td></tr></table>';
    return { used: used, n: n, size: size, res: res, R: c.rolls.map(function (r) { var p = num(r.plies), y = String(r.yards == null ? '' : r.yards).trim() === '' ? null : num(r.yards); return [p && L ? f(p * L, 1) : '', p ? f(p * E, 2) : '', p && L && y != null ? sg2(y - p * (L + E) - num(r.fault)) : '']; }), tot: [f(sum(R.map(function (r) { return r.y || 0; })), 1), f(P_), f(inM, 1), f(en, 2), f(fa, 1), f(re, 2)], n: n };
  }
  var sg2 = function (v) { return v < -0.005 ? '<span class="bad">' + f(v, 2) + '</span>' : f(Math.max(0, v), 2); };
  function entryPage() {
    var c = S.cut, m = c.m, C = cutCalc(), isNew = c.mid === 'new', lock = isNew ? dis : ' disabled', pl = c.id ? null : curPlan('approved');
    var btn = (c.id ? '<button class="b" data-a="new-cut">New cut</button>' : '') + (may ? (c.id ? '' : '<button class="b" data-a="copy">Copy last cut</button>') + '<button class="b k" data-a="save-cut">Save</button>' : '');
    var lk = c.locked && !msg ? '<div class="msg g">The bundles of this cut are created, so the cut is locked. To change it, delete its bundles first.</div>' : '';
    var tx = function (k, l, n) { return inp(l, k, c[k], 'maxlength="' + n + '"'); }, tm_ = function (k, l) { return fld(l, '<input type="time" data-k="' + k + '" value="' + esc(c[k]) + '"' + dis + '>'); };
    var h = '<div class="bx">' + head(btn) + '<div class="g" style="grid-template-columns:1.7fr repeat(7,minmax(0,1fr))">' + (c.id ? ro('Cut Date', day(c.date)) : fld('Cut Date<br>', '<input type="date" data-k="date" max="' + B.today + '" value="' + esc(c.date) + '"' + dis + '>')) + tx('floor', 'Cutting Floor', 40) + tx('table', 'Table No', 20) + fld('Cut Mode', '<select data-k="mode"' + dis + '>' + opt((c.mode ? [] : [['', '—']]).concat(B.modes), c.mode) + '</select>') + fld('Cut Type', '<select data-k="kind"' + dis + '>' + opt(B.kinds, c.kind) + '</select>') + tm_('start', 'Start Time') + tm_('end', 'End Time') + tx('pattern', 'Pattern No', 30) +
      (!pl ? '' : '<div style="grid-column:span 2">' + fld(J.new_job ? 'Approved cut plan (a new job cuts from it)' : 'Take from the cut plan, if you want', '<select data-c2="lay"' + (pl ? dis : ' disabled') + '><option value="">Not from the plan</option>' + (pl ? layList(pl).map(function (l, i) { return '<option value="' + i + '">Lay ' + (i + 1) + ': ' + esc(mk(l[0]).marker_no) + (l[2] ? ' ' + esc(l[2]) : '') + (l[3] ? ', shade ' + esc(l[3]) : '') + ', ' + l[1] + ' plies</option>'; }).join('') : '') + '</select>') + '</div>') + '<div style="grid-column:span ' + (pl ? 6 : 8) + '">' + inp('Remarks', 'remarks', c.remarks, 'maxlength="200"') + '</div></div></div>';
    var M = '<div class="bx"><h3>Marker</h3><div class="g" style="--n:4">' + fld('Marker No', '<select data-c2="marker"' + dis + '>' + opt(mks().map(function (x) { return [x.id, x.marker_no + ' (' + sizes().map(function (s) { return x.ratio[s] || 0; }).join('-') + ')']; }).concat([['new', '+ New marker']]), c.mid) + '</select>') + [['len_yd', 'Length, yards'], ['len_in', 'Length, inches'], ['end_loss', 'End loss per layer, yd'], ['width', 'Cuttable width, in'], ['eff', 'Efficiency, %']].map(function (k) { return fld(k[1], '<input data-mf="' + k[0] + '" value="' + esc(m[k[0]]) + '" inputmode="decimal"' + lock + '>'); }).join('') + ro('One layer', len(m) ? f(len(m) + num(m.end_loss), 3) + ' yds' : '—').replace('class="ro"', 'class="ro" id="one"') + ro('Fabric width', fab().width ? fab().width + ' in' : '—') + '</div></div>';
    var Z = '<div class="bx"><h3>Size ratio</h3><div class="sc"><table><thead><tr><th></th>' + zh() + '<th>Total</th></tr><tr><td class="a">Ratio</td>' + sizes().map(function (z) { return '<td><input data-mz="' + esc(z) + '" value="' + esc(m.ratio[z] || '') + '" inputmode="numeric"' + lock + '></td>'; }).join('') + '<td id="rt"><b>' + pcsOf(m) + '</b></td></tr></thead><tbody id="sz">' + C.size + '</tbody></table></div></div>';
    var scan = may && !c.locked ? '<div class="scanr" style="display:flex;gap:10px;align-items:center;border:2px solid #2563eb;border-radius:10px;padding:8px 12px;background:#eff6ff;margin:10px 0"><b style="white-space:nowrap">Scan roll</b><input id="rscan" placeholder="Roll ID from the sticker" style="max-width:240px;margin:0"' + dis + '><span class="s">an ERP roll fills its shade and what is left on it; other rows are rolls without a sticker</span></div>' : '';
    var R = '<div class="bx" style="min-width:0"><div class="hd"><h3>Fabric rolls on the table</h3>' + (may ? '<button class="b" data-a="roll">+ Roll</button>' : '') + '</div>' + scan + '<div class="sc"><table><thead><tr><th>Roll</th><th>Shade</th><th>Yards</th><th>Layers</th><th>In marker</th><th>End loss</th><th>Fault cut out</th><th>Remnant</th><th>Left goes</th></tr></thead><tbody>' + c.rolls.map(function (r, i) { var q = function (k, t, lockit) { return '<td' + (k === 'roll_no' ? ' class="a"' : '') + '><input data-l="' + i + '" data-f="' + k + '" value="' + esc(r[k]) + '" ' + (t || 'inputmode="decimal"') + (k === 'roll_no' ? ' placeholder="R-' + (i < 9 ? '0' : '') + (i + 1) + '"' : '') + (lockit ? ' disabled' : dis) + '></td>'; }; return '<tr' + (r.erp ? ' class="erp"' : '') + '>' + q('roll_no', 'maxlength="30" style="min-width:118px"', r.erp && c.id) + q('shade', 'maxlength="12"', r.erp) + q('yards', 'inputmode="decimal" style="min-width:76px"', r.erp) + q('plies') + '<td data-o="a' + i + '">' + C.R[i][0] + '</td><td data-o="e' + i + '">' + C.R[i][1] + '</td>' + q('fault') + '<td data-o="l' + i + '">' + C.R[i][2] + '</td><td>' + (r.erp ? '<select data-rest="' + i + '" style="width:auto;min-width:140px"' + dis + '>' + opt([['remnant', 'Remnant to store'], ['waste', 'Waste']], r.rest || 'remnant') + '</select>' : '<span class="s">' + (r.why ? '<span class="bad">' + esc(r.why) + '</span>' : '—') + '</span>') + '</td></tr>'; }).join('') + '<tr class="tt"><td class="a">Total</td><td></td>' + C.tot.map(function (v, i) { return '<td data-o="t' + i + '">' + v + '</td>'; }).join('') + '<td></td></tr></tbody></table></div><div class="s" style="margin-top:6px">A sticker roll (ERP Roll ID) leaves the store as it is cut: its layers, end loss and fault, and what is left if you write it off as waste. A remnant stays on the roll for the next lay or the short cut plan.</div></div>';
    var list = J.cuts.filter(function (x) { return x.colour === S.colour; });
    var T = '<div class="bx"><h3>Cuts of this colour</h3><div class="sc"><table><tr><th>Cut No</th><th>Date</th><th>PO</th><th>Fabric</th><th>Type</th><th>Table</th><th>Marker</th><th>Layers</th><th>Pieces</th><th>Fabric (yds)</th><th>Yds/dz</th><th>Saved $</th><th>Bundles</th><th>Status</th><th></th></tr>' + (list.map(function (x) {
      var cs = x.pcs ? x.fab_used / x.pcs * 12 : null, s = x.budget && x.price && x.kind !== 'Recut' ? (x.pcs / 12 * x.budget - x.fab_used) * x.price : null;
      return '<tr><td class="a"><b>' + x.cut_no + '</b></td><td class="a">' + day(x.cut_date) + '</td><td class="w">' + esc(x.po_no === ALL ? 'All POs' : x.po_no) + '</td><td class="a">' + esc(x.place) + '</td><td class="a">' + x.kind + '</td><td class="a">' + esc(x.table_no || '—') + '</td><td class="a">' + esc((mk(x.marker_id) || {}).marker_no) + '</td><td>' + f(x.plies) + '</td><td><b>' + f(x.pcs) + '</b></td><td>' + f(x.fab_used, 1) + '</td><td>' + (x.kind === 'Recut' ? '—' : f(cs, 2)) + '</td><td>' + sg(s, 2, '$') + '</td><td>' + (x.bundles ? f(x.bundles.n) : x.status === 'ok' && x.kind !== 'Recut' ? '<span class="bad">Not created</span>' : '—') + '</td><td class="w">' + { ok: '<span class="ok">' + (x.bundles ? 'Locked' : 'Saved') + '</span>', wait: '<span class="bad">' + f(x.over_pcs) + ' pcs over, waits for approval</span>', cancelled: '<span class="s" title="' + esc(x.reason) + '">Cancelled: ' + esc(x.reason) + '</span>' }[x.status] + '</td><td class="a">' + (x.status === 'cancelled' ? '' : (x.status === 'wait' && B.top ? '<button class="b sm k" data-a="ok-cut" data-i="' + x.id + '">Approve</button> ' : '') + '<button class="b sm" data-a="open" data-i="' + x.id + '">Open</button>' + (B.may && !x.bundles ? ' <button class="b sm" data-a="cancel" data-i="' + x.id + '">Cancel</button>' : '')) + '</td></tr>';
    }).join('') || '<tr><td class="a" colspan="15">No cut yet.</td></tr>') + '</table></div></div>';
    return h + note() + lk + '<div class="two w">' + M + Z + '</div>' + R + '<div class="two w"><div class="bx"><h3>Result of this cut</h3><div id="res">' + C.res + '</div></div><div class="bx"><div id="fab">' + fabPanel(C) + '</div></div></div>' + bundleBox() + T;
  }
  function layList(p) { if (p.lays && p.lays.length) return p.lays.map(function (l) { return [l.marker_id, l.plies, useOf(p, l.marker_id), l.shade, l.rolls]; }); var o = []; p.markers.forEach(function (x) { split(x.plies, p.max_ply).forEach(function (n) { o.push([x.marker_id, n, x.use]); }); }); return o; }
  function useOf(p, id) { return (p.markers.filter(function (x) { return x.marker_id === id; })[0] || {}).use; }

  function draw() {
    may = B.may && !(B.mode === 'entry' && S.cut && S.cut.locked); dis = may ? '' : ' disabled';
    var h = tabs();
    if (!J) h += '<div class="bx">' + head() + '</div>' + note() + '<p class="s">Choose a Job No to begin.</p>';
    else if (!S.colour) h += '<div class="bx">' + head() + '</div><div class="msg e">This order has no size breakdown, so it cannot be cut by size here. Write the sizes in Order Entry, or use the Cutting page for the total as before.</div>';
    else h += { plan: planPage, markers: markerPage, entry: entryPage }[B.mode]();
    root.innerHTML = h;
  }
  function live() {
    if (B.mode === 'plan') { var C = planCalc(); document.getElementById('kp').innerHTML = C.kp; document.getElementById('low').innerHTML = C.low; S.rows.forEach(function (r, i) { var e = root.querySelector('[data-o="rp' + i + '"]'); if (e) e.textContent = pcsOf(r); }); }
    if (B.mode === 'entry') {
      var D = cutCalc(), set = function (k, v) { var e = root.querySelector('[data-o="' + k + '"]'); if (e) e.innerHTML = v; };
      document.getElementById('sz').innerHTML = D.size; document.getElementById('res').innerHTML = D.res; document.getElementById('rt').innerHTML = '<b>' + pcsOf(S.cut.m) + '</b>';
      document.getElementById('one').textContent = len(S.cut.m) ? f(len(S.cut.m) + num(S.cut.m.end_loss), 3) + ' yds' : '—';
      D.R.forEach(function (r, i) { set('a' + i, r[0]); set('e' + i, r[1]); set('l' + i, r[2]); }); D.tot.forEach(function (v, i) { set('t' + i, v); });
      var fb = document.getElementById('fab'); if (fb) fb.innerHTML = fabPanel(D);
    }
    if (B.mode === 'markers') S.mr.forEach(function (r, i) { var n = sum(S.mz.map(function (s) { return num(r.ratio[s]); })), L = len(r); root.querySelector('[data-o="n' + i + '"]').textContent = n; root.querySelector('[data-o="c' + i + '"]').textContent = L && n ? f((L + num(r.end_loss)) / n * 12, 2) : '—'; });
  }
  function mBody(r, names) { var t = {}; names.forEach(function (z) { t[z] = r.ratio[z]; }); return { id: r.id, use: r.use, plies: r.plies, ratio: t, len_yd: r.len_yd, len_in: r.len_in, end_loss: r.end_loss, width: r.width, eff: r.eff }; }
  function base(x) { return Object.assign({ order_id: J.order.id, po: S.po, colour: S.colour, place: S.place }, x || {}); }
  function send(u, b, good, after) {
    if (busy) return; busy = true;
    post(u, b).then(function (j) { busy = false; if (!j.ok) { msg = ['e', j.message || 'Not saved.']; draw(); window.scrollTo(0, 0); return; } if (j.order) take(j); after(j); msg = typeof good === 'function' ? good(j) : ['g', good]; draw(); window.scrollTo(0, 0); });
  }

  /* ---- events */
  var tm;
  root.addEventListener('input', function (e) {
    var d = e.target.dataset, v = e.target.value;
    if (e.target.id === 'job') { clearTimeout(tm); tm = setTimeout(find, 250); return; }
    if (e.target.tagName === 'SELECT') return;
    if (e.target.id === 'rpaste') { S.paste = v; return; }
    if (d.b) { S.b.v[d.b] = v; return; }
    if (d.k) { if (B.mode === 'plan') { S.pl[d.k] = v; S.dirty = true; if (d.k === 'max_ply') offLays(); } else S.cut[d.k] = v; }
    else if (d.r != null) { var r = S.rows[d.r]; if (d.z) r.ratio[d.z] = v; else r[d.f] = v; S.dirty = true; if (d.f !== 'width' && d.f !== 'eff') offLays(); }
    else if (d.m != null) { var q = S.mr[d.m]; if (d.z) q.ratio[d.z] = v; else q[d.f] = v; }
    else if (d.mz) S.cut.m.ratio[d.mz] = v;
    else if (d.mf) S.cut.m[d.mf] = v;
    else if (d.l != null) S.cut.rolls[d.l][d.f] = v;
    else return;
    if (S.dirty) { var a = root.querySelector('[data-a="approve-plan"]'); if (a) a.disabled = true; a = root.querySelector('[data-p]'); if (a) a.hidden = true; }
    live();
  });
  root.addEventListener('change', function (e) {
    var d = e.target.dataset, v = e.target.value;
    if (d.c) { S.mr = null; choose(d.c, v); draw(); }
    else if (d.use != null) { S.rows[+d.use].use = v; S.dirty = true; offLays(); draw(); }
    else if (d.keep != null) S.rows[+d.keep].keep = e.target.checked;
    else if (d.k === 'kind' || d.k === 'mode') { S.cut[d.k] = v; live(); }
    else if (d.rest != null) { S.cut.rolls[+d.rest].rest = v; live(); }
    else if (d.l != null && d.f === 'roll_no') rollLookup(+d.l, v);
    else if (d.c2 === 'marker') { S.cut.mid = v === 'new' ? v : +v; S.cut.m = rowOf(v === 'new' ? { ratio: {} } : mk(v)); draw(); }
    else if (d.c2 === 'lay' && v !== '') {
      var ap = curPlan('approved'), l = layList(ap)[v]; S.cut.mid = l[0]; S.cut.m = rowOf(mk(l[0])); if (l[2]) S.cut.kind = l[2] === 'Size Set' ? 'Size Set' : 'Bulk';
      S.cut.rolls = l[4] ? l[4].map(function (x) { var r = ap.rolls[x[0]]; return { roll_no: r.roll_no, shade: r.shade, plies: x[1] }; }) : [{ plies: l[1] }, {}, {}]; draw();      // the rolls of the plan; a store roll is looked up for what is left on it
      if (l[4]) l[4].forEach(function (x, n) { if (ap.rolls[x[0]].roll_id) rollLookup(n, ap.rolls[x[0]].roll_no); });
    }
  });
  root.addEventListener('keydown', function (e) {                 // C4: a scanner types the Roll ID and Enter
    if (e.target.id !== 'rscan' || e.key !== 'Enter') return;
    e.preventDefault();
    var code = e.target.value.trim(); if (!code) return;
    var rs = S.cut.rolls, i = rs.findIndex(function (r) { return !String(r.roll_no || '').trim() && !num(r.plies) && !String(r.yards || '').trim(); });
    if (rs.some(function (r) { return String(r.roll_no || '').trim().toUpperCase() === code.toUpperCase(); })) { msg = ['e', code + ' is already on the table.']; draw(); return; }
    if (i < 0) { rs.push({}); i = rs.length - 1; }
    rs[i].roll_no = code; rollLookup(i, code);
    setTimeout(function () { var x = document.getElementById('rscan'); if (x) x.focus(); }, 300);
  });
  root.addEventListener('focusin', function (e) { if (e.target.id === 'job') { e.target.select(); find(true); } });
  document.addEventListener('mousedown', function (e) { var x = document.getElementById('dd'); if (x && !e.target.closest('.pk')) x.hidden = true; });
  function find(all) {
    var i = document.getElementById('job'); if (!i) return;
    get(P + 'jobs?q=' + encodeURIComponent(all === true ? '' : i.value)).then(function (l) { var x = document.getElementById('dd'); if (!x) return; x.innerHTML = l.map(function (o) { return '<div data-j="' + o.id + '"><b>' + esc(o.job) + '</b> &nbsp;' + esc(o.style) + '<br><span class="s">' + esc(o.buyer) + ', ' + f(o.qty) + ' pcs</span></div>'; }).join('') || '<div>Nothing found.</div>'; x.hidden = false; });
  }
  root.addEventListener('click', function (e) {
    var j = e.target.closest('[data-j]'); if (j) { msg = null; load(j.dataset.j); return; }
    var b = e.target.closest('[data-a]'); if (!b || b.disabled || busy) return;
    var a = b.dataset.a, i = b.dataset.i, c = S.cut;
    if (B.mode === 'plan' && planDo(a, i)) return;
    if (a === 'make') { b.disabled = true; b.textContent = 'Working…'; busy = true; post('plan/make', base(Object.assign({}, S.pl, { end_loss: endLoss(), bulk: keptBulk() }))).then(function (r) { busy = false; if (!r.ok) msg = ['e', r.message]; else if (!r.plans.length) msg = ['e', 'No plan fits these limits. Lower the fewest plies, or raise the pieces in a marker.']; else { opts = r.plans; if (!S.rows.length) { use(0); msg = ['g', 'Plan 1 is taken. Next: write the marker lengths of the CAD, then Save.']; } else msg = ['g', 'Press Use on the plan you want.']; } draw(); }); }
    else if (a === 'use') { use(+i); draw(); }
    else if (a === 'add') { var nr = rowOf({ ratio: {} }); nr.use = S.rows.some(function (r) { return r.use === 'Bulk'; }) ? 'Balance' : 'Bulk'; S.rows.push(nr); S.dirty = true; offLays(); draw(); }
    else if (a === 'del') { S.rows.splice(i, 1); S.dirty = true; offLays(); draw(); }
    else if (a === 'save-plan') send('do/plan', planBody(), 'Plan saved.', function () { var o = opts; fresh(); opts = o; });
    else if (a === 'approve-plan') location.href = '/production/cutting-plan-approval/' + curPlan().id;   // C3: shade, rolls, consumption check, CAD ... COO
    else if (a === 'add-marker') { S.mr.push(rowOf({ ratio: {} })); draw(); }
    else if (a === 'save-marker') { var keep = S.mr, at = +i; send('do/marker', base(mBody(S.mr[i], S.mz)), 'Marker saved.', function (r) { keep[at] = rowOf(mk(r.done.id)); S.mr = keep; }); }
    else if (a === 'roll') { c.rolls.push({}); draw(); }
    else if (a === 'new-cut') { S.cut = blank(); S.b = null; msg = null; draw(); }
    else if (a === 'copy') { var l = J.cuts.filter(function (x) { return x.colour === S.colour && x.place === S.place && x.status !== 'cancelled' && mks().some(function (m) { return m.id === x.marker_id; }); })[0]; if (!l) { msg = ['e', 'There is no cut of this colour to copy.']; draw(); return; } S.cut = Object.assign(blank(), { table: l.table_no || '', floor: l.floor || '', mode: l.cut_mode || 'Manual', pattern: l.pattern_no || '', mid: l.marker_id, m: rowOf(mk(l.marker_id)), rolls: l.rolls.map(function (r) { return { shade: r.shade, plies: r.plies }; }) }); msg = null; draw(); }
    else if (a === 'open') openCut(+i);
    else if (a === 'save-cut') send('do/cut', base({ id: c.id, date: c.date, table: c.table, floor: c.floor, mode: c.mode, start: c.start, end: c.end, pattern: c.pattern, kind: c.kind, remarks: c.remarks, marker: c.mid === 'new' ? mBody(c.m, sizes()) : { id: c.mid }, rolls: c.rolls }), function (r) { return r.done.status === 'wait' ? ['e', 'Cut No ' + r.done.cut_no + ' is saved, but ' + f(r.done.over) + ' pcs are above the allowed quantity. It is not counted until management approves it.'] : ['g', 'Cut No ' + r.done.cut_no + ' saved.' + (c.kind === 'Recut' ? '' : ' Now create its bundles below.')]; }, function (r) { openCut(r.done.id); });
    else if (a === 'bundle') send('bundle-do/make', Object.assign({}, S.b.v, { cut: c.id }), function (r) { return ['g', f(r.done.bundles) + ' bundles created. Cut No ' + c.no + ' is locked. Now print the cards.']; }, again);
    else if (a === 'drop') { var w = prompt('Why are the bundles deleted?' + (S.b.c.set.printed ? ' Their printed cards will not be taken any more.' : '')); if (w) send('bundle-do/delete', { cut: c.id, reason: w }, 'Bundles deleted. Cut No ' + c.no + ' is open again.', again); }
    else if (a === 'cards') window.open(P + 'bundle/' + c.id + '/print');
    else if (a === 'ok-cut') send('do/cut-approve', { id: +i }, 'Cut approved.', fresh);
    else if (a === 'cancel') { var why = prompt('Why is this cut cancelled?'); if (why) send('do/cut-cancel', { id: +i, reason: why }, 'Cut cancelled.', fresh); }
  });
  /* the job and the open cut once more, after its bundles changed */
  function again() { var id = S.cut.id, m; busy = true; get(P + 'job/' + J.order.id).then(function (j) { busy = false; m = msg; if (j.ok) take(j); var p = openCut(id); msg = m; draw(); return p; }); }
  function use(i) {
    var z = sizes(), had = mks(), used = [], was = S.rows, key = function (r) { return JSON.stringify(z.map(function (s) { return num(r.ratio[s]); })); };
    S.rows = opts[i].markers.map(function (m) {
      var r = {}; z.forEach(function (s, k) { if (m.ratio[k]) r[s] = m.ratio[k]; });
      var mine = was.filter(function (x) { return x.use !== 'Roll End' && !x.taken && key(x) === JSON.stringify(m.ratio); })[0], row;      // a row of the page keeps the figures the CAD wrote
      if (mine) { mine.taken = true; if (mine.id) used.push(mine.id); row = Object.assign({}, mine, { plies: m.plies }); delete row.taken; }
      else {
        var old = had.filter(function (x) { return used.indexOf(x.id) < 0 && key(x) === JSON.stringify(m.ratio); })[0];
        if (old) used.push(old.id);
        row = rowOf(old || { ratio: r }, m.plies);
      }
      row.use = m.use; row.keep = m.use === 'Bulk' && (!!row.keep || !!len(row));
      return row;
    });
    var bk = S.rows.filter(function (r) { return r.use === 'Bulk'; })[0], ends = was.filter(function (r) { return r.use === 'Roll End'; });
    if (bk && ends.length === 2 && z.every(function (s) { return num(ends[0].ratio[s]) + num(ends[1].ratio[s]) === num(bk.ratio[s]); })) ends.forEach(function (r) { r.plies = ''; S.rows.push(r); });
    offLays(); S.dirty = true;
  }
  if (B.order) load(B.order); else draw();
})();
