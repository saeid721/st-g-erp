/* =====================================================================
   Hourly Production Dashboard (live)
   Data: /api/dashboard/hourly?date=&floor=  (views/hourly.py)
   Compact KPI strip + the line x hour table (hours follow the factory's
   day start and lunch hour: Master Data -> Company / Factory).
   ===================================================================== */
'use strict';

const HD = { d: null, metric: 'out', timer: null };
const $h = (s) => document.querySelector(s);
const hEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = (v) => Math.round(+v || 0).toLocaleString('en-IN');
const n2 = (v) => (+v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd = (v) => (v < 0 ? '−$' : '$') + n2(Math.abs(v));
const pct = (v) => (v == null ? '—' : (+v).toFixed(1) + '%');

/* status of an hour/line vs its target: icon + class (never colour alone) */
HD.st = function (out, target) {
  if (!target) return { c: '', i: '' };
  const a = out * 100 / target;
  return a >= 100 ? { c: 'st-good', i: '✓' } : a >= 90 ? { c: 'st-warn', i: '!' } : { c: 'st-bad', i: '✕' };
};

/* profit / loss mode: the colour follows the money, not the output */
HD.plSt = function (v) {
  if (v == null) return { c: '', i: '' };
  return v >= 0 ? { c: 'st-good', i: '▲' } : { c: 'st-bad', i: '▼' };
};

HD.load = async function () {
  const d = $h('#hd-date').value, f = $h('#hd-floor').value;
  const seq = (HD.seq = (HD.seq || 0) + 1);   // only the newest request may draw
  let j;
  try {
    const r = await fetch('/api/dashboard/hourly?date=' + encodeURIComponent(d) + (f ? '&floor=' + f : ''), { credentials: 'same-origin' });
    if (!r.ok) throw new Error(r.status);
    j = await r.json();
  } catch (e) {
    if (!window.HD_DEMO) { $h('#hd-note').textContent = 'Could not load the data — check the server.'; return; }
    j = window.HD_DEMO(d, f);
  }
  if (seq !== HD.seq) return;
  HD.d = j;
  HD.render();
};

/* local yyyy-mm-dd, moved by n days */
HD.iso = function (d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (n || 0));
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
};
HD.setDate = function (v) { $h('#hd-date').value = v; HD.load(); };

HD.render = function () {
  const j = HD.d;
  const fs = $h('#hd-floor');
  if (fs.options.length <= 1) j.floor_list.forEach((x) => fs.insertAdjacentHTML('beforeend', '<option value="' + x.id + '">' + hEsc(x.name) + '</option>'));
  $h('#hd-live').classList.toggle('on', j.is_today);
  $h('#hd-clock').textContent = j.is_today ? j.now : j.date.split('-').reverse().join('-');
  $h('#hd-cur').textContent = (j.is_today ? (j.cur_slot === 'lunch' ? 'lunch break' : j.cur_slot ? 'hour ' + j.cur_slot : 'outside working hours') : 'full day') +
    (j.lunch ? ' · lunch ' + j.lunch : '');
  HD.kpis(j.kpi, j.is_today);
  HD.grid(j);
  HD.legend();
  const nh = j.no_hourly || [];
  $h('#hd-note').innerHTML = (j.is_today ? '<b>So far:</b> only the hours that have passed (or already have output) are counted. ' : '<b>Full day:</b> totals equal the Efficiency Report. ') +
    (nh.length ? '<span class="warn">Hourly output not entered for line ' + nh.map(hEsc).join(', ') + ' — their day total is used (Sewing entry → Show hourly).</span>' : '');
};

