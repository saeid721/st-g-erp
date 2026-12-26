/* ST G-ERP - professional dashboard (Apache ECharts, bundled locally). */
(function () {
  var D = JSON.parse(document.getElementById('dashData').textContent);
  var FONT = "Inter, 'Segoe UI', system-ui, sans-serif";
  var num = function (v) { return (Math.round(+v || 0)).toLocaleString('en-US'); };
  var usd = function (v) { var n = +v || 0; return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); };
  var kfmt = function (v) { var a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1000 ? (Math.round(v / 100) / 10) + 'k' : v; };
  var band = function (v) { return v >= 100 ? '#12a150' : v >= 90 ? '#f08c00' : '#e0364f'; };
  var effc = function (v) { return v >= 45 ? '#12a150' : v >= 35 ? '#f08c00' : '#e0364f'; };
  var grad = function (a, b, h) { return new echarts.graphic.LinearGradient(0, 0, h ? 1 : 0, h ? 0 : 1, [{ offset: 0, color: a }, { offset: 1, color: b }]); };
  var TT = { backgroundColor: 'rgba(15,39,71,.95)', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12, fontFamily: FONT },
             extraCssText: 'border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.28);padding:8px 12px;' };
  var AX = { axisLine: { lineStyle: { color: '#d5deea' } }, axisTick: { show: false }, axisLabel: { color: '#64748b', fontSize: 10.5 } };
  var SPL = { splitLine: { lineStyle: { color: '#eef2f7', type: 'dashed' } } };
  var LEG = { top: 0, right: 0, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 11, color: '#475569' } };
  var dash = function (o) { return Object.assign({ textStyle: { fontFamily: FONT }, animationDuration: 1000, animationEasing: 'cubicOut' }, o); };
  var go = function (params) { var u = new URL(location.href); Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); }); location.href = u.toString(); };

  var B = {};
  B.spark = function (el) {
    var v = JSON.parse(el.dataset.spark || '[]'), c = el.dataset.color;
    return { grid: { left: 0, right: 0, top: 4, bottom: 0 }, xAxis: { type: 'category', show: false, boundaryGap: false, data: v.map(function (_, i) { return i; }) },
      yAxis: { type: 'value', show: false, scale: true }, tooltip: { show: false },
      series: [{ type: 'line', data: v, smooth: true, symbol: 'none', lineStyle: { width: 2, color: c },
        areaStyle: { color: grad(c + '55', c + '05') } }] };
  };
  B.gauge = function (el) {
    var v = +el.dataset.v, c = el.dataset.c, mx = +el.dataset.max;
    var sm = window.matchMedia('(max-width: 767px)').matches, ring = sm ? 10 : 14;
    return dash({ series: [{ type: 'gauge', min: 0, max: mx, startAngle: 210, endAngle: -30, radius: '96%', center: ['50%', '58%'],
      progress: { show: true, width: ring, roundCap: true, itemStyle: { color: grad(c + '99', c, true) } },
      axisLine: { roundCap: true, lineStyle: { width: ring, color: [[1, '#edf1f7']] } },
      axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false },
      anchor: { show: false }, title: { show: false },
      detail: { valueAnimation: true, offsetCenter: [0, '5%'], fontSize: sm ? 19 : 30, fontWeight: 800, color: '#0f172a', formatter: '{value}%' },
      data: [{ value: Math.round(v * 10) / 10 }] }] });
  };
  B.combo = function () {
    var d = D.daily;
    return dash({ tooltip: Object.assign({ trigger: 'axis', axisPointer: { type: 'shadow' } }, TT), legend: LEG,
      grid: { left: 46, right: 46, top: 34, bottom: 56 },
      dataZoom: [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 6, borderColor: 'transparent', backgroundColor: '#f1f5f9',
        fillerColor: 'rgba(47,111,237,.15)', handleStyle: { color: '#2f6fed' }, textStyle: { fontSize: 10 } }],
      xAxis: Object.assign({ type: 'category', data: d.labels }, AX),
      yAxis: [Object.assign({ type: 'value', axisLabel: { formatter: kfmt, color: '#64748b', fontSize: 10.5 } }, SPL),
              { type: 'value', axisLabel: { formatter: '{value}%', color: '#64748b', fontSize: 10.5 }, splitLine: { show: false } }],
      series: [
        { name: 'Target', type: 'bar', data: d.target, barGap: '-100%', barMaxWidth: 30, itemStyle: { color: '#e2e8f0', borderRadius: [5, 5, 0, 0] }, tooltip: { valueFormatter: num } },
        { name: 'Output', type: 'bar', data: d.out, barMaxWidth: 30, tooltip: { valueFormatter: num },
          itemStyle: { borderRadius: [5, 5, 0, 0], color: function (p) { var a = d.ach[p.dataIndex]; return a >= 100 ? grad('#34d399', '#059669') : a >= 90 ? grad('#ffc069', '#e07a00') : grad('#6c9cff', '#2f6fed'); } },
          emphasis: { itemStyle: { shadowBlur: 12, shadowColor: 'rgba(15,39,71,.3)' } } },
        { name: 'Efficiency %', type: 'line', yAxisIndex: 1, data: d.eff, smooth: true, symbolSize: 7, lineStyle: { width: 3, color: '#0e9f8e' },
          itemStyle: { color: '#0e9f8e', borderColor: '#fff', borderWidth: 2 }, tooltip: { valueFormatter: function (v) { return v + '%'; } } },
        { name: 'Achievement %', type: 'line', yAxisIndex: 1, data: d.ach, smooth: true, symbol: 'none', lineStyle: { width: 2, type: [6, 4], color: '#f08c00' },
          tooltip: { valueFormatter: function (v) { return v + '%'; } } }
      ] });
  };
  B.stage = function (el) {
    var d = D.stage, mode = el.dataset.mode || 'bar';
    var mk = function (n, v, a, b) {
      return { name: n, type: mode === 'line' ? 'line' : 'bar', stack: mode === 'stack' ? 's' : null, data: v, barMaxWidth: 14, smooth: true,
        symbol: 'none', lineStyle: { width: 2.5, color: b }, areaStyle: mode === 'line' ? { color: grad(b + '33', b + '02') } : null,
        itemStyle: { color: mode === 'line' ? b : grad(a, b), borderRadius: mode === 'stack' ? 0 : [3, 3, 0, 0] }, emphasis: { focus: 'series' } };
    };
    return dash({ tooltip: Object.assign({ trigger: 'axis', valueFormatter: num }, TT), legend: LEG,
      grid: { left: 46, right: 10, top: 34, bottom: 26 }, dataZoom: d.labels.length > 31 ? [{ type: 'inside' }] : [],
      xAxis: Object.assign({ type: 'category', data: d.labels }, AX),
      yAxis: Object.assign({ type: 'value', axisLabel: { formatter: kfmt, color: '#64748b', fontSize: 10.5 } }, SPL),
      series: [mk('Cutting', d.cut, '#8fb3ff', '#2f6fed'), mk('Input', d.inp, '#c4b5fd', '#7044e0'),
               mk('Sewing', d.sew, '#7ee3d4', '#0e9f8e'), mk('Finishing', d.fin, '#ffa3b0', '#d02b3c')] });
  };
  B.pl = function () {
    var d = D.daily;
    return dash({ tooltip: Object.assign({ trigger: 'axis', valueFormatter: usd }, TT), legend: LEG,
      grid: { left: 52, right: 52, top: 34, bottom: 26 },
      xAxis: Object.assign({ type: 'category', data: d.labels }, AX),
      yAxis: [Object.assign({ type: 'value', axisLabel: { formatter: function (v) { return '$' + kfmt(v); }, color: '#64748b', fontSize: 10.5 } }, SPL),
              { type: 'value', axisLabel: { formatter: function (v) { return '$' + kfmt(v); }, color: '#64748b', fontSize: 10.5 }, splitLine: { show: false } }],
      series: [
        { name: 'Daily P/L', type: 'bar', data: d.pl.map(function (v) { return { value: v, itemStyle: { color: v >= 0 ? grad('#34d399', '#059669') : grad('#fb7185', '#d02b3c'), borderRadius: v >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] } }; }), barMaxWidth: 20 },
        { name: 'Cumulative', type: 'line', yAxisIndex: 1, data: d.pl_cum, smooth: true, symbol: 'none', lineStyle: { width: 3, color: '#0f2747' },
          areaStyle: { color: grad('rgba(15,39,71,.14)', 'rgba(15,39,71,0)') },
          markLine: { symbol: 'none', silent: true, label: { show: false }, lineStyle: { color: '#94a3b8', type: 'dashed' }, data: [{ yAxis: 0 }] } }
      ] });
  };
  B.rank = function () {
    var r = D.rank.slice().reverse();
    var avg = D.eff_gauge;
    return dash({ tooltip: Object.assign({ trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function (p) {
        var x = r[p[0].dataIndex]; return '<b>Line ' + x.line + '</b>  #' + x.rank + '<br>Efficiency: <b>' + x.eff + '%</b><br>Achievement: ' + x.ach + '%<br>Output: ' + num(x.out) + '<br>P/L: ' + usd(x.pl); } }, TT),
      grid: { left: 8, right: 46, top: 6, bottom: 6, containLabel: true },
      xAxis: Object.assign({ type: 'value', axisLabel: { formatter: '{value}%', color: '#64748b', fontSize: 10 } }, SPL),
      yAxis: Object.assign({ type: 'category', data: r.map(function (x) { return x.line; }) }, AX, { axisLabel: { color: '#0f2747', fontWeight: 700, fontSize: 10.5 } }),
      series: [{ type: 'bar', barMaxWidth: 14, cursor: 'pointer',
        data: r.map(function (x) { var c = effc(x.eff); return { value: x.eff, itemStyle: { color: grad(c + '88', c, true), borderRadius: [0, 6, 6, 0] } }; }),
        label: { show: true, position: 'right', formatter: '{c}%', fontSize: 10, fontWeight: 700, color: '#0f2747' },
        markLine: { symbol: 'none', silent: true, lineStyle: { color: '#0f2747', type: 'dashed' }, label: { formatter: 'Avg ' + avg + '%', color: '#0f2747', fontWeight: 700 }, data: [{ xAxis: avg }] } }] });
  };
  B.floors = function () {
    var f = D.floors;
    return dash({ tooltip: Object.assign({ trigger: 'axis' }, TT), legend: LEG, grid: { left: 40, right: 10, top: 30, bottom: 22 },
      xAxis: Object.assign({ type: 'category', data: f.map(function (x) { return x.name || x.code; }) }, AX),
      yAxis: Object.assign({ type: 'value', axisLabel: { formatter: '{value}%', color: '#64748b', fontSize: 10 } }, SPL),
      series: [{ name: 'Efficiency %', type: 'bar', data: f.map(function (x) { return x.eff; }), barMaxWidth: 34, itemStyle: { color: grad('#7ee3d4', '#0e9f8e'), borderRadius: [6, 6, 0, 0] },
                 label: { show: true, position: 'top', formatter: '{c}%', fontWeight: 700, fontSize: 10.5 } },
               { name: 'Achievement %', type: 'bar', data: f.map(function (x) { return x.ach; }), barMaxWidth: 34, itemStyle: { color: grad('#ffc069', '#e07a00'), borderRadius: [6, 6, 0, 0] },
                 label: { show: true, position: 'top', formatter: '{c}%', fontWeight: 700, fontSize: 10.5 } }] });
  };
  B.donut = function () {
    var total = D.donut.reduce(function (a, b) { return a + b.value; }, 0);
    return dash({ tooltip: Object.assign({ trigger: 'item', formatter: function (p) { return '<b>' + p.name + '</b><br>' + num(p.value) + ' pcs · ' + p.percent + '%'; } }, TT),
      color: ['#2f6fed', '#0e9f8e', '#7044e0', '#f08c00', '#d02b3c', '#0891b2', '#12a150', '#a16207', '#94a3b8'],
      legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 10.5, color: '#475569', width: 120, overflow: 'truncate' } },
      title: { text: kfmt(total), subtext: 'pcs', left: '31%', top: '41%', textAlign: 'center', textStyle: { fontSize: 18, fontWeight: 800, color: '#0f172a' }, subtextStyle: { fontSize: 10 } },
      series: [{ type: 'pie', radius: ['48%', '74%'], center: ['32%', '52%'], avoidLabelOverlap: true, padAngle: 2,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 }, label: { show: false },
        emphasis: { scale: true, scaleSize: 6 }, data: D.donut }] });
  };
  B.heat = function () {
    var h = D.heat;
    return dash({ tooltip: Object.assign({ formatter: function (p) { return '<b>Line ' + h.lines[p.value[1]] + '</b> · ' + h.dates[p.value[0]] + '<br>Efficiency: <b>' + p.value[2] + '%</b><br><span style="opacity:.7">click to open that day</span>'; } }, TT),
      grid: { left: 8, right: 70, top: 6, bottom: 30, containLabel: true },
      xAxis: Object.assign({ type: 'category', data: h.dates, splitArea: { show: false } }, AX, { axisLabel: { color: '#64748b', fontSize: 9.5, rotate: h.dates.length > 18 ? 45 : 0 } }),
      yAxis: Object.assign({ type: 'category', data: h.lines }, AX, { axisLabel: { color: '#0f2747', fontWeight: 700, fontSize: 10 } }),
      visualMap: { min: 20, max: 70, calculable: true, orient: 'vertical', right: 0, top: 'middle', itemHeight: 140, text: ['High', 'Low'], textStyle: { fontSize: 10 },
        inRange: { color: ['#d02b3c', '#f08c00', '#fde68a', '#86efac', '#059669'] } },
      series: [{ type: 'heatmap', data: h.data, cursor: 'pointer', itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
        label: { show: h.dates.length <= 16, fontSize: 9, formatter: function (p) { return Math.round(p.value[2]); } },
        emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,.3)' } } }] });
  };
  B.hourly = function () {
    var h = D.hourly, mx = Math.max.apply(null, h.values.concat([0]));
    return dash({ tooltip: Object.assign({ trigger: 'axis', valueFormatter: num }, TT), grid: { left: 44, right: 10, top: 14, bottom: 26 },
      xAxis: Object.assign({ type: 'category', data: h.labels, boundaryGap: false }, AX),
      yAxis: Object.assign({ type: 'value', axisLabel: { formatter: kfmt, color: '#64748b', fontSize: 10 } }, SPL),
      series: [{ name: 'Pieces', type: 'line', smooth: true, data: h.values, symbolSize: 6, lineStyle: { width: 3, color: '#7044e0' },
        itemStyle: { color: '#7044e0' }, areaStyle: { color: grad('rgba(112,68,224,.35)', 'rgba(112,68,224,.02)') },
        markPoint: { symbolSize: 40, label: { fontSize: 9, formatter: function (p) { return kfmt(p.value); } }, data: [{ type: 'max', itemStyle: { color: '#12a150' } }] } }] });
  };

  var charts = [];
  function draw(el) {
    var b = B[el.dataset.k]; if (!b) return;
    var c = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: 'svg' });
    c.setOption(b(el), true); charts.push(c); return c;
  }
  document.querySelectorAll('.dp-spark').forEach(function (el) { el.dataset.k = 'spark'; draw(el); });
  document.querySelectorAll('.ec[data-k]').forEach(function (el) {
    var c = draw(el); if (!c) return;
    if (el.dataset.k === 'combo') c.on('click', function (p) { var dt = D.daily.dates[p.dataIndex]; if (dt) location.href = '../Reports/reports-floor-report.html?type=premium&floor=ALL&date=' + dt; });
    if (el.dataset.k === 'rank') c.on('click', function (p) { var x = D.rank.slice().reverse()[p.dataIndex]; if (x && x.id) go({ line: x.id }); });
    if (el.dataset.k === 'heat') c.on('click', function (p) { var dt = D.heat.iso[p.value[0]]; if (dt) location.href = '../Reports/reports-floor-report.html?type=premium&floor=ALL&date=' + dt; });
  });
  document.querySelectorAll('.dp-seg').forEach(function (seg) {
    seg.addEventListener('click', function (e) {
      var btn = e.target.closest('button'); if (!btn) return;
      seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === btn); });
      var el = document.getElementById(seg.dataset.target); el.dataset.mode = btn.dataset.mode; draw(el);
    });
  });
  window.addEventListener('resize', function () { charts.forEach(function (c) { c.resize(); }); });

  // count-up for KPI numbers
  document.querySelectorAll('.dp-num').forEach(function (el) {
    var end = +el.dataset.val, fmt = el.dataset.fmt, t0 = null;
    var show = function (v) { el.textContent = fmt === 'pct' ? v.toFixed(1) + '%' : fmt === 'usd' ? usd(v) : num(v); };
    function step(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / 900); show(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  });

  // clock + auto refresh
  var clk = document.getElementById('dpClock');
  var tick = function () { var n = new Date(); clk.textContent = n.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
  tick(); setInterval(tick, 15000);
  var auto = document.getElementById('dpAuto'), timer = null;
  try { auto.checked = localStorage.getItem('dpAuto') === '1'; } catch (e) {}
  var arm = function () { clearInterval(timer); if (auto.checked) timer = setInterval(function () { location.reload(); }, 300000); };
  auto.addEventListener('change', function () { try { localStorage.setItem('dpAuto', auto.checked ? '1' : '0'); } catch (e) {} arm(); });
  arm();

  // range presets
  var f = document.getElementById('dashForm'), fromEl = f.querySelector('[name=from]'), toEl = f.querySelector('[name=to]');
  var iso = function (dt) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate()); };
  f.querySelectorAll('.chip').forEach(function (c) {
    c.addEventListener('click', function (e) {
      e.preventDefault(); var t = new Date(), r = c.dataset.r, s;
      if (r === 'today') { fromEl.value = toEl.value = iso(t); }
      else if (r === 'yday') { t.setDate(t.getDate() - 1); fromEl.value = toEl.value = iso(t); }
      else if (r === '7' || r === '30') { s = new Date(t); s.setDate(s.getDate() - (+r - 1)); fromEl.value = iso(s); toEl.value = iso(t); }
      else if (r === 'mtd') { fromEl.value = iso(new Date(t.getFullYear(), t.getMonth(), 1)); toEl.value = iso(t); }
      else if (r === 'lm') { fromEl.value = iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)); toEl.value = iso(new Date(t.getFullYear(), t.getMonth(), 0)); }
      f.submit();
    });
  });
})();

