/* ST G-ERP - operator skill assessment on the phone. Same formulas as erp/opassess.py (the IE's Excel sheet). */
'use strict';
const OPA = { D: window.OPA_DATA };
OPA.CAT = { critical: 'Critical', semi: 'Semi critical', basic: 'Basic' };
OPA.edit = document.getElementById('opa').dataset.edit === '1';
OPA.items = (OPA.D.items || []).map((x) => ({ op_id: x.op_id, category: x.category, operation: x.operation, machine: x.machine || '',
  smv: x.smv || '', target: x.target || '', actual: x.actual || '' }));

OPA.tgt = (it) => (+it.target > 0 ? +it.target : +it.smv > 0 ? 60 / +it.smv : null);
OPA.salary = function (x) {           // the sheet's salary table (VLOOKUP on G100:H5100)
  if (x == null || x < 0.5) return null;
  const n = Math.min(5000, Math.floor((x - 0.5) / 0.0001 + 1e-6)), last = 100 + n;
  const c = (last >= 2576 ? 1 : 0) + Math.max(0, last - 3352 + 1);
  return Math.floor(13550 + 0.6 * n - 0.5 * c + 0.5 + 1e-9);
};
OPA.calc = function () {
  const by = { critical: [], semi: [], basic: [] };
  OPA.items.forEach((it) => { const t = OPA.tgt(it); it.pct = +it.actual > 0 && t ? +it.actual / t : null; if (it.pct != null) by[it.category].push(it.pct); });
  const cat = {}; Object.keys(by).forEach((k) => { cat[k] = by[k].length ? by[k].reduce((a, b) => a + b, 0) / by[k].length : null; });
  const done = Object.values(cat).filter((v) => v > 0), skill = done.length ? done.reduce((a, b) => a + b, 0) / done.length : null;
  const grade = skill == null ? '' : skill >= 0.8 ? '1' : skill >= 0.65 ? '2' : skill >= 0.5 ? '3' : 'FAIL';
  const desig = skill == null ? '' : skill >= 0.8 ? 'SSMO' : skill >= 0.7 ? 'SMO' : skill >= 0.55 ? 'JSMO' : 'FAIL';
  return { cat, n: done.length, ops: OPA.items.filter((i) => i.pct != null).length, skill, grade, desig, salary: OPA.salary(skill) };
};
const pc = (v, d) => (v == null ? '–' : (v * 100).toFixed(d == null ? 1 : d) + '%');

OPA.draw = function () {
  const box = $('#opa-items');
  const order = ['critical', 'semi', 'basic'];
  const list = OPA.items.map((it, i) => ({ it, i })).sort((a, b) => order.indexOf(a.it.category) - order.indexOf(b.it.category) || a.i - b.i);
  box.innerHTML = list.map(({ it, i }) => {
    const t = OPA.tgt(it);
    return '<div class="opa-it c-' + it.category + '" data-i="' + i + '"><div class="opa-it-h"><span class="opa-cat">' + OPA.CAT[it.category] + '</span><b>' + esc(it.operation) + '</b>' +
      (OPA.edit ? '<button type="button" data-del="' + i + '" aria-label="Remove">✕</button>' : '') + '</div>' +
      '<div class="opa-it-g"><label>M/C<input data-k="machine" value="' + esc(it.machine) + '"></label>' +
      '<label>SMV<input data-k="smv" inputmode="decimal" value="' + esc(it.smv) + '"></label>' +
      '<label>Target<input data-k="target" inputmode="decimal" placeholder="' + (t ? Math.round(t) : '60÷SMV') + '" value="' + esc(it.target ? Math.round(+it.target * 100) / 100 : '') + '"></label>' +
      '<label class="act">Actual / hr<input data-k="actual" inputmode="decimal" value="' + esc(it.actual) + '"></label>' +
      '<div class="pct" data-pct="' + i + '"></div></div></div>';
  }).join('') || '<p class="mut" style="margin:6px 2px">No operation yet — press <b>+ Add operation</b>.</p>';
  if (!OPA.edit) $$('#opa-items input').forEach((x) => { x.readOnly = true; });
  OPA.result();
};

OPA.result = function () {
  const r = OPA.calc();
  OPA.items.forEach((it, i) => { const el = document.querySelector('[data-pct="' + i + '"]'); if (el) { el.textContent = pc(it.pct, 0); el.className = 'pct ' + (it.pct == null ? '' : it.pct >= 0.8 ? 'ok' : it.pct >= 0.65 ? 'mid' : 'bad'); } });
  $('#opa-res').innerHTML = '<div class="opa-r1"><div><small>Average skill</small><b>' + pc(r.skill, 2) + '</b></div>' +
    '<div class="g g' + r.grade + '"><small>Grade</small><b>' + (r.grade || '–') + '</b></div><div><small>Designation</small><b>' + (r.desig || '–') + '</b></div></div>' +
    '<div class="opa-r2">' + ['critical', 'semi', 'basic'].map((k) => '<div><small>' + OPA.CAT[k] + '</small><b>' + pc(r.cat[k]) + '</b></div>').join('') + '</div>' +
    '<div class="opa-r3"><span>' + r.n + ' category perform · ' + r.ops + ' operation can perform</span><b>' + (r.salary ? 'Proposed TK ' + r.salary.toLocaleString('en-IN') : 'Proposed salary –') + '</b></div>';
};

