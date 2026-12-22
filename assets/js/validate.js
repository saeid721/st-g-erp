/* Pre-save validation: an invalid row is marked red, explains the problem,
   and the save is blocked until it is fixed or deleted. */
(function () {
  'use strict';
  var table = document.querySelector('table[data-stage]');
  if (!table) return;
  var stage = table.dataset.stage;
  var _bal = null;

  function bal() {
    if (!window.__ERP_BAL) {
      var el = document.getElementById('balance-data');
      try { window.__ERP_BAL = el ? JSON.parse(el.textContent) : { orders: {}, lines: {} }; }
      catch (e) { window.__ERP_BAL = { orders: {}, lines: {} }; }
    }
    return window.__ERP_BAL;
  }

  function n(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function qty(tr) { var e = tr.querySelector('[data-role="qty"]'); return e ? n(e.value) : 0; }
  function orig(tr) { return n(tr.dataset.orig); }
  function fmt(x) { return Math.round(x).toLocaleString(); }

  // same rule as the server (erp/validators.check): only an INCREASE beyond the limit is refused,
  // so a saved row that is left as it is never blocks the other rows of the day from being saved
  function check(tr) {
    var ss = tr.querySelector('[data-role="style"]');
    var oid = tr.dataset.orderId || (ss ? ss.value : '');
    if (!oid) return '';                       // empty row, nothing to check
    var B = bal(), o = B.orders[String(oid)];
    if (!o && stage !== 'sewing') return '';    // no numbers for this style in the page: the server checks it on Save
    o = o || {};
    var q = qty(tr), o0 = orig(tr);

    var ST = { cutting: 'Cutting', input: 'Input', sewing: 'Sewing' }[stage];
    if (ST && q > o0 && o.flow && o.flow.indexOf(stage) < 0) return ST + ' is not a step of this order (Order Entry → Order Process).';
    if (stage === 'cutting') {
      var allowed = o.allowed || 0;
      if (!allowed) return '';
      var cut = (o.cutting || 0) - o0 + q;
      if (q > o0 && cut > allowed) {
        return 'Cutting ' + fmt(cut) + ' pcs is over the allowed ' + fmt(allowed) +
               ' (order ' + fmt(o.order_qty || 0) + ' + ' + (o.extra_pct || 0) + '%). Max now: ' + fmt(allowed - ((o.cutting || 0) - o0)) + ' pcs.';
      }
    } else if (stage === 'input') {
      var cutT = o.input_cap != null ? o.input_cap : (o.cutting || 0);
      var srcI = o.input_src || 'total cutting';
      var inp = (o.input || 0) - o0 + q;
      if (q > o0 && inp > cutT) {
        return 'Input ' + fmt(inp) + ' pcs is more than ' + srcI + ' ' + fmt(cutT) + '. Max now: ' + fmt(cutT - ((o.input || 0) - o0)) + ' pcs.';
      }
    } else if (stage === 'sewing') {
      var le = tr.querySelector('[data-role="line"]');
      var lid = tr.dataset.lineId || (le ? le.value : '');
      if (!lid) return '';
      var lt = B.lines[String(lid) + ':' + String(oid)];
      if (!lt) return '';                        // pair not in the page: the server checks it on Save
      var cap = lt.cap != null ? lt.cap : (lt.input || 0);
      var sewn = (lt.output || 0) - o0 + q;
      if (q > o0 && sewn > cap) {
        return 'Sewing ' + fmt(sewn) + ' pcs is more than ' + (lt.cap != null ? 'the pieces left for this line ' : 'this line\'s input ') + fmt(cap) + '. Max now: ' + fmt(cap - ((lt.output || 0) - o0)) + ' pcs.';
      }
    } else if (stage === 'finishing' && o.ext) {
      return checkFin(tr, o, q, o0);
    } else if (stage === 'finishing') {
      var outT = o.poly_cap != null ? o.poly_cap : (o.output || 0);
      var srcP = o.poly_src || 'sewing output';
      var poly = (o.poly || 0) - o0 + q;
      if (q > o0 && poly > outT) {
        return 'Finishing ' + fmt(poly) + ' pcs is more than ' + srcP + ' ' + fmt(outT) + '. Max now: ' + fmt(outT - ((o.poly || 0) - o0)) + ' pcs.';
      }
    }
    return '';
  }

  /* orders with Finishing Input / Pack: every box against the step before it (erp/validators.check_finishing) */
  function checkFin(tr, o, q, o0) {
    var v = function (k) { var e = tr.querySelector('[data-field="' + k + '"]'); return e ? n(e.value) : 0; };
    var now = { finin: v('today_finishing_rcv'), poly: q, pack: v('today_pack'), ship: v('today_ship') };
    var was = { finin: n(tr.dataset.origRcv), poly: o0, pack: n(tr.dataset.origPack), ship: n(tr.dataset.origShip) };
    var sum = { finin: o.rcv || 0, poly: o.poly || 0, pack: o.pack || 0, ship: o.ship || 0 };
    var NM = { finin: 'Finishing RCV', poly: 'Poly', pack: 'Pack', ship: 'Shipment' }, fl = o.flow;
    for (var z in NM) if (fl.indexOf(z) < 0 && now[z] > was[z]) return NM[z] + ' is not a step of this order - leave it empty.';
    for (var i = 0; i < fl.length; i++) {
      var s = fl[i]; if (!NM[s]) continue;
      var p = fl[i - 1], tot = sum[s] - was[s] + now[s], cap, src;
      if (NM[p]) { cap = sum[p] - was[p] + now[p]; src = NM[p]; }
      else if (o.caps && o.caps[s]) { cap = o.caps[s][0]; src = o.caps[s][1]; }
      else continue;
      var before = Math.max(0, sum[s] - (NM[p] ? sum[p] : cap));
      if (tot > cap && tot - cap > before) return NM[s] + ' ' + fmt(tot) + ' pcs is more than ' + src + ' ' + fmt(cap) + '. Max now: ' + fmt(Math.max(0, cap - (sum[s] - was[s]))) + ' pcs.';
    }
    return '';
  }

  function mark(tr, msg) {
    if (msg) {
      tr.classList.add('bad-row');
      tr.dataset.err = msg;
      tr.title = msg;
      var c = tr.querySelector('[data-role="qty"]');
      if (c) c.title = msg;
    } else {
      tr.classList.remove('bad-row');
      delete tr.dataset.err;
      tr.removeAttribute('title');
    }
  }

  function banner(list) {
    var b = document.getElementById('val-banner');
    if (!list.length) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div');
      b.id = 'val-banner';
      b.className = 'val-banner';
      var f = table.closest('form');
      (f || table).parentNode.insertBefore(b, (f || table));
    }
    b.innerHTML = '<b>' + list.length + ' row(s) not saved — fix or delete them:</b><ul>' +
      list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  }

  function run(showBanner) {
    var bad = [];
    Array.prototype.forEach.call(table.tBodies[0].rows, function (tr, i) {
      var msg = check(tr);
      mark(tr, msg);
      if (msg) bad.push('Row ' + (i + 1) + ': ' + msg);
    });
    if (showBanner) banner(bad);
    return bad.length;
  }

  /* live: clear the red as soon as the value is corrected */
  table.addEventListener('input', function (e) {
    if (!e.target.matches('[data-role="qty"]')) return;
    var tr = e.target.closest('tr');
    if (tr) mark(tr, check(tr));
  });

  var form = table.closest('form');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    var bad = run(true);
    if (bad) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (window.ShToast) ShToast(bad + ' row(s) are over the limit (marked red). Fix or delete them, then press Save again.', 'error', 'Not saved');
      var first = table.querySelector('tr.bad-row');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
  }, true);
})();
