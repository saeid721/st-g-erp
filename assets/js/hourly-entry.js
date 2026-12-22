/* =====================================================================
   Sewing — Hourly Entry
   One row per line: OP, HP, target/hr and the output of every hour.
   Each change is saved (after a short pause) through
   /production/sewing/hourly/save into the same sewing_entries row the
   Sewing sheet uses, so reports, dashboard and efficiency follow at once.
   OT hours (after the regular hours) also take that hour's manpower,
   stored as the sewing sheet's OT manpower slots (05-06, 06-07 ...).
   ===================================================================== */
'use strict';

const HE = { d: null, rows: [], timers: {} };
const $e = (s) => document.querySelector(s);
const eEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eNum = (v) => { const n = parseInt(String(v == null ? '' : v).replace(/[^\d-]/g, ''), 10); return isNaN(n) ? 0 : n; };
const eFmt = (v) => (+v || 0).toLocaleString('en-IN');

HE.load = async function () {
  const d = $e('#he-date').value, f = $e('#he-floor').value;
  const facEl = $e('#he-factory'), fac = facEl ? facEl.value : '';
  const j = await fetch('/production/sewing/hourly/data?date=' + encodeURIComponent(d)
    + (f ? '&floor=' + f : '') + (fac ? '&factory=' + fac : ''), { credentials: 'same-origin' }).then((r) => r.json());
  HE.d = j;
  HE.rows = j.rows.map((r, i) => ({ ...r, key: 'r' + i }));
  const fs = $e('#he-floor');
  if (fs.options.length <= 1) j.floors.forEach((x) => fs.insertAdjacentHTML('beforeend', '<option value="' + x.id + '">' + eEsc(x.name) + '</option>'));
  const cur = j.slots.find((s) => s.state === 'now');
  $e('#he-now').innerHTML = cur ? '<i></i>Now: hour <b>' + eEsc(cur.label) + '</b>' : '';
  HE.render();
};

/* 8 AM - 5 PM: the morning manpower (OP + HP) counts by itself; 5-6, 6-7 ... 11-12 each take their own MP */
HE.otKey = function (i) { return (HE.d.slots[i] || {}).ot_key || null; };
HE.mp = function (r) { return (+r.operator || 0) + (+r.helper || 0); };

HE.render = function () {
  const S = HE.d.slots;
  let h = '<thead><tr><th class="c-line">Line</th><th class="c-sty">Buyer · Style</th><th>OP</th><th>HP</th><th title="Morning manpower = OP + HP, used for every hour 8 - 5 by itself">MP<small>8-5 auto</small></th><th>Tgt/hr</th>' +
    S.map((s, i) => '<th class="hh' + (s.state === 'now' ? ' now' : '') + (s.after_lunch ? ' al' : '') + (HE.otKey(i) ? ' ot' : '') + '"' +
      (s.after_lunch ? ' title="after lunch"' : '') + '>' + s.label + (HE.otKey(i) ? '<small>OT</small>' : '') + '</th>').join('') +
    '<th>Total</th><th class="c-st">Saved</th></tr></thead><tbody>';
  HE.rows.forEach((r) => {
    h += '<tr data-k="' + r.key + '"' + (r.id ? '' : ' class="new"') + '>' +
      '<td class="c-line"><b>' + eEsc(r.line) + '</b>' + (r.from && !r.id ? '<small class="from">from ' + eEsc(r.from.slice(8, 10) + '-' + r.from.slice(5, 7)) + '</small>' : '') + '</td>' +
      '<td class="c-sty"><span class="by">' + eEsc(r.buyer) + '</span> ' + eEsc(r.style) + (r.po ? ' <small>PO ' + eEsc(r.po) + '</small>' : '') + '</td>' +
      '<td><input class="n sm" data-f="operator" value="' + (r.operator || '') + '"></td>' +
      '<td><input class="n sm" data-f="helper" value="' + (r.helper || '') + '"></td>' +
      '<td class="mp-auto"><input class="n sm mp8" data-ot="08-05" value="' + (r.ot['08-05'] || '') + '" placeholder="' + (HE.mp(r) || 'auto') + '" ' +
        'title="Morning manpower for every hour 8 - 5. Empty = OP + HP (' + HE.mp(r) + ') by itself; type a number if it differs."></td>' +
      '<td><input class="n tph" data-f="target_per_hr" value="' + (r.target_per_hr ? +(+r.target_per_hr).toFixed(2) : '') + '" inputmode="decimal"></td>' +
      S.map((s, i) => {
        const ok = HE.otKey(i);
        return '<td class="hc' + (s.state === 'now' ? ' now' : '') + (s.state === 'future' ? ' fut' : '') + (s.after_lunch ? ' al' : '') + '">' +
          '<input class="n" data-h="' + i + '" value="' + (r.hours[i] || '') + '" inputmode="numeric" placeholder="' + (s.state === 'future' ? '' : '·') + '">' +
          (ok ? '<input class="n mp" data-ot="' + ok + '" value="' + (r.ot[ok] || '') + '" inputmode="numeric" placeholder="MP" title="Manpower in this OT hour (' + ok + ')">' : '') + '</td>';
      }).join('') +
      '<td class="tot" data-tot>' + eFmt(r.hours.reduce((a, b) => a + b, 0)) + '</td>' +
      '<td class="c-st" data-st>' + (r.id ? (r.hourly ? '<span class="ok">✓</span>' : '<span class="mut" title="Saved from the Sewing sheet as a day total">day total</span>') : '<span class="mut">new</span>') + '</td></tr>';
  });
  $e('#he-t').innerHTML = h + '</tbody>';
  $e('#he-empty').hidden = HE.rows.length > 0;
};

