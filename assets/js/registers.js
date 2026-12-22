/* ============================================================
   Register -> click a row -> edit popup -> save
   - a limit break is not a hard stop: the server answers with
     need_confirm and the user may choose to save anyway
   ============================================================ */
(function () {
  'use strict';
  const modal = document.getElementById('edit-modal');
  const table = document.querySelector('table[data-register]');
  if (!modal || !table) return;

  const form = document.getElementById('em-form');
  const msg = document.getElementById('em-msg');
  const ctx = document.getElementById('em-ctx');
  const saveBtn = form.querySelector('button[type="submit"]');
  const saveUrl = table.dataset.saveUrl || '';
  let currentId = null;
  let clickTimer = null;
  let busy = false;
  let changed = false;          // something was saved: the register is refreshed (same place) when the pop-up closes

  function open(tr) {
    let data = {};
    try { data = JSON.parse(tr.dataset.row || '{}'); } catch (e) { data = {}; }
    currentId = data.id || tr.dataset.id;
    ctx.textContent = [data.buyer, data.style_no, data.line ? 'Line ' + data.line : '']
      .filter(Boolean).join('  ·  ');

    form.querySelectorAll('input[name]').forEach(inp => {
      let v = data[inp.name];
      if (inp.name === 'date') v = data.date || '';
      inp.value = (v === undefined || v === null) ? '' : v;
    });
    msg.textContent = '';
    msg.className = 'em-msg';
    if (modal.hidden && window.ERPpop) ERPpop.open(closeNow);
    modal.hidden = false;
    if (window.RegModalOpen) window.RegModalOpen(data);
    const first = form.querySelector('input[type="number"]');
    if (first) { first.focus(); first.select(); }
  }

  function closeNow() {
    modal.hidden = true;
    currentId = null;
    if (changed) { changed = false; if (window.ERPkeep) ERPkeep(); location.reload(); }
  }
  function close() {
    if (busy || modal.hidden) return;
    if (window.ERPpop) ERPpop.close(); else closeNow();
  }

  table.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tbody tr[data-id]');
    if (!tr) return;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => open(tr), 240);
  });
  table.addEventListener('dblclick', () => clearTimeout(clickTimer));

  modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  // a click outside or Esc no longer closes it - only × / Close or the browser Back button

  async function save(body, force) {
    if (!currentId || busy) return;
    if (force) body.confirm = true;
    busy = true;
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
    msg.className = 'em-msg';
    msg.textContent = 'Saving…';

    try {
      const res = await fetch(saveUrl.replace('__ID__', currentId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      let data;
      try { data = await res.json(); } catch (e) { data = { ok: false, message: 'Server returned an unreadable response.' }; }

      if (data.ok) {
        msg.className = 'em-msg ok';
        msg.innerHTML = '<b>✓</b> ' + (data.message || 'Saved.') + ' — close (× / Back) to refresh the list.';
        changed = true;
        busy = false;
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save changes'; }
        return;
      }

      if (data.need_confirm) {
        msg.className = 'em-msg warn';
        msg.textContent = data.message;
        const go = window.ShConfirm
          ? await window.ShConfirm(data.message + '\n\nDo you want to save it anyway?', { title: 'Over the limit', yes: 'Save anyway', kind: 'warn' })
          : window.confirm(data.message + '\n\nDo you want to save it anyway?');
        busy = false;
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save changes'; }
        if (go) await save(body, true);
        return;
      }

      msg.className = 'em-msg bad';
      msg.textContent = data.message || 'Could not save this row.';
    } catch (err) {
      msg.className = 'em-msg bad';
      msg.textContent = 'Network error — please try again.';
    }

    busy = false;
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save changes'; }
  }

  function collect() {
    const body = {};
    form.querySelectorAll('input[name]').forEach(inp => { body[inp.name] = inp.value; });
    return body;
  }

  function submitSave(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (!currentId) {
      msg.className = 'em-msg bad';
      msg.textContent = 'No row selected — close this box and click a row again.';
      return;
    }
    save(collect(), false);
  }

  form.addEventListener('submit', submitSave);
  if (saveBtn) saveBtn.addEventListener('click', submitSave);
})();