/* ---------- KPI tiles ---------- */
HD.kpis = function (k, today) {
  const so = today ? ' so far' : '';
  const ach = HD.st(k.out, k.target);
  const tiles = [
    ['Output' + so, n0(k.out), 'Target ' + n0(k.target)],
    ['Achievement', pct(k.ach), '<span class="' + ach.c + '-t">' + ach.i + ' vs target</span>'],
    ['Efficiency', pct(k.eff), 'Target eff. ' + pct(k.teff)],
    ['CM earned', usd(k.cm_earn), n0(k.earned) + ' earned min'],
    ['Cost', usd(k.cost), n0(k.avail) + ' available min'],
    ['Profit / Loss', usd(k.pl), k.pl >= 0 ? '<span class="st-good-t">▲ profit</span>' : '<span class="st-bad-t">▼ loss</span>', k.pl >= 0 ? 'pos' : 'neg'],
    ['Manpower', n0(k.mp), k.lines + ' line(s) running'],
    ['Lines behind', String(k.behind), 'below 90% of target', k.behind ? 'neg' : ''],
  ];
  $h('#hd-kpis').innerHTML = tiles.map((t) => '<div class="hd-kpi ' + (t[3] || '') + '"><span>' + t[0] + '</span><b>' + t[1] + '</b><small>' + t[2] + '</small></div>').join('');
};

/* ---------- line x hour grid ---------- */
HD.cell = function (c, line, i) {
  const al = i === HD.alIdx ? ' al' : '';
  return HD.cell0(c, line).replace('<td class="hc', '<td class="hc' + al);
};
HD.cell0 = function (c, line) {
  if (c.state === 'off') return '<td class="hc off"></td>';
  if (!line.hourly) return '<td class="hc na">·</td>';
  const now = c.state === 'now' ? ' now' : '', fut = c.state === 'future' && !c.out;
  if (fut) return '<td class="hc fut' + now + '"></td>';
  const st = HD.metric === 'pl' ? HD.plSt(c.pl) : HD.st(c.out, c.target);
  const v = HD.metric === 'eff' ? pct(c.eff) : HD.metric === 'pl' ? (c.pl == null ? '' : (c.pl < 0 ? '−' : '') + Math.abs(Math.round(c.pl))) : (c.out ? n0(c.out) : '0');
  const tip = 'Output ' + n0(c.out) + ' / target ' + n0(c.target) + ' · eff ' + pct(c.eff) + ' · MP ' + c.mp + (c.pl != null ? ' · P/L ' + usd(c.pl) : '');
  return '<td class="hc ' + st.c + now + '" title="' + hEsc(tip) + '"><span class="ic">' + st.i + '</span>' + v + '</td>';
};
HD.hourTot = function (hs, cls) {
  return hs.map((x, i) => {
    const st = HD.metric === 'pl' ? HD.plSt(x.pl) : x.ach != null ? HD.st(x.out, x.target) : { c: '', i: '' };
    const v = HD.metric === 'eff' ? pct(x.eff) : HD.metric === 'pl' ? (x.pl == null ? '' : (x.pl < 0 ? '−' : '') + Math.abs(Math.round(x.pl))) : (x.out ? n0(x.out) : '');
    return '<td class="hc ' + cls + ' ' + st.c + (i === HD.alIdx ? ' al' : '') + '">' + (v ? '<span class="ic">' + st.i + '</span>' + v : '') + '</td>';
  }).join('');
};
HD.sumCols = function (t) {
  const st = HD.st(t.out, t.target);
  return '<td class="r b">' + n0(t.out) + '</td><td class="r">' + n0(t.target) + '</td>' +
    '<td class="r ' + st.c + '"><span class="ic">' + st.i + '</span>' + pct(t.ach) + '</td>' +
    '<td class="r b">' + pct(t.eff) + '</td><td class="r">' + n2(t.cm_earn) + '</td><td class="r">' + n2(t.cost) + '</td>' +
    '<td class="r b last ' + (t.pl >= 0 ? 'pos' : 'neg') + '">' + (t.pl < 0 ? '−' : '') + n2(Math.abs(t.pl)) + '</td>';
};
HD.grid = function (j) {
  const S = j.slots;
  HD.alIdx = S.findIndex((s) => s.after_lunch);
  let h = '<thead><tr><th class="sl">Line</th><th class="sl2">Buyer · Style</th><th>SMV</th><th>MP</th><th>Tgt/hr</th><th>Tgt eff</th>' +
    '<th class="sm">Output</th><th class="sm">Target</th><th class="sm">Ach %</th><th class="sm">Eff %</th><th class="sm">CM $</th><th class="sm">Cost $</th><th class="sm last">P/L $</th>' +
    S.map((s) => '<th class="hh' + (s.state === 'now' ? ' now' : '') + (s.after_lunch ? ' al' : '') + '"' +
      (s.after_lunch ? ' title="after lunch break (' + hEsc(j.lunch || '') + ')"' : '') + '>' + s.label + '</th>').join('') + '</tr></thead><tbody>';
  j.floors.forEach((f) => {
    if (j.floors.length > 1) h += '<tr class="fl"><td colspan="' + (6 + S.length + 7) + '">' + hEsc(f.name) + ' · ' + f.tot.lines + ' line(s)</td></tr>';
    f.lines.forEach((r) => {
      h += '<tr><td class="sl b">' + hEsc(r.line) + (r.hourly ? '' : ' <span class="tag">day total</span>') + '</td>' +
        '<td class="sl2"><span class="by">' + hEsc(r.buyer) + '</span> ' + hEsc(r.style) + '</td>' +
        '<td class="r">' + r.smv.toFixed(2) + '</td><td class="r">' + r.mp + '</td><td class="r">' + n0(r.tph) + '</td><td class="r">' + pct(r.teff) + '</td>' +
        HD.sumCols(r) + r.cells.map((c, i) => HD.cell(c, r, i)).join('') + '</tr>';
    });
    if (j.floors.length > 1) h += '<tr class="ft"><td class="sl">' + hEsc(f.name) + '</td><td class="sl2">Floor total</td><td></td><td class="r">' + f.tot.mp + '</td><td></td><td class="r">' + pct(f.tot.teff) + '</td>' + HD.sumCols(f.tot) + HD.hourTot(f.hours, '') + '</tr>';
  });
  if (!j.floors.length) h += '<tr><td colspan="' + (6 + S.length + 7) + '" class="empty">No sewing entry for this date yet.</td></tr>';
  h += '</tbody>';
  if (j.floors.length) h += '<tfoot><tr><td class="sl">Total</td><td class="sl2">Factory</td><td></td><td class="r">' + j.kpi.mp + '</td><td></td><td class="r">' + pct(j.kpi.teff) + '</td>' + HD.sumCols(j.kpi) + HD.hourTot(j.hours, '') + '</tr></tfoot>';
  /* ref-theme.css styles .r as red text and .b as a button, so the cells use .num / .bd */
  $h('#hd-t').innerHTML = h.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.replace(/(^| )r(?= |$)/g, '$1num').replace(/(^| )b(?= |$)/g, '$1bd') + '"');
};