HE.rowOf = function (tr) { return HE.rows.find((r) => r.key === tr.dataset.k); };

HE.onInput = function (e) {
  const inp = e.target.closest('input'), tr = e.target.closest('tr[data-k]');
  if (!inp || !tr) return;
  const r = HE.rowOf(tr);
  if (inp.dataset.h != null) r.hours[+inp.dataset.h] = eNum(inp.value);
  else if (inp.dataset.ot) r.ot[inp.dataset.ot] = eNum(inp.value);
  else if (inp.dataset.f === 'target_per_hr') r.target_per_hr = parseFloat(inp.value) || 0;   // keeps decimals
  else if (inp.dataset.f) r[inp.dataset.f] = eNum(inp.value);
  tr.querySelector('[data-tot]').textContent = eFmt(r.hours.reduce((a, b) => a + b, 0));
  const m8 = tr.querySelector('input.mp8');
  if (m8) { m8.placeholder = HE.mp(r) || 'auto'; m8.title = 'Morning manpower for every hour 8 - 5. Empty = OP + HP (' + HE.mp(r) + ') by itself; type a number if it differs.'; }
  tr.querySelector('[data-st]').innerHTML = '<span class="mut">…</span>';
  clearTimeout(HE.timers[r.key]);
  HE.timers[r.key] = setTimeout(() => HE.save(r, tr), 900);         // saved by itself after a short pause
};

HE.save = async function (r, tr) {
  const st = tr.querySelector('[data-st]');
  st.innerHTML = '<span class="mut">saving…</span>';
  try {
    const res = await fetch('/production/sewing/hourly/save', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: HE.d.date, row: { id: r.id, line_id: r.line_id, order_id: r.order_id, operator: r.operator, helper: r.helper,
        target_per_hr: r.target_per_hr, smv: r.smv, cm: r.cm, hours: r.hours, ot: r.ot } }),
    });
    const j = await res.json();
    if (!j.ok) { st.innerHTML = '<span class="bad" title="' + eEsc(j.message) + '">✕ ' + eEsc(String(j.message).replace(/^.*? — /, '')) + '</span>'; tr.classList.add('err'); return; }
    tr.classList.remove('err');
    if (!j.saved) { st.innerHTML = '<span class="mut" title="' + eEsc(j.message) + '">not saved yet</span>'; return; }
    r.id = j.id; r.hourly = true; tr.classList.remove('new');
    st.innerHTML = '<span class="ok" title="' + eEsc(j.message) + '">✓ ' + (+j.eff).toFixed(1) + '%</span>';
  } catch (err) { st.innerHTML = '<span class="bad">✕ not saved — check the connection</span>'; }
};

/* ---- add a line that is not in the list ---- */
HE.addLine = function () {
  const d = HE.d;
  const box = document.createElement('div');
  box.className = 'he-addbox';
  box.innerHTML = '<b>Add line</b><select id="ha-line">' + d.lines.map((l) => '<option value="' + l.id + '">' + eEsc(l.code) + '</option>').join('') + '</select>' +
    '<select id="ha-order">' + d.orders.map((o) => '<option value="' + o.id + '">' + eEsc(o.buyer + ' · ' + o.label) + '</option>').join('') + '</select>' +
    '<button class="btn btn-sm btn-primary" id="ha-ok">Add</button><button class="btn btn-sm" id="ha-x">Cancel</button>';
  $e('#he').insertBefore(box, $e('.he-help'));
  box.querySelector('#ha-x').onclick = () => box.remove();
  box.querySelector('#ha-ok').onclick = () => {
    const lid = +box.querySelector('#ha-line').value, oid = +box.querySelector('#ha-order').value;
    const l = d.lines.find((x) => x.id === lid), o = d.orders.find((x) => x.id === oid);
    if (HE.rows.some((r) => r.line_id === lid && r.order_id === oid)) { box.remove(); return; }
    HE.rows.push({ key: 'n' + Date.now(), id: null, line_id: lid, line: l.code, floor_id: l.floor_id, order_id: oid, buyer: o.buyer, style: o.label, po: '',
      operator: 0, helper: 0, target_per_hr: 0, smv: o.smv, cm: o.cm, hours: Array(15).fill(0), ot: {}, hourly: false });
    box.remove();
    HE.render();
  };
};

/* Enter / arrow keys move like a spreadsheet */
HE.onKey = function (e) {
  const inp = e.target.closest('input.n');
  if (!inp) return;
  const td = inp.closest('td'), tr = inp.closest('tr');
  let next = null;
  if (e.key === 'Enter' || e.key === 'ArrowDown') { const r = tr.nextElementSibling; next = r && r.cells[td.cellIndex] && r.cells[td.cellIndex].querySelector('input'); }
  else if (e.key === 'ArrowUp') { const r = tr.previousElementSibling; next = r && r.cells[td.cellIndex] && r.cells[td.cellIndex].querySelector('input'); }
  if (next) { e.preventDefault(); next.focus(); next.select(); }
};

document.addEventListener('DOMContentLoaded', () => {
  $e('#he-date').addEventListener('change', HE.load);
  $e('#he-floor').addEventListener('change', HE.load);
  // a factory change makes the floor list stale - clear it so the API refills it
  if ($e('#he-factory')) $e('#he-factory').addEventListener('change', () => {
    const fs = $e('#he-floor');
    fs.innerHTML = '<option value="">All floors</option>';
    HE.load();
  });
  $e('#he-add').addEventListener('click', HE.addLine);
  $e('#he-t').addEventListener('input', HE.onInput);
  $e('#he-t').addEventListener('keydown', HE.onKey);
  $e('#he-t').addEventListener('focusin', (e) => { if (e.target.matches('input.n')) e.target.select(); });
  HE.load();
});
