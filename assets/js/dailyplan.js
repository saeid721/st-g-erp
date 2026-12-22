/* Daily Manpower + Daily Target sheets (one engine, two modes).
   manpower: morning direct manpower 8-5 (OP + HP) + manpower of each OT hour -> locked into Sewing
   target  : today's target qty -> target eff / target/hr / target CM from Order Sheet SMV + CM and the manpower
   Every figure is worked out by the server (erp/dailyplan.py), so the sheet, the report and Excel agree. */
(function () {
  'use strict';
  var C = window.DP_CFG, MODE = C.mode, CAN = !!C.can_edit, NOCM = !!C.nocm;
  var cmx = function (h) { return NOCM ? '' : h; };     // CM / earning / P-L cells - left out of the "without CM" copy
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var n = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var f0 = function (v) { return v == null || v === '' ? '—' : Math.round(+v).toLocaleString('en-US'); };
  var f1 = function (v) { return v == null || v === '' ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
  var f2 = function (v) { return v == null || v === '' ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dmy = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? m[3] + '-' + MON[+m[2] - 1] + '-' + m[1] : (s || '—'); };
  var dm = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? m[3] + '-' + MON[+m[2] - 1] : '—'; };
  var toast = function (m, k, t, ms) { if (window.ShToast) ShToast(m, k || 'ok', t || '', ms || 4200); };
  var OTK = ['05_06', '06_07', '07_08', '08_09', '09_10', '10_11', '11_12'];
  var OTL = { '05_06': '05-06', '06_07': '06-07', '07_08': '07-08', '08_09': '08-09', '09_10': '09-10', '10_11': '10-11', '11_12': '11-12' };
  var effCls = function (e) { return e == null ? '' : e >= 60 ? 'e-g' : e >= 45 ? 'e-y' : 'e-r'; };
  var api = function (path) { return '/production/' + MODE + '/api' + path; };
  var qs = function (extra) {
    var p = new URLSearchParams(); p.set('date', C.date);
    if (C.factory_id != null) p.set('factory', C.factory_id || ''); if (C.floor_id) p.set('floor', C.floor_id);
    Object.keys(extra || {}).forEach(function (k) { p.set(k, extra[k]); }); return '?' + p.toString();
  };

  var S = { rows: [], deleted: [], lines: [], orders: [], total: null, dirty: false, locked: false, seq: 0 }, KEY = 0;
  var orderOf = function (id) { return S.orders.filter(function (o) { return o.id === +id; })[0]; };
  var lineOf = function (id) { return S.lines.filter(function (l) { return l.id === +id; })[0]; };
  function setDirty(v) {
    S.dirty = v; var b = $('#dp-save'); if (!b) return;
    b.classList.toggle('pulse', v); b.textContent = v ? '● Save changes' : '✓ Saved';
  }
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------------- load ---------------- */
  function load() {
    fetch(api('') + qs(), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      S.lines = d.lines; S.orders = d.orders; S.locked = !CAN || !!d.locked; S.lockMsg = d.lock_msg; S.prev = d.prev_date;
      S.sewNo = d.sewing_without || [];
      S.rows = (d.rows || []).map(function (r) { return fromServer(r); });
      S.deleted = []; S.total = d.total || null; setDirty(false); draw();
      if (MODE === 'target') recalc(true);
    });
  }
  function fromServer(r) {
    var x = { key: ++KEY, id: r.id || null, line_id: r.line_id, order_id: r.order_id, remarks: r.remarks || '', copy: !!r.copy };
    if (MODE === 'manpower') { x.operator = r.operator; x.helper = r.helper; OTK.forEach(function (k) { x['ot_' + k] = r['ot_' + k] || ''; }); x.eid = r.eid; }
    else { x.target = r.target || r.target_qty || ''; x.thr = r.thr_manual ? r.target_hr : ''; x.calc = r.line ? r : null; }
    return x;
  }

  /* ---------------- target: live numbers from the server ---------------- */
  var tm = null;
  function recalc(now) {
    if (MODE !== 'target') return;
    clearTimeout(tm);
    tm = setTimeout(function () {
      var my = ++S.seq;
      fetch(api('/calc'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: C.date, rows: S.rows.map(function (r) { return { line_id: r.line_id, order_id: r.order_id, target: n(r.target), thr: n(r.thr) || '', key: r.key }; }) }) })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (my !== S.seq || !d.ok) return;
          var by = {}; d.rows.forEach(function (c) { by[c.key] = c; });
          S.rows.forEach(function (r) { r.calc = by[r.key] || r.calc; });
          S.total = d.total; paintTarget();
        });
    }, now ? 0 : 220);
  }

  /* ---------------- draw ---------------- */
  function head() {
    if (MODE === 'manpower') {
      return '<thead><tr class="top"><th colspan="5"></th><th colspan="3" class="in">Morning · direct 8 AM – 5 PM</th><th colspan="8" class="ot">OT manpower by hour</th><th colspan="4"></th></tr>' +
        '<tr><th>#</th><th class="l">Line</th><th class="l">Buyer</th><th class="l">Style</th><th class="l">Item</th>' +
        '<th class="in">OP</th><th class="in">HP</th><th class="in">Total MP</th>' + OTK.map(function (k) { return '<th class="ot">' + OTL[k] + '</th>'; }).join('') + '<th class="ot">OT man-hr</th>' +
        '<th>Avail. min</th><th>Sewing</th><th class="l">Remarks</th><th></th></tr></thead>';
    }
    return '<thead><tr class="top"><th colspan="4"></th><th colspan="' + (NOCM ? 4 : 5) + '">Order Sheet &amp; Manpower</th><th colspan="4" class="pv">Previous day' + (S.pdate ? ' · ' + esc(dm(S.pdate)) : '') + '</th><th colspan="' + (NOCM ? 3 : 5) + '" class="tg">Today\'s target</th><th colspan="2" class="np"></th></tr>' +
      '<tr><th>#</th><th class="l">Line</th><th class="l">Buyer</th><th class="l">Style</th>' +
      '<th>SMV</th>' + cmx('<th>CM $</th>') + '<th>OP</th><th>HP</th><th>Total Man</th>' +
      '<th class="pv">Target</th><th class="pv">Output</th><th class="pv">Achv.</th><th class="pv">Eff.</th>' +
      '<th class="tg">Target pcs</th><th class="tg">Target / HR</th><th class="tg">Target eff.</th>' + cmx('<th class="tg">Target CM $</th><th class="tg">P / L $</th>') +
      '<th class="l np">Remarks</th><th class="np"></th></tr></thead>';
  }
  function rowHtml(r, i) {
    var o = orderOf(r.order_id) || {}, l = lineOf(r.line_id) || {}, dis = S.locked ? ' disabled' : '';
    var cls = r.copy ? 'copy' : !r.id ? 'new' : '';
    var tg = MODE === 'target';
    var lead = '<td class="muted">' + (i + 1) + '</td><td class="l"><b>' + esc(l.code || (r.calc && r.calc.line) || '?') + '</b></td><td class="l">' + esc(o.buyer || (r.calc && r.calc.buyer) || '') + '</td>' +
      '<td class="l st" title="' + esc((o.label || '') + (o.item ? ' · ' + o.item : '')) + '"><b>' + esc(o.label || (r.calc && r.calc.style) || '') + '</b>' + (tg && o.item ? '<small>' + esc(o.item) + '</small>' : '') + '</td>' +
      (tg ? '' : '<td class="l muted">' + esc(o.item || '') + '</td>');
    var tail = '<td class="l np"><input class="w" data-i="' + i + '" data-k="remarks" value="' + esc(r.remarks) + '" placeholder="—"' + dis + '></td>' +
      '<td class="np">' + (S.locked ? '' : '<button type="button" class="ed" data-edit="' + i + '" title="Edit in the pop-up">✎</button><button type="button" class="x" data-del="' + i + '" title="Remove">✕</button>') + '</td>';
    if (MODE === 'manpower') {
      var mor = n(r.operator) + n(r.helper), ot = OTK.reduce(function (a, k) { return a + n(r['ot_' + k]); }, 0);
      return '<tr class="' + cls + '" data-row="' + i + '">' + lead +
        '<td><input data-i="' + i + '" data-k="operator" value="' + esc(r.operator == null ? '' : r.operator) + '" inputmode="numeric"' + dis + '></td>' +
        '<td><input data-i="' + i + '" data-k="helper" value="' + esc(r.helper == null ? '' : r.helper) + '" inputmode="numeric"' + dis + '></td>' +
        '<td class="mp k" data-mor>' + f0(mor) + '</td>' +
        OTK.map(function (k) { return '<td><input class="ot" data-i="' + i + '" data-k="ot_' + k + '" value="' + esc(r['ot_' + k] || '') + '" inputmode="numeric"' + dis + '></td>'; }).join('') +
        '<td class="calc" data-ot>' + f0(ot) + '</td><td class="calc" data-av>' + f0(mor * C.hours * 60 + ot * 60) + '</td>' +
        '<td>' + (r.eid ? '<span class="chip ok" title="This line + style has a Sewing entry for the day - it uses this manpower">✓ linked</span>' : '<span class="chip mut">—</span>') + '</td>' + tail + '</tr>';
    }
    return '<tr class="' + cls + '" data-row="' + i + '">' + lead +
      '<td class="calc" data-c="smv"></td>' + cmx('<td class="calc" data-c="cm"></td>') + '<td class="calc" data-c="op"></td><td class="calc" data-c="hp"></td><td class="mp k" data-c="mp"></td>' +
      '<td class="calc" data-c="pt"></td><td class="calc" data-c="po"></td><td data-c="pa"></td><td data-c="pe"></td>' +
      '<td><input class="big" data-i="' + i + '" data-k="target" value="' + esc(r.target || '') + '" inputmode="numeric" placeholder="0"' + dis + '></td>' +
      '<td><input class="thr' + (n(r.thr) ? ' man' : '') + '" data-i="' + i + '" data-k="thr" value="' + esc(n(r.thr) ? r.thr : (r.calc && r.calc.target ? r.calc.target_hr_auto : '')) + '" inputmode="numeric" placeholder="auto" title="Type target / hr: day target = target / hr × working hour (OT manpower included). Blank = target ÷ working hours"' + dis + '></td>' +
      '<td class="eff" data-c="teff"></td>' + cmx('<td class="k" data-c="tcm"></td><td data-c="pl"></td>') + tail + '</tr>';
  }
  function draw() {
    var t = $('#dp-grid');
    if (!S.rows.length) {
      t.innerHTML = '<tbody><tr><td><div class="empty"><b>No line on ' + esc(dmy(C.date)) + ' yet.</b>' +
        (CAN && !S.locked ? 'Press <b>Copy Previous Day</b> to bring the lines and styles of ' + (S.prev ? esc(dmy(S.prev)) : 'the last day') + ', or <b>＋ Add Entry</b>.' : '') + '</div></td></tr></tbody>';
    } else {
      t.innerHTML = head() + '<tbody>' + S.rows.map(rowHtml).join('') + '</tbody><tfoot id="dp-foot"></tfoot>';
    }
    if (MODE === 'manpower') paintMP(); else paintTarget();
    alerts();
  }
  function paintMP() {
    var tot = { op: 0, hp: 0, mor: 0, ot: 0, av: 0, slots: {} };
    S.rows.forEach(function (r, i) {
      var mor = n(r.operator) + n(r.helper), ot = OTK.reduce(function (a, k) { return a + n(r['ot_' + k]); }, 0), av = mor * C.hours * 60 + ot * 60;
      tot.op += n(r.operator); tot.hp += n(r.helper); tot.mor += mor; tot.ot += ot; tot.av += av;
      OTK.forEach(function (k) { tot.slots[k] = (tot.slots[k] || 0) + n(r['ot_' + k]); });
      var tr = $('tr[data-row="' + i + '"]'); if (!tr) return;
      tr.querySelector('[data-mor]').textContent = f0(mor); tr.querySelector('[data-ot]').textContent = f0(ot); tr.querySelector('[data-av]').textContent = f0(av);
    });
    var ft = $('#dp-foot');
    if (ft) ft.innerHTML = '<tr><td colspan="5" style="text-align:right">Total · ' + S.rows.length + ' line(s)</td><td>' + f0(tot.op) + '</td><td>' + f0(tot.hp) + '</td><td>' + f0(tot.mor) + '</td>' +
      OTK.map(function (k) { return '<td>' + (tot.slots[k] ? f0(tot.slots[k]) : '') + '</td>'; }).join('') + '<td>' + f0(tot.ot) + '</td><td>' + f0(tot.av) + '</td><td colspan="3"></td></tr>';
    var K = function (id, v) { var el = $('#' + id); if (el) el.innerHTML = v; };
    K('k1', S.rows.length + '<i>line(s)</i>');
    K('k2', f0(tot.mor)); K('k2s', 'OP ' + f0(tot.op) + ' · HP ' + f0(tot.hp));
    K('k3', f0(tot.ot) + '<i>man-hr</i>'); K('k3s', ['05_06', '06_07', '07_08'].map(function (k) { return OTL[k] + ': ' + f0(tot.slots[k] || 0); }).join(' · '));
    K('k4', f0(tot.av)); K('k4s', 'minutes · ' + C.hours + ' h regular');
    var linked = S.rows.filter(function (r) { return r.eid; }).length;
    K('k5', linked + '<i>/ ' + S.rows.length + '</i>'); K('k5s', 'sewing rows using this manpower');
    K('k6', f0(S.sewNo.length)); K('k6s', 'sewing rows of the day without manpower');
  }
  function paintTarget() {
    var pc = {}; S.rows.forEach(function (r) { var d = r.calc && r.calc.prev && r.calc.prev.date; if (d) pc[d] = (pc[d] || 0) + 1; });
    var pd = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a] || (a < b ? 1 : -1); })[0] || null;
    if (pd !== S.pdate) { S.pdate = pd; var th = $('#dp-grid thead tr.top th.pv'); if (th) th.textContent = 'Previous day' + (pd ? ' · ' + dm(pd) : ''); }
    var hd = $('#dts-pdate'); if (hd) hd.textContent = pd ? dmy(pd) : '—';
    S.rows.forEach(function (r, i) {
      var tr = $('tr[data-row="' + i + '"]'), c = r.calc; if (!tr || !c) return;
      var set = function (k, h) { var td = tr.querySelector('[data-c="' + k + '"]'); if (td) td.innerHTML = h; };
      var p = c.prev || {};
      set('smv', c.smv ? f2(c.smv) : '<span class="chip bad">no SMV</span>');
      set('cm', c.cm ? f2(c.cm) : '<span class="chip warn">0</span>');
      set('op', c.morning ? f0(c.operator) : ''); set('hp', c.morning ? f0(c.helper) : '');
      set('mp', c.morning ? '<b>' + f0(c.morning) + '</b>' +
        (c.mp_src !== 'form' ? '<br><span class="chip ' + (c.mp_src ? 'warn' : 'bad') + ' np" title="Not in the Daily Manpower form for this day">' + (c.mp_src ? 'from ' + dm(c.mp_date) : 'no manpower') + '</span>' : '')
        : '<span class="chip bad">no manpower</span>');
      set('pt', p.date ? f0(p.target) + (p.date !== pd ? '<small class="pdx" title="Previous day of this line + style">' + esc(dm(p.date)) + '</small>' : '') : '<span class="chip blue">new</span>');
      set('po', p.date ? f0(p.output) : '');
      set('pa', p.achv != null ? '<span class="chip ' + (p.achv >= 100 ? 'ok' : p.achv >= 85 ? 'warn' : 'bad') + '">' + f0(p.achv) + '%</span>' : '');
      set('pe', p.eff != null ? '<b class="' + effCls(p.eff) + '">' + f1(p.eff) + '%</b>' : '');
      var ti = tr.querySelector('input[data-k="thr"]');
      if (ti && document.activeElement !== ti && !n(r.thr)) ti.value = c.target ? c.target_hr_auto : '';
      if (n(r.thr) && c.thr_manual && c.target) {     // target / hr typed: day target = target / hr x working hour (OT incl.)
        r.target = c.target;
        var tg = tr.querySelector('input[data-k="target"]');
        if (tg && document.activeElement !== tg) { tg.value = c.target; tg.title = f0(c.target_hr) + ' / hr × ' + f2(c.wh) + ' working hr'; }
      }
      set('teff', c.target ? '<span class="' + effCls(c.target_eff) + '">' + f1(c.target_eff) + '%</span>' : '—');
      set('tcm', c.target ? '$' + f2(c.target_cm) : '—');
      set('pl', c.target ? '<b class="' + (c.pl >= 0 ? 'e-g' : 'e-r') + '">' + (c.pl >= 0 ? '+' : '−') + '$' + f2(Math.abs(c.pl)) + '</b>' : '');
    });
    var t = S.total, ft = $('#dp-foot');
    if (!t) return;
    var thrT = S.rows.reduce(function (a, r) { return a + (n(r.thr) || (r.calc && r.calc.target ? r.calc.target_hr_auto : 0)); }, 0);
    if (ft) ft.innerHTML = '<tr><td colspan="' + (NOCM ? 5 : 6) + '" style="text-align:right">Total · ' + S.rows.length + ' line(s)</td><td>' + f0(t.operator) + '</td><td>' + f0(t.helper) + '</td><td>' + f0(t.morning) + '</td>' +
      '<td>' + f0(t.prev_target) + '</td><td>' + f0(t.prev_output) + '</td><td>' + (t.prev_achv != null ? f0(t.prev_achv) + '%' : '') + '</td><td></td>' +
      '<td>' + f0(t.target) + '</td><td>' + f0(thrT) + '</td><td>' + f1(t.target_eff) + '%</td>' + cmx('<td>$' + f2(t.target_cm) + '</td><td>' + (t.pl >= 0 ? '+' : '−') + '$' + f2(Math.abs(t.pl)) + '</td>') + '<td colspan="2" class="np"></td></tr>';
    var K = function (id, v) { var el = $('#' + id); if (el) el.innerHTML = v; };
    K('k1', f0(t.target) + '<i>pcs</i>'); K('k1s', t.lines + ' line(s) · ' + t.no_target + ' without target');
    K('k2', '<span class="' + effCls(t.target_eff) + '">' + f1(t.target_eff) + '%</span>'); K('k2s', f0(t.target_min) + ' of ' + f0(t.avail) + ' min');
    K('k3', '$' + f2(t.target_cm)); K('k3s', 'cost $' + f2(t.cost) + ' · CPM ' + C.cpm);
    K('k4', '<span class="' + (t.pl >= 0 ? 'e-g' : 'e-r') + '">' + (t.pl >= 0 ? '+' : '−') + '$' + f2(Math.abs(t.pl)) + '</span>'); K('k4s', 'target CM − cost');
    K('k5', f0(t.morning) + '<i>MP</i>'); K('k5s', 'OP ' + f0(t.operator) + ' · HP ' + f0(t.helper) + (t.no_mp ? ' · ' + t.no_mp + ' line(s) without manpower' : ''));
    K('k6', t.prev_achv != null ? f0(t.prev_achv) + '%' : '—'); K('k6s', 'prev. day: ' + f0(t.prev_output) + ' of ' + f0(t.prev_target) + ' pcs');
    alerts();
  }
  function alerts() {
    var a = [];
    if (S.locked && CAN && S.lockMsg) a.push('<div class="alert bad">🔒<div>' + esc(S.lockMsg) + '</div></div>');
    if (MODE === 'manpower' && S.sewNo.length && !S.locked) {
      a.push('<div class="alert warn">⚠<div><b>' + S.sewNo.length + ' sewing row(s) of ' + esc(dmy(C.date)) + ' have no manpower here</b> — they keep the OP / HP typed in Sewing entry.</div>' +
        '<button type="button" class="btn btn-sm" data-addsew>＋ Add them</button></div>');
    }
    if (MODE === 'target' && S.rows.length) {
      var noMp = S.rows.filter(function (r) { return r.calc && r.calc.mp_src !== 'form'; }).length;
      if (noMp) a.push('<div class="alert warn">👥<div><b>' + noMp + ' line(s) are not in the Daily Manpower form for ' + esc(dmy(C.date)) + '</b> — their efficiency uses the latest manpower known (yellow). <a href="/production/manpower' + qs() + '">Open Daily Manpower →</a></div></div>');
      var noSmv = S.rows.filter(function (r) { return r.calc && !r.calc.smv; }).length;
      if (noSmv) a.push('<div class="alert bad">⚠<div><b>' + noSmv + ' style(s) have no SMV in the Order Sheet</b> — target efficiency cannot be worked out.</div></div>');
    }
    var copies = S.rows.filter(function (r) { return r.copy; }).length;
    if (copies) a.push('<div class="alert info">⧉<div><b>' + copies + ' row(s) copied</b> (yellow) — check' + (MODE === 'target' ? ' the targets' : ' the manpower') + ', remove what is not running, then <b>Save</b>.</div></div>');
    $('#dp-alerts').innerHTML = a.join('');
  }

  /* ---------------- grid edits ---------------- */
  var grid = $('#dp-grid');
  grid.addEventListener('input', function (e) {
    var el = e.target, i = el.dataset.i; if (i == null) return;
    var r = S.rows[+i], k = el.dataset.k;
    r[k] = k === 'remarks' ? el.value : (el.value.trim() === '' ? '' : Math.max(0, Math.round(n(el.value))));
    setDirty(true);
    if (k === 'thr') el.classList.toggle('man', !!n(el.value));
    if (k === 'target' && n(r.thr)) {             // a day target typed by hand: target / hr goes back to auto
      r.thr = ''; var th = el.closest('tr').querySelector('input[data-k="thr"]'); if (th) { th.value = ''; th.classList.remove('man'); }
    }
    if (MODE === 'manpower') paintMP(); else if (k === 'target' || k === 'thr') recalc();
  });
  grid.addEventListener('keydown', function (e) {
    var el = e.target; if (el.tagName !== 'INPUT') return;
    var dir = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!dir) return;
    var all = $$('input[data-k="' + el.dataset.k + '"]', grid), nx = all[all.indexOf(el) + dir];
    if (nx) { e.preventDefault(); nx.focus(); nx.select(); }
  });
  grid.addEventListener('paste', function (e) {        // a column straight from Excel
    var el = e.target; if (el.tagName !== 'INPUT' || el.dataset.k === 'remarks') return;
    var t = (e.clipboardData || window.clipboardData).getData('text'); if (!/\n/.test(t.trim())) return;
    e.preventDefault();
    var vals = t.replace(/\r/g, '').replace(/\n$/, '').split('\n');
    var all = $$('input[data-k="' + el.dataset.k + '"]', grid), at = all.indexOf(el);
    vals.forEach(function (v) { var x = all[at++]; if (!x) return; x.value = v.split('\t')[0].trim(); x.dispatchEvent(new Event('input', { bubbles: true })); });
    toast(vals.length + ' value(s) pasted.', 'ok', 'Pasted', 2200);
  });
  grid.addEventListener('click', function (e) {
    var d = e.target.closest('[data-del]');
    if (d) { var r = S.rows[+d.dataset.del]; if (r.id) S.deleted.push(r.id); S.rows.splice(+d.dataset.del, 1); setDirty(true); draw(); recalc(); return; }
    var ed = e.target.closest('[data-edit]'); if (ed) popup(+ed.dataset.edit);
  });
  $('#dp-alerts').addEventListener('click', function (e) {
    if (!e.target.closest('[data-addsew]')) return;
    S.sewNo.forEach(function (x) { if (!S.rows.some(function (r) { return r.line_id === x.line_id && r.order_id === x.order_id; })) S.rows.push(blank(x.line_id, x.order_id)); });
    S.sewNo = []; setDirty(true); draw();
    toast('Lines added — type their manpower and Save.', 'ok', 'Added', 3500);
  });
  function blank(lid, oid) {
    var x = { key: ++KEY, id: null, line_id: lid, order_id: oid, remarks: '', copy: false };
    if (MODE === 'manpower') { x.operator = ''; x.helper = ''; OTK.forEach(function (k) { x['ot_' + k] = ''; }); } else { x.target = ''; x.thr = ''; x.calc = null; }
    return x;
  }

  /* ---------------- copy previous day ---------------- */
  var cp = $('#dp-copy');
  if (cp) cp.addEventListener('click', function () {
    cp.disabled = true;
    fetch(api('/copy') + qs(), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      cp.disabled = false;
      if (!d.rows.length) { toast('Nothing to copy — every line of the last day is already here.', 'warn', 'Copy Previous Day'); return; }
      (d.orders || []).forEach(function (o) { if (!orderOf(o.id)) S.orders.push(o); });
      d.rows.forEach(function (r) { r.copy = true; S.rows.push(fromServer(r)); });
      setDirty(true); draw(); recalc(true);
      var src = { manpower: 'Daily Manpower', target: 'Daily Target', sewing: 'Sewing entry' }[d.kind];
      toast(d.rows.length + ' line(s) copied from ' + src + ' of ' + dmy(d.src) + '.', 'ok', 'Copied');
    }).catch(function () { cp.disabled = false; });
  });
  var cc = $('#dp-clearcopy');
  if (cc) cc.addEventListener('click', function () {
    var k = S.rows.length; S.rows = S.rows.filter(function (r) { return !r.copy; });
    if (k !== S.rows.length) { setDirty(S.rows.some(function (r) { return !r.id; }) || S.deleted.length > 0); draw(); recalc(); }
  });

  /* ---------------- save ---------------- */
  function save() {
    if (!CAN || S.locked) return Promise.resolve(false);
    var bad = S.rows.filter(function (r) { return MODE === 'manpower' ? !(n(r.operator) + n(r.helper)) : false; });
    if (bad.length) { toast(bad.length + ' line(s) have no morning manpower (OP / HP). Fill them or remove them.', 'error', 'Check the sheet', 6000); return Promise.resolve(false); }
    var b = $('#dp-save'); b.disabled = true; b.textContent = 'Saving…';
    var rows = S.rows.map(function (r) {
      var o = orderOf(r.order_id) || {}, l = lineOf(r.line_id) || {};
      var x = { id: r.id, line_id: r.line_id, order_id: r.order_id, remarks: r.remarks, line: l.code, style: o.label };
      if (MODE === 'manpower') { x.operator = r.operator; x.helper = r.helper; OTK.forEach(function (k) { x['ot_' + k] = r['ot_' + k]; }); } else { x.target = r.target; x.thr = n(r.thr) || ''; }
      return x;
    });
    return fetch(api('/save'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: C.date, rows: rows, deleted: S.deleted }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        b.disabled = false;
        if (j.blocked && j.blocked.length) toast(j.blocked.join('\n'), 'error', 'Not saved: ' + j.blocked.length + ' line(s)', 9000);
        if (j.saved != null) toast(j.message, j.ok ? 'ok' : 'warn', j.ok ? 'Saved' : 'Partly saved', 5000);
        if (!j.ok && j.saved == null) { toast(j.message || 'Not saved', 'error', 'Not saved', 7000); setDirty(true); return false; }
        S.dirty = false; load(); return true;
      }).catch(function (e) { b.disabled = false; setDirty(true); toast(e.message, 'error', 'Not saved', 7000); return false; });
  }
  var sb = $('#dp-save'); if (sb) sb.addEventListener('click', save);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    if (e.altKey && (e.key === 'n' || e.key === 'N') && CAN && !S.locked) { e.preventDefault(); popup(); }
  });

  /* ---------------- date / factory ---------------- */
  function go(d) {
    if (S.dirty && !confirm('Changes are not saved. Leave this date?')) return;
    S.dirty = false; var p = new URLSearchParams(location.search); p.set('date', d); location.search = p.toString();
  }
  var addDays = function (s, k) { var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + k); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  $('#dp-prev').onclick = function () { go(addDays(C.date, -1)); };
  $('#dp-next').onclick = function () { var v = addDays(C.date, 1); if (v <= C.max) go(v); };
  $('#dp-date').addEventListener('change', function (e) { if (e.target.value) go(e.target.value > C.max ? C.max : e.target.value); });
  $('#dp-today').onclick = function () { go(C.today); };

  /* ---------------- pop-up (same look as the Sewing entry pop-up) ---------------- */
  var ICON = {
    mp: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/></svg>',
    tg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/></svg>',
    info: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3M9 11h6M9 15h6"/></svg>',
    hist: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/></svg>'
  };
  var P = null;
  function popup(editIdx) {
    if (P || !CAN || S.locked) return;
    var nb = function (a, t) { return '<button type="button" class="ep-nb" data-' + a + '>' + t + '</button>'; };
    var buyers = []; S.orders.forEach(function (o) { if (!buyers.some(function (b) { return b.id === o.buyer_id; })) buyers.push({ id: o.buyer_id, name: o.buyer }); });
    buyers.sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
    var mp = MODE === 'manpower';
    var ov = document.createElement('div'); ov.className = 'pu-ov em-ov ep-ov dpl-pop';
    ov.innerHTML = '<div class="ep-box ep-sewing" role="dialog" aria-modal="true">' +
      '<div class="ep-head"><div class="ep-ico">' + (mp ? ICON.mp : ICON.tg) + '</div><div class="ep-ttl"><h3>' + (mp ? 'Daily Manpower' : 'Daily Target') + '</h3><span>' +
        (mp ? 'Morning direct manpower 8-5 + OT manpower — Sewing efficiency uses it' : 'Target of the day — efficiency and CM worked out from SMV, CM and manpower') + '</span></div>' +
        '<div class="ep-dnav"><span>Date</span>' + ICON.cal + '<b>' + esc(dmy(C.date)) + '</b></div><button type="button" class="em-x ep-x" aria-label="Close">×</button></div>' +
      '<div class="ep-body"><div class="ep-left"><div class="ep-card ep-formcard"><div class="ep-ch"><span class="ep-chi">' + ICON.pen + '</span><b data-mode>' + (editIdx != null ? 'Edit Entry' : 'Add New Entry') + '</b></div><div class="ep-form">' +
        '<div class="ep-f full"><label>Line <i>*</i></label><div class="ep-stepper">' + nb('lp', '‹') + '<select data-k="line"><option value="">— line —</option>' +
          S.lines.map(function (l) { return '<option value="' + l.id + '">' + esc(l.code) + (l.floor ? ' · ' + esc(l.floor) : '') + '</option>'; }).join('') + '</select>' + nb('ln', '›') + '</div></div>' +
        '<div class="ep-f full"><label>Buyer <i>*</i></label><select data-k="buyer"><option value="">— all buyers —</option>' + buyers.map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="ep-f full"><label>Style <i>*</i> <small>Search or select a style</small></label><div class="ep-search">' + ICON.search + '<input data-k="ss" placeholder="Search style…" autocomplete="off"></div>' +
          '<select data-k="order" size="5" class="ep-list" data-nocombo></select></div>' +
        (mp ? '<div class="ep-grid"><div class="ep-f third"><label>Operator (OP) <i>*</i></label><input data-k="operator" inputmode="numeric" class="num" autocomplete="off"></div>' +
            '<div class="ep-f third"><label>Helper (HP)</label><input data-k="helper" inputmode="numeric" class="num" autocomplete="off"></div>' +
            '<div class="ep-f third"><label>Morning MP 8-5</label><input data-k="mor" readonly tabindex="-1" class="num" style="background:#eef4ff;font-weight:800"></div></div>' +
            '<label style="display:block;font-weight:700;font-size:13px;margin:10px 0 6px">OT manpower <small style="color:#64748b;font-weight:500">— people working each OT hour (empty = no OT)</small></label>' +
            '<div class="ot-grid">' + OTK.map(function (k) { return '<div class="ep-f"><label>' + OTL[k].replace('-', ' – ') + '<em>OT</em></label><input data-k="ot_' + k + '" inputmode="numeric" class="num" placeholder="MP" autocomplete="off"></div>'; }).join('') + '</div>'
          : '<div class="ep-f tq"><label>Today\'s target (pcs) <i>*</i></label><input data-k="target" inputmode="numeric" class="num" placeholder="0" autocomplete="off"></div>' +
            '<div class="ep-f tq"><label>Target / HR <em class="muted" style="font-style:normal;font-weight:500">blank = auto</em></label><input data-k="thr" inputmode="numeric" class="num" placeholder="auto" autocomplete="off"></div>') +
        '<div class="ep-f full"><label>Remarks</label><input data-k="remarks" placeholder="Remarks if any…" autocomplete="off"></div>' +
      '</div></div><div class="ep-foot"><button type="button" class="btn" data-reset>' + ICON.reset + ' Reset</button>' +
        '<button type="button" class="btn" data-add>' + (editIdx != null ? '✓ Update row' : '＋ Add to Sheet') + '</button><button type="button" class="btn btn-primary" data-saveall>✓ Save Entry</button></div>' +
        '<div class="ep-added" data-added></div></div>' +
      '<div class="ep-right"><div class="ep-card"><div class="ep-ch"><span class="ep-chi">' + ICON.info + '</span><b>' + (mp ? 'Order &amp; last set-up' : 'Target preview') + ' <small>(selected line &amp; style)</small></b></div><div data-info><div class="ep-empty">Select a line and a style.</div></div></div>' +
        '<div class="ep-card"><div class="ep-ch"><span class="ep-chi">' + ICON.hist + '</span><b data-htitle>' + (mp ? 'This line — last days' : 'Lines in the sheet') + '</b></div><div data-hist style="max-height:330px;overflow:auto"></div></div></div>' +
      '</div></div>';
    document.body.appendChild(ov);
    P = { ov: ov, edit: editIdx };
    var get = function (k) { return ov.querySelector('[data-k="' + k + '"]'); };
    var styles = function () {
      var b = get('buyer').value, q = get('ss').value.trim().toLowerCase(), cur = get('order').value;
      var list = S.orders.filter(function (o) { return (!b || String(o.buyer_id) === b) && (!q || (o.label + ' ' + o.buyer).toLowerCase().indexOf(q) >= 0); });
      get('order').innerHTML = list.map(function (o) { return '<option value="' + o.id + '">' + esc(o.label) + (b ? '' : ' — ' + esc(o.buyer)) + '</option>'; }).join('');
      if (cur && list.some(function (o) { return String(o.id) === cur; })) get('order').value = cur;
    };
    var morning = function () { if (mp) get('mor').value = n(get('operator').value) + n(get('helper').value) || ''; };
    function fill(r) {
      get('line').value = r ? r.line_id : get('line').value;
      var o = r && orderOf(r.order_id);
      get('buyer').value = o ? o.buyer_id : get('buyer').value; get('ss').value = ''; styles(); if (o) get('order').value = o.id;
      if (mp) { get('operator').value = r ? r.operator : ''; get('helper').value = r ? r.helper : ''; OTK.forEach(function (k) { get('ot_' + k).value = r ? (r['ot_' + k] || '') : ''; }); morning(); }
      else { get('target').value = r ? (r.target || '') : ''; get('thr').value = r && n(r.thr) ? r.thr : ''; }
      get('remarks').value = r ? (r.remarks || '') : '';
      info();
    }
    var iseq = 0;
    function info() {
      var lid = +get('line').value, oid = +get('order').value, box = ov.querySelector('[data-info]'), hist = ov.querySelector('[data-hist]'), my = ++iseq;
      var o = orderOf(oid);
      if (!mp) {
        hist.innerHTML = S.rows.length ? '<table class="mini"><thead><tr><th>Line</th><th>Style</th><th class="r">Target</th><th class="r">Eff.</th></tr></thead><tbody>' +
          S.rows.map(function (r) { var oo = orderOf(r.order_id) || {}; return '<tr class="' + (r.line_id === lid && r.order_id === oid ? 'cur' : '') + '"><td>' + esc((lineOf(r.line_id) || {}).code) + '</td><td>' + esc(oo.label) + '</td><td class="r">' + f0(r.target) + '</td><td class="r">' + (r.calc && r.calc.target ? f1(r.calc.target_eff) + '%' : '—') + '</td></tr>'; }).join('') + '</tbody></table>'
          : '<div class="ep-empty">Nothing in the sheet yet.</div>';
      }
      if (!lid || !oid) { box.innerHTML = '<div class="ep-empty">Select a line and a style.</div>'; if (mp) hist.innerHTML = '<div class="ep-empty">Select a line.</div>'; if (mp && lid) loadHist(lid, oid, my); return; }
      if (mp) { loadHist(lid, oid, my); return; }
      fetch(api('/calc'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: C.date, rows: [{ line_id: lid, order_id: oid, target: n(get('target').value), thr: n(get('thr').value) || '' }] }) })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (my !== iseq || !P) return;
          var c = d.rows[0], p = c.prev || {};
          box.innerHTML = '<div class="pv"><div><small>SMV</small><b>' + f2(c.smv) + '</b></div>' + cmx('<div><small>CM $</small><b>' + f2(c.cm) + '</b></div>') +
            '<div><small>Manpower' + (c.mp_src === 'form' ? '' : ' · ' + (c.mp_src ? 'from ' + dm(c.mp_date) : 'none')) + '</small><b>' + f0(c.morning) + (c.ot_mh ? ' <small>+' + f0(c.ot_mh) + ' OT</small>' : '') + '</b></div>' +
            '<div><small>Prev. day ' + (p.date ? dm(p.date) : '') + '</small><b>' + (p.date ? f0(p.output) + ' / ' + f0(p.target) : 'new') + '</b></div>' +
            '<div><small>Prev. achv / eff</small><b>' + (p.achv != null ? f0(p.achv) + '%' : '—') + ' · ' + (p.eff != null ? f1(p.eff) + '%' : '—') + '</b></div>' +
            '<div><small>OP / HP</small><b>' + f0(c.operator) + ' / ' + f0(c.helper) + '</b></div>' +
            '<div class="hl"><small>Target / hr' + (c.thr_manual ? ' · manual' : ' · auto') + '</small><b>' + (c.target ? f0(c.target_hr) : '—') + '</b></div><div class="hl"><small>Target eff.</small><b>' + (c.target ? f1(c.target_eff) + '%' : '—') + '</b></div>' +
            cmx('<div class="hl"><small>Target CM $</small><b>' + (c.target ? f2(c.target_cm) : '—') + '</b></div>') + '</div>';
        });
    }
    function loadHist(lid, oid, my) {
      fetch(api('/line') + qs({ line_id: lid, order_id: oid || '' }), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
        if (my !== iseq || !P) return;
        var o = orderOf(oid), box = ov.querySelector('[data-info]'), hist = ov.querySelector('[data-hist]'), s = d.suggest;
        if (oid) {
          box.innerHTML = (s && s.src !== 'form' && !n(get('operator').value) ? '<div class="sugg">💡 Last set-up (' + (s.src === 'sewing' ? 'Sewing ' : 'form ') + esc(dm(s.src_date)) + '): <b>OP ' + f0(s.operator) + ' · HP ' + f0(s.helper) + '</b>' +
              (OTK.some(function (k) { return s['ot_' + k]; }) ? ' · OT ' + OTK.filter(function (k) { return s['ot_' + k]; }).map(function (k) { return OTL[k] + ':' + s['ot_' + k]; }).join(' ') : '') + '<button type="button" class="btn btn-sm btn-primary" data-use>Use</button></div>' : '') +
            '<div class="pv"><div><small>Buyer</small><b style="font-size:13px">' + esc(o ? o.buyer : '') + '</b></div><div><small>SMV</small><b>' + f2(o && o.smv) + '</b></div><div><small>CM $</small><b>' + f2(o && o.cm) + '</b></div>' +
            '<div><small>Last sewing</small><b style="font-size:13px">' + (d.sewing ? esc(dm(d.sewing.date)) + ' · ' + f0(d.sewing.day_output) + ' pcs' : '—') + '</b></div>' +
            '<div><small>Sewing OP / HP</small><b>' + (d.sewing ? f0(d.sewing.operator) + ' / ' + f0(d.sewing.helper) : '—') + '</b></div><div><small>Item</small><b style="font-size:13px">' + esc(o ? o.item : '') + '</b></div></div>';
          var u = box.querySelector('[data-use]');
          if (u) u.onclick = function () { get('operator').value = s.operator || ''; get('helper').value = s.helper || ''; OTK.forEach(function (k) { get('ot_' + k).value = s['ot_' + k] || ''; }); morning(); u.closest('.sugg').remove(); };
        }
        hist.innerHTML = d.history.length ? '<table class="mini"><thead><tr><th>Date</th><th>Style</th><th class="r">OP</th><th class="r">HP</th><th class="r">OT man-hr</th></tr></thead><tbody>' +
          d.history.map(function (h) { return '<tr class="' + (h.date === C.date ? 'cur' : '') + '"><td>' + esc(dm(h.date)) + '</td><td>' + esc(h.style) + '</td><td class="r">' + f0(h.operator) + '</td><td class="r">' + f0(h.helper) + '</td><td class="r">' + f0(OTK.reduce(function (a, k) { return a + n(h['ot_' + k]); }, 0)) + '</td></tr>'; }).join('') + '</tbody></table>'
          : '<div class="ep-empty">No manpower entered for this line yet.</div>';
      });
    }
    function close() { ov.remove(); P = null; document.removeEventListener('keydown', key, true); }
    var key = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target !== get('ss')) { e.preventDefault(); commit(); }
    };
    document.addEventListener('keydown', key, true);
    function commit() {
      var lid = +get('line').value, oid = +get('order').value, msg = ov.querySelector('[data-added]');
      if (!lid || !oid) { msg.innerHTML = '<span class="chip bad">Choose the line and the style.</span>'; return false; }
      if (mp && !(n(get('operator').value) + n(get('helper').value))) { msg.innerHTML = '<span class="chip bad">Give the morning manpower (OP / HP).</span>'; get('operator').focus(); return false; }
      var at = S.rows.findIndex(function (r, i) { return r.line_id === lid && r.order_id === oid && i !== P.edit; });
      var r = P.edit != null ? S.rows[P.edit] : at >= 0 ? S.rows[at] : blank(lid, oid);
      if (P.edit != null && at >= 0) { msg.innerHTML = '<span class="chip bad">This line + style is already in the sheet.</span>'; return false; }
      r.line_id = lid; r.order_id = oid; r.remarks = get('remarks').value; r.copy = false;
      if (mp) { r.operator = n(get('operator').value); r.helper = n(get('helper').value); OTK.forEach(function (k) { r['ot_' + k] = get('ot_' + k).value === '' ? '' : n(get('ot_' + k).value); }); }
      else { r.target = n(get('target').value) || ''; r.thr = n(get('thr').value) || ''; }
      if (P.edit == null && at < 0) S.rows.push(r);
      setDirty(true); draw(); recalc(true);
      var ln = (lineOf(lid) || {}).code, st = (orderOf(oid) || {}).label;
      msg.innerHTML = '<span class="chip ok">✓ ' + esc(ln) + ' · ' + esc(st) + (at >= 0 && P.edit == null ? ' updated' : ' added') + '</span>';
      if (P.edit != null) { close(); return true; }
      var s = get('line'); if (s.selectedIndex < s.options.length - 1) s.selectedIndex += 1;      // next line, same buyer
      get('ss').value = ''; styles();
      if (mp) { ['operator', 'helper'].concat(OTK.map(function (k) { return 'ot_' + k; })).forEach(function (k) { get(k).value = ''; }); morning(); } else { get('target').value = ''; get('thr').value = ''; }
      get('remarks').value = ''; get('order').value = ''; info(); get('ss').focus();
      return true;
    }
    ov.querySelector('.ep-x').onclick = close;
    ov.querySelector('[data-add]').onclick = commit;
    ov.querySelector('[data-saveall]').onclick = function () {
      var lid = +get('line').value, oid = +get('order').value;
      if (lid && oid && !commit()) return;
      save().then(function (ok) { if (ok && P) close(); });
    };
    ov.querySelector('[data-reset]').onclick = function () { fill(null); get('order').value = ''; };
    var lstep = function (k) { var s = get('line'), i = s.selectedIndex + k; if (i < 1) i = s.options.length - 1; if (i >= s.options.length) i = 1; s.selectedIndex = i; info(); };
    ov.querySelector('[data-lp]').onclick = function () { lstep(-1); };
    ov.querySelector('[data-ln]').onclick = function () { lstep(1); };
    get('line').addEventListener('change', info);
    get('buyer').addEventListener('change', function () { get('ss').value = ''; styles(); info(); });
    get('ss').addEventListener('input', styles);
    get('ss').addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); var o = get('order'); if (o.options.length) { if (!o.value) o.selectedIndex = 0; o.focus(); info(); } } });
    get('order').addEventListener('change', info);
    get('order').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); (mp ? get('operator') : get('target')).focus(); } });
    if (mp) ['operator', 'helper'].forEach(function (k) { get(k).addEventListener('input', morning); });
    else { var tt = null; ['target', 'thr'].forEach(function (k) { get(k).addEventListener('input', function () { clearTimeout(tt); tt = setTimeout(info, 250); }); }); }
    styles();
    if (editIdx != null) fill(S.rows[editIdx]); else info();
    setTimeout(function () { (editIdx != null ? (mp ? get('operator') : get('target')) : get('line')).focus(); }, 40);
  }
  var ab = $('#dp-add'); if (ab) ab.addEventListener('click', function () { popup(); });

  load();
})();
