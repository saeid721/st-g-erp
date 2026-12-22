/* The order's documents (PO Sheet, Tech Pack, Measurement) on the later steps: one line of links. Upload stays in Order Entry. */
(function () {
  'use strict';
  if (window.__odocs) return;
  window.__odocs = true;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  function run() {
    document.querySelectorAll('[data-odocs]').forEach(function (box) {
      var u = box.dataset.mid ? 'mid=' + encodeURIComponent(box.dataset.mid)
        : box.dataset.ref ? 'ref=' + encodeURIComponent(box.dataset.ref) + '&company=' + encodeURIComponent(box.dataset.co || '') : '';
      if (!u) return;
      fetch('/order-docs/list?' + u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d.ok || d.legacy) return;                        // orders of the old system have no files here
        box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:0 0 10px;padding:8px 12px;border:1px solid #dfe3e8;border-radius:8px;background:#fff;font-size:13px';
        box.innerHTML = '<b>Order documents</b>' + d.docs.map(function (x) {
          return x.now ? '<a target="_blank" href="/order-docs/file/' + x.now.id + '" title="' + esc(x.now.file_name) + '">' + esc(x.name) +
            (x.now.version > 1 ? ' <small>v' + x.now.version + '</small>' : '') + '</a>' : '<span style="color:#8a94a0">' + esc(x.name) + ' —</span>';
        }).join('');
        box.hidden = false;
      }).catch(function () { /* the page works without this line */ });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
