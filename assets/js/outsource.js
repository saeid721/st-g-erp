/* =====================================================================
   ST G-ERP - Outsourcing Work (print / embroidery / wash / smocking …)
   - the Process list of a row only shows the steps in that style's flow
   - "Add Entry" pop-up: pick style + process, see what can be sent and
     what is at the vendor, type send / receive → row goes into the sheet
   ===================================================================== */
(function () {
  'use strict';
  var table = document.querySelector('table[data-grid="outsource"]');
  if (!table) return;
  var FLOWS = {}, PROCS = [];
  try { FLOWS = JSON.parse(document.getElementById('os-flows').textContent || '{}'); } catch (e) { /* empty */ }
  try { PROCS = JSON.parse(document.getElementById('os-procs').textContent || '[]'); } catch (e) { /* empty */ }
  var PNAME = {}; PROCS.forEach(function (p) { PNAME[p.code] = p.name; });
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var n = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var f = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var todayIso = function () { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); };

  /* ---------- a row's Process list follows its style's flow ---------- */
  function fitProc(tr) {
    var st = $('[data-role="style"]', tr), ps = $('[data-role="proc"]', tr);
    if (!st || !ps) return;
    var outs = FLOWS[st.value] || [], cur = ps.value;
    Array.prototype.forEach.call(ps.options, function (o) {
      o.hidden = !!o.value && outs.indexOf(o.value) < 0 && o.value !== cur;
    });
    if (!cur && outs.length === 1) ps.value = outs[0];
    tr.dataset.orderId = st.value || '';
  }
  table.addEventListener('change', function (e) { if (e.target.matches('[data-role="style"]')) { var ps = $('[data-role="proc"]', e.target.closest('tr')); if (ps) ps.value = ''; fitProc(e.target.closest('tr')); } });
  table.addEventListener('focusin', function (e) { if (e.target.matches('[data-role="proc"]')) fitProc(e.target.closest('tr')); });
  Array.prototype.forEach.call(table.tBodies[0].rows, fitProc);

  /* ---------- Add Entry pop-up ---------- */
  var addBtn = document.querySelector('[data-os-add]');
  if (!addBtn) return;
  var tpl = document.querySelector('template[data-row-for="outsource"]').content;
  var STY = Array.prototype.map.call(tpl.querySelectorAll('select[data-role="style"] option'), function (o) {
    return { v: o.value, t: o.text, b: o.dataset.buyer };
  }).filter(function (o) { return o.v && (FLOWS[o.v] || []).length; });
  var BUY = Array.prototype.map.call(tpl.querySelectorAll('select[data-role="buyer"] option'), function (o) { return { v: o.value, t: o.text }; })
    .filter(function (b) { return STY.some(function (s) { return s.b === b.v; }); });
  var pageDate = (document.querySelector('input[name=to]') || {}).value || todayIso();
  var ov = null, info = null, seq = 0, lastDate = null;

  addBtn.addEventListener('click', function () { open(); });
  // came back from a Save made in the pop-up -> open it again (same date / buyer)
  if (window.ERPkept && window.ERPkept.os) { var pre0 = window.ERPkept; setTimeout(function () { open(pre0); }, 250); }
  document.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'n' || e.key === 'N')) { e.preventDefault(); open(); } });
  var nAdded = 0;

  function fld(k, label, html, cls) { return '<div class="em-f ' + (cls || '') + '"><label>' + label + '</label>' + html + '</div>'; }
  function get(k) { var el = ov && ov.querySelector('[data-k="' + k + '"]'); return el ? el.value : ''; }

  function open(pre) {
    if (ov) return;
    nAdded = 0;
    if (pre && pre.date) lastDate = pre.date;
    ov = document.createElement('div');
    ov.className = 'pu-ov em-ov';
    ov.innerHTML =
      '<div class="em-box" role="dialog" aria-modal="true">' +
        '<div class="em-head"><div><span class="em-eyebrow">Outsourcing Work</span><h3>Send / receive outside work</h3></div>' +
          '<button type="button" class="em-x" aria-label="Close">×</button></div>' +
        '<div class="em-body">' +
          '<div class="em-left">' +
            fld('date', 'Date *', '<input type="date" data-k="date" value="' + esc(lastDate || pageDate) + '" max="' + todayIso() + '">') +
            fld('buyer', 'Buyer *', '<select data-k="buyer"><option value="">— select buyer —</option>' +
              BUY.map(function (b) { return '<option value="' + esc(b.v) + '">' + esc(b.t) + '</option>'; }).join('') + '</select>') +
            fld('order', 'Style * <small>only styles with outside work in their flow</small>', '<select data-k="order"><option value="">— select style —</option></select>', 'wide') +
            '<div class="em-f wide"><label>Process *</label><div class="os-pchips" data-k-chips></div><input type="hidden" data-k="process"></div>' +
            '<div class="em-grid os-g2">' +
            fld('vendor', 'Vendor / factory', '<input data-k="vendor" list="os-vendors" autocomplete="off" placeholder="e.g. ABC Washing">') +
            fld('challan', 'Challan no', '<input data-k="challan" autocomplete="off">') + '</div>' +
            '<div class="em-grid os-g3">' +
            fld('send', 'Send (pcs)', '<input data-k="send" class="num" inputmode="numeric" autocomplete="off">') +
            fld('rcv', 'Receive (pcs)', '<input data-k="rcv" class="num" inputmode="numeric" autocomplete="off">') +
            fld('reject', 'Reject (pcs)', '<input data-k="reject" class="num" inputmode="numeric" autocomplete="off">') + '</div>' +
            fld('remarks', 'Remarks', '<input data-k="remarks" autocomplete="off">', 'wide') +
          '</div>' +
          '<div class="em-right"><div class="em-status" id="osStat"><div class="em-empty">Select buyer, style and process<br>to see the balance.</div></div></div>' +
        '</div>' +
        '<div class="em-foot"><span class="em-tip">Enter = add to sheet (stays open) · <b>Save</b> = store in the database · × / Back = close</span>' +
          '<span class="em-added' + (pre && pre.saved ? ' ok' : '') + '" data-added>' + (pre && pre.saved ? '✓ ' + pre.saved + ' row(s) saved' : '') + '</span>' +
          '<button type="button" class="btn em-cancel">Close</button><button type="button" class="btn em-more">＋ Add to sheet</button>' +
          '<button type="button" class="btn btn-primary em-ok">✓ Save</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.querySelector('.em-x').onclick = close; ov.querySelector('.em-cancel').onclick = close;
    ov.querySelector('.em-ok').onclick = saveNow;
    ov.querySelector('.em-more').onclick = function () { add(true); };
    ov.querySelector('[data-k=buyer]').onchange = fillStyles;
    ov.querySelector('[data-k=order]').onchange = function () { setProc(''); load(); };
    ov.querySelector('[data-k=date]').onchange = load;
    ov.addEventListener('input', function (e) { if (e.target.classList.contains('num')) draw(); });
    ov.addEventListener('click', function (e) { var c = e.target.closest('[data-pc]'); if (c) { setProc(c.dataset.pc); load(); } });
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); }                 // only × / Close / Back close it
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); add(true); }
    });
    if (window.ERPpop) ERPpop.open(closeNow);
    if (pre && pre.buyer) ov.querySelector('[data-k=buyer]').value = pre.buyer;
    fillStyles();
    setTimeout(function () { ov.querySelector('[data-k=buyer]').focus(); }, 40);
  }
  function closeNow() { if (ov) { ov.remove(); ov = null; info = null; } }
  function close() { if (!ov) return; if (window.ERPpop) ERPpop.close(); else closeNow(); }
  /* Save in the pop-up: add what is typed (if anything), then save the sheet; the pop-up comes back after the reload */
  function saveNow() {
    if (!ov) return;
    if (get('order') && get('process') && (n(get('send')) || n(get('rcv')) || n(get('reject')))) { if (!add(true, true)) return; }
    var form = table.closest('form') || document.querySelector('form[data-grid]');
    if (!form) return;
    var pend = Array.prototype.filter.call(table.tBodies[0].rows, function (r) { return !r.dataset.id && !r.classList.contains('pu-empty'); }).length;
    window.ERPkeepExtra = { os: 1, date: get('date'), buyer: get('buyer'), saved: pend };
    var sb = form.querySelector('[type=submit]');
    if (form.requestSubmit) form.requestSubmit(sb || undefined); else form.submit();
    window.ERPkeepExtra = null;
  }

  function fillStyles() {
    var b = get('buyer'), s = ov.querySelector('[data-k=order]');
    var list = STY.filter(function (x) { return !b || x.b === b; });
    s.innerHTML = '<option value="">— select style —</option>' + list.map(function (x) { return '<option value="' + esc(x.v) + '">' + esc(x.t) + '</option>'; }).join('');
    if (list.length === 1) s.value = list[0].v;
    setProc(''); load();
  }
  function setProc(c) {
    ov.querySelector('[data-k=process]').value = c;
    var outs = FLOWS[get('order')] || [];
    if (!c && outs.length === 1) { ov.querySelector('[data-k=process]').value = outs[0]; c = outs[0]; }
    ov.querySelector('[data-k-chips]').innerHTML = outs.length ? outs.map(function (x) {
      return '<button type="button" class="os-pc' + (x === c ? ' on' : '') + '" data-pc="' + esc(x) + '">' + esc(PNAME[x] || x) + '</button>'; }).join('')
      : '<span class="muted small">Select a style first.</span>';
  }

  function load() {
    var oid = get('order'), p = get('process');
    if (!oid) { info = null; draw(); return; }
    var my = ++seq;
    $('#osStat').innerHTML = '<div class="em-empty"><span class="em-spin"></span> Loading…</div>';
    fetch('/api/outsource-balance?order=' + oid + '&process=' + encodeURIComponent(p) + '&date=' + (get('date') || pageDate), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (my !== seq || !ov) return;
        info = d;
        var dl = document.getElementById('os-vendors');
        if (d.company) { var vn = document.querySelector('[data-k="vendor"]'); if (vn) { vn.value = d.company; vn.readOnly = true; vn.title = 'Set by Merchandising in Order Entry'; } }
        else { var vf = document.querySelector('[data-k="vendor"]'); if (vf) { if (vf.readOnly) vf.value = ''; vf.readOnly = false; vf.title = ''; } }
        if (dl && d.vendors) dl.innerHTML = d.vendors.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
        draw();
      });
  }

  // pieces of this style already typed into the sheet but not saved yet
  function pending(oid, p, prevP) {
    var s = { send: 0, back: 0, sup: 0 };
    Array.prototype.forEach.call(table.tBodies[0].rows, function (tr) {
      if (tr.dataset.id) return;
      var st = $('[data-role="style"]', tr), ps = $('[data-role="proc"]', tr);
      if (st && st.value === oid && ps && prevP && ps.value === prevP) s.sup += n($('[data-field="rcv_qty"]', tr).value);
      if (!st || st.value !== oid || !ps || ps.value !== p) return;
      s.send += n($('[data-field="send_qty"]', tr).value);
      s.back += n($('[data-field="rcv_qty"]', tr).value) + n($('[data-field="reject_qty"]', tr).value);
    });
    return s;
  }

  function draw() {
    var box = $('#osStat'); if (!box) return;
    if (!info || !info.ok) { box.innerHTML = '<div class="em-empty">Select buyer, style and process<br>to see the balance.</div>'; return; }
    var o = info.order;
    var h = '<div class="em-ohead"><b>' + esc(o.buyer) + '</b><span>' + esc(o.style_no) + (o.color ? ' · ' + esc(o.color) : '') + '</span>' +
      '<em class="' + (o.status === 'running' ? 'run' : 'closed') + '">' + esc(o.status) + '</em></div>' +
      '<div class="os-flowline">' + info.flow.map(function (s, i) {
        return (i ? '<span>→</span>' : '') + '<b class="' + (s.core ? 'core' : 'out') + (s.code === info.process ? ' cur' : '') + '">' + esc(s.name) + '</b>'; }).join('') + '</div>';
    if (!info.process) { box.innerHTML = h + '<div class="em-empty">Pick the <b>process</b>.</div>'; return; }
    var pend = pending(String(o.id), info.process, info.prev);
    var sup = info.supply + pend.sup;
    var send = n(get('send')), back = n(get('rcv')) + n(get('reject'));
    var sent = info.sent + pend.send, ret = info.rcv + info.reject + pend.back;
    var left0 = sup - sent, atv0 = sent - ret;
    var left1 = left0 - send, atv1 = atv0 + send - back;
    var badS = send > 0 && left1 < 0, badR = back > 0 && atv1 < 0;
    h += '<div class="em-kv">' +
        '<div><span>' + esc(info.src.charAt(0).toUpperCase() + info.src.slice(1)) + (pend.sup ? ' (incl. unsaved)' : '') + '</span><b>' + f(sup) + '</b></div>' +
        '<div><span>Sent to ' + esc(info.name) + (pend.send ? ' (incl. unsaved)' : '') + '</span><b>' + f(sent) + '</b></div>' +
        '<div><span>Received back</span><b>' + f(info.rcv + pend.back - 0) + (info.reject ? ' <small>+ ' + f(info.reject) + ' reject</small>' : '') + '</b></div>' +
      '</div>' +
      '<div class="em-kv">' +
        '<div class="strong"><span>Left to send</span><b>' + f(left0) + '</b></div>' +
        '<div class="strong"><span>At vendor now</span><b>' + f(atv0) + '</b></div>' +
        '<div><span>Next step</span><b>' + esc(info.next) + '</b></div>' +
      '</div>' +
      '<div class="os-after ' + (badS || badR ? 'over' : 'ok') + '"><div><span>Left to send after this entry</span><b>' + f(left1) + '</b></div>' +
        '<div><span>At vendor after this entry</span><b>' + f(atv1) + '</b></div></div>' +
      (badS ? '<div class="em-warn">Send is ' + f(-left1) + ' pcs more than ' + esc(info.src) + ' — Save will be blocked.</div>' : '') +
      (badR ? '<div class="em-warn">Receive + reject is ' + f(-atv1) + ' pcs more than sent — Save will be blocked.</div>' : '');
    box.innerHTML = h;
  }

  function add(again, quiet) {
    var oid = get('order'), p = get('process');
    var send = n(get('send')), rcv = n(get('rcv')), rej = n(get('reject'));
    var miss = [];
    if (!get('date')) miss.push('Date'); if (!oid) miss.push('Style'); if (!p) miss.push('Process');
    if (!send && !rcv && !rej) miss.push('Send or Receive qty');
    if (miss.length) { window.ShToast && ShToast('Please fill: ' + miss.join(', ') + '.', 'warn', 'Missing information'); return false; }
    var frag = tpl.cloneNode(true), tr = frag.querySelector('tr');
    var set = function (sel, v) { var el = tr.querySelector(sel); if (el) el.value = v; };
    var sty = STY.filter(function (x) { return x.v === oid; })[0] || {};
    set('[data-field="date"]', get('date')); set('[data-role="buyer"]', sty.b || get('buyer'));
    set('[data-role="style"]', oid); set('[data-role="proc"]', p);
    set('[data-field="vendor"]', get('vendor')); set('[data-field="challan"]', get('challan'));
    set('[data-field="send_qty"]', send || ''); set('[data-field="rcv_qty"]', rcv || ''); set('[data-field="reject_qty"]', rej || '');
    set('[data-field="remarks"]', get('remarks'));
    tr.dataset.orderId = oid; tr.classList.add('is-new', 'em-added');
    var empty = table.tBodies[0].querySelector('.pu-empty'); if (empty) empty.remove();
    table.tBodies[0].appendChild(frag);
    Array.prototype.forEach.call(table.tBodies[0].rows, function (r, i) { var c = r.querySelector('.rowno'); if (c) c.textContent = i + 1; });
    var added = table.tBodies[0].lastElementChild; fitProc(added);
    if (!quiet) added.scrollIntoView({ block: 'center', behavior: 'smooth' });
    added.classList.add('pu-changed');
    lastDate = get('date');
    nAdded++; var na = ov.querySelector('[data-added]'); if (na) { na.textContent = nAdded + ' row(s) added — not saved yet'; na.classList.remove('ok'); }
    if (!quiet) window.ShToast && ShToast('Added to the sheet — press Save to keep it.', 'ok', PNAME[p] || p);
    if (again) { ['send', 'rcv', 'reject', 'challan', 'remarks'].forEach(function (k) { ov.querySelector('[data-k="' + k + '"]').value = ''; }); draw(); ov.querySelector('[data-k=send]').focus(); }
    else close();
    return true;
  }
})();
