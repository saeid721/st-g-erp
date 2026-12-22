/* ST G-ERP - premium calendar for every <input type="date">.
   The input keeps its normal yyyy-mm-dd value (forms and scripts work as before);
   only the picker is replaced. Week starts Saturday, Friday is the weekly holiday.
   Click / focus = open · arrows = move · PgUp/PgDn = month · Enter = pick · Esc = close */
(function () {
  'use strict';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  var pop = null, inp = null, view = null, cursor = null, mode = 'days';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function same(a, b) { return a && b && a.getTime() === b.getTime(); }
  function allowed(d) {
    var mn = parse(inp.min), mx = parse(inp.max);
    return !(mn && d < mn) && !(mx && d > mx);
  }

  function build() {
    pop = document.createElement('div');
    pop.className = 'dp-pop';
    pop.setAttribute('role', 'dialog');
    pop.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep focus in the input
    pop.addEventListener('click', onClick);
    document.body.appendChild(pop);
  }

  function render() {
    var y = view.getFullYear(), m = view.getMonth(), sel = parse(inp.value), t = today(), h = '';
    h += '<div class="dp-h"><button type="button" class="dp-nav" data-nav="-1" aria-label="Previous">‹</button>' +
         '<button type="button" class="dp-title" data-mode="' + (mode === 'days' ? 'months' : 'days') + '">' +
         (mode === 'days' ? MONTHS[m] + ' <b>' + y + '</b>' : '<b>' + y + '</b>') + '</button>' +
         '<button type="button" class="dp-nav" data-nav="1" aria-label="Next">›</button></div>';
    if (mode === 'days') {
      h += '<div class="dp-wd">' + WD.map(function (w, i) { return '<span' + (i === 6 ? ' class="fri"' : '') + '>' + w + '</span>'; }).join('') + '</div><div class="dp-grid">';
      var first = new Date(y, m, 1), off = (first.getDay() + 1) % 7, start = addDays(first, -off);
      for (var i = 0; i < 42; i++) {
        var d = addDays(start, i), c = ['dp-d'];
        if (d.getMonth() !== m) c.push('out');
        if (d.getDay() === 5) c.push('fri');
        if (same(d, t)) c.push('today');
        if (same(d, sel)) c.push('sel');
        if (same(d, cursor)) c.push('cur');
        var ok = allowed(d);
        h += '<button type="button" class="' + c.join(' ') + '" data-d="' + iso(d) + '"' + (ok ? '' : ' disabled') + '>' + d.getDate() + '</button>';
      }
      h += '</div>';
    } else {
      h += '<div class="dp-months">' + MONTHS.map(function (n, i) {
        var c = 'dp-m' + (sel && sel.getFullYear() === y && sel.getMonth() === i ? ' sel' : '') + (t.getFullYear() === y && t.getMonth() === i ? ' today' : '');
        return '<button type="button" class="' + c + '" data-m="' + i + '">' + n.slice(0, 3) + '</button>';
      }).join('') + '</div>';
    }
    var yest = addDays(t, -1);
    h += '<div class="dp-f">' +
      '<button type="button" class="dp-q" data-d="' + iso(t) + '"' + (allowed(t) ? '' : ' disabled') + '>Today</button>' +
      '<button type="button" class="dp-q" data-d="' + iso(yest) + '"' + (allowed(yest) ? '' : ' disabled') + '>Yesterday</button>' +
      '<span class="dp-sp"></span>' +
      (inp.required ? '' : '<button type="button" class="dp-q ghost" data-clear="1">Clear</button>') +
      '</div>';
    pop.innerHTML = h;
  }

  function place() {
    var r = inp.getBoundingClientRect(), w = pop.offsetWidth, ht = pop.offsetHeight;
    var top = r.bottom + 6, left = r.left;
    if (top + ht > window.innerHeight - 8 && r.top - ht - 6 > 8) top = r.top - ht - 6;
    if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
    pop.style.top = Math.max(8, top) + 'px';
    pop.style.left = Math.max(8, left) + 'px';
  }

  function open(el) {
    if (el.disabled || el.readOnly) return;
    if (!pop) build();
    inp = el; mode = 'days';
    var sel = parse(el.value) || today();
    view = new Date(sel.getFullYear(), sel.getMonth(), 1);
    cursor = sel;
    render();
    pop.classList.add('on');
    place();
  }
  function close() { if (pop) pop.classList.remove('on'); inp = null; }

  function pick(s) {
    if (!inp) return;
    inp.value = s;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  }

  function onClick(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.nav) {
      var n = +b.dataset.nav;
      view = mode === 'days' ? new Date(view.getFullYear(), view.getMonth() + n, 1) : new Date(view.getFullYear() + n, view.getMonth(), 1);
    } else if (b.dataset.mode) { mode = b.dataset.mode; }
    else if (b.dataset.m) { view = new Date(view.getFullYear(), +b.dataset.m, 1); mode = 'days'; }
    else if (b.dataset.clear) { pick(''); return; }
    else if (b.dataset.d) { pick(b.dataset.d); return; }
    render(); place();
  }

  // ---------- wiring (works for inputs added later, e.g. inside pop-ups) ----------
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('input[type=date]');
    if (el) { e.preventDefault(); if (inp !== el) open(el); return; }
    if (pop && !pop.contains(e.target)) close();
  }, true);
  document.addEventListener('focusin', function (e) {
    if (e.target.matches && e.target.matches('input[type=date]') && inp !== e.target) open(e.target);
  });
  document.addEventListener('focusout', function (e) {
    if (inp && e.target === inp) setTimeout(function () { if (inp && document.activeElement !== inp) close(); }, 120);
  });
  document.addEventListener('keydown', function (e) {
    if (!inp || !pop || !pop.classList.contains('on') || e.target !== inp) return;
    var k = e.key, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
    if (step && !e.altKey) {
      e.preventDefault(); e.stopPropagation();
      var nx = addDays(cursor, step); if (!allowed(nx)) return;
      cursor = nx; view = new Date(nx.getFullYear(), nx.getMonth(), 1); mode = 'days'; render();
    } else if (k === 'PageUp' || k === 'PageDown') {
      e.preventDefault();
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + (k === 'PageUp' ? -1 : 1), Math.min(cursor.getDate(), 28));
      view = new Date(cursor.getFullYear(), cursor.getMonth(), 1); render();
    } else if (k === 'Enter' && cursor && allowed(cursor) && iso(cursor) !== inp.value) {
      e.preventDefault(); e.stopPropagation(); pick(iso(cursor));
    } else if (k === 'Escape') { e.stopPropagation(); close(); }
  }, true);
  // typing a date by hand keeps the calendar in step
  document.addEventListener('input', function (e) {
    if (inp && e.target === inp && pop) { var d = parse(inp.value); if (d) { cursor = d; view = new Date(d.getFullYear(), d.getMonth(), 1); render(); } }
  });
  window.addEventListener('resize', function () { if (inp) place(); });
  window.addEventListener('scroll', function () { if (inp) place(); }, true);
})();