/* ---------- phones: collapsible hero filters ---------- */
(function () {
  var box = document.querySelector('.dp-filters'), row = box && box.querySelector('.presets');
  if (!row) return;
  var btn = document.createElement('button'), open = false;
  btn.type = 'button';
  btn.className = 'dp-ftoggle';
  try { open = sessionStorage.getItem('dp-filters') === '1'; } catch (e) { /* private mode */ }
  var paint = function () {
    box.classList.toggle('closed', !open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? '✕ Close' : '⚙ Filters';
  };
  btn.addEventListener('click', function () {
    open = !open;
    try { sessionStorage.setItem('dp-filters', open ? '1' : '0'); } catch (e) { /* private mode */ }
    paint();
  });
  row.prepend(btn);
  paint();
})();

/* ---------- Top 5 lines colours + alert text ---------- */
(function () {
  var data = document.getElementById('dashData');
  if (!data) return;
  var rank = JSON.parse(data.textContent).rank || [];
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };

  document.querySelectorAll('.dp-lines .dp-tbl tbody td:nth-child(2)').forEach(function (td) {
    var v = parseFloat(td.textContent);
    if (!isNaN(v)) td.classList.add(v >= 60 ? 'e-good' : v >= 40 ? 'e-mid' : 'e-low');
  });

  document.querySelectorAll('.dp-live .dp-alert').forEach(function (el) {
    var m = el.textContent.trim().match(/^Line ([\w-]+): achievement ([\d.]+)% \(output ([\d,]+)\)$/);
    if (!m || !+m[2]) return;
    var row = rank.filter(function (r) { return r.line === m[1]; })[0];
    var out = +m[3].replace(/,/g, '');
    var target = row && row.target ? fmt(row.target) : '≈' + fmt(out / (m[2] / 100));
    el.innerHTML = '<i aria-hidden="true"></i><span><b>Line ' + m[1] + ':</b> achievement ' + m[2] + '% (target ' + target + ' / output ' + m[3] + ')</span>';
  });
})();


/* ---------- keep the hourly chart fitted to its card ---------- */
(function () {
  var el = document.querySelector('.r-3 .ec[data-k="hourly"]');
  if (!el || !window.ResizeObserver || !window.echarts) return;
  new ResizeObserver(function () {
    var chart = echarts.getInstanceByDom(el);
    if (chart) chart.resize();
  }).observe(el);
})();