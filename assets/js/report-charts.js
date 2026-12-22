/* ST G-ERP - interactive report charts (Apache ECharts, bundled locally for offline LAN use).
   Each <div class="echart" data-kind="..."> is followed by a <script type="application/json"> with its data. */
(function () {
  if (!window.echarts) return;
  var FONT = "Inter, 'Segoe UI', system-ui, sans-serif";
  var C = { blue: ['#5b8ff9', '#1f5ad6'], amber: ['#ffb547', '#e07a00'], ach: '#e0364f', avg: '#0f2747',
            cut: '#2f6fed', out: '#0e9f8e', fin: '#e0364f', grid: '#edf1f7', axis: '#8592a6' };
  var grad = function (a, b) { return new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: a }, { offset: 1, color: b }]); };
  var pct = function (v) { return (v == null ? 0 : (+v).toFixed(1)) + '%'; };
  var num = function (v) { return (+v || 0).toLocaleString('en-US'); };
  var band = function (v) { return v >= 100 ? '#12a150' : v >= 90 ? '#f08c00' : '#e0364f'; };

  function base(d) {
    return {
      textStyle: { fontFamily: FONT },
      animationDuration: 900, animationEasing: 'cubicOut',
      grid: { left: 44, right: 16, top: 42, bottom: d.labels.length > 14 ? 52 : 34 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(47,111,237,.08)' } },
        backgroundColor: 'rgba(15,39,71,.94)', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 },
        extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.25);' },
      legend: { top: 4, right: 8, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 11, color: '#41516b' } },
      toolbox: { top: 0, left: 0, itemSize: 13, feature: { magicType: { type: ['line', 'bar'], title: { line: 'Line', bar: 'Bar' } },
        saveAsImage: { title: 'Save PNG', pixelRatio: 2 } }, iconStyle: { borderColor: '#9aa8bd' } },
      xAxis: { type: 'category', data: d.labels, axisTick: { show: false }, axisLine: { lineStyle: { color: '#cfd8e6' } },
        axisLabel: { color: '#41516b', fontSize: 10.5, fontWeight: 600, interval: 0, rotate: d.labels.length > 14 ? 45 : 0 } },
      dataZoom: d.labels.length > 20 ? [{ type: 'inside' }] : []
    };
  }

  var builders = {
    // daily / monthly line efficiency: gradient bars + achievement markers + average line
    lines: function (d, el) {
      var col = C[el.dataset.color] || C.blue;
      var best = Math.max.apply(null, d.eff.concat([0]));
      var o = base(d);
      o.yAxis = { type: 'value', axisLabel: { formatter: '{value}%', color: C.axis, fontSize: 10 },
        splitLine: { lineStyle: { color: C.grid, type: 'dashed' } } };
      o.tooltip.formatter = function (p) {
        var s = '<b>Line ' + p[0].name + '</b>';
        p.forEach(function (x) { s += '<br>' + x.marker + x.seriesName + ': <b>' + pct(x.value) + '</b>'; });
        return s;
      };
      o.series = [
        { name: 'Efficiency', type: 'bar', barMaxWidth: 34, data: d.eff.map(function (v) {
            return { value: v, itemStyle: { color: v === best && v > 0 ? grad('#34d399', '#059669') : grad(col[0], col[1]), borderRadius: [5, 5, 0, 0] } };
          }),
          label: { show: true, position: 'top', formatter: function (p) { return Math.round(p.value) + '%'; }, fontSize: 10, fontWeight: 700, color: '#0f2747' },
          emphasis: { focus: 'series', itemStyle: { shadowBlur: 12, shadowColor: 'rgba(15,39,71,.35)' } },
          markLine: { symbol: 'none', silent: true, lineStyle: { color: C.avg, type: 'dashed', width: 1.4 },
            label: { formatter: 'Avg ' + pct(d.avg), position: 'insideEndTop', color: C.avg, fontWeight: 700, fontSize: 10.5 },
            data: [{ yAxis: d.avg }] } },
        { name: 'Achievement', type: 'line', smooth: true, symbol: 'circle', symbolSize: 8, z: 5,
          data: d.ach.map(function (v) { return { value: v, itemStyle: { color: band(v), borderColor: '#fff', borderWidth: 1.5 } }; }),
          lineStyle: { color: C.ach, width: 2, opacity: .55 }, itemStyle: { color: C.ach } }
      ];
      return o;
    },
    // monthly / yearly efficiency trend: smooth area + achievement + average
    trend: function (d) {
      var o = base(d);
      o.tooltip.axisPointer = { type: 'line', lineStyle: { color: '#9fb3d6' } };
      o.yAxis = { type: 'value', axisLabel: { formatter: '{value}%', color: C.axis, fontSize: 10 }, scale: true,
        splitLine: { lineStyle: { color: C.grid, type: 'dashed' } } };
      o.tooltip.valueFormatter = pct;
      o.series = [
        { name: 'Efficiency', type: 'line', smooth: true, symbolSize: 7, data: d.eff,
          lineStyle: { width: 3, color: '#2f6fed' }, itemStyle: { color: '#2f6fed' },
          areaStyle: { color: grad('rgba(47,111,237,.32)', 'rgba(47,111,237,.02)') },
          markPoint: { symbolSize: 42, label: { fontSize: 9.5, fontWeight: 700, formatter: function (p) { return Math.round(p.value) + '%'; } },
            data: [{ type: 'max', name: 'Best', itemStyle: { color: '#12a150' } }, { type: 'min', name: 'Low', itemStyle: { color: '#e0364f' } }] },
          markLine: { symbol: 'none', silent: true, lineStyle: { color: C.avg, type: 'dashed' },
            label: { formatter: 'Avg ' + pct(d.avg), position: 'insideEndTop', color: C.avg, fontWeight: 700 }, data: [{ yAxis: d.avg }] } },
        { name: 'Achievement', type: 'line', smooth: true, symbolSize: 6, data: d.ach,
          lineStyle: { width: 2, color: C.amber[1], type: [6, 3] }, itemStyle: { color: C.amber[1] } }
      ];
      return o;
    },
    // cutting (factory) / sewing / finishing (factory) flow
    flow: function (d) {
      var o = base(d);
      o.yAxis = { type: 'value', axisLabel: { color: C.axis, fontSize: 10, formatter: function (v) { return v >= 1000 ? (v / 1000) + 'k' : v; } },
        splitLine: { lineStyle: { color: C.grid, type: 'dashed' } } };
      o.tooltip.valueFormatter = num;
      var s = function (name, data, a, b) {
        return { name: name, type: 'bar', barMaxWidth: 16, barGap: '15%', data: data,
          itemStyle: { color: grad(a, b), borderRadius: [4, 4, 0, 0] }, emphasis: { focus: 'series' } };
      };
      o.series = [s('Cutting', d.cut, '#6c9cff', '#2f6fed'), s('Sewing output', d.out, '#3fd1bd', '#0e9f8e'),
                  s('Finishing (poly)', d.fin, '#ff7a8f', '#e0364f')];
      return o;
    }
  };

  // ---------- section reports ----------
  var PAL = { blue: ['#6c9cff', '#2f6fed'], amber: ['#ffc069', '#e07a00'], violet: ['#a58bff', '#7044e0'],
              rose: ['#ff8fa0', '#d02b3c'], teal: ['#46d6c2', '#0e9f8e'] };
  var kfmt = function (v) { return v >= 1000 ? (Math.round(v / 100) / 10) + 'k' : v; };
  var yNum = function () { return { type: 'value', axisLabel: { color: C.axis, fontSize: 10, formatter: kfmt },
    splitLine: { lineStyle: { color: C.grid, type: 'dashed' } } }; };
  builders.hbar = function (d, el) {
    var p = PAL[el.dataset.color] || PAL.blue, o = base(d);
    var labels = d.labels.slice().reverse(), vals = d.values.slice().reverse();
    o.grid = { left: 8, right: 54, top: 30, bottom: 8, containLabel: true };
    o.xAxis = yNum(); o.yAxis = { type: 'category', data: labels, axisTick: { show: false },
      axisLine: { lineStyle: { color: '#cfd8e6' } }, axisLabel: { color: '#41516b', fontSize: 10, fontWeight: 600 } };
    o.tooltip.valueFormatter = num; delete o.dataZoom;
    o.series = [{ name: d.name, type: 'bar', data: vals, barMaxWidth: 16,
      itemStyle: { borderRadius: [0, 5, 5, 0], color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: p[0] }, { offset: 1, color: p[1] }]) },
      label: { show: true, position: 'right', formatter: function (x) { return num(x.value); }, fontSize: 10, fontWeight: 700, color: '#0f2747' } }];
    o.toolbox.feature = { saveAsImage: o.toolbox.feature.saveAsImage };
    return o;
  };
  builders.bars = function (d, el) {
    var p = PAL[el.dataset.color] || PAL.blue, o = base(d);
    var avg = d.values.length ? d.values.reduce(function (a, b) { return a + b; }, 0) / d.values.length : 0;
    o.yAxis = yNum(); o.tooltip.valueFormatter = num;
    o.series = [{ name: d.name, type: 'bar', data: d.values, barMaxWidth: 30,
      itemStyle: { color: grad(p[0], p[1]), borderRadius: [5, 5, 0, 0] },
      label: { show: d.values.length <= 16, position: 'top', formatter: function (x) { return kfmt(x.value); }, fontSize: 10, fontWeight: 700, color: '#0f2747' },
      markLine: { symbol: 'none', silent: true, lineStyle: { color: C.avg, type: 'dashed' },
        label: { formatter: 'Avg ' + num(Math.round(avg)), position: 'insideEndTop', color: C.avg, fontWeight: 700 }, data: [{ yAxis: avg }] } }];
    return o;
  };
  builders.tvp = function (d) {
    var o = base(d);
    o.grid.right = 44;
    o.yAxis = [yNum(), { type: 'value', axisLabel: { formatter: '{value}%', color: C.axis, fontSize: 10 }, splitLine: { show: false } }];
    o.series = [
      { name: 'Target', type: 'bar', data: d.target, barMaxWidth: 22, barGap: '10%', itemStyle: { color: '#c9d5e6', borderRadius: [4, 4, 0, 0] } },
      { name: 'Production', type: 'bar', data: d.out, barMaxWidth: 22, itemStyle: { color: grad('#46d6c2', '#0e9f8e'), borderRadius: [4, 4, 0, 0] },
        label: { show: d.out.length <= 20, position: 'top', fontSize: 9.5, fontWeight: 700, color: '#0b6b60', formatter: function (x) { return kfmt(x.value); } } },
      { name: 'Achievement %', type: 'line', yAxisIndex: 1, smooth: true, symbol: 'circle', symbolSize: 8,
        data: d.ach.map(function (v) { return { value: v, itemStyle: { color: band(v), borderColor: '#fff', borderWidth: 1.5 } }; }),
        lineStyle: { color: C.ach, width: 2, opacity: .5 }, itemStyle: { color: C.ach },
        markLine: { symbol: 'none', silent: true, lineStyle: { color: '#12a150', type: 'dashed' }, label: { formatter: '100%', color: '#12a150' }, data: [{ yAxis: 100 }] } }
    ];
    return o;
  };
  builders.sewpoly = function (d) {
    var o = base(d);
    o.yAxis = yNum(); o.tooltip.valueFormatter = num; o.tooltip.axisPointer = { type: 'line' };
    o.series = [
      { name: 'Sewing output', type: 'line', smooth: true, symbolSize: 5, data: d.sew, lineStyle: { width: 3, color: '#0e9f8e' }, itemStyle: { color: '#0e9f8e' },
        areaStyle: { color: grad('rgba(14,159,142,.25)', 'rgba(14,159,142,.02)') } },
      { name: 'Finishing (poly)', type: 'line', smooth: true, symbolSize: 5, data: d.poly, lineStyle: { width: 3, color: '#d02b3c' }, itemStyle: { color: '#d02b3c' },
        areaStyle: { color: grad('rgba(208,43,60,.18)', 'rgba(208,43,60,.02)') } }
    ];
    return o;
  };
  builders.cumflow = function (d) {
    var o = base(d);
    o.yAxis = yNum(); o.tooltip.valueFormatter = num; o.tooltip.axisPointer = { type: 'line' };
    var ln = function (name, data, c, area) {
      return { name: name, type: 'line', smooth: true, showSymbol: false, data: data, lineStyle: { width: 2.6, color: c }, itemStyle: { color: c },
        areaStyle: area ? { color: grad(area, 'rgba(255,255,255,0)') } : undefined };
    };
    o.series = [ln('Cutting', d.cut, '#2f6fed', 'rgba(47,111,237,.12)'), ln('Input', d.inp, '#7044e0'),
                ln('Sewing', d.sew, '#0e9f8e'), ln('Poly', d.poly, '#d02b3c', 'rgba(208,43,60,.10)')];
    o.series[0].markLine = { symbol: 'none', silent: true, lineStyle: { color: '#0f2747', type: 'dashed', width: 1.5 },
      label: { formatter: 'Order 2%: ' + num(d.order), position: 'insideEndTop', color: '#0f2747', fontWeight: 700 }, data: [{ yAxis: d.order }] };
    o.yAxis.max = function (v) { return Math.max(v.max, d.order) * 1.05; };
    return o;
  };

  // style P/L: daily profit (green) / loss (red) bars + running total line - both in US$, one axis
  builders.plflow = function (d) {
    var o = base(d), usd = function (v) { return (v < 0 ? '−$' : '$') + Math.abs(+v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); };
    o.yAxis = { type: 'value', axisLabel: { color: C.axis, fontSize: 10, formatter: usd }, splitLine: { lineStyle: { color: C.grid } } };
    o.tooltip.valueFormatter = function (v) { return (v < 0 ? '−$' : '$') + Math.abs(+v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    o.series = [
      { name: 'Day P/L', type: 'bar', barMaxWidth: 22, data: d.pl.map(function (v) {
          return { value: v, itemStyle: { color: v >= 0 ? '#16a34a' : '#dc2626', borderRadius: v >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3] } }; }) },
      { name: 'Cumulative P/L', type: 'line', smooth: true, showSymbol: d.cum.length <= 20, symbolSize: 6, data: d.cum,
        lineStyle: { width: 2.6, color: '#0f2747' }, itemStyle: { color: '#0f2747' },
        markLine: { symbol: 'none', silent: true, lineStyle: { color: '#94a3b8', type: 'dashed' }, label: { show: false }, data: [{ yAxis: 0 }] } }
    ];
    o.toolbox.feature.magicType = undefined;
    return o;
  };

  var all = [];
  document.querySelectorAll('.echart[data-kind]').forEach(function (el) {
    var js = el.nextElementSibling, d;
    try { d = JSON.parse(js.textContent); } catch (e) { return; }
    if (!d || !d.labels || !d.labels.length) { el.innerHTML = '<div style="padding:40px;text-align:center;color:#8592a6">No data</div>'; return; }
    var b = builders[el.dataset.kind]; if (!b) return;
    var ch = echarts.init(el, null, { renderer: 'svg' });
    ch.setOption(b(d, el));
    all.push(ch);
  });
  var fit = function () { all.forEach(function (c) { c.resize(); }); };
  window.addEventListener('resize', fit);
})();
