/* =====================================================================
   ST G-ERP - Order Sheet pop-up (new order / edit / view)
   New Order -> blank pop-up; click a row -> the same pop-up filled in.
   Save writes straight to the database (/order-sheet/api/save) and the pop-up STAYS open
   (a new order becomes "edit" of that order). It closes only with × / Close or the browser
   Back button; then the list is refreshed at the same scroll place.
   ===================================================================== */
(function () {
  'use strict';
  var L = JSON.parse(document.getElementById('osLists').textContent || '{}');
  var CAN = !!L.can_edit;
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };
  var n = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var f0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var f2 = function (v) { return (Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var opts = function (ids, names, cur, blank) {
    var h = blank ? '<option value="">' + esc(blank) + '</option>' : '<option value="">— select —</option>';
    (ids || []).forEach(function (id, i) { h += '<option value="' + id + '"' + (String(id) === String(cur) ? ' selected' : '') + '>' + esc(names[i]) + '</option>'; });
    return h;
  };

  var ov = null, cur = null, changed = false;

  function field(k, label, html, cls) {
    return '<div class="em-f ' + (cls || '') + '"><label>' + label + (CAN ? '' : ' <i class="lk">🔒</i>') + '</label>' + html + '</div>';
  }
  function inp(k, v, attrs) { return '<input data-k="' + k + '" value="' + esc(v == null ? '' : v) + '" ' + (attrs || '') + (CAN ? '' : ' disabled') + ' autocomplete="off">'; }
  function sel(k, html) { return '<select data-k="' + k + '"' + (CAN ? '' : ' disabled') + '>' + html + '</select>'; }

  function open(row, reopen) {
    if (ov) return;
    cur = row || {};
    var isNew = !cur.id;
    var bIds = (L.buyers || []).slice(), bNames = (L.buyer_names || []).slice();
    if (cur.buyer_id && bIds.indexOf(cur.buyer_id) < 0) { bIds.unshift(cur.buyer_id); bNames.unshift(cur.buyer || 'Buyer #' + cur.buyer_id); }
    ov = document.createElement('div');
    ov.className = 'pu-ov em-ov';
    ov.innerHTML =
      '<div class="em-box os-box" role="dialog" aria-modal="true">' +
        '<div class="em-head"><div><span class="em-eyebrow">Order Sheet</span><h3>' + (isNew ? 'New order' : (CAN ? 'Edit order' : 'Order details')) + '</h3></div>' +
          (isNew ? '' : '<div class="em-date"><span>Style</span><b>' + esc(cur.style_no) + '</b></div>') +
          '<button type="button" class="em-x" aria-label="Close">×</button></div>' +
        '<div class="em-body">' +
          '<div class="em-left">' +
            '<div class="os-sec">Style</div>' +
            '<div class="em-grid">' +
              field('buyer_id', 'Buyer *', sel('buyer_id', opts(bIds, bNames, cur.buyer_id, '— select buyer —'))) +
              field('style_no', 'Style No *', inp('style_no', cur.style_no, 'placeholder="e.g. SS27LO70"')) +
              field('color', 'Color', inp('color', cur.color, 'placeholder="e.g. Navy / Granada Sky"')) +
              field('item_id', 'Item *', sel('item_id', opts(L.items, L.item_names, cur.item_id, '— select item —'))) +
              field('merchandiser_id', 'Merchandiser', sel('merchandiser_id', opts(L.merch, L.merch_names, cur.merchandiser_id, '— not set (optional) —'))) +
              field('season', 'Season', inp('season', cur.season, 'placeholder="e.g. Winter 26"')) +
            '</div>' +
            '<div class="os-sec">Order</div>' +
            '<div class="em-grid">' +
              field('po_no', 'PO No', inp('po_no', cur.po_no)) +
              field('order_qty', 'Order Qty *', inp('order_qty', cur.order_qty, 'inputmode="numeric" class="num"')) +
              field('extra_pct', 'Approved extra %', inp('extra_pct', cur.extra_pct == null ? (L.default_extra_pct == null ? 3 : L.default_extra_pct) : cur.extra_pct, 'inputmode="decimal" class="num"')) +
              field('ship_date', 'Ship date', inp('ship_date', cur.ship_date, 'type="date"')) +
              field('status', 'Status', sel('status', '<option value="running"' + (cur.status !== 'closed' ? ' selected' : '') + '>Running</option><option value="closed"' + (cur.status === 'closed' ? ' selected' : '') + '>Closed</option>')) +
            '</div>' +
            '<div class="os-sec">Process Flow</div>' +
            '<div class="os-flow" id="osFlow"></div>' +
            '<div class="os-sec">Costing</div>' +
            '<div class="em-grid">' +
              field('cm_per_pcs', 'CM $ / pcs *', inp('cm_per_pcs', cur.cm_per_pcs, 'inputmode="decimal" class="num"')) +
              field('fob', 'FOB $ / pcs', inp('fob', cur.fob, 'inputmode="decimal" class="num" placeholder="optional"')) +
              field('sewing_smv', 'Sewing SMV *', inp('sewing_smv', cur.sewing_smv, 'inputmode="decimal" class="num"')) +
              field('finishing_smv', 'Finishing SMV', inp('finishing_smv', cur.finishing_smv, 'inputmode="decimal" class="num"')) +
            '</div>' +
          '</div>' +
          '<div class="em-right"><div class="em-status" id="osStatus"></div></div>' +
        '</div>' +
        '<div class="em-foot"><span class="em-tip">' + (CAN ? '* required · Enter = save · × / Back = close' : 'View only — your role cannot change orders') + '</span>' +
          '<span class="em-added ok" data-saved></span>' +
          (CAN && !isNew ? '<button type="button" class="btn btn-danger os-del">Delete</button>' : '') +
          '<button type="button" class="btn em-cancel">Close</button>' +
          (CAN ? (isNew ? '<button type="button" class="btn os-next">Save &amp; new</button>' : '') + '<button type="button" class="btn btn-primary em-ok">' + (isNew ? 'Save order' : 'Save changes') + '</button>' : '') +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    flow = (cur.flow && cur.flow.length ? cur.flow : CORE).slice();
    drawFlow();
    var box = ov.querySelector('.em-box');
    box.addEventListener('input', render);
    box.addEventListener('input', function () { lastKey = Date.now(); autoStart(); });
    box.addEventListener('change', autoStart);
    box.addEventListener('change', render);
    ov.querySelector('.em-x').onclick = close;
    ov.querySelector('.em-cancel').onclick = close;
    if (window.ERPpop && !reopen) ERPpop.open(closeNow);
    if (CAN) {
      ov.querySelector('.em-ok').onclick = function () { save(false); };
      var nx = ov.querySelector('.os-next'); if (nx) nx.onclick = function () { save(true); };
      var dl = ov.querySelector('.os-del'); if (dl) dl.onclick = del;
    }
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); }                  // Esc does not close (× / Close / Back do)
      if (e.key === 'Enter' && CAN && e.target.tagName === 'INPUT') { e.preventDefault(); save(false); }
    });
    render();
    setTimeout(function () { var first = box.querySelector(isNew ? '[data-k=buyer_id]' : '[data-k=order_qty]'); if (first) first.focus(); }, 40);
  }

  /* auto-save: a changed order left open is saved by itself after 5 minutes */
  var autoAt = 0, autoT = null, lastKey = 0;
  function autoStop() { autoAt = 0; clearInterval(autoT); autoT = null; }
  function autoStart() {
    if (autoAt || !CAN || !ov) return;
    autoAt = Date.now() + 5 * 60 * 1000;
    autoT = setInterval(function () {
      if (!ov) { autoStop(); return; }
      var tip = ov.querySelector('.em-tip'), left = autoAt - Date.now(), s = Math.max(0, Math.ceil(left / 1000));
      if (tip) tip.innerHTML = '* required · Enter = save · × / Back = close · <b class="rg-auto">auto-save in ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '</b>';
      if (left > 0 || Date.now() - lastKey < 15000 || document.querySelector('.dp-pop.on, .pu-dlg')) return;
      autoAt = Date.now() + 60000;
      save(false);
    }, 1000);
  }
  /* closing: the list behind is refreshed (only if something was saved) at the same scroll place */
  function closeNow() {
    autoStop();
    if (ov) { ov.remove(); ov = null; }
    if (changed) { changed = false; if (window.ERPkeep) ERPkeep(); location.reload(); }
  }
  function close() { if (!ov) return; if (window.ERPpop) ERPpop.close(); else closeNow(); }
  /* swap the pop-up's content without closing it (after Save & new / a new order saved) */
  function reopenWith(row) { autoStop(); if (ov) { ov.remove(); ov = null; } open(row, true); }
  function get(k) { var el = ov && ov.querySelector('[data-k="' + k + '"]'); return el ? el.value : ''; }

  function render() {
    var box = document.getElementById('osStatus'); if (!box) return;
    var qty = n(get('order_qty')), ex = n(get('extra_pct')), q2 = Math.round(qty * (1 + ex / 100));
    var cm = n(get('cm_per_pcs')), smv = n(get('sewing_smv')), fob = n(get('fob'));
    var bsel = ov.querySelector('[data-k=buyer_id]'), btxt = bsel && bsel.value ? bsel.options[bsel.selectedIndex].text : '—';
    var h = '<div class="em-ohead"><b>' + esc(btxt) + '</b><span>' + esc(get('style_no') || 'new style') + (get('color') ? ' · ' + esc(get('color')) : '') + '</span>' +
      '<em class="' + (get('status') === 'closed' ? 'closed' : 'run') + '">' + esc(get('status') || 'running') + '</em></div>' +
      '<div class="em-kv">' +
        '<div><span>Order Qty</span><b>' + f0(qty) + '</b></div>' +
        '<div><span>Approved extra</span><b>+' + (ex || 0) + '%</b></div>' +
        '<div class="strong"><span>Order Qty + ' + (ex || 0) + '%</span><b>' + f0(q2) + '</b></div>' +
      '</div>' +
      '<div class="em-kv">' +
        '<div><span>Order CM value</span><b>$' + f2(qty * cm) + '</b></div>' +
        '<div class="money"><span>Order FOB value</span><b>' + (fob ? '$' + f2(qty * fob) : '—') + '</b></div>' +
        '<div><span>CM share of FOB</span><b>' + (fob ? (cm * 100 / fob).toFixed(1) + '%' : '—') + '</b></div>' +
      '</div>' +
      '<div class="em-kv">' +
        '<div><span>Sewing minutes</span><b>' + f0(qty * smv) + '</b></div>' +
        '<div><span>CM per minute</span><b>' + (smv ? '$' + (cm / smv).toFixed(4) : '—') + '</b></div>' +
        '<div><span>FOB per minute</span><b>' + (smv && fob ? '$' + (fob / smv).toFixed(4) : '—') + '</b></div>' +
      '</div>';
    if (cur && cur.id) {
      var sewn = cur.produced || 0, pct = q2 ? Math.min(100, sewn * 100 / q2) : 0;
      h += '<div class="em-flow"><div class="em-kv">' +
          '<div><span>Total cut</span><b>' + f0(cur.cut || 0) + '</b></div>' +
          '<div><span>Total sewn</span><b>' + f0(sewn) + '</b></div>' +
          '<div><span>Total poly</span><b>' + f0(cur.poly || 0) + '</b></div></div>' +
        '<div class="em-meter"><i class="done" style="width:' + pct + '%"></i></div>' +
        '<div class="em-meter-l"><span>' + Math.round(pct) + '% sewn</span><span>' + f0(q2) + '</span></div>' +
        '<div class="em-kv" style="margin-top:8px"><div><span>Total shipped</span><b>' + f0(cur.shipped || 0) + '</b></div>' +
          '<div><span>Ship balance (order qty)</span><b class="' + (qty - (cur.shipped || 0) < 0 ? 'sv-neg' : '') + '">' + f0(qty - (cur.shipped || 0)) + '</b></div>' +
          '<div><span>Shipped value</span><b>' + (fob ? '$' + f2((cur.shipped || 0) * fob) : '—') + '</b></div></div></div>' +
        '<div class="em-after ' + (q2 - sewn < 0 ? 'over' : 'ok') + '"><span>Sewing balance</span><b></b><span>pcs</span><b class="big">' + f0(q2 - sewn) + '</b></div>';
      if (cur.produced && CAN) h += '<div class="em-warn soft">ⓘ Changing CM or SMV is recorded in the order history; saved production rows keep their own CM / SMV.</div>';
    } else {
      h += '<div class="em-empty sm">A new style becomes available on the Cutting, Input, Sewing and Finishing screens as soon as it is saved.</div>';
    }
    box.innerHTML = h;
  }

  function payload() {
    var p = { id: cur && cur.id };
    ['buyer_id', 'style_no', 'color', 'item_id', 'merchandiser_id', 'season', 'po_no', 'order_qty', 'extra_pct',
     'ship_date', 'status', 'cm_per_pcs', 'fob', 'sewing_smv', 'finishing_smv'].forEach(function (k) { p[k] = get(k); });
    p.process_flow = flow.join(',');
    return p;
  }

  function save(again) {
    var p = payload(), miss = [];
    if (!p.buyer_id) miss.push('Buyer'); if (!p.style_no.trim()) miss.push('Style No'); if (!p.item_id) miss.push('Item');
    if (!n(p.order_qty)) miss.push('Order Qty'); if (!n(p.cm_per_pcs)) miss.push('CM'); if (!n(p.sewing_smv)) miss.push('Sewing SMV');
    if (miss.length) { window.ShToast && ShToast('Please fill: ' + miss.join(', ') + '.', 'warn', 'Missing information'); return; }
    var btn = ov.querySelector('.em-ok'); btn.classList.add('is-busy'); btn.disabled = true;
    fetch('/order-sheet/api/save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        btn.classList.remove('is-busy'); btn.disabled = false;
        if (!d.ok) { window.ShToast && ShToast(d.message || 'Could not save.', 'error', 'Not saved'); return; }
        changed = true; autoStop();
        window.ShToast && ShToast(d.message, 'ok', 'Saved');
        var b = (L.buyer_names || [])[(L.buyers || []).map(String).indexOf(String(p.buyer_id))];
        if (again) { reopenWith(null); }
        else if (!cur.id) { p.id = d.id; p.buyer = b; p.flow = flow.slice(); reopenWith(p); }   // the new order is now open for editing
        else { p.flow = flow.slice(); p.buyer = b; cur = p; }
        var sv = ov && ov.querySelector('[data-saved]'); if (sv) sv.textContent = '✓ ' + d.message;
      })
      .catch(function () { btn.classList.remove('is-busy'); btn.disabled = false; window.ShToast && ShToast('Network error — please try again.', 'error', 'Not saved'); });
  }

  function del() {
    var go = window.ShConfirm ? ShConfirm('Delete the order ' + (cur.style_no || '') + '? This cannot be undone.', { title: 'Delete order?', yes: 'Delete', kind: 'danger' }) : Promise.resolve(confirm('Delete?'));
    go.then(function (ok) {
      if (!ok) return;
      fetch('/order-sheet/api/' + cur.id + '/delete', { method: 'POST', credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) { window.ShToast && ShToast(d.message, 'error', 'Not deleted'); return; }
          try { sessionStorage.setItem('osToast', d.message); } catch (e) {}
          changed = true; close();
        });
    });
  }

  // ---------- process flow editor ----------
  var CORE = ['cutting', 'input', 'sewing', 'poly', 'ship'], canEdit = CAN;
  var PROC = L.processes || [];
  var flow = CORE.slice();
  var pinfo = function (c) { for (var i = 0; i < PROC.length; i++) if (PROC[i].code === c) return PROC[i]; return { code: c, name: c, kind: CORE.indexOf(c) >= 0 ? 'core' : 'outside', sort_order: 75 }; };
  var isCore = function (c) { return CORE.indexOf(c) >= 0 || c === 'finin' || c === 'pack'; };
  var CORE_ICO = { cutting: '✂', input: '⇥', sewing: '⌁', poly: '▣', ship: '⛴' };

  function drawFlow() {
    var el = ov && ov.querySelector('#osFlow'); if (!el) return;
    var CAN = canEdit && !cur.flow_lock;                    // the route of an Order Entry order is set by the merchant there
    var h = '<div class="osf-line">' + flow.map(function (c, i) {
      var p = pinfo(c), core = isCore(c);
      return (i ? '<span class="osf-arrow">→</span>' : '') +
        '<span class="osf-step ' + (core ? 'core' : 'out') + '" data-c="' + esc(c) + '">' +
          (core ? '<i>' + (CORE_ICO[c] || '•') + '</i>' : '<i>⇄</i>') + esc(p.name) +
          (!core && CAN ? '<button type="button" data-mv="-1" title="Move earlier">‹</button><button type="button" data-mv="1" title="Move later">›</button>' +
                          '<button type="button" data-rm title="Remove from the flow">×</button>' : '') +
        '</span>';
    }).join('') + '</div>';
    if (CAN) {
      var avail = PROC.filter(function (p) { return p.kind === 'outside' && flow.indexOf(p.code) < 0; });
      h += '<div class="osf-add"><span>Add outside work:</span>' + avail.map(function (p) {
        return '<button type="button" class="osf-btn" data-add="' + esc(p.code) + '">＋ ' + esc(p.name) + '</button>'; }).join('') +
        '<span class="osf-custom"><input type="text" placeholder="Custom e.g. Smocking" maxlength="40"><button type="button" class="osf-btn new" data-new>＋ Add custom</button></span></div>';
    }
    if (cur.flow_lock) { el.innerHTML = h + '<div class="osf-hint">Set by Merchandising in Order Entry (Order Process). Change it there.</div>'; return; }
    h += '<div class="osf-hint">' + (flow.length > 5 ? 'Each step can only take what the step before it has finished — e.g. Input ≤ ' +
      esc(pinfo(flow[flow.indexOf('input') - 1]).name) + ' received, Poly ≤ ' + esc(pinfo(flow[flow.indexOf('poly') - 1]).name) + (isCore(flow[flow.indexOf('poly') - 1]) ? ' output' : ' received') + '.'
      : 'Standard flow. Add Print, Embroidery, Wash … if this style goes outside, then move it with ‹ › to the right place.') + '</div>';
    el.innerHTML = h;
  }

  function moveStep(c, dir) {
    var i = flow.indexOf(c); if (i < 0) return;
    var a = flow.slice(); a.splice(i, 1);
    var j = i + dir;
    // never before cutting or after ship
    j = Math.max(1, Math.min(a.length - 1, j));
    // nothing between input and sewing: jump over that gap
    var ii = a.indexOf('input');
    if (j === ii + 1) j = dir < 0 ? ii : ii + 2;
    a.splice(j, 0, c);
    flow = a; drawFlow(); autoStart();
  }
  function addStep(c) {
    if (flow.indexOf(c) >= 0) return;
    var so = pinfo(c).sort_order || 75, at = flow.length - 1;
    for (var i = 1; i < flow.length; i++) { if (isCore(flow[i]) && (pinfo(flow[i]).sort_order || 0) > so) { at = i; break; } }
    if (flow[at] === 'sewing') at = flow.indexOf('sewing') + 1;      // not between input and sewing
    flow.splice(at, 0, c); drawFlow(); autoStart();
  }
  function addCustom(inp) {
    var name = (inp.value || '').trim();
    if (name.length < 2) { inp.focus(); return; }
    fetch('/order-sheet/api/processes', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { window.ShToast && ShToast(d.message, 'warn', 'Not added'); return; }
        PROC = d.processes || PROC; L.processes = PROC;
        addStep(d.code);
        window.ShToast && ShToast(d.message, 'ok', 'Process flow');
      });
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest && e.target.closest('#osFlow'); if (!f || !CAN || cur.flow_lock) return;
    var st = e.target.closest('.osf-step'), b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-mv')) moveStep(st.dataset.c, +b.getAttribute('data-mv'));
    else if (b.hasAttribute('data-rm')) { flow.splice(flow.indexOf(st.dataset.c), 1); drawFlow(); autoStart(); }
    else if (b.hasAttribute('data-add')) addStep(b.getAttribute('data-add'));
    else if (b.hasAttribute('data-new')) addCustom(b.parentNode.querySelector('input'));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.closest && e.target.closest('.osf-custom')) { e.preventDefault(); e.stopPropagation(); addCustom(e.target); }
  }, true);

  // ---------- wiring ----------
  var nb = document.querySelector('[data-order-new]');
  if (nb) nb.addEventListener('click', function () { open(null); });
  document.addEventListener('keydown', function (e) { if (CAN && e.altKey && (e.key === 'n' || e.key === 'N')) { e.preventDefault(); open(null); } });
  var table = document.querySelector('.os-table');
  if (table) table.addEventListener('click', function (e) {
    if (e.target.closest('a,button,input')) return;
    var tr = e.target.closest('tbody tr[data-row]'); if (!tr) return;
    try { open(JSON.parse(tr.getAttribute('data-row'))); } catch (x) {}
  });
  try {
    var m = sessionStorage.getItem('osToast');
    if (m) { sessionStorage.removeItem('osToast'); window.ShToast && ShToast(m, 'ok', 'Saved'); }
    if (sessionStorage.getItem('osAgain')) { sessionStorage.removeItem('osAgain'); setTimeout(function () { open(null); }, 300); }
  } catch (e) {}
})();


/* Import Excel: buyer / item names that are not exact but look like an existing one are shown first -
   the user confirms the right one from the list, then the import runs. */
(function () {
  'use strict';
  var form = document.querySelector('form.os-imp'); if (!form) return;
  var inp = form.querySelector('input[type=file]'); if (!inp) return;
  var hid = document.createElement('input'); hid.type = 'hidden'; hid.name = 'resolve'; hid.value = '{}'; form.appendChild(hid);
  inp.addEventListener('change', function () {
    if (!inp.files || !inp.files.length) return;
    fetch('/order-sheet/import-check', { method: 'POST', credentials: 'same-origin', body: new FormData(form) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { window.ShToast && ShToast(d.message || 'Could not read that file.', 'error', 'Import'); inp.value = ''; return; }
        if (!d.suggest || !d.suggest.length || !window.openMatchSuggest) { form.submit(); return; }
        window.openMatchSuggest(d.suggest, function (ans) {
          var out = {};
          Object.keys(ans).forEach(function (k) { out[k] = ans[k].type === 'pick' ? ans[k].id : 0; });   // 0 = create as new
          hid.value = JSON.stringify(out);
          form.submit();
        }, function () { inp.value = ''; });
      })
      .catch(function () { form.submit(); });
  });
})();
