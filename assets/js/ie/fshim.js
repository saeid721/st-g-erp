/* The few Frappe calls the ported ERPNext IE screens use, answered by the local ERP (/ie/tools/api). */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CANW = window.IE_CANW || {};
  const pad = (n) => String(n).padStart(2, '0');
  function overlay(title, body, foot, wide) {
    const ov = document.createElement('div'); ov.className = 'fz-ov';
    ov.innerHTML = '<div class="fz-md' + (wide ? ' wide' : '') + '"><div class="fz-h"><b>' + esc(title) + '</b><button type="button" class="fz-x">×</button></div><div class="fz-b"></div><div class="fz-f"></div></div>';
    ov.querySelector('.fz-b').append(...[].concat(body)); ov.querySelector('.fz-f').append(...[].concat(foot || []));
    const close = () => ov.remove();
    ov.querySelector('.fz-x').onclick = close; ov.onclick = (e) => { if (e.target === ov) close(); };
    document.body.appendChild(ov); return { ov, close };
  }
  const btn = (t, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fz-btn ' + (cls || ''); b.textContent = t; b.onclick = fn; return b; };
  function Dialog(o) {
    this.o = o; this.fields = o.fields || [];
  }
  Dialog.prototype.show = function () {
    const wrap = document.createElement('div'); wrap.className = 'fz-form';
    let col = document.createElement('div'); col.className = 'fz-col'; wrap.appendChild(col);
    const inputs = {};
    this.fields.forEach((f) => {
      if (f.fieldtype === 'Column Break') { col = document.createElement('div'); col.className = 'fz-col'; wrap.appendChild(col); return; }
      if (f.fieldtype === 'Section Break') { const s = document.createElement('div'); s.className = 'fz-sec'; wrap.appendChild(s); col = document.createElement('div'); col.className = 'fz-col full'; wrap.appendChild(col); return; }
      if (f.fieldtype === 'HTML') { const d = document.createElement('div'); d.innerHTML = f.options || ''; col.appendChild(d); return; }
      const box = document.createElement('label'); box.className = 'fz-fld';
      box.innerHTML = '<span>' + esc(f.label || f.fieldname) + (f.reqd ? ' *' : '') + '</span>';
      let el;
      if (f.fieldtype === 'Select') { el = document.createElement('select'); String(f.options || '').split('\n').forEach((x) => { const op = document.createElement('option'); op.value = x; op.textContent = x; el.appendChild(op); }); }
      else if (/Text/.test(f.fieldtype)) { el = document.createElement('textarea'); el.rows = f.fieldtype === 'Long Text' ? 10 : 3; }
      else { el = document.createElement('input'); el.type = f.fieldtype === 'Date' ? 'date' : (f.fieldtype === 'Float' || f.fieldtype === 'Int') ? 'number' : 'text'; if (el.type === 'number') el.step = 'any'; }
      if (f.default != null) el.value = f.default;
      if (f.read_only) el.disabled = true;
      box.appendChild(el);
      if (f.description) { const s = document.createElement('small'); s.textContent = f.description; box.appendChild(s); }
      col.appendChild(box); inputs[f.fieldname] = { el, f };
    });
    const self = this;
    const go = btn(this.o.primary_action_label || 'Save', 'pri', () => {
      const v = {};
      for (const k in inputs) {
        const { el, f } = inputs[k]; let x = el.value;
        if ((f.fieldtype === 'Float' || f.fieldtype === 'Int') && x !== '') x = +x;
        if (f.reqd && (x === '' || x == null)) { el.focus(); el.classList.add('bad'); return; }
        v[k] = x === '' ? null : x;
      }
      self.o.primary_action.call(self, v);
    });
    this.m = overlay(this.o.title || '', wrap, [btn('Cancel', '', () => self.hide()), go], this.o.size === 'large');
    const first = wrap.querySelector('input:not([disabled]),select,textarea'); if (first) setTimeout(() => first.focus(), 30);
  };
  Dialog.prototype.hide = function () { if (this.m) this.m.close(); };
  function msgprint(m) {
    const o = typeof m === 'object' ? m : { message: m }; const d = document.createElement('div'); d.innerHTML = o.message || '';
    const w = overlay(o.title || 'Message', d, [btn('OK', 'pri', () => w.close())]);
  }
  function show_alert(m) {
    const o = typeof m === 'object' ? m : { message: m }; const t = document.createElement('div');
    t.className = 'fz-toast ' + (o.indicator || ''); t.innerHTML = o.message || ''; document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  function confirm_(msg, yes, no) {
    const d = document.createElement('div'); d.innerHTML = msg;
    const w = overlay('Confirm', d, [btn('No', '', () => { w.close(); if (no) no(); }), btn('Yes', 'pri', () => { w.close(); yes && yes(); })]);
  }
  async function call(o) {
    const r = await fetch('/ie/tools/api', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: o.method, args: o.args || {} }) });
    let j; try { j = await r.json(); } catch (e) { j = { exc: 'Server error (' + r.status + ')' }; }
    if (!r.ok || j.exc) { msgprint({ title: 'Not saved', message: esc(j.exc || ('Error ' + r.status)) }); throw new Error(j.exc || r.status); }
    return j;
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  window.frappe = {
    call, msgprint, show_alert, confirm: confirm_, ui: { Dialog },
    model: { can_write: (dt) => !!CANW[dt] },
    datetime: { get_today: today, str_to_user: (s) => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '-' + MS[+p[1] - 1] + '-' + p[0] : s; } },
    session: { user_fullname: window.IE_USER || '' },
    set_route: (p) => { location.href = '/' + p; },
  };
})();
