/* ============================================================
   Operation Bulletin editor (IE)
   - Excel-like grid: type in any cell, Enter = down, Tab = right,
     paste a block straight from Excel, add / insert / move / delete rows
   - every number follows the factory sheet's formulas (same as erp/ob.py)
   ============================================================ */
(function () {
  'use strict';
  const D = window.OB_DATA;
  if (!D) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : null; };
  const f0 = (v) => (v == null || !isFinite(v) ? '' : Math.round(v).toLocaleString('en-US'));
  const f2 = (v) => (v == null || !isFinite(v) ? '' : (+v).toFixed(2));
  const CAN = !!D.can_edit;

  /* ---------- the sheet's formulas ---------- */
  const ptype = (m) => { m = String(m || '').trim().toUpperCase(); if (!m) return ''; if (m === 'HP') return 'M'; if (m === 'IRON') return 'P'; return 'S'; };
  const autoMan = (plan, smv) => {
    const need = Math.round(((plan || 0) * (smv || 0) / (60 * 0.8)) * 1e9) / 1e9;
    if (!need) return null;
    return need <= 1.35 ? 1 : need <= 2.35 ? 2 : need <= 3.35 ? 3 : 4;
  };
  function compute(ob, procs) {
    const plan = num(ob.plan_target) || 0;
    const rows = procs.map((p) => {
      const smv = num(p.smv) || 0, t = ptype(p.machine), auto = autoMan(plan, smv);
      let man = num(p.man_manual); if (man == null) man = auto;
      const tgt = smv && man ? 60 / smv * man : null;
      return { type: t, auto: auto, man: man, mc: t ? (t === 'S' ? man : 0) : null, target: tgt, smv: smv };
    });
    const valid = rows.filter((r) => r.target != null).map((r) => r.target);
    const bn = valid.length ? Math.min.apply(null, valid) : null;
    rows.forEach((r) => { r.loss = r.target != null && bn != null ? (r.target - bn) * r.smv : 0; });
    const sum = (f) => rows.reduce((a, r) => a + (f(r) || 0), 0);
    const mM = sum((r) => r.type === 'M' ? r.man : 0), mP = sum((r) => r.type === 'P' ? r.man : 0), mT = sum((r) => r.man);
    const sS = sum((r) => r.type === 'S' ? r.smv : 0), sM = sum((r) => r.type === 'M' ? r.smv : 0), sP = sum((r) => r.type === 'P' ? r.smv : 0);
    const tSmv = sS + sM + sP, t100 = tSmv ? mT * 60 / tSmv : null, loss = sum((r) => r.loss);
    const pct = num(ob.target_pct) || 50, bal = mT ? 1 - loss / (mT * 60) : null;
    const mach = {}, att = {};
    procs.forEach((p, i) => {
      const m = String(p.machine || '').trim(); if (m) mach[m] = (mach[m] || 0) + (rows[i].man || 0);
      const a = String(p.attachment || '').trim(); if (a) att[a] = (att[a] || 0) + 1;
    });
    const thread = procs.reduce((a, p) => a + (num(p.thread_m) || 0), 0);
    let allow = num(ob.thread_allow); if (allow == null) allow = 0.15;
    return {
      rows: rows, bn: bn,
      s: { stitch_man: Math.max(0, mT - mM - mP), manual_man: mM, press_man: mP, total_man: mT, stitch_smv: sS, manual_smv: sM, press_smv: sP,
        total_smv: tSmv, t100: t100, targets: [0, 5, 10, 15, 20, 25, 30, 35].map((d) => ({ pct: pct + d, t: t100 ? t100 * (pct + d) / 100 : null })),
        bn: bn, ppm: bn && mT ? Math.round(bn / mT * 100) / 100 : null, bal: bal, loss: loss,
        mc: sum((r) => r.mc), thread: thread, allow: allow, thread_loss: thread * (1 + allow),
        machines: Object.entries(mach).sort((a, b) => b[1] - a[1]), attach: Object.entries(att) },
    };
  }
  window.OBcompute = compute;

  /* ---------- state ---------- */
  const ob = Object.assign({}, D.ob);
  let procs = D.procs.map((p) => Object.assign({}, p));
  let dirty = false;
  const COLS = [
    ['proc_no', 'No', 'c w-no'], ['section', 'Section', 'w-sec'], ['operation', 'Operation Name', 'w-op'], ['machine', 'M/C Type / Manual', 'c w-mc'],
    ['smv', 'SMV', 'r w-n'], ['man_manual', 'Actual Man', 'r w-n'], ['_mc', 'M/C Req.', 'r w-n calc'], ['_tgt', 'Target 100%', 'r w-n calc'],
    ['_loss', 'Loss min/hr', 'r w-n calc'], ['attachment', 'Attachment', 'w-att'], ['thread_m', 'Thread (m)', 'r w-n'], ['remarks', 'Remarks', 'w-rem']];
  const EDIT = COLS.filter((c) => c[0][0] !== '_').map((c) => c[0]);

  function setDirty(v) {
    dirty = v;
    const b = $('#ob-save'); if (b) { b.classList.toggle('pulse', v); b.textContent = v ? '● Save' : '✓ Saved'; }
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- grid ---------- */
  function rowHtml(p, i, r, bn) {
    const isBn = r.target != null && bn != null && Math.abs(r.target - bn) < 1e-9;
    const cell = (k, cls) => {
      if (k === '_mc') return '<td class="' + cls + '">' + (r.mc == null ? '' : r.mc) + '</td>';
      if (k === '_tgt') return '<td class="' + cls + (isBn ? ' bn' : '') + '" title="' + (isBn ? 'Bottleneck process' : '') + '">' + f0(r.target) + '</td>';
      if (k === '_loss') return '<td class="' + cls + '">' + (r.loss ? r.loss.toFixed(1) : '0') + '</td>';
      let v = p[k];
      const ph = k === 'man_manual' ? (r.auto == null ? '' : r.auto) : '';
      if (k === 'man_manual' && v != null && v !== '') cls += ' typed';
      const list = k === 'machine' ? ' list="ob-machines"' : k === 'section' ? ' list="ob-sections"' : '';
      return '<td class="' + cls + '"><input data-k="' + k + '" value="' + esc(v == null ? '' : v) + '"' + (ph !== '' ? ' placeholder="' + ph + '"' : '') + list +
        (CAN ? '' : ' readonly') + (k === 'man_manual' ? ' title="Empty = from Plan Target (' + ph + '). Type to fix a number."' : '') + '></td>';
    };
    return '<tr data-i="' + i + '" class="' + (isBn ? 'is-bn' : '') + (r.type === 'M' ? ' t-m' : r.type === 'P' ? ' t-p' : '') + '">' +
      '<td class="c rn">' + (i + 1) + '</td>' + COLS.map((c) => cell(c[0], c[2])).join('') +
      (CAN ? '<td class="act"><button type="button" data-a="ins" title="Insert a process below">＋</button><button type="button" data-a="up" title="Move up">↑</button>' +
        '<button type="button" data-a="dn" title="Move down">↓</button><button type="button" data-a="del" class="del" title="Delete this process">✕</button></td>' : '') + '</tr>';
  }
  function draw(keepFocus) {
    const a = document.activeElement, fk = a && a.dataset && a.dataset.k, ftr = a && a.closest && a.closest('tr[data-i]');
    const fi = ftr ? +ftr.dataset.i : null, pos = a && a.selectionStart;
    const c = compute(ob, procs);
    $('#ob-body').innerHTML = procs.map((p, i) => rowHtml(p, i, c.rows[i], c.bn)).join('') ||
      '<tr><td colspan="' + (COLS.length + 2) + '" class="ob-empty">No process yet — ' + (CAN ? 'press <b>＋ Add process</b> or paste rows from Excel.' : 'nothing entered.') + '</td></tr>';
    summary(c);
    if (keepFocus && fk != null && fi != null) {
      const el = $('#ob-body tr[data-i="' + fi + '"] input[data-k="' + fk + '"]');
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* number */ } }
    }
  }
  function summary(c) {
    const s = c.s, T = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    T('s-st-m', f0(s.stitch_man)); T('s-st-s', f2(s.stitch_smv)); T('s-ma-m', f0(s.manual_man)); T('s-ma-s', f2(s.manual_smv));
    T('s-pr-m', f0(s.press_man)); T('s-pr-s', f2(s.press_smv)); T('s-to-m', f0(s.total_man)); T('s-to-s', f2(s.total_smv));
    $('#s-targets').innerHTML = s.targets.map((t) => '<tr><td>Target @ ' + t.pct + '%</td><td class="r"><b>' + f0(t.t) + '</b></td></tr>').join('') +
      '<tr class="t100"><td>Target @ 100%</td><td class="r"><b>' + f0(s.t100) + '</b></td></tr>';
    T('k-bn', f0(s.bn)); T('k-mp', f0(s.total_man)); T('k-ppm', s.ppm == null ? '' : s.ppm.toFixed(2));
    T('k-bal', s.bal == null ? '' : Math.round(s.bal * 100) + '%'); T('k-loss', s.bal == null ? '' : Math.round((1 - s.bal) * 100) + '%');
    T('k-smv', f2(s.total_smv)); T('k-thr', s.thread ? s.thread.toFixed(2) + ' m' : '—');
    T('k-thr2', s.thread ? 'with ' + Math.round(s.allow * 100) + '% loss: ' + s.thread_loss.toFixed(2) + ' m' : '');
    T('k-n', procs.length + ' process(es) · ' + f0(s.mc) + ' machine(s)');
    const bal = $('#k-bal'); if (bal) bal.parentNode.className = 'ob-kpi ' + (s.bal >= 0.8 ? 'g' : s.bal >= 0.65 ? 'y' : 'r');
    $('#s-mach').innerHTML = s.machines.map((m) => '<tr><td>' + esc(m[0]) + '</td><td class="r">' + f0(m[1]) + '</td></tr>').join('') +
      '<tr class="tot"><td>Total</td><td class="r">' + f0(s.machines.reduce((a, m) => a + m[1], 0)) + '</td></tr>';
    $('#s-att').innerHTML = s.attach.length ? s.attach.map((m) => '<tr><td>' + esc(m[0]) + '</td><td class="r">' + m[1] + '</td></tr>').join('') : '<tr><td class="muted" colspan="2">No attachment</td></tr>';
    $('#ob-foot').innerHTML = '<tr><td></td><td colspan="4" class="r">TOTAL</td><td class="r">' + f2(s.total_smv) + '</td><td class="r">' + f0(s.total_man) +
      '</td><td class="r">' + f0(s.mc) + '</td><td class="r" title="Bottleneck @ 100%">' + f0(s.bn) + '<small> pcs</small></td><td class="r">' + s.loss.toFixed(0) + '</td><td></td><td class="r">' +
      (s.thread ? s.thread.toFixed(2) : '') + '</td><td></td>' + (CAN ? '<td></td>' : '') + '</tr>';
  }
  const blank = () => ({ proc_no: '', section: '', operation: '', machine: '', smv: null, man_manual: null, attachment: '', thread_m: null, remarks: '' });
  function renumber() { procs.forEach((p, i) => { p.proc_no = String(i + 1); }); }

  /* ---------- typing ---------- */
  const body = $('#ob-body');
  body.addEventListener('input', (e) => {
    const el = e.target; if (!el.dataset.k) return;
    const i = +el.closest('tr').dataset.i, k = el.dataset.k;
    procs[i][k] = ['smv', 'man_manual', 'thread_m'].includes(k) ? (el.value.trim() === '' ? null : num(el.value)) : el.value;
    setDirty(true);
    if (['smv', 'man_manual', 'machine', 'attachment', 'thread_m'].includes(k)) { clearTimeout(body._t); body._t = setTimeout(() => draw(true), 250); }
  });
  body.addEventListener('keydown', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.k) return;
    const tr = el.closest('tr'), i = +tr.dataset.i, k = el.dataset.k;
    const go = (ni, nk) => { const t = $('#ob-body tr[data-i="' + ni + '"] input[data-k="' + nk + '"]'); if (t) { t.focus(); t.select(); return true; } return false; };
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); act('ins', i); setTimeout(() => go(i + 1, 'operation'), 30); return; }
    if (e.key === 'Enter' || e.key === 'ArrowDown') { if (go(i + 1, k) || e.key === 'ArrowDown') { e.preventDefault(); } else if (CAN && e.key === 'Enter') { e.preventDefault(); act('add'); setTimeout(() => go(i + 1, k), 30); } return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); go(i - 1, k); }
  });
  /* paste a block of rows / columns from Excel */
  body.addEventListener('paste', (e) => {
    if (!CAN) return;
    const el = e.target; if (!el.dataset || !el.dataset.k) return;
    const txt = (e.clipboardData || window.clipboardData).getData('text');
    if (!/[\t\n]/.test(txt.replace(/\n$/, ''))) return;            // a single value: normal paste
    e.preventDefault();
    const lines = txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    let i = +el.closest('tr').dataset.i;
    const c0 = EDIT.indexOf(el.dataset.k);
    lines.forEach((cells) => {
      if (i >= procs.length) procs.push(blank());
      cells.forEach((v, j) => {
        const k = EDIT[c0 + j]; if (!k) return;
        procs[i][k] = ['smv', 'man_manual', 'thread_m'].includes(k) ? (v.trim() === '' ? null : num(v)) : v.trim();
      });
      i++;
    });
    setDirty(true); draw();
    ShToast && ShToast(lines.length + ' row(s) pasted.', 'ok', 'Pasted', 2500);
  });
  function act(a, i) {
    if (a === 'add') procs.push(blank());
    else if (a === 'ins') procs.splice(i + 1, 0, Object.assign(blank(), { section: procs[i].section }));
    else if (a === 'up' && i > 0) { const t = procs[i - 1]; procs[i - 1] = procs[i]; procs[i] = t; }
    else if (a === 'dn' && i < procs.length - 1) { const t = procs[i + 1]; procs[i + 1] = procs[i]; procs[i] = t; }
    else if (a === 'del') procs.splice(i, 1);
    else return;
    if ($('#ob-autonum') && $('#ob-autonum').checked) renumber();
    setDirty(true); draw();
  }
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('tr').dataset.i;
    if (b.dataset.a === 'del') {
      const p = procs[i];
      if ((p.operation || p.smv) && !confirm('Delete process ' + (p.proc_no || i + 1) + ' — ' + (p.operation || '') + '?')) return;
    }
    act(b.dataset.a, i);
  });
  window.OB = {
    add: () => { act('add'); setTimeout(() => { const t = $('#ob-body tr:last-child input[data-k="operation"]'); if (t) t.focus(); }, 30); },
    renumber: () => { renumber(); setDirty(true); draw(); },
  };

  /* ---------- header fields ---------- */
  $$('[data-ob]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.dataset.ob;
      ob[k] = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value;
      if (k === 'thread_allow_pct') { ob.thread_allow = el.value === '' ? null : +el.value / 100; }
      if (k === 'buyer_id') { ob.buyer_id = el.value ? +el.value : null; }
      setDirty(true);
      if (['plan_target', 'target_pct', 'thread_allow_pct'].includes(k)) { clearTimeout(el._t); el._t = setTimeout(() => draw(), 200); }
    });
  });

  /* ---------- save ---------- */
  async function save() {
    if (!CAN) return;
    const data = {};
    ['buyer_id', 'style_no', 'item', 'po_no', 'order_qty', 'size', 'line_text', 'cm', 'prepare_date', 'target_pct', 'plan_target', 'thread_allow', 'notes']
      .forEach((k) => { data[k] = ob[k]; });
    const b = $('#ob-save'); b.disabled = true; b.textContent = 'Saving…';
    try {
      const r = await fetch('/ie/ob/api/' + ob.id + '/save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ob: data, procs: procs }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.message || 'Not saved');
      procs = j.procs.map((p) => Object.assign({}, p));
      Object.assign(ob, j.ob);
      setDirty(false); draw();
      ShToast && ShToast(j.message, 'ok', 'Saved', 3000);
      const oi = $('#ob-order'); if (oi && j.ob.order) oi.innerHTML = orderInfo(j.ob.order, compute(ob, procs).s.total_smv);
    } catch (e) { ShToast ? ShToast(e.message, 'error', 'Not saved', 6000) : alert(e.message); } finally { b.disabled = false; if (!dirty) b.textContent = '✓ Saved'; }
  }
  function orderInfo(o, smv) {
    if (!o) return '<span class="muted">Not linked to the Order Sheet (same buyer + style not found)</span>';
    const same = o.sewing_smv != null && Math.abs(o.sewing_smv - smv) < 0.005;
    return 'Order Sheet: <b>' + esc(o.style_no) + '</b>' + (o.po_no ? ' · PO ' + esc(o.po_no) : '') + ' · Order SMV <b>' + (o.sewing_smv == null ? '—' : o.sewing_smv) + '</b> ' +
      (same ? '<span class="ok">✓ same as this bulletin</span>' : '<span class="warn">≠ bulletin SMV ' + f2(smv) + '</span>');
  }
  window.OBsave = save;
  const sb = $('#ob-save'); if (sb) sb.addEventListener('click', save);
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });

  /* ---------- picture ---------- */
  const pic = $('#ob-pic-in');
  if (pic) pic.addEventListener('change', async () => {
    const f = pic.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('file', f);
    const r = await fetch('/ie/ob/api/' + ob.id + '/image', { method: 'POST', credentials: 'same-origin', body: fd });
    const j = await r.json();
    if (j.ok) { $('#ob-pic').innerHTML = '<img src="' + j.image + '" alt="">'; ShToast && ShToast('Picture changed.', 'ok', 'Saved', 2500); }
    else ShToast && ShToast(j.message, 'error', 'Not saved', 5000);
  });

  draw();
  const oi = $('#ob-order'); if (oi) oi.innerHTML = orderInfo(ob.order, compute(ob, procs).s.total_smv);
  setDirty(false);
})();