HD.legend = function () {
  const pl = HD.metric === 'pl';
  $h('#hd-legend').innerHTML = pl
    ? '<span><i class="st-good"></i>▲ profit</span><span><i class="st-bad"></i>▼ loss</span><span><i class="st-now"></i>current hour</span>'
    : '<span><i class="st-good"></i>✓ ≥ 100% of hour target</span><span><i class="st-warn"></i>! 90–99%</span><span><i class="st-bad"></i>✕ below 90%</span><span><i class="st-now"></i>current hour</span>';
};

/* ---------- wiring ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const date = $h('#hd-date');
  date.value = date.value || window.HD_DEMO_DATE || HD.iso(new Date());
  document.querySelectorAll('.hd-step button').forEach((b) => b.addEventListener('click', () => {
    HD.setDate(HD.iso(new Date((date.value || HD.iso(new Date())) + 'T00:00'), +b.dataset.step));
  }));
  $h('#hd-today').addEventListener('click', () => HD.setDate(HD.iso(new Date())));
  $h('#hd-refresh').addEventListener('click', HD.load);
  $h('#hd-print').addEventListener('click', () => window.print());
  $h('#hd-date').addEventListener('change', HD.load);
  $h('#hd-floor').addEventListener('change', HD.load);
  document.querySelectorAll('#hd-metric button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#hd-metric button').forEach((x) => x.classList.toggle('on', x === b));
    HD.metric = b.dataset.m;
    if (HD.d) HD.grid(HD.d);
    HD.legend();
  }));
  HD.timer = setInterval(() => { if ($h('#hd-auto').checked && HD.d && HD.d.is_today) HD.load(); }, 60000);
  HD.load();
});
