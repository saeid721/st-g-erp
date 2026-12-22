/* Balance tooltip that appears next to the row being entered,
   showing the buyer + style and the live balance. */
(function () {
  'use strict';
  var _bal = null;
  function BALGET() {
    if (!window.__ERP_BAL) {
      var el = document.getElementById('balance-data');
      try { window.__ERP_BAL = el ? JSON.parse(el.textContent) : { orders: {}, lines: {} }; }
      catch (e) { window.__ERP_BAL = { orders: {}, lines: {} }; }
    }
    return window.__ERP_BAL;
  }

  var tip = null, timer = null;

  function n(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function fmt(x) { return Math.round(x).toLocaleString(); }
  function num(el2) { return el2 ? n(el2.value) : 0; }

  function close() { if (tip) { tip.remove(); tip = null; } }

  function show(tr) {
    close();
    if (document.querySelector('.em-ov')) return;
    var table = tr.closest('table[data-stage]');
    if (!table) return;
    var stage = table.dataset.stage;
    var oid = tr.dataset.orderId || (tr.querySelector('[data-role="style"]') || {}).value || '';
    var t = BALGET().orders[String(oid)];
    if (!oid) return;
    if (!tr.dataset.orderId) tr.dataset.orderId = oid;

    var qtyEl = tr.querySelector('[data-role="qty"]');
    var typed = num(qtyEl);
    var orig = n(tr.dataset.orig);

    var bs = tr.querySelector('[data-role="buyer"]');
    var ss = tr.querySelector('[data-role="style"]');
    var buyerTxt = bs && bs.selectedOptions[0] ? bs.selectedOptions[0].text : '';
    var styleTxt = ss && ss.selectedOptions[0] ? ss.selectedOptions[0].text : '';
    var lineEl = tr.querySelector('[data-role="line"]');
    var lineTxt = lineEl && lineEl.selectedOptions[0] ? lineEl.selectedOptions[0].text : '';

    var o = t || {};
    var rows = [];
    var title = (buyerTxt ? buyerTxt + ' · ' : '') + (styleTxt || '');
    if (lineTxt) title += ' · ' + lineTxt;

    var capV = 0, usedV = 0;
    if (stage === 'cutting') {
      var cut = (o.cutting || 0) - orig + typed; capV = o.allowed || 0; usedV = cut;
      rows.push(['Order Qty', fmt(o.order_qty || 0)]);
      rows.push(['Allowed (+' + (o.extra_pct || 0) + '%)', fmt(o.allowed || 0)]);
      rows.push(['Already cut', fmt((o.cutting || 0) - orig)]);
      rows.push(['This entry', fmt(typed)]);
      rows.push(['Cutting balance', fmt((o.allowed || 0) - cut), true]);
    } else if (stage === 'input') {
      var inp = (o.input || 0) - orig + typed; capV = o.cutting || 0; usedV = inp;
      rows.push(['Total cutting', fmt(o.cutting || 0)]);
      rows.push(['Already input', fmt((o.input || 0) - orig)]);
      rows.push(['This entry', fmt(typed)]);
      rows.push(['Input balance', fmt((o.cutting || 0) - inp), true]);
    } else if (stage === 'sewing') {
      var lid = tr.dataset.lineId || (lineEl || {}).value || '';
      var lt = BALGET().lines[String(lid) + ':' + String(oid)] || {};
      var sew = (lt.output || 0) - orig + typed; capV = lt.input || 0; usedV = sew;
      rows.push(['Line input', fmt(lt.input || 0)]);
      rows.push(['Already sewn', fmt((lt.output || 0) - orig)]);
      rows.push(['This entry', fmt(typed)]);
      rows.push(['Sewing balance', fmt((lt.input || 0) - sew), true]);
    } else if (stage === 'finishing') {
      var poly = (o.poly || 0) - orig + typed; capV = o.output || 0; usedV = poly;
      rows.push(['Sewing output', fmt(o.output || 0)]);
      rows.push(['Already finished', fmt((o.poly || 0) - orig)]);
      rows.push(['This entry', fmt(typed)]);
      rows.push(['Finishing balance', fmt((o.output || 0) - poly), true]);
    }
    if (!rows.length) return;

    tip = document.createElement('div');
    tip.className = 'rowtip';
    var h = document.createElement('div');
    h.className = 'rt-h';
    h.textContent = title;
    tip.appendChild(h);
    rows.forEach(function (r) {
      var d = document.createElement('div');
      d.className = 'rt-r' + (r[2] ? (String(r[1]).indexOf('-') === 0 ? ' bad' : ' ok') : '');
      d.innerHTML = '<span>' + r[0] + '</span><b>' + r[1] + '</b>';
      tip.appendChild(d);
    });
    if (capV > 0) {
      var bar = document.createElement('div'); bar.className = 'rt-bar';
      var pc = Math.min(100, Math.max(0, usedV * 100 / capV));
      bar.innerHTML = '<i class="' + (usedV > capV ? 'over' : '') + '" style="width:' + pc + '%"></i>';
      tip.insertBefore(bar, tip.children[1]);
    }
    document.body.appendChild(tip);

    // sit just under the quantity cell (never on top of the row's buttons)
    var anchor = (qtyEl || tr).getBoundingClientRect();
    var top = anchor.bottom + 6;
    if (top + tip.offsetHeight > window.innerHeight - 12) top = anchor.top - tip.offsetHeight - 6;
    var left = anchor.left + anchor.width / 2 - tip.offsetWidth / 2;
    left = Math.min(window.innerWidth - tip.offsetWidth - 10, Math.max(8, left));
    tip.style.top = Math.max(8, top) + 'px';
    tip.style.left = left + 'px';
  }

  function currentRow() {
    var a = document.activeElement;
    return a && a.closest ? a.closest('table[data-stage] tbody tr') : null;
  }

  document.addEventListener('change', function (e) {
    if (!e.target.matches('select[data-role="style"], select[data-role="buyer"]')) return;
    var tr = e.target.closest('tr');
    if (!tr || document.querySelector('.em-ov')) return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      var q = tr.querySelector('[data-role="qty"]');
      if (q) { q.focus(); }
      show(tr);
    }, 120);
  });

  document.addEventListener('input', function (e) {
    if (!e.target.matches('[data-role="qty"]')) return;
    var tr = e.target.closest('tr');
    if (tr) show(tr);
  });

  document.addEventListener('mousedown', function (e) {
    if (tip && !tip.contains(e.target)) close();
  });
  window.addEventListener('scroll', function () { if (tip) show(currentRow() || document.querySelector('tr')); }, true);
})();
