/* Fabric rolls (C1, 17-Dec-2026): rolls & stickers of a fabric MRR, roll QC by scan. Rules live in erp/fabroll.py. */
(function () {
  var boot = JSON.parse((document.getElementById('fr-boot') || {}).textContent || '{}');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var n = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? null : x; };
  var f2 = function (v) { return (v == null ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var PILL = { PENDING: ['n', 'QC pending'], PASS: ['g', 'Pass'], HOLD: ['y', 'Hold'], REJECT: ['r', 'Reject'] };
  var pill = function (s) { var p = PILL[s] || ['n', s]; return '<span class="pill ' + p[0] + '">' + esc(p[1]) + '</span>'; };
  function say(t, bad) { var m = $('#fr-msg'); if (m) m.innerHTML = t ? '<div class="msg ' + (bad ? 'e' : 'g') + '">' + t + '</div>' : ''; }
  function api(url, body) {
    return fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'The server did not answer (' + r.status + ').' }; }); });
  }
  function printUrl(ids, copies) { return '/store/rolls/print?ids=' + ids.join(',') + (copies === 1 ? '&copies=1' : ''); }

  /* ---------------------------------------------------------------- rolls of an MRR */
  function mrr() {
    var root = $('#fr-lines'), d = boot.d, edit = boot.can_edit;
    function rowHtml(r, i, uom) {
      var lock = r.qc_status && r.qc_status !== 'PENDING';
      var dis = (lock || !edit) ? ' disabled' : '';
      return '<tr class="' + (lock ? 'lk' : '') + '" data-id="' + (r.id || '') + '"><td>' + (i + 1) + '</td>' +
        '<td class="a">' + (r.roll_no ? '<span class="rid">' + esc(r.roll_no) + '</span>' : '<span class="s">new</span>') + '</td>' +
        '<td class="a"><input data-k="supplier_roll_no" value="' + esc(r.supplier_roll_no) + '"' + dis + '></td>' +
        '<td class="a"><input data-k="lot_no" value="' + esc(r.lot_no) + '"' + dis + '></td>' +
        '<td><input data-k="supplier_qty" value="' + esc(r.supplier_qty) + '"' + dis + ' inputmode="decimal"></td>' +
        '<td><input data-k="width" value="' + esc(r.width) + '"' + dis + ' inputmode="decimal"></td>' +
        '<td class="a">' + (r.roll_no ? pill(r.qc_status) + (r.shade ? ' <b>' + esc(r.shade) + '</b>' : '') : '') + '</td>' +
        '<td>' + (r.id ? '<input type="checkbox" class="pk" checked style="width:auto;height:auto;margin:0">' : '') + '</td>' +
        '<td>' + (lock || !edit ? '' : '<button class="b sm rm" type="button" title="Take this roll off">×</button>') + '</td></tr>';
    }
    function card(l, li) {
      var rows = l.rolls.length ? l.rolls : (edit ? [{}, {}, {}, {}, {}] : []);
      var h = '<div class="bx" data-line="' + l.id + '"><div class="hd"><h3>' + esc(l.item_name || l.item_code) + '</h3><span class="pill b">' + esc(l.color || 'no colour') + '</span>' +
        '<span class="s">received <b>' + esc(l.rcv_qty) + ' ' + esc(l.uom || '') + '</b> · on rolls <b class="on">' + esc(l.on_rolls) + '</b> · not rolled <b class="left">' + esc(l.not_rolled) + '</b></span></div>' +
        '<div class="sc"><table class="grid"><tr><th>#</th><th>Roll ID (sticker)</th><th>Supplier roll no</th><th>Lot / Batch</th><th>Qty (' + esc(l.uom || '') + ')</th><th>Width, in</th><th>QC</th><th>Print</th><th></th></tr>' +
        rows.map(function (r, i) { return rowHtml(r, i, l.uom); }).join('') + '</table></div>';
      if (edit) {
        h += '<div class="hd" style="margin-top:10px"><button class="b sm add" type="button">+ Rolls</button><input class="addn" value="5" style="width:60px;margin:0;height:31px" inputmode="numeric">' +
          '<button class="b sm pst" type="button">Paste packing list</button><span class="s">blank lot and width are taken from the roll above</span>' +
          '<button class="b sm prn" type="button" style="margin-left:auto">Print ticked</button><button class="b k sv" type="button">Save rolls</button></div>' +
          '<div class="pbox" style="display:none"><textarea placeholder="Copy from the supplier\'s Excel: roll no [tab] lot [tab] qty [tab] width — one roll per line"></textarea>' +
          '<div class="hd" style="margin-top:6px"><button class="b sm use" type="button">Add these rolls</button><span class="s">a header row is skipped</span></div></div>';
      } else {
        h += '<div class="hd" style="margin-top:10px"><button class="b sm prn" type="button" style="margin-left:auto">Print ticked</button></div>';
      }
      return h + '</div>';
    }
    function draw() {
      root.innerHTML = d.lines.length ? d.lines.map(card).join('') : '<div class="bx s">This MRR has no lines.</div>';
      d.lines.forEach(function (l) { wire(root.querySelector('[data-line="' + l.id + '"]'), l); });
    }
    function readRows(box) {
      var last = {}, out = [];
      box.querySelectorAll('table.grid tr[data-id]').forEach(function (tr) {
        var r = { id: tr.dataset.id ? +tr.dataset.id : null };
        tr.querySelectorAll('input[data-k]').forEach(function (i) { r[i.dataset.k] = i.value.trim(); });
        if (!r.id && !r.supplier_qty && !r.supplier_roll_no) return;
        if (!r.id && !r.lot_no && last.lot_no) r.lot_no = last.lot_no;           // automation: blank = same as the roll above
        if (!r.id && !r.width && last.width) r.width = last.width;
        last = r; out.push(r);
      });
      return out;
    }
    function totals(box, l) {
      var t = 0;
      box.querySelectorAll('input[data-k="supplier_qty"]').forEach(function (i) { t += n(i.value) || 0; });
      var left = (n(l.rcv_qty) || 0) - t;
      box.querySelector('.on').textContent = f2(t);
      var e = box.querySelector('.left');
      e.textContent = f2(left);
      e.className = 'left ' + (left < -0.00001 ? 'bad' : left > 0.00001 ? '' : 'ok');
    }
    function addRows(box, rows, l) {
      var tb = box.querySelector('table.grid tbody') || box.querySelector('table.grid');
      var i = box.querySelectorAll('table.grid tr[data-id]').length;
      rows.forEach(function (r) { tb.insertAdjacentHTML('beforeend', rowHtml(r, i++, l.uom)); });
      totals(box, l);
    }
    function wire(box, l) {
      box.addEventListener('input', function () { totals(box, l); });
      box.addEventListener('click', function (e) {
        var t = e.target;
        if (t.classList.contains('rm')) { t.closest('tr').remove(); totals(box, l); }
        else if (t.classList.contains('add')) { var k = Math.max(1, Math.min(200, parseInt(box.querySelector('.addn').value, 10) || 1)); addRows(box, Array.apply(null, Array(k)).map(function () { return {}; }), l); }
        else if (t.classList.contains('pst')) { var p = box.querySelector('.pbox'); p.style.display = p.style.display === 'none' ? '' : 'none'; if (p.style.display === '') p.querySelector('textarea').focus(); }
        else if (t.classList.contains('use')) {
          api('/store/rolls/api/paste', { text: box.querySelector('textarea').value }).then(function (j) {
            if (!j.ok) return say(esc(j.msg), true);
            box.querySelectorAll('table.grid tr[data-id=""]').forEach(function (tr) { if (!tr.querySelector('input[data-k="supplier_qty"]').value.trim()) tr.remove(); });
            addRows(box, j.rows, l); box.querySelector('textarea').value = ''; box.querySelector('.pbox').style.display = 'none';
            say(j.rows.length + ' roll(s) taken from the packing list. Check them, then Save rolls.');
          });
        }
        else if (t.classList.contains('sv')) {
          t.disabled = true;
          api('/store/rolls/api/save', { line_id: l.id, rows: readRows(box) }).then(function (j) {
            t.disabled = false;
            if (!j.ok) return say(esc(j.msg), true);
            say(esc(j.msg) + (j.new.length ? ' <a class="b k sm" target="_blank" href="' + printUrl(j.new) + '">Print ' + j.new.length + ' new sticker(s)</a>' : ''));
            reload();
          });
        }
        else if (t.classList.contains('prn')) {
          var ids = []; box.querySelectorAll('tr[data-id] .pk:checked').forEach(function (c) { ids.push(c.closest('tr').dataset.id); });
          if (!ids.length) return say('Tick the rolls to print (saved rolls only).', true);
          window.open(printUrl(ids), '_blank');
        }
      });
    }
    function reload() {
      setTimeout(function () { var keep = $('#fr-msg').innerHTML; sessionStorage.setItem('fr-msg', keep); location.reload(); }, 50);
    }
    var kept = null;
    try { kept = sessionStorage.getItem('fr-msg'); sessionStorage.removeItem('fr-msg'); } catch (e) { kept = null; }
    if (kept) $('#fr-msg').innerHTML = kept;
    var all = $('#fr-print-all');
    if (all) all.addEventListener('click', function () {
      var ids = []; d.lines.forEach(function (l) { l.rolls.forEach(function (r) { ids.push(r.id); }); });
      if (!ids.length) return say('No saved roll yet.', true);
      window.open(printUrl(ids), '_blank');
    });
    draw();
  }

  /* ---------------------------------------------------------------- scan + QC */
  function inv() {
    var box = $('#fr-roll'), code = $('#fr-code');
    function hist(r) {
      $('#fr-hist').innerHTML = '<div class="bx"><div class="hd"><h3>' + esc(r.roll_no) + ' history</h3></div><div class="tl">' +
        r.log.map(function (g) { return '<div><b>' + esc(g.ent_date.slice(5, 16)) + ' · ' + esc(g.action) + '</b>' + esc(g.detail || '') + ' <span class="s">' + esc(g.ent_user || '') + '</span></div>'; }).join('') + '</div></div>';
    }
    function show(r) {
      var h = r.hint || {}, qc = boot.can_qc && !r.removed && r.status === 'IN_STORE';
      var y = /^y/i.test(r.uom || '');
      var head = '<div class="bx"><div class="hd"><h3>' + (qc ? 'Roll QC · ' : 'Roll · ') + '<span class="rid">' + esc(r.roll_no) + '</span></h3>' + pill(r.qc_status) +
        (r.removed ? ' <span class="pill r">removed</span>' : '') +
        '<span class="pill b">' + esc((r.supplier_roll_no || '—') + ' · ' + (r.lot_no || '—')) + '</span><a class="b sm" target="_blank" href="' + printUrl([r.id], 2) + '">Reprint sticker</a></div>' +
        '<div class="s" style="margin-top:4px">Job <b>' + esc(r.our_ref || '—') + '</b> · ' + esc(r.color || '—') + ' · MRR ' + esc(r.receive_no) + ' · supplier ' + esc(r.supplier_qty) + ' ' + esc(r.uom || '') +
        (r.width ? ' · width ' + esc(r.width) + '"' : '') + ' · balance <b>' + esc(r.balance) + '</b></div>';
      if (qc) {
        var fld = function (k, label, v, attr) { return '<div><label>' + label + '</label><input data-k="' + k + '" value="' + esc(v == null ? '' : v) + '"' + (attr || '') + '></div>'; };
        head += '<div class="g" style="--n:8">' + fld('measured_qty', 'Measured ' + esc(r.uom || ''), h.measured_qty, ' inputmode="decimal"') + fld('cut_width', 'Cuttable width, in', h.cut_width, ' inputmode="decimal"') +
          fld('shade', 'Shade', h.shade, ' maxlength="4" style="text-transform:uppercase"') + fld('shrink_l', 'Shrink length %', h.shrink_l) + fld('shrink_w', 'Shrink width %', h.shrink_w) +
          fld('points', 'Points (4-point)', h.points, ' inputmode="numeric"') + fld('gsm', 'GSM', h.gsm, ' inputmode="numeric"') +
          '<div><label>Result</label><select data-k="qc_status"><option value="">Auto</option><option>PASS</option><option>HOLD</option><option>REJECT</option></select></div></div>' +
          '<div class="g" style="--n:4"><div><label>Rack</label><input data-k="rack" value="' + esc(h.rack || r.rack || '') + '"></div><div style="grid-column:span 2"><label>Remarks (needed for Hold / Reject)</label><input data-k="qc_remarks" value="' + esc(r.qc_remarks || '') + '"></div>' +
          '<div><label>&nbsp;</label><button class="b k" id="fr-save" type="button" style="width:100%">Save QC</button></div></div>' +
          '<div class="note" id="fr-auto">' + (y ? 'Auto: above 40 points per 100 sq yd the roll goes on Hold, else Pass.' : 'Unit is ' + esc(r.uom || '—') + ': choose the result yourself.') + ' Width and shrinkage are taken from the last checked roll of this lot.</div>';
      }
      box.innerHTML = '<div class="one">' + head + '</div></div>';
      hist(r);
      if (!qc) return;
      var card = box.querySelector('.one');
      var first = card.querySelector('[data-k="measured_qty"]'); first.focus(); first.select();
      var auto = function () {
        var g = function (k) { return n(card.querySelector('[data-k="' + k + '"]').value); };
        var p = g('points'), q = g('measured_qty'), w = g('cut_width');
        if (!y || p == null || !q || !w) return;
        var v = Math.round(p * 3600 / (q * w) * 10) / 10;
        $('#fr-auto').innerHTML = '<b>' + v + '</b> points per 100 sq yd → auto result <b>' + (v > 40 ? 'HOLD' : 'PASS') + '</b>.';
      };
      card.addEventListener('input', auto); auto();
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
      var busy = false;
      var save = function () {
        if (busy) return; busy = true;
        var b = { code: r.roll_no };
        card.querySelectorAll('[data-k]').forEach(function (i) { b[i.dataset.k] = i.value.trim(); });
        api('/store/rolls/api/qc', b).then(function (j) {
          busy = false;
          if (!j.ok) return say(esc(j.msg), true);
          say(esc(j.msg) + ' <a class="b k sm" target="_blank" href="' + printUrl([j.roll.id], 2) + '">Print new sticker</a> Scan the next roll.');
          show(j.roll);
          code.value = ''; code.focus();
        });
      };
      card.querySelector('#fr-save').addEventListener('click', save);
    }
    function open(c) {
      if (!c) return;
      api('/store/rolls/api/find?code=' + encodeURIComponent(c)).then(function (j) {
        if (!j.ok) { say(esc(j.msg), true); box.innerHTML = ''; code.select(); return; }
        say(''); show(j.roll);
      });
    }
    $('#fr-scan').addEventListener('submit', function (e) { e.preventDefault(); open(code.value.trim()); });
    document.querySelectorAll('a.rid[data-code]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); code.value = a.dataset.code; open(a.dataset.code); window.scrollTo(0, 0); }); });
    if (boot.scan) open(boot.scan);
  }

  if (boot.mode === 'mrr') mrr();
  if (boot.mode === 'inv') inv();
})();
