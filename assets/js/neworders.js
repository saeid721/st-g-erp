/* Import popup: when a template contains orders that are not in the Order Sheet,
   ask for Order Qty / CM / SMV in a small sheet that looks like the Order Sheet,
   add them, then continue the import automatically. */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- "did you mean ...?" : names in the file that are not exact but look like one we have ---------- */
  var KIND = { order: 'Style', line: 'Line', buyer: 'Buyer', item: 'Item' };
  window.openMatchSuggest = function (items, done, cancelled) {
    var old = document.querySelector('.nord-wrap'); if (old) old.remove();
    var pct = function (x) { return Math.round(x * 100); };
    var wrap = document.createElement('div');
    wrap.className = 'nord-wrap';
    wrap.innerHTML =
      '<div class="nord-card ms-card" role="dialog" aria-modal="true">' +
        '<div class="nord-h"><div><b>Please confirm these names</b><span>' + items.length +
          ' name' + (items.length > 1 ? 's' : '') + ' in your file ' + (items.length > 1 ? 'are' : 'is') +
          ' not exactly the same as in the ERP. The closest match is already selected — check it, or choose another one from the list.</span></div>' +
          '<button type="button" class="nord-x" aria-label="Close">&times;</button></div>' +
        '<div class="nord-b ms-b">' + items.map(function (it, i) {
          var kindTxt = KIND[it.kind] || 'Name';
          var best = it.candidates[0] ? it.candidates[0].score : 0;
          var pre = best >= 0.75 ? 0 : -1;                               // a weak match is not pre-selected
          var radios = it.candidates.map(function (c, j) {
            var sub = [c.buyer, c.po ? 'PO ' + c.po : '', c.status ? c.status.charAt(0).toUpperCase() + c.status.slice(1) : '',
                       c.qty ? Number(c.qty).toLocaleString('en-US') + ' pcs' : '', c.name || ''].filter(Boolean).join(' · ');
            return '<label class="ms-opt' + (j === pre ? ' on' : '') + '"><input type="radio" name="ms' + i + '" value="pick:' + c.id + '"' + (j === pre ? ' checked' : '') + '>' +
              '<span class="ms-t"><b>' + esc(c.label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
              '<span class="ms-sc ' + (c.score >= 0.9 ? 'hi' : c.score >= 0.75 ? 'mid' : 'lo') + '"><i style="width:' + pct(c.score) + '%"></i><em>' + pct(c.score) + '%</em></span></label>';
          }).join('');
          var none = it.kind === 'line' ? '' :
            '<label class="ms-opt ms-none' + (pre < 0 ? ' on' : '') + '"><input type="radio" name="ms' + i + '" value="new"' + (pre < 0 ? ' checked' : '') + '>' +
            '<span class="ms-t"><b>None of these — ' + (it.kind === 'order' ? 'it is a new order' : 'create it as new') + '</b></span></label>';
          var skip = it.kind === 'buyer' || it.kind === 'item' ? '' :
            '<label class="ms-opt ms-none' + (it.kind === 'line' && pre < 0 ? ' on' : '') + '"><input type="radio" name="ms' + i + '" value="skip"' + (it.kind === 'line' && pre < 0 ? ' checked' : '') + '>' +
            '<span class="ms-t"><b>Skip ' + (it.rows > 1 ? 'these ' + it.rows + ' rows' : 'this row') + '</b></span></label>';
          return '<div class="ms-item" data-i="' + i + '"><div class="ms-file"><span class="ms-kind">' + kindTxt + '</span>' +
            'In your file: <b>' + esc((it.kind === 'order' && it.buyer ? it.buyer + ' · ' : '') + it.style) + '</b>' +
            '<em>' + it.rows + ' row' + (it.rows > 1 ? 's' : '') + '</em></div>' + radios + none + skip + '</div>';
        }).join('') + '</div>' +
        '<div class="nord-f"><span class="nord-msg"></span>' +
          '<button type="button" class="btn nord-cancel">Cancel</button>' +
          '<button type="button" class="btn primary nord-add">Confirm &amp; continue</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var close = function () { wrap.remove(); };
    var cancel = function () { close(); if (typeof cancelled === 'function') cancelled(); };
    wrap.querySelector('.nord-x').onclick = cancel;
    wrap.querySelector('.nord-cancel').onclick = cancel;
    wrap.addEventListener('change', function (e) {
      var lab = e.target.closest('.ms-opt'); if (!lab) return;
      lab.parentNode.querySelectorAll('.ms-opt').forEach(function (l) { l.classList.toggle('on', l === lab); });
    });
    wrap.querySelector('.nord-add').onclick = function () {
      var ans = {};
      wrap.querySelectorAll('.ms-item').forEach(function (box) {
        var it = items[+box.dataset.i], v = (box.querySelector('input:checked') || {}).value || (it.kind === 'line' ? 'skip' : 'new');
        ans[it.key] = v.indexOf('pick:') === 0 ? { type: 'pick', id: +v.slice(5) } : { type: v };
      });
      close();
      if (typeof done === 'function') done(ans);
    };
  };

  window.openNewOrders = function (kind, rows, done) {
    const old = document.querySelector('.nord-wrap');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.className = 'nord-wrap';
    wrap.innerHTML =
      '<div class="nord-card" role="dialog" aria-modal="true">' +
        '<div class="nord-h"><div><b>New order' + (rows.length > 1 ? 's' : '') +
          ' — not in Order Sheet</b><span>' + rows.length +
          ' order mileni. Order Qty, CM ar SMV din — tarpor Order Sheet e add hoye import continue korbe.</span></div>' +
          '<button type="button" class="nord-x" aria-label="Close">&times;</button></div>' +
        '<div class="nord-b"><table class="grid"><thead><tr>' +
          '<th>#</th><th>Buyer</th><th>Style</th><th>Item</th>' +
          '<th class="r">Order Qty</th><th class="r">CM / pc</th><th class="r">SMV</th>' +
        '</tr></thead><tbody>' +
        rows.map(function (r, i) {
          return '<tr data-i="' + i + '">' +
            '<td>' + (i + 1) + '</td>' +
            '<td>' + esc(r.buyer || '—') + '</td>' +
            '<td><b>' + esc(r.style) + '</b></td>' +
            '<td>' + esc(r.item || '') + '</td>' +
            '<td><input class="nord-inp r" data-f="qty" type="number" min="0" step="1" value="' + (r.qty || '') + '"></td>' +
            '<td><input class="nord-inp r" data-f="cm" type="number" min="0" step="0.01" value="' + (r.cm || '') + '"></td>' +
            '<td><input class="nord-inp r" data-f="smv" type="number" min="0" step="0.01" value="' + (r.smv || '') + '"></td>' +
          '</tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<div class="nord-f"><span class="nord-msg"></span>' +
          '<button type="button" class="btn nord-cancel">Cancel</button>' +
          '<button type="button" class="btn primary nord-add">Add &amp; continue import</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    const close = function () { wrap.remove(); };
    wrap.querySelector('.nord-x').onclick = close;
    wrap.querySelector('.nord-cancel').onclick = close;
    // closes only with × / Cancel (a click outside or Esc does not throw the typed values away)
    const first = wrap.querySelector('.nord-inp');
    if (first) first.focus();

    wrap.querySelector('.nord-add').onclick = async function () {
      const btn = this;
      const msg = wrap.querySelector('.nord-msg');
      const out = [];
      wrap.querySelectorAll('tbody tr').forEach(function (tr) {
        const base = rows[Number(tr.dataset.i)] || {};
        const val = function (f) {
          const el = tr.querySelector('[data-f="' + f + '"]');
          const v = parseFloat(String(el.value).replace(/,/g, ''));
          return isNaN(v) ? 0 : v;
        };
        out.push({ buyer: base.buyer || '', style: base.style || '', item: base.item || '',
                   qty: val('qty'), cm: val('cm'), smv: val('smv') });
      });
      const bad = out.filter(function (r) { return !r.qty || !r.cm || !r.smv; });
      if (bad.length) {
        msg.textContent = 'Order Qty, CM ar SMV sob dite hobe (' + bad.length + ' row baki).';
        msg.className = 'nord-msg bad';
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Adding…';
      try {
        const res = await fetch('/production/' + kind + '/new-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rows: out })
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.message || 'Could not add the orders.');
        close();
        if (typeof done === 'function') done(data.created || out.length, data, out);
      } catch (e) {
        msg.textContent = e.message || 'Could not add the orders.';
        msg.className = 'nord-msg bad';
        btn.disabled = false;
        btn.textContent = 'Add & continue import';
      }
    };
  };
})();
