/* Final Inspection of one packing list, to the sampling standard. The server (erp/qinspect.py) works the plan and the result out again at Save. */
(function () {
  var B = window.FIN, root = document.getElementById('ck'), U = '/quality', H = B.head, msg = null, busy = false, plan = null;
  var S = { date: B.today, inspector: B.user, by: B.by[0], buyer_qc: '', level: B.pref.level, aql: { c: B.pref.c, ma: B.pref.ma, mi: B.pref.mi }, opened: '', remarks: '', lines: [] };
  var CL = [['c', 'Critical'], ['ma', 'Major'], ['mi', 'Minor']], KEY = { Critical: 'c', Major: 'ma', Minor: 'mi' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f = function (v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); };
  var num = function (v) { v = parseInt(String(v == null ? '' : v).replace(/,/g, ''), 10); return isNaN(v) || v < 0 ? 0 : v; };
  var fld = function (l, h, req) { return '<label>' + l + (req ? ' <span class="bad">*</span>' : '') + h + '</label>'; };
  var ro = function (l, v) { return fld(l, '<div class="ro" title="' + esc(v) + '">' + (v == null || v === '' ? '—' : esc(v)) + '</div>'); };
  var opt = function (list, v, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
  var dis = B.may ? '' : ' disabled';
  var blank = function () { return { code: '', cls: '', descr: '', qty: '', carton: '', photos: [] }; };
  var byCode = {}; B.defects.forEach(function (d) { byCode[d.code] = d; });
  var found = function () { var o = { c: 0, ma: 0, mi: 0 }; S.lines.forEach(function (l) { if (l.code && KEY[l.cls]) o[KEY[l.cls]] += num(l.qty); }); return o; };
  S.lines.push(blank());

  function call(u, b) {
    return fetch(u, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, message: 'The server did not answer (' + r.status + ').' }; }); });
  }
  function loadPlan() {
    return call(U + '/plan?lot=' + H.qty + '&level=' + encodeURIComponent(S.level) + '&c=' + S.aql.c + '&ma=' + S.aql.ma + '&mi=' + S.aql.mi).then(function (j) {
      if (j.ok) plan = j.plan; else { plan = null; msg = ['e', j.message]; }
      if (plan && !S.openedTouched) S.opened = Math.min(H.cartons, Math.max(1, Math.ceil(Math.sqrt(H.cartons))));
      draw();
    });
  }

  function top() {
    return '<div class="bx"><div class="hd"><h3>Final Inspection ' + B.round + ' of ' + esc(H.no) + '</h3><div><a class="b" href="/production/packing-list?id=' + H.id + '">Back to the list</a> ' +
      (B.may ? '<button class="b k" id="save" type="button">Save result</button>' : '<span class="s">The result is entered by Quality / management.</span>') + '</div></div><div class="g" style="--n:6">' +
      ro('Packing List No', H.no) + ro('Buyer / Job / PO', [B.buyer, H.job, H.po].filter(Boolean).join(' · ')) + ro('Style / Colour', [B.style, B.colour].filter(Boolean).join(' · ')) + ro('Lot quantity', f(H.qty) + ' pcs · ' + f(H.cartons) + ' cartons') +
      fld('Inspection date', '<input type="date" id="date" max="' + B.today + '" value="' + esc(S.date) + '"' + dis + '>', 1) + fld('Inspector', '<input id="inspector" maxlength="80" value="' + esc(S.inspector) + '"' + dis + '>', 1) +
      fld('Inspection level', '<select id="level"' + dis + '>' + opt(B.levels, S.level) + '</select>', 1) + ro('Code letter', plan ? plan.letter : '') + ro('Sample size', plan ? f(plan.sample) + ' pcs' : '') +
      fld('Cartons opened', '<input id="opened" inputmode="numeric" value="' + esc(S.opened) + '"' + dis + '>') + fld('Inspection by', '<select id="by"' + dis + '>' + opt(B.by.map(function (x) { return [x, x]; }), S.by) + '</select>') +
      fld("Buyer's QC (name)", '<input id="buyer_qc" maxlength="80" value="' + esc(S.buyer_qc) + '"' + dis + '>') + '</div>' +
      '<p class="s" style="margin:9px 0 0">The lot quantity and the level give the code letter and the sample size from the standard table. Cartons opened starts at the square root of the cartons and can be changed.</p></div>';
  }
  function classes() {
    var fd = found(), all = 'pass', rows = CL.map(function (c) {
      var p = plan ? plan.cls[c[0]] : null, n = fd[c[0]], res = p ? (n >= p.re ? 'fail' : 'pass') : '';
      if (res === 'fail') all = 'fail';
      return '<tr><td class="a"><b>' + c[1] + '</b></td><td><select data-aql="' + c[0] + '"' + dis + '>' + opt(B.aqls[c[0]].map(function (a) { return [a, a]; }), S.aql[c[0]]) + '</select></td><td class="au">' + (p ? f(p.n) + (p.all ? ' (all)' : '') : '—') +
        '</td><td class="au c">' + (p ? p.ac : '—') + '</td><td class="au c">' + (p ? p.re : '—') + '</td><td class="au"><b>' + n + '</b></td><td class="au c ' + res + '">' + res.toUpperCase() + '</td></tr>';
    }).join('');
    var why = !plan ? '' : all === 'pass' ? 'No class has reached its Re.' : CL.filter(function (c) { return fd[c[0]] >= plan.cls[c[0]].re; }).map(function (c) { return c[1] + ' ' + fd[c[0]] + ' ≥ Re ' + plan.cls[c[0]].re; }).join('; ') + '.';
    var src = { order: 'kept for this order', buyer: 'kept for this buyer', 'default': 'the default (0 / 2.5 / 4.0, General II)' }[B.pref.from];
    return '<div class="bx"><div class="hd"><h3>AQL and result, class by class</h3><div>' + (B.may ? '<button class="b sm" data-pref="order" type="button">Keep for this order</button> <button class="b sm" data-pref="buyer" type="button">Keep for this buyer</button>' : '') + '</div></div>' +
      '<div class="sc"><table><tr><th style="text-align:left">Class</th><th style="text-align:left">AQL</th><th>Sample</th><th>Ac</th><th>Re</th><th>Found</th><th>Result</th></tr>' + rows + '</table></div>' +
      '<p style="margin:12px 0 0">Overall result: ' + (plan ? '<span class="res ' + all + '">' + all.toUpperCase() + '</span> <span class="s" style="margin-left:8px">' + why + ' It is worked out, not typed.</span>' : '—') + '</p>' +
      '<p class="s" style="margin:9px 0 0">The level and AQL shown first are ' + src + '. Found is the sum of the defect lines below, each class on its own. One Critical defect fails the lot.</p></div>';
  }
  function lines() {
    var fd = found();
    return '<div class="bx"><div class="hd"><h3>Defects found</h3><div>' + (B.may ? '<button class="b sm" id="add" type="button">+ Add defect</button>' : '') + '</div></div><div class="sc"><table><tr><th style="text-align:left">Defect (code)</th><th style="text-align:left">Class</th><th style="text-align:left">Description</th><th>Quantity</th><th style="text-align:left">Carton / reference</th><th style="text-align:left">Photos</th><th></th></tr>' +
      S.lines.map(function (l, i) {
        var grp = '', o = '<option value="">Choose the defect</option>';
        B.defects.forEach(function (d) { if (d.grp !== grp) { o += (grp ? '</optgroup>' : '') + '<optgroup label="' + esc(d.grp) + '">'; grp = d.grp; } o += '<option value="' + d.code + '"' + (d.code === l.code ? ' selected' : '') + '>' + d.code + ' · ' + esc(d.name) + '</option>'; });
        return '<tr class="rw"><td style="min-width:260px"><select data-l="' + i + '" data-k="code"' + dis + '>' + o + '</optgroup></select></td><td style="width:110px"><select data-l="' + i + '" data-k="cls"' + dis + '>' + opt([['Critical', 'Critical'], ['Major', 'Major'], ['Minor', 'Minor']], l.cls, '—') + '</select></td>' +
          '<td><input data-l="' + i + '" data-k="descr" maxlength="200" value="' + esc(l.descr) + '"' + dis + '></td><td><input class="m" data-l="' + i + '" data-k="qty" inputmode="numeric" value="' + esc(l.qty) + '"' + dis + '></td>' +
          '<td style="width:150px"><input data-l="' + i + '" data-k="carton" maxlength="80" placeholder="CTN 14" value="' + esc(l.carton) + '"' + dis + '></td><td class="ph">' +
          l.photos.map(function (t, k) { return '<span class="th"><a href="' + U + '/photo/' + t + '" target="_blank"><img src="' + U + '/photo/' + t + '" alt=""></a>' + (B.may ? '<button type="button" data-pdel="' + i + ':' + k + '" title="Remove">×</button>' : '') + '</span>'; }).join('') +
          (B.may && l.photos.length < B.max_photos ? '<label class="b sm" style="display:inline-block;cursor:pointer;margin:0">+ Photo<input type="file" accept="image/jpeg,image/png" multiple data-up="' + i + '" style="display:none"></label>' : '') +
          '</td><td>' + (B.may ? '<button class="x" data-del="' + i + '" type="button" title="Remove the line">×</button>' : '') + '</td></tr>';
      }).join('') + '<tr class="tt"><td colspan="3">Total: Critical ' + fd.c + ' · Major ' + fd.ma + ' · Minor ' + fd.mi + '</td><td>' + (fd.c + fd.ma + fd.mi) + '</td><td colspan="3"></td></tr></table></div>' +
      '<div class="g" style="--n:1;margin-top:10px">' + fld('Remarks', '<input id="remarks" maxlength="500" value="' + esc(S.remarks) + '"' + dis + '>') + '</div>' +
      '<p class="s" style="margin:9px 0 0">The code brings the name and its usual class; the class can be changed on the line. Up to ' + B.max_photos + ' photos a line (JPG / PNG): a file on the PC, the camera on a phone. No defect line at all = nothing found.</p></div>';
  }
  function past() {
    if (!B.past.length) return '';
    return '<div class="bx"><div class="hd"><h3>Earlier inspections of this list</h3></div><div class="sc"><table><tr><th style="text-align:left">Report No</th><th>Round</th><th style="text-align:left">Date</th><th style="text-align:left">Inspector</th><th>Sample</th><th>Defects</th><th style="text-align:left">Result</th><th></th></tr>' +
      B.past.map(function (p) { return '<tr><td class="a"><b>' + esc(p.no) + '</b></td><td>' + p.round + '</td><td class="a">' + esc(p.date) + '</td><td class="a">' + esc(p.inspector) + '</td><td>' + f(p.sample) + '</td><td>' + f(p.found) + '</td><td class="a ' + p.result + '">' + p.result.toUpperCase() + '</td><td><a class="b sm" target="_blank" href="/quality/inspection/' + p.id + '">Report</a></td></tr>'; }).join('') + '</table></div></div>';
  }
  function draw() { root.innerHTML = (msg ? '<div class="msg ' + msg[0] + '">' + esc(msg[1]) + '</div>' : '') + top() + '<div class="two q"><div>' + classes() + '</div><div>' + past() + '</div></div>' + lines(); }

  /* a phone photo is several MB: make it at most 1600 px wide before it goes up */
  function shrink(file) {
    return new Promise(function (ok) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { ok(b || file); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(file); };
      img.src = url;
    });
  }
  function upload(i, files) {
    var l = S.lines[i], list = Array.prototype.slice.call(files, 0, B.max_photos - l.photos.length), p = Promise.resolve();
    if (files.length > list.length) msg = ['e', 'A defect line takes at most ' + B.max_photos + ' photos.'];
    busy = true;
    list.forEach(function (file) {
      p = p.then(function () { return shrink(file); }).then(function (blob) {
        var fd = new FormData(); fd.append('id', H.id); fd.append('file', blob, file.name || 'photo.jpg');
        return fetch(U + '/photo', { method: 'POST', credentials: 'same-origin', body: fd }).then(function (r) { return r.json().catch(function () { return { ok: false, message: 'The picture did not go up (' + r.status + ').' }; }); });
      }).then(function (j) { if (j.ok) l.photos.push(j.done.token); else msg = ['e', j.message]; });
    });
    p.then(function () { busy = false; draw(); });
  }

  root.addEventListener('click', function (e) {
    var t = e.target, x;
    if (busy) return;
    if (t.id === 'add') { S.lines.push(blank()); return draw(); }
    if ((x = t.getAttribute('data-del')) != null) { S.lines.splice(+x, 1); if (!S.lines.length) S.lines.push(blank()); return draw(); }
    if ((x = t.getAttribute('data-pdel')) != null) { x = x.split(':'); S.lines[+x[0]].photos.splice(+x[1], 1); return draw(); }
    if ((x = t.getAttribute('data-pref'))) {
      busy = true;
      return call(U + '/do/pref', { id: H.id, scope: x, level: S.level, aql: S.aql }).then(function (j) { busy = false; msg = j.ok ? ['g', 'The level and AQL are kept for this ' + x + '. They come first at the next inspection.'] : ['e', j.message]; if (j.ok) B.pref.from = x; draw(); });
    }
    if (t.id === 'save') {
      var fd = found(), res = plan && CL.some(function (c) { return fd[c[0]] >= plan.cls[c[0]].re; }) ? 'FAIL' : 'PASS';
      if (!plan) return;
      if (!confirm('Save the result of Final Inspection ' + B.round + ' of ' + H.no + ' as ' + res + '?\nAfter saving it cannot be changed.')) return;
      busy = true;
      return call(U + '/do/save', { id: H.id, date: S.date, inspector: S.inspector, by: S.by, buyer_qc: S.buyer_qc, level: S.level, aql: S.aql, cartons_opened: S.opened, remarks: S.remarks, defects: S.lines }).then(function (j) {
        busy = false;
        if (!j.ok) { msg = ['e', j.message]; return draw(); }
        location.href = U + '/inspection/' + j.done.insp_id;
      });
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, x, i = t.getAttribute('data-l');
    if ((x = t.getAttribute('data-up')) != null) { if (t.files && t.files.length) upload(+x, t.files); return; }
    if (i != null) {
      var k = t.getAttribute('data-k'), l = S.lines[+i]; l[k] = t.value;
      if (k === 'code' && byCode[t.value]) l.cls = byCode[t.value].cls;
      msg = null; return draw();
    }
    if ((x = t.getAttribute('data-aql'))) { S.aql[x] = t.value; msg = null; return loadPlan(); }
    if (t.id === 'level') { S.level = t.value; msg = null; return loadPlan(); }
    if (t.id === 'opened') { S.opened = t.value; S.openedTouched = true; return; }
    if (t.id === 'by') { S.by = t.value; return; }
    if (t.id in S) S[t.id] = t.value;
  });
  loadPlan();
})();
