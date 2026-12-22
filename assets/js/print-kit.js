/* ST G-ERP - A4 print of any screen with the Shangu letterhead (18-Dec-2026, form-by-form check).
   Adds a black "Print" button to the top bar of every page that has no print layout of its own.
   On print: letterhead + page title + filters in use, the page's tables, signature places, page numbers. */
(function () {
  function ownPrint() {
    if (document.querySelector('.frep, .report-sheet, .fitsheet, .sheet')) return true;
    // a page that prints itself (its own Print button); links to another document's print do not count
    var els = document.querySelectorAll('.content [onclick], .topbar [onclick], .content a[href^="javascript"]');
    for (var i = 0; i < els.length; i++) {
      var e = els[i], oc = (e.getAttribute('onclick') || '') + (e.getAttribute('href') || '');
      if (/print\s*\(/.test(oc)) return true;
    }
    return !!document.querySelector('[data-own-print]');
  }
  function labelOf(el) {
    if (el.id) { var l = document.querySelector('label[for="' + el.id + '"]'); if (l) return l.textContent.trim(); }
    var p = el.closest('label'); if (p) { var t = p.textContent.replace(el.value || '', '').trim(); if (t) return t; }
    return el.getAttribute('placeholder') || el.getAttribute('title') || el.name || '';
  }
  function filters() {
    var out = [], forms = document.querySelectorAll('.content form');
    forms.forEach(function (f) {
      if ((f.getAttribute('method') || 'get').toLowerCase() !== 'get' || f.querySelector('table')) return;
      f.classList.add('pk-hide');
      f.querySelectorAll('input, select').forEach(function (el) {
        var ty = (el.type || '').toLowerCase();
        if (ty === 'hidden' || ty === 'submit' || ty === 'button' || ty === 'reset') return;
        if ((ty === 'checkbox' || ty === 'radio') && !el.checked) return;
        var v = el.tagName === 'SELECT' ? (el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : '') : el.value;
        v = (v || '').trim();
        if (!v || /^(all|--|—|any)\b/i.test(v)) return;
        var k = labelOf(el).replace(/\s+/g, ' ');
        out.push((k ? k + ': ' : '') + (ty === 'checkbox' ? 'yes' : v));
      });
    });
    return out;
  }
  function head() {
    var h = document.querySelector('.topbar h1'), s = document.querySelector('.topbar .sub');
    var ht = h ? (h.querySelector('.pu-ttl > span:last-child') || h) : null;
    document.getElementById('pkTitle').textContent = ht ? ht.textContent.trim() : document.title;
    document.getElementById('pkSub').textContent = s ? s.textContent.trim() : '';
    var d = new Date(), m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    document.getElementById('pkWhen').textContent = ('0' + d.getDate()).slice(-2) + '-' + m[d.getMonth()] + '-' + d.getFullYear() + ' ' +
      ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  // a page that prints itself (Ctrl+P or its own button) and shows no Shangu logo still gets the letterhead (19-Dec-2026)
  function brandOnly() {
    var root = document.documentElement, c = document.querySelector('.content');
    if (root.classList.contains('pk') || !c || !document.getElementById('pkTitle')) return;
    var own = c.querySelectorAll('img[src*="/static/brand/"]');
    for (var i = 0; i < own.length; i++) if (!own[i].closest('.pk-head')) return;
    head();
    root.classList.add('pk-brand');
  }
  function doPrint() {
    head();
    var f = filters();
    document.getElementById('pkFlt').textContent = f.length ? 'Filter: ' + f.join(' · ') : '';
    var wide = 0;
    document.querySelectorAll('.content table').forEach(function (t) { wide = Math.max(wide, t.scrollWidth); });
    var land = wide > 1000;
    var st = document.createElement('style'); st.id = 'pkPage';
    st.textContent = '@page{size:A4 ' + (land ? 'landscape' : 'portrait') + ';margin:9mm 8mm 12mm 8mm;' +
      '@bottom-left{content:"ST G-ERP";font:7.5pt Arial,sans-serif;color:#555}' +
      '@bottom-right{content:"Page " counter(page) " of " counter(pages);font:7.5pt Arial,sans-serif;color:#555}}';
    document.head.appendChild(st);
    var c = document.querySelector('.content'), t = document.getElementById('pkSignT');
    if (c && t) { var sg = t.content.firstElementChild.cloneNode(true); sg.id = 'pkSign'; c.appendChild(sg); }
    document.documentElement.classList.add('pk');
    window.print();
  }
  function done() {
    document.documentElement.classList.remove('pk-brand');
    if (!document.documentElement.classList.contains('pk')) return;
    document.documentElement.classList.remove('pk');
    var st = document.getElementById('pkPage'); if (st) st.remove();
    var sg = document.getElementById('pkSign'); if (sg) sg.remove();
    document.querySelectorAll('.pk-hide').forEach(function (f) { f.classList.remove('pk-hide'); });
  }
  window.addEventListener('beforeprint', brandOnly);
  window.addEventListener('afterprint', done);
  window.shanguKitPrint = doPrint;
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.querySelector('.topbar');
    if (!bar || !document.getElementById('pkTitle') || ownPrint()) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'no-print pk-btn'; b.textContent = 'Print';
    b.title = 'Print this page on A4 with the letterhead and signature places';
    b.setAttribute('style', 'background:#111;color:#fff;border:0;border-radius:6px;padding:6px 14px;font-weight:700;cursor:pointer;margin-right:8px');
    b.addEventListener('click', doPrint);
    var x = bar.querySelector('a[href^="/export.xlsx"]');
    bar.insertBefore(b, x || null);
  });
})();
