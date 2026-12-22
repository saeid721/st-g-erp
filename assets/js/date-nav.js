/* ST G-ERP — ‹ › stepper next to every date box.
   Puts a "previous" and a "next" button beside each <input type="date"> and
   <input type="month"> on the page, so the date can be moved one day (or one
   month) without opening the calendar.

   · works for boxes that are drawn later (pop-ups, grids, AJAX redraws)
   · respects min / max — the button greys out at the limit
   · writes the normal value and fires the same input + change events as typing,
     so every page keeps its current behaviour (the plan board, the registers,
     the report filters all react exactly as before)
   · on a plain filter bar (a GET form) it also reloads the page after the
     change, the same way a "Load" click would — nothing to click twice */

(function () {
  'use strict';

  var SEL = 'input[type="date"],input[type="month"]';
  var NO_WRAP = '.dp-pop';                                   // never wrap inside our own calendar
  var NO_GO = '.dp-pop,dialog,.modal,.drawer,.pf-panel,[role="dialog"]';  // never auto-reload here

  /* ---------- small date helpers (local time, no UTC drift) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s || '');
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, m[3] ? +m[3] : 1);
  }
  function isoDay(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isoMonth(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function shift(d, n, months) {
    return months
      ? new Date(d.getFullYear(), d.getMonth() + n, 1)
      : new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }
  function isMonth(el) { return el.type === 'month'; }
  function current(el) { return parseISO(el.value) || today(); }

  function index(d, months) {
    return months ? (d.getFullYear() * 12 + d.getMonth()) : d.getTime();
  }
  function allowed(el, d) {
    var mn = parseISO(el.getAttribute('min')), mx = parseISO(el.getAttribute('max')), m = isMonth(el);
    if (mn && index(d, m) < index(mn, m)) return false;
    if (mx && index(d, m) > index(mx, m)) return false;
    return true;
  }

  /* ---------- write the value the same way a human would ---------- */
  function write(el, d) {
    var v = isMonth(el) ? isoMonth(d) : isoDay(d);
    if (el.value === v) return;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* filter bars are GET forms — reload them so the new date takes effect */
  function autoApply(el) {
    if (el.hasAttribute('onchange') || el.getAttribute('data-dn-stay') === '1') return;
    var f = el.form;
    if (!f || String(f.method || '').toLowerCase() !== 'get') return;
    if (el.closest(NO_GO)) return;
    try {
      if (f.requestSubmit) f.requestSubmit(); else f.submit();
    } catch (e) { /* a page that blocks submission keeps the typed value */ }
  }

  function sync(el) {
    var box = el.closest('.dn-wrap');
    if (!box) return;
    var btns = box.getElementsByClassName('dn-btn');
    if (btns.length < 2) return;
    var base = current(el), m = isMonth(el);
    btns[0].disabled = !allowed(el, shift(base, -1, m));
    btns[1].disabled = !allowed(el, shift(base, 1, m));
  }

  /* From / To pairs.
     · both boxes on the same day (the normal single-day view) -> move both, so the
       arrow really jumps to the previous / next day
     · a real date range -> move only the box that was clicked, but never let it
       cross the other side (that would reload into an empty grid) */
  function partner(el) {
    var f = el.form;
    if (!f || !el.name) return null;
    if (el.name === 'from') return f.querySelector('input[name="to"][type="date"]');
    if (el.name === 'to') return f.querySelector('input[name="from"][type="date"]');
    return null;
  }

  function keepWindow(el, wasSame) {
    var other = partner(el);
    if (!other) return;
    var a = parseISO(el.value), b = parseISO(other.value);
    if (!a || !b) return;
    if (wasSame && wasSame === other.value) { write(other, a); return; }
    if (el.name === 'from' && a > b) write(other, a);
    if (el.name === 'to' && b > a) write(other, b);
  }

  function step(el, dir) {
    var was = el.value;
    var next = shift(current(el), dir, isMonth(el));
    if (!allowed(el, next)) return;
    write(el, next);
    keepWindow(el, was);
    sync(el);
    autoApply(el);
  }

  /* ---------- build the buttons ---------- */
  function makeBtn(dir) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dn-btn';
    b.setAttribute('data-dn', dir < 0 ? '-1' : '1');
    b.tabIndex = -1;
    b.setAttribute('aria-label', dir < 0 ? 'Previous date' : 'Next date');
    b.title = dir < 0 ? 'Previous (Alt+←)' : 'Next (Alt+→)';
    b.textContent = dir < 0 ? '\u2039' : '\u203A';
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });  // keep focus, no label jump
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var box = b.parentNode, el = box && box.querySelector('input');
      if (el && !el.disabled && !el.readOnly) step(el, +b.getAttribute('data-dn'));
    });
    return b;
  }

  function wrap(el) {
    if (!el || el.getAttribute('data-dn-ready') === '1') return;
    if (el.closest(NO_WRAP)) return;
    var par = el.parentElement;
    if (!par) return;
    var tag = String(par.tagName || '').toLowerCase();
    if (tag === 'td' || tag === 'th') return;   // inline grid cells are left alone
    el.setAttribute('data-dn-ready', '1');

    var box = document.createElement('span');
    box.className = 'dn-wrap';
    par.insertBefore(box, el);
    box.appendChild(el);
    box.insertBefore(makeBtn(-1), el);
    box.appendChild(makeBtn(1));

    el.addEventListener('change', function () { sync(el); });
    el.addEventListener('input', function () { sync(el); });
    sync(el);
  }

  /* ---------- Alt + ← / → on a focused date box ---------- */
  document.addEventListener('keydown', function (e) {
    if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    var el = e.target;
    if (!el || el.nodeType !== 1 || !el.matches || !el.matches(SEL)) return;
    e.preventDefault();
    e.stopPropagation();
    step(el, e.key === 'ArrowLeft' ? -1 : 1);
  }, true);

  /* ---------- initial pass + anything drawn later ---------- */
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SEL)) wrap(root);
    if (!root.firstElementChild) return;
    var list = root.querySelectorAll(SEL);
    for (var i = 0; i < list.length; i++) wrap(list[i]);
  }

  function start() {
    scan(document.body || document.documentElement);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var add = muts[i].addedNodes;
        for (var j = 0; j < add.length; j++) scan(add[j]);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.DN = { wrap: wrap, step: step, sync: sync };   // handy for debugging from the console
})();
