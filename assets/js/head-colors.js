/* ST G-ERP - colour-coded headings.
   1) Every sidebar group gets its own colour (icons, active pill, page tile, section titles).
   2) Table column headers are coloured by what the column means:
      identity = slate · today / qty = indigo · cumulative = teal · balance / WIP = amber
      money = emerald · efficiency / SMV / % = violet. The TOTAL row gets the matching light tint. */
(function () {
  'use strict';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 1. section colours ---------- */
  var SEC = [
    [/dashboard/, 'dash'], [/data entry/, 'entry'], [/register/, 'reg'], [/report/, 'rep'],
    [/efficien/, 'eff'], [/^ie\b|sam/, 'ie'], [/master/, 'mst'], [/admin|setting/, 'adm']
  ];
  function secOf(txt) {
    txt = (txt || '').toLowerCase();
    for (var i = 0; i < SEC.length; i++) if (SEC[i][0].test(txt)) return SEC[i][1];
    return 'dash';
  }
  $$('.sidebar .ng').forEach(function (g) {
    var h = g.querySelector('.ng-h span') || g.querySelector('.ng-h');
    g.setAttribute('data-sec', secOf(h ? h.textContent : ''));
  });
  $$('.sidebar a.nav-item, .sidebar .nav a').forEach(function (a) {
    if (!a.closest('.ng')) a.setAttribute('data-sec', a.classList.contains('nav-plan') ? 'plan' : 'dash');
  });
  var act = document.querySelector('.sidebar a.nav-item.active, .sidebar .nav a.active');
  var sec = act ? (act.closest('.ng') ? act.closest('.ng').getAttribute('data-sec') : (act.getAttribute('data-sec') || 'dash')) : null;
  if (!sec) {
    var P = location.pathname, BY = [[/^\/(settings|verification)/, 'adm'], [/^\/masters/, 'mst'], [/^\/registers|^\/production\/wip/, 'reg'],
      [/^\/reports/, 'rep'], [/^\/efficiency/, 'eff'], [/^\/ie\//, 'ie'], [/^\/planning/, 'plan'], [/^\/production|^\/order-sheet/, 'entry']];
    sec = 'dash';
    for (var i = 0; i < BY.length; i++) if (BY[i][0].test(P)) { sec = BY[i][1]; break; }
  }
  document.body.setAttribute('data-sec', sec);

  /* ---------- 2. column header colours ---------- */
  var RULES = [
    ['h-id', /date|start|status|remark|root cause|next style/],
    ['h-qty', /order \+|^\d{1,2}-\d{1,2}$|^ot |day out|^mp$|tgt|qc/],
    ['h-cum', /^cutting$|^sewing$|^finishing$/],
    ['h-bal', /balance|\bbal\b|bal\.|wip|backlog|backload|ready for|progress|remain|short|excess|variance|in-?hand/],
    ['h-money', /\$|\bcm\b|fob|cost|profit|p\/l|value|earn|price|rate/],
    ['h-cum', /^total|cumulative|\bcum\b|^cut$|^sewn$|^poly$|ship qty|mtd|ytd/],
    ['h-qty', /today|day output|qty|target|output|input|\bcut\b|poly|ship|rcv|operator|helper|manpower|\bop\b|\bhp\b|\bot\b|^\d\d-\d\d$|pcs|production/],
    ['h-eff', /eff|%|smv|sam|achiev|rank|minute|\bmin\b|hour|avg/]
  ];
  function classify(t) {
    t = (t || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!t || t === '#') return 'h-id';
    for (var i = 0; i < RULES.length; i++) if (RULES[i][1].test(t)) return RULES[i][0];
    return 'h-id';
  }
  // sticky header rows: each row sits right under the one above it (header height is no longer fixed)
  function stick(tb) {
    var top = 0;
    $$('tr', tb.tHead).forEach(function (r) {
      Array.prototype.forEach.call(r.cells, function (c) { c.style.top = top + 'px'; });
      top += r.getBoundingClientRect().height;
    });
  }
  window.addEventListener('resize', function () { $$('table.grid.hc').forEach(stick); });
  $$('table.grid').forEach(function (tb) {
    if (!tb.tHead || tb.closest('.premium, .frep')) return;
    var heads = $$('tr', tb.tHead).filter(function (r) { return !r.classList.contains('frow') && !r.classList.contains('totrow'); });
    if (!heads.length) return;
    var last = heads[heads.length - 1], map = [];
    heads.forEach(function (r) {
      $$('th', r).forEach(function (th) { th.classList.add(classify(th.textContent)); });
    });
    // column index -> class (from the last header row, honouring colspan)
    var col = 0;
    Array.prototype.forEach.call(last.cells, function (c) {
      var k = classify(c.textContent);
      for (var j = 0; j < (c.colSpan || 1); j++) map[col++] = k;
    });
    tb.classList.add('hc');
    stick(tb);
    var tot = tb.tHead.querySelector('tr.totrow');
    if (tot) {
      col = 0;
      Array.prototype.forEach.call(tot.cells, function (c) {
        if ((c.colSpan || 1) === 1 && map[col] && col > 0) c.classList.add('t-' + map[col].slice(2));
        col += c.colSpan || 1;
      });
    }
  });
})();

/* ---------- left menu: hide / show (remembered per browser) ---------- */
(function () {
  var btn = document.getElementById('sbToggle');
  if (!btn) return;
  function set(hidden) {
    document.body.classList.toggle('sb-hidden', hidden);
    try { localStorage.setItem('sbHidden', hidden ? '1' : '0'); } catch (e) { /* ignore */ }
    btn.title = hidden ? 'Show the menu (Ctrl+B)' : 'Hide the menu (Ctrl+B)';
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 260);   // charts / sticky headers re-measure
  }
  btn.addEventListener('click', function () { set(!document.body.classList.contains('sb-hidden')); });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); set(!document.body.classList.contains('sb-hidden')); }
  });
})();
