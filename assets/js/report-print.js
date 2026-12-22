/* ST G-ERP - fit each premium floor report onto one A3 landscape sheet.
   Before printing, every .frep.premium is laid out at the printable width,
   then either shrunk (zoom) so it fits one page, or - when there is room left -
   the detail rows are made taller so the sheet is used fully (like the old report). */
(function () {
  var PX = 96 / 25.4, W = (420 - 8) * PX, H = (297 - 8) * PX - 4;   // printable area in CSS px (A3 landscape default)
  var PAPERS = { 'a3l': [420, 297, 'A3 landscape'], 'a3p': [297, 420, 'A3 portrait'],
                 'a4l': [297, 210, 'A4 landscape'], 'a4p': [210, 297, 'A4 portrait'] };
  function paper() {
    var k = 'a3l'; try { k = localStorage.getItem('erpPaper') || 'a3l'; } catch (e) {}
    var p = PAPERS[k] || PAPERS.a3l, m = p[0] <= 297 ? 5 : 4;        // smaller margin on big sheets
    W = (p[0] - 2 * m) * PX; H = (p[1] - 2 * m) * PX - 4;
    var st = document.getElementById('erpPageSize');
    if (!st) { st = document.createElement('style'); st.id = 'erpPageSize'; document.head.appendChild(st); }
    st.textContent = '@page{size:' + p[0] + 'mm ' + p[1] + 'mm;margin:' + m + 'mm}';
  }
  document.addEventListener('DOMContentLoaded', function () {
    var sel = document.getElementById('paperSel'); if (!sel) return;
    try { sel.value = localStorage.getItem('erpPaper') || 'a3l'; } catch (e) {}
    sel.addEventListener('change', function () { try { localStorage.setItem('erpPaper', sel.value); } catch (e) {} paper(); });
    paper();
  });
  function charts(tb) { if (window.echarts) document.querySelectorAll('.echart').forEach(function (el) { var c = echarts.getInstanceByDom(el); if (!c) return; if (tb !== undefined) c.setOption({ toolbox: { show: tb } }); c.resize(); }); }
  var A4W = (297 - 14) * PX;                         // A4 landscape printable width (section reports)
  function repSel() { return '.frep, .report-sheet.fitsheet'; }                // both report styles are fitted onto one sheet
  var K = 0.9;                                       // keep 10% spare: the printed page lays out a little taller than the screen measure
  function fit() {
    paper();
    charts(false);                                   // no chart toolbar icons on paper
    document.querySelectorAll('.sec-sheet').forEach(function (s) { s.style.width = A4W + 'px'; s.classList.add('sec-print'); });
    if (document.querySelector('.sec-sheet')) charts();
    var sel = repSel();
    if (!document.querySelector(sel)) return;
    document.documentElement.classList.add('pfit');
    document.querySelectorAll(sel).forEach(function (rep) {
      rep.style.zoom = ''; rep.style.width = W + 'px';
      var rows = rep.querySelectorAll('table.detail tbody tr:not(.tot) td:first-child');
      rows.forEach(function (td) { td.parentNode.style.height = ''; });
      charts();
      var h = rep.scrollHeight;
      if (h > H * K) {                                   // too tall: largest zoom that fits one page
        var lo = 0.3, hi = 1, HH = H * K - 6;
        for (var i = 0; i < 10; i++) {
          var z = (lo + hi) / 2;
          rep.style.width = (W / z) + 'px'; rep.style.zoom = z;
          if (rep.getBoundingClientRect().height <= HH) lo = z; else hi = z;
        }
        rep.style.width = (W / lo) + 'px'; rep.style.zoom = lo; charts();
      } else if (rows.length) {                      // spare room: grow the rows to fill the sheet
        var extra = Math.min(16, Math.floor((H * K - h) / rows.length));
        rows.forEach(function (td) { td.parentNode.style.height = (td.parentNode.offsetHeight + extra) + 'px'; });
      }
      var zz = parseFloat(rep.style.zoom) || 1;          // wide tables must not be cut off at the right edge (portrait paper)
      for (var j = 0; j < 8; j++) {
        var cw = W / zz, sw = rep.scrollWidth;
        if (sw <= cw + 2) break;
        zz = zz * cw / sw; rep.style.width = (W / zz) + 'px'; rep.style.zoom = zz;
      }
      charts();
    });
  }
  function reset() {
    document.querySelectorAll('.sec-sheet').forEach(function (s) { s.style.width = ''; s.classList.remove('sec-print'); });
    document.documentElement.classList.remove('pfit');
    document.querySelectorAll('.frep, .report-sheet.fitsheet').forEach(function (rep) {
      rep.style.zoom = ''; rep.style.width = '';
      rep.querySelectorAll('table.detail tbody tr').forEach(function (tr) { tr.style.height = ''; });
    });
    charts(true);
  }
  window.addEventListener('beforeprint', fit);
  window.addEventListener('afterprint', reset);
  window.shanguPrintFit = fit; window.shanguPrintReset = reset;
})();