OPA.pick = function () {
  $('#opa-pick').hidden = false; $('#opa-q').value = ''; OPA.pl(''); setTimeout(() => $('#opa-q').focus(), 50);
};
OPA.pl = function (t) {
  t = t.trim().toUpperCase();
  const ops = OPA.D.ops.filter((o) => !t || o.name.toUpperCase().includes(t));
  let h = '';
  ['critical', 'semi', 'basic'].forEach((k) => {
    const g = ops.filter((o) => o.category === k);
    if (g.length) h += '<h5>' + OPA.CAT[k] + '</h5>' + g.map((o) => '<button type="button" data-op="' + o.id + '"><b>' + esc(o.name) + '</b><small>' +
      esc([o.machine, o.smv ? 'SMV ' + (+o.smv).toFixed(2) : 'no SMV yet'].filter(Boolean).join(' · ')) + '</small></button>').join('');
  });
  if (t) h += '<h5>New operation</h5>' + ['critical', 'semi', 'basic'].map((k) => '<button type="button" data-new="' + k + '"><b>+ "' + esc(t) + '"</b><small>as ' + OPA.CAT[k] + '</small></button>').join('');
  $('#opa-pl').innerHTML = h || '<p class="mut">Type the operation name.</p>';
};

OPA.save = async function () {
  const b = { id: OPA.D.id, items: OPA.items };
  $$('#opa [data-f]').forEach((x) => { b[x.dataset.f] = x.value; });
  const g = $('.opa-sex .on'); b.gender = g ? g.dataset.g : '';
  $('#opa-msg').textContent = 'Saving…';
  try {
    const r = await fetch('/m/api/assess/save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    if (r.status === 401) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname); return; }
    const j = await r.json();
    $('#opa-msg').textContent = j.message || '';
    if (j.ok && !OPA.D.id) location.replace('/m/assess/' + j.id);
  } catch (e) { $('#opa-msg').textContent = 'Cannot reach the ERP — check the WiFi and press Save again.'; }
};

document.addEventListener('click', async (e) => {
  const t = e.target;
  if (t.closest('.opa-sex button') && OPA.edit) { $$('.opa-sex button').forEach((x) => x.classList.toggle('on', x === t.closest('button'))); return; }
  const op = t.closest('[data-op]'), nw = t.closest('[data-new]');
  if (op || nw) {
    if (op) { const o = OPA.D.ops.find((x) => String(x.id) === op.dataset.op); OPA.items.push({ op_id: o.id, category: o.category, operation: o.name, machine: o.machine || '', smv: o.smv || '', target: o.target || '', actual: '' }); }
    else OPA.items.push({ op_id: null, category: nw.dataset.new, operation: $('#opa-q').value.trim().toUpperCase(), machine: '', smv: '', target: '', actual: '' });
    $('#opa-pick').hidden = true; OPA.draw();
    const last = document.querySelector('[data-i="' + (OPA.items.length - 1) + '"] [data-k="' + (OPA.items[OPA.items.length - 1].smv ? 'actual' : 'smv') + '"]');
    if (last) { last.scrollIntoView({ block: 'center' }); last.focus(); }
    return;
  }
  const del = t.closest('[data-del]');
  if (del && confirm('Remove ' + OPA.items[+del.dataset.del].operation + '?')) { OPA.items.splice(+del.dataset.del, 1); OPA.draw(); return; }
  const a = t.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'add') OPA.pick();
  else if (a.dataset.act === 'close') $('#opa-pick').hidden = true;
  else if (a.dataset.act === 'save') OPA.save();
  else if (a.dataset.act === 'delete' && confirm('Delete this assessment?')) {
    const r = await fetch('/m/api/assess/' + OPA.D.id + '/delete', { method: 'POST', credentials: 'same-origin' });
    if ((await r.json()).ok) location.href = '/m/assess';
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'opa-q') { OPA.pl(e.target.value); return; }
  const k = e.target.dataset.k, row = e.target.closest('[data-i]');
  if (!k || !row) return;
  OPA.items[+row.dataset.i][k] = e.target.value;
  if (k === 'smv') { const it = OPA.items[+row.dataset.i]; it.target = ''; const ti = row.querySelector('[data-k="target"]'); ti.value = ''; ti.placeholder = OPA.tgt(it) ? Math.round(OPA.tgt(it)) : '60÷SMV'; }
  OPA.result();
});
OPA.draw();
