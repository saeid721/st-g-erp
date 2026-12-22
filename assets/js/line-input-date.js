/* Input page -> "1st Input" = the input date of the style on THAT line. Click it to modify; every Input and
   Sewing row of the line + style (every date) follows at once, like the Order Sheet SMV / CM. */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dmy = (d) => { if (!d) return '—'; const p = String(d).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] + '-' + p[0] : d; };
  const today = () => { const t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); return t.toISOString().slice(0, 10); };
  const css = document.createElement('style');
  css.textContent = `
  .lid-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid transparent;background:transparent;border-radius:8px;padding:3px 8px;font:inherit;color:inherit;cursor:pointer;white-space:nowrap}
  .lid-btn:hover{background:#eef4ff;border-color:#c7d7fb;color:#1f55c9}
  .lid-btn i{font-style:normal;font-size:11px;opacity:.55}
  .lid-btn.man{background:#fff7e6;border-color:#f5c26b;color:#92400e;font-weight:700}
  .lid-btn.man i{opacity:1}
  .lid-ov{position:fixed;inset:0;background:rgba(9,20,40,.48);backdrop-filter:blur(3px);z-index:9000;display:grid;place-items:center}
  .lid-dlg{background:#fff;border-radius:18px;box-shadow:0 30px 80px rgba(9,20,40,.35);width:480px;max-width:94vw;overflow:hidden;font-size:13.5px;color:#0f172a}
  .lid-h{padding:18px 22px 14px;background:linear-gradient(135deg,#0f2747,#24508f);color:#fff}
  .lid-h small{display:block;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.75;font-weight:700}
  .lid-h b{display:block;font-size:17px;margin-top:3px}
  .lid-h span{opacity:.85;font-size:12.5px}
  .lid-b{padding:16px 22px;display:grid;gap:12px}
  .lid-facts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .lid-facts div{background:#f6f8fc;border:1px solid #e5eaf2;border-radius:10px;padding:8px 10px}
  .lid-facts small{display:block;font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:#64748b;font-weight:700}
  .lid-facts b{font-size:13.5px}
  .lid-opt{display:flex;gap:10px;align-items:flex-start;border:1.5px solid #e5eaf2;border-radius:12px;padding:10px 12px;cursor:pointer}
  .lid-opt.on{border-color:#2f6fed;background:#f5f8ff}
  .lid-opt input[type=radio]{margin-top:3px}
  .lid-opt b{display:block}
  .lid-opt small{color:#64748b}
  .lid-opt input[type=date]{margin-top:6px;height:34px;border:1px solid #d7dfe9;border-radius:9px;padding:0 10px;font:inherit}
  .lid-b label.l{display:block;font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:3px}
  .lid-b textarea{width:100%;box-sizing:border-box;height:52px;border:1px solid #d7dfe9;border-radius:9px;padding:7px 10px;font:inherit;resize:vertical}
  .lid-oth{font-size:12px;color:#475569}
  .lid-oth span{display:inline-block;background:#eef2f7;border-radius:999px;padding:1px 8px;margin:2px 3px 0 0}
  .lid-oth span.m{background:#fff7e6;color:#92400e}
  .lid-msg{font-size:12.5px;border-radius:10px;padding:8px 10px;background:#eff6ff;color:#1e3a8a;border:1px solid #bfdbfe}
  .lid-msg.bad{background:#fef2f2;color:#991b1b;border-color:#fecaca}
  .lid-ft{padding:12px 22px;border-top:1px solid #e5eaf2;display:flex;gap:8px;justify-content:flex-end}
  `;
  document.head.appendChild(css);

  function pair(tr) {
    const l = tr.querySelector('[data-field="line_id"]'), o = tr.querySelector('[data-field="order_id"]');
    return { line_id: +(l && l.value || tr.dataset.lineId || 0), order_id: +(o && o.value || tr.dataset.orderId || 0) };
  }
  function paint(info) {          // every row of this line + style on the page shows the new date
    document.querySelectorAll('tr').forEach((tr) => {
      const b = tr.querySelector('[data-lid-btn]'); if (!b) return;
      const p = pair(tr);
      if (p.line_id === info.line_id && p.order_id === info.order_id) {
        b.innerHTML = esc(dmy(info.input_date)) + ' <i>' + (info.manual ? '✎ set' : '✎') + '</i>';
        b.classList.toggle('man', !!info.manual);
        b.title = info.manual ? 'Set by ' + (info.updated_by_name || 'user') + (info.note ? ' — ' + info.note : '') + ' · click to change' : 'Automatic: first input on this line · click to change';
      }
    });
  }

  async function open(tr) {
    const p = pair(tr);
    if (!p.line_id || !p.order_id) { window.ShToast && ShToast('Choose the line and style of this row first.', 'warn', 'Input date', 3500); return; }
    let info;
    try { info = await (await fetch('/production/input/line-date?line_id=' + p.line_id + '&order_id=' + p.order_id, { credentials: 'same-origin' })).json(); }
    catch (e) { info = { ok: false, message: e.message }; }
    if (!info.ok) { window.ShToast && ShToast(info.message || 'Could not load.', 'error', 'Input date', 5000); return; }
    const canEdit = document.body.dataset.lidEdit !== '0';
    const ov = document.createElement('div'); ov.className = 'lid-ov';
    const max = info.first_sewing_line && info.first_sewing_line < today() ? info.first_sewing_line : today();
    ov.innerHTML = '<div class="lid-dlg" role="dialog" aria-modal="true">' +
      '<div class="lid-h"><small>Line input date</small><b>' + esc(info.line) + ' · ' + esc(info.style) + '</b><span>The day this style came into this line — every Input &amp; Sewing form and report uses it</span></div>' +
      '<div class="lid-b">' +
      '<div class="lid-facts"><div><small>Now used</small><b>' + esc(dmy(info.input_date)) + '</b></div><div><small>1st input on line</small><b>' + esc(dmy(info.first_input_line)) + '</b></div><div><small>1st sewing on line</small><b>' + esc(dmy(info.first_sewing_line)) + '</b></div></div>' +
      '<label class="lid-opt' + (info.manual ? '' : ' on') + '"><input type="radio" name="lidm" value="auto"' + (info.manual ? '' : ' checked') + '><div><b>Automatic · ' + esc(dmy(info.auto_date)) + '</b><small>First input (or sewing) of this style on ' + esc(info.line) + ' — follows new entries by itself</small></div></label>' +
      '<label class="lid-opt' + (info.manual ? ' on' : '') + '"><input type="radio" name="lidm" value="set"' + (info.manual ? ' checked' : '') + '><div><b>Set the date myself</b><small>Fixed until you change it again</small><br><input type="date" id="lid-d" max="' + max + '" value="' + esc(info.manual ? info.input_date : (info.auto_date || '')) + '"></div></label>' +
      '<div><label class="l">Note (why)</label><textarea id="lid-n" placeholder="e.g. input entered late / on another line">' + esc(info.note || '') + '</textarea></div>' +
      (info.other_lines.length ? '<div class="lid-oth">Same style on other lines: ' + info.other_lines.map((o) => '<span class="' + (o.manual ? 'm' : '') + '">' + esc(o.code) + ' · ' + esc(dmy(o.input_date)) + '</span>').join('') + '</div>' : '') +
      '<div class="lid-msg">Saving updates <b>' + info.input_rows + '</b> Input row(s) and <b>' + info.sewing_rows + '</b> Sewing row(s) of ' + esc(info.line) + ' at once — on every date.</div>' +
      '</div><div class="lid-ft"><button type="button" class="btn" data-x>Cancel</button>' + (canEdit ? '<button type="button" class="btn btn-primary" data-ok>Save input date</button>' : '') + '</div></div>';
    document.body.appendChild(ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-x]')) close(); });
    ov.querySelectorAll('input[name=lidm]').forEach((r) => r.addEventListener('change', () => ov.querySelectorAll('.lid-opt').forEach((o) => o.classList.toggle('on', o.contains(ov.querySelector('input[name=lidm]:checked'))))));
    ov.querySelector('#lid-d').addEventListener('focus', () => { const r = ov.querySelector('input[value=set]'); r.checked = true; r.dispatchEvent(new Event('change')); });
    const ok = ov.querySelector('[data-ok]');
    if (ok) ok.addEventListener('click', async () => {
      const set = ov.querySelector('input[name=lidm]:checked').value === 'set';
      const d = ov.querySelector('#lid-d').value;
      const msg = ov.querySelector('.lid-msg');
      if (set && !d) { msg.className = 'lid-msg bad'; msg.textContent = 'Choose the date.'; return; }
      ok.disabled = true; ok.textContent = 'Saving…';
      try {
        const r = await fetch('/production/input/line-date', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ line_id: p.line_id, order_id: p.order_id, date: set ? d : '', note: ov.querySelector('#lid-n').value }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.message || 'Not saved');
        paint(j); close();
        window.ShToast && ShToast(j.message, 'ok', 'Input date saved', 5000);
      } catch (e) { msg.className = 'lid-msg bad'; msg.textContent = e.message; ok.disabled = false; ok.textContent = 'Save input date'; }
    });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-lid-btn]'); if (b) { e.preventDefault(); open(b.closest('tr')); } });
})();
