/* Print & Embroidery: bundles out by a Store gate pass, back after Security Return In (erp/cutsub.py, C6 17-Dec-2026).
   The server checks everything again; this page only helps to choose. */
(function () {
  var B = window.CSUB, root = document.getElementById('ck'), P = '/production/cutting-', S = { pick: {}, rcv: {}, f: {} }, msg = null, busy = false, tm;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var day = function (d) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return d ? d.slice(8, 10) + '-' + m[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : '—'; };
  var fld = function (l, h) { return '<label>' + l + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + esc(v == null || v === '' ? '—' : v) + '</div>'); };
  var td = function (v, c) { return '<td class="' + (c || 'a') + '">' + esc(v == null || v === '' ? '—' : v) + '</td>'; };
  var note = function () { return msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : ''; };
  function call(u, b) { return fetch(P + u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'Not done. Check the network and try again.' }; }); }
  function tabs() { return '<div class="tabs">' + [['bundles', 'Bundle Cards'], ['register-bundle', 'Bundle Register'], ['outside', 'Print & Embroidery'], ['line', 'Bundle to Line']].map(function (t) { return '<a class="b' + (t[0] === 'outside' ? ' k' : '') + '" href="' + P + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>'; }

  function load(id, keep) {
    return call('outside/' + id).then(function (j) {
      if (!j.ok) { msg = ['e', j.message]; S.d = null; return draw(); }
      S.d = j; if (!keep) msg = null;
      var st = j.steps.map(function (s) { return s.code; });
      if (st.indexOf(S.f.process) < 0) S.f.process = st[0] || '';
      fill(); history.replaceState(null, '', location.pathname + '?job=' + id); draw();
    });
  }
  function fill() {                                   // the job's last choice for this work
    var l = S.d && S.d.last[S.f.process] || {}, parts = S.d ? allParts() : [];
    S.f.parts = (l.parts || parts).filter(function (p) { return parts.indexOf(p) >= 0; });
    if (!S.f.parts.length) S.f.parts = parts.slice();
    S.f.factory = l.factory || ''; S.f.fixed = !!l.fixed; S.f.back_by = S.f.back_by || B.back_by; S.pick = {};
  }
  function allParts() { var o = []; S.d.bundles.forEach(function (b) { b.parts.forEach(function (p) { if (o.indexOf(p) < 0) o.push(p); }); }); return o; }
  function stepName(c) { var s = S.d.steps.filter(function (x) { return x.code === c; })[0]; return s ? s.name : c; }
  function free(b) { var p = S.f.process, st = S.d.steps.map(function (x) { return x.code; }), i = st.indexOf(p); if (!p || b.line || b.sub[p]) return false; for (var k = 0; k < i; k++) { var e = b.sub[st[k]]; if (e && !e.back) return false; } return true; }
  function where(b) {
    if (b.line) return 'Line ' + b.line;
    var out = S.d.steps.filter(function (s) { var e = b.sub[s.code]; return e && !e.back; })[0];
    if (out) return 'At ' + out.name + ' (' + b.sub[out.code].gp + ')';
    var bk = S.d.steps.filter(function (s) { return b.sub[s.code] && b.sub[s.code].back; }).map(function (s) { var e = b.sub[s.code]; return s.name + ' back' + (e.reject ? ', ' + e.reject + ' rejected' : ''); });
    return bk.length ? bk.join('; ') : 'Cutting';
  }

  function draw() {
    var d = S.d, h = tabs() + '<div class="bx"><div class="hd"><h3>Print &amp; Embroidery</h3><span class="s">Bundles leave by a Store gate pass and come back after Security Return In.</span></div><div class="g" style="--n:6"><div class="pk" style="grid-column:span 2"><label>Job<input id="job" autocomplete="off" placeholder="Job No, style or buyer" value="' + (d ? esc(d.order.our_ref + ', ' + d.order.style) : '') + '"></label><div id="dd" class="dd" hidden></div></div>' +
      (d ? ro('Buyer', d.order.buyer) + ro('Order Qty', f(d.order.qty)) + '<div style="grid-column:span 2">' + ro('Outside work in the order\'s process', d.steps.map(function (s) { return s.name; }).join(' → ') || 'none') + '</div>' : '') + '</div></div>' + note();
    if (!d) { root.innerHTML = h + '<p class="s">Choose a job that has bundle cards.</p>'; return; }
    if (!d.steps.length) { root.innerHTML = h + '<div class="msg e">The process of this order has no print, embroidery or wash. Merchandising adds it in Order Entry → Order Process; then its bundles can go out here.</div>'; return; }
    if (!d.bundles.length) { root.innerHTML = h + '<div class="msg e">This job has no bundle cards yet. Create them on the Bundle Cards page.</div>'; return; }
    var p = S.f.process, pcs = 0, out = 0, good = 0, rej = 0, to = 0;
    d.bundles.forEach(function (b) { pcs += b.qty; var e = b.sub[p]; if (!e) { if (free(b)) to += b.qty; } else if (!e.back) out += b.qty; else { good += e.good; rej += e.reject; } });
    h += '<div class="kp">' + [['Pieces in bundles', pcs], ['Ready to send', to], ['At ' + stepName(p), out], ['Back good', good], ['Rejected', rej]].map(function (k) { return '<div><span>' + esc(k[0]) + '</span><b>' + f(k[1]) + '</b></div>'; }).join('') + '</div>';
    var sel = d.bundles.filter(function (b) { return S.pick[b.id]; }), di = B.may ? '' : ' disabled';
    h += '<div class="two w"><div class="bx"><div class="hd"><h3>Send to the factory</h3>' + (B.may ? '<button class="b k" data-a="send"' + (sel.length ? '' : ' disabled') + '>Make gate pass (' + sel.length + ' bundles, ' + f(sel.reduce(function (x, b) { return x + b.qty; }, 0)) + ' pcs)</button>' : '<span class="s">Only the Store sends.</span>') + '</div>' +
      '<div class="g" style="--n:4">' + fld('Work', '<select data-f="process"' + di + '>' + d.steps.map(function (s) { return '<option value="' + s.code + '"' + (s.code === p ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>') +
      '<div style="grid-column:span 2">' + fld('Factory' + (S.f.fixed ? ' (set by Merchandising)' : ''), '<input data-f="factory" maxlength="160" value="' + esc(S.f.factory) + '"' + (S.f.fixed ? ' disabled' : di) + '>') + '</div>' + fld('Back by', '<input type="date" data-f="back_by" min="' + B.today + '" value="' + esc(S.f.back_by) + '"' + di + '>') +
      fld('Bearer', '<input data-f="bearer" maxlength="120" value="' + esc(S.f.bearer || '') + '"' + di + '>') + fld('Vehicle', '<input data-f="vehicle_type" maxlength="60" placeholder="Van, pickup" value="' + esc(S.f.vehicle_type || '') + '"' + di + '>') + fld('Vehicle No', '<input data-f="vehicle_no" maxlength="40" value="' + esc(S.f.vehicle_no || '') + '"' + di + '>') + fld('Scan card', '<input id="scan" placeholder="B12-1-5"' + di + '>') + '</div>' +
      '<div style="margin-top:10px"><label>Parts that go</label><div class="hd" style="margin-top:6px">' + allParts().map(function (x) { return '<label style="display:flex;gap:6px;align-items:center;font-size:14px;color:#111"><input type="checkbox" style="width:auto;height:auto;margin:0" data-part="' + esc(x) + '"' + (S.f.parts.indexOf(x) >= 0 ? ' checked' : '') + di + '>' + esc(x) + '</label>'; }).join('') + '</div></div>' +
      '<div class="hd" style="margin-top:12px"><span class="s" style="margin-right:auto">Tick the bundles, or scan a card of each.</span><button class="b sm" data-a="all"' + di + '>Tick all ready</button><button class="b sm" data-a="none"' + di + '>Clear</button></div>' +
      '<div class="sc" style="max-height:520px;overflow:auto"><table><tr><th></th><th>Cut</th><th>Bundle</th><th>Size</th><th>Shade</th><th>Pcs</th><th>Now</th></tr>' + d.bundles.map(function (b) { var ok = free(b); return '<tr><td><input type="checkbox" style="width:auto;height:auto" data-b="' + b.id + '"' + (S.pick[b.id] ? ' checked' : '') + (ok && B.may ? '' : ' disabled') + '></td>' + td(b.cut_no) + td(b.no) + td(b.size + (b.stack ? ' (' + b.stack + ')' : '')) + td(b.shade) + '<td>' + f(b.qty) + '</td>' + td(where(b)) + '</tr>'; }).join('') + '</table></div></div>';
    h += '<div class="bx"><h3>Gate passes and receive back</h3>' + (d.sends.length ? d.sends.map(function (s) {
      var sec = s.lines.reduce(function (x, l) { return x + Number(l.return_qty || 0); }, 0), done = s.good + s.reject, can = B.may && sec > done && s.out > 0, r = S.rcv[s.id] || {};
      return '<div class="bx" style="margin-top:11px"><div class="hd"><b style="margin-right:auto">' + esc(s.gatepass_no) + ' · ' + esc(stepName(s.process)) + '</b><span class="' + (s.status_no === 0 ? 'bad' : 's') + '">' + esc(s.approval_status) + '</span></div>' +
        '<p class="s">' + esc(s.factory) + ' · ' + esc(s.parts.join(', ')) + ' · sent ' + day(s.send_date) + ' · ' + f(s.bundles) + (s.bundles === 1 ? ' bundle, ' : ' bundles, ') + f(s.pcs) + ' pcs</p>' +
        '<table><tr><th>Went</th><th>Security in</th><th>Store good</th><th>Rejected</th><th>Still out</th></tr><tr><td>' + f(s.pcs) + '</td><td>' + f(sec) + '</td><td class="ok">' + f(s.good) + '</td><td class="' + (s.reject ? 'bad' : '') + '">' + f(s.reject) + '</td><td>' + f(s.out) + '</td></tr></table>' +
        (s.out > 0 && sec <= done ? '<p class="s">' + (s.status_no === 3 ? 'Waiting for Security Return In at the gate.' : s.status_no < 3 && s.status_no > 0 ? 'Not out yet: Management approves, then Security lets it out.' : '') + '</p>' : '') +
        (can ? '<div class="g" style="--n:3">' + fld('Scan card that came back', '<input data-rscan="' + s.id + '" placeholder="B12-1-5">') + '</div>' + (Object.keys(r).length ? '<table><tr><th>Card</th><th>Pcs</th><th>Good</th><th>Reject</th><th></th></tr>' + Object.keys(r).map(function (k) { var x = r[k]; return '<tr>' + td(k) + '<td>' + x.qty + '</td><td><input data-g="' + s.id + '|' + k + '" inputmode="numeric" value="' + x.good + '"></td><td><input data-r="' + s.id + '|' + k + '" inputmode="numeric" value="' + x.reject + '"></td><td><button class="b sm" data-a="drop" data-k="' + s.id + '|' + k + '">✕</button></td></tr>'; }).join('') + '</table><div class="hd" style="margin-top:10px"><span style="margin-right:auto"></span><button class="b k" data-a="receive" data-s="' + s.id + '">Receive ' + Object.keys(r).length + (Object.keys(r).length === 1 ? ' bundle' : ' bundles') + '</button></div>' : '') : '') + '</div>';
    }).join('') : '<p class="s">Nothing sent yet.</p>') + '</div></div>';
    root.innerHTML = h;
  }

  function byCode(code) { var m = /^B(\d+)-(\d+)-(\d+)$/i.exec(code.trim()); if (!m) return null; var lid = +m[1], no = +m[3]; var bs = S.d.bundles.filter(function (b) { return b.lay_id === lid; }); if (!bs.length) return null; var n = bs.length; return bs[(no - 1) % n] || null; }
  function scanned(v) {
    var b = byCode(v);
    if (!b) msg = ['e', v + ' is not a card of this job.'];
    else if (!free(b)) msg = ['e', 'Card ' + v + ': ' + where(b) + ' — it cannot go to ' + stepName(S.f.process) + ' now.'];
    else { S.pick[b.id] = true; msg = ['g', 'Bundle ' + b.no + ' (' + b.size + ', ' + b.qty + ' pcs) ticked.']; }
    draw(); var i = document.getElementById('scan'); if (i) i.focus();
  }
  function rscanned(sid, v) {
    var b = byCode(v), s = S.d.sends.filter(function (x) { return x.id === sid; })[0], e = b && b.sub[s.process];
    if (!b || !e || e.send_id !== sid) msg = ['e', v + ' did not go out with ' + s.gatepass_no + '.'];
    else if (e.back) msg = ['e', v + ' is already received back.'];
    else { var k = b.code; S.rcv[sid] = S.rcv[sid] || {}; S.rcv[sid][k] = { qty: b.qty, good: b.qty, reject: 0 }; msg = null; }
    draw(); var i = root.querySelector('[data-rscan="' + sid + '"]'); if (i) i.focus();
  }
  function find(all) {
    var i = document.getElementById('job'); if (!i) return;
    call('outside-jobs?q=' + encodeURIComponent(all === true ? '' : i.value)).then(function (l) { var x = document.getElementById('dd'); if (!x || !l.map) return; x.innerHTML = l.map(function (o) { return '<div data-j="' + o.id + '"><b>' + esc(o.job) + '</b> &nbsp;' + esc(o.style) + '<br><span class="s">' + esc(o.buyer) + ' · ' + (o.outs.length ? esc(o.outs.join(' → ')) : 'no outside work in its process') + '</span></div>'; }).join('') || '<div>No job with bundle cards found.</div>'; x.hidden = false; });
  }
  function act(a, el) {
    if (busy) return;
    if (a === 'all') { S.d.bundles.forEach(function (b) { if (free(b)) S.pick[b.id] = true; }); return draw(); }
    if (a === 'none') { S.pick = {}; return draw(); }
    if (a === 'drop') { var k = el.dataset.k.split('|'); delete S.rcv[k[0]][k[1]]; return draw(); }
    var body, u;
    if (a === 'send') {
      var codes = S.d.bundles.filter(function (b) { return S.pick[b.id]; }).map(function (b) { return b.code; });
      body = { order_id: S.d.order.id, process: S.f.process, parts: S.f.parts, factory: S.f.factory, back_by: S.f.back_by, bearer: S.f.bearer, vehicle_type: S.f.vehicle_type, vehicle_no: S.f.vehicle_no, codes: codes }; u = 'outside-do/send';
    } else if (a === 'receive') {
      var sid = +el.dataset.s, r = S.rcv[sid] || {};
      body = { send_id: sid, rows: Object.keys(r).map(function (k) { return { code: k, good: r[k].good, reject: r[k].reject }; }) }; u = 'outside-do/receive';
    } else return;
    busy = true;
    call(u, body).then(function (j) {
      busy = false;
      if (!j.ok) { msg = ['e', j.message]; return draw(); }
      if (a === 'send') msg = ['g', 'Gate pass ' + j.done.gatepass_no + ' made: ' + j.done.bundles + ' bundles, ' + f(j.done.pcs) + ' pcs. Management approves it, then Security lets it out.'];
      else { msg = ['g', j.done.bundles + (j.done.bundles === 1 ? ' bundle' : ' bundles') + ' received: ' + f(j.done.good) + ' good, ' + f(j.done.reject) + ' rejected.']; delete S.rcv[body.send_id]; }
      S.pick = {}; load(S.d.order.id, true);
    });
  }
  root.addEventListener('input', function (e) {
    var d = e.target.dataset;
    if (e.target.id === 'job') { clearTimeout(tm); tm = setTimeout(find, 250); }
    else if (d.f) S.f[d.f] = e.target.value;
    else if (d.g || d.r) { var k = (d.g || d.r).split('|'), x = S.rcv[k[0]][k[1]], v = parseInt(e.target.value, 10) || 0; if (d.g) { x.good = v; x.reject = Math.max(0, x.qty - v); } else { x.reject = v; x.good = Math.max(0, x.qty - v); } var o = root.querySelector('[data-' + (d.g ? 'r' : 'g') + '="' + k.join('|') + '"]'); if (o) o.value = d.g ? x.reject : x.good; }
  });
  root.addEventListener('change', function (e) {
    var d = e.target.dataset;
    if (d.f === 'process') { S.f.process = e.target.value; fill(); draw(); }
    else if (d.part) { var p = d.part, i = S.f.parts.indexOf(p); if (e.target.checked && i < 0) S.f.parts.push(p); if (!e.target.checked && i >= 0) S.f.parts.splice(i, 1); }
    else if (d.b) { if (e.target.checked) S.pick[d.b] = true; else delete S.pick[d.b]; draw(); }
  });
  root.addEventListener('focusin', function (e) { if (e.target.id === 'job') { e.target.select(); find(true); } });
  root.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'scan') { e.preventDefault(); var v = e.target.value.trim(); e.target.value = ''; if (v) scanned(v); }
    else if (e.target.dataset.rscan) { e.preventDefault(); var w = e.target.value.trim(); e.target.value = ''; if (w) rscanned(+e.target.dataset.rscan, w); }
  });
  document.addEventListener('mousedown', function (e) { var x = document.getElementById('dd'); if (x && !e.target.closest('.pk')) x.hidden = true; });
  root.addEventListener('click', function (e) {
    var j = e.target.closest('[data-j]'); if (j) { document.getElementById('dd').hidden = true; S.f = {}; S.rcv = {}; return load(+j.dataset.j); }
    var a = e.target.closest('[data-a]'); if (a && !a.disabled) act(a.dataset.a, a);
  });
  if (B.job) load(B.job); else draw();
})();
