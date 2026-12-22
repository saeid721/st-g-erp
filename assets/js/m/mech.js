/* ST G-ERP - mechanic call (machine breakdown).
   Line page : the 🔧 button opens the call sheet (machine, machine no, problem); open calls of the line show as a red bar with the waiting time
   Board     : /m/mech - every open call, oldest first, with Accept / Fixed; beeps and vibrates on a new call
   Hour form : machine-down minutes of that hour are offered for the NPT (MECH.hourHint) */
'use strict';
const MECH = { off: 0, known: null, masters: null };
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ts = (s) => (s ? new Date(s.replace(' ', 'T')).getTime() : null);
  const now = () => Date.now() + MECH.off;
  const clock = (ms) => {
    const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  };
  const hm = (s) => (s ? s.slice(11, 16) : '');
  const mins = (v) => (v == null ? '–' : (v < 10 ? (+v).toFixed(1) : Math.round(v)) + ' min');

  async function api(url, body) {
    const r = await fetch(url, body ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { credentials: 'same-origin' });
    if (r.status === 401 || r.redirected) { location.href = '/m/login?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('auth'); }
    const j = await r.json();
    if (j.now) MECH.off = ts(j.now) - Date.now();
    return j;
  }
  MECH.api = api;

  function toast(msg, bad) {
    let t = $('#mc-toast');
    if (!t) { t = document.createElement('div'); t.id = 'mc-toast'; document.body.appendChild(t); }
    t.className = 'mc-toast' + (bad ? ' bad' : '');
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 3200);
  }
  MECH.toast = toast;

  function beep() {
    try {
      const A = window.AudioContext || window.webkitAudioContext;
      MECH.ac = MECH.ac || new A();
      const ac = MECH.ac;
      [0, 0.28, 0.56].forEach((d) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = 880; o.type = 'square'; g.gain.value = 0.12;
        o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.18);
      });
    } catch (e) { /* no sound */ }
    try { navigator.vibrate && navigator.vibrate([300, 120, 300, 120, 300]); } catch (e) { /* */ }
  }

  /* ---------------- call sheet (line page / QR) ---------------- */
  MECH.sheet = async function (lid, code, done) {
    if (!MECH.masters) {
      try { MECH.masters = await api('/m/api/mech?masters=1&line=' + lid); } catch (e) { toast('Cannot reach the ERP. Check the WiFi.', true); return; }
    }
    const M = MECH.masters, st = { machine: '', problem: '' };
    let el = $('#mc-sheet');
    if (!el) { el = document.createElement('div'); el.id = 'mc-sheet'; el.className = 'sheet'; document.body.appendChild(el); }
    el.innerHTML = '<div class="sh-top"><button class="sh-x" data-x aria-label="Close">×</button><div><small>Line ' + esc(code) + '</small><b>🔧 Call mechanic</b></div></div>' +
      '<div class="sh-body">' +
      '<section class="mb-card"><h4 class="mc-h">1 · Machine</h4><div class="mc-chips" data-g="machine">' +
      M.machines.map((m) => '<button data-v="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div>' +
      '<label class="mc-l">Machine no. <small>(sticker on the machine — optional)</small><input id="mc-no" inputmode="text" maxlength="20" placeholder="e.g. 12 / SN-0457"></label></section>' +
      '<section class="mb-card"><h4 class="mc-h">2 · Problem</h4><div class="mc-chips" data-g="problem">' +
      M.problems.map((m) => '<button data-v="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div>' +
      '<label class="mc-l">Note <small>(optional)</small><input id="mc-note" maxlength="200" placeholder="Operator / process, what happened…"></label></section>' +
      '</div><div class="sh-bar"><button class="mb-btn big bad" id="mc-go" disabled>🔧 Call mechanic now</button></div>';
    el.hidden = false; document.body.classList.add('noscroll');
    const close = () => { el.hidden = true; document.body.classList.remove('noscroll'); };
    el.onclick = async (e) => {
      if (e.target.closest('[data-x]')) return close();
      const b = e.target.closest('.mc-chips button');
      if (b) {
        const g = b.parentNode.dataset.g;
        st[g] = b.dataset.v;
        $$('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b));
        $('#mc-go').disabled = !(st.machine && st.problem);
        return;
      }
      if (e.target.id === 'mc-go') {
        const go = e.target;
        go.disabled = true; go.textContent = 'Calling…';
        try {
          const j = await api('/m/api/mech/call', { line_id: lid, machine: st.machine, machine_no: $('#mc-no').value, problem: st.problem, note: $('#mc-note').value });
          if (!j.ok) { toast(j.message, true); go.disabled = false; go.textContent = '🔧 Call mechanic now'; return; }
          close(); toast('✓ Mechanic called — the mechanic phone is ringing');
          done && done(j);
        } catch (err) {
          if (err.message !== 'auth') { toast('No network — the call was NOT sent. Try again.', true); go.disabled = false; go.textContent = '🔧 Call mechanic now'; }
        }
      }
    };
  };

  /* ---------------- line page: red bar with the open calls of the line ---------------- */
  MECH.line = function (lid, code) {
    const anchor = document.querySelector('.ml-seg');
    let bar = $('#mc-line');
    if (!bar) { bar = document.createElement('div'); bar.id = 'mc-line'; bar.className = 'mc-line'; anchor.parentNode.insertBefore(bar, anchor); }
    const btn = $('#ml-mech');
    if (btn) btn.addEventListener('click', () => MECH.sheet(lid, code, load));
    let calls = [];
    async function load() {
      try { const j = await api('/m/api/mech?line=' + lid); calls = j.active || []; MECH.today = (j.active || []).concat(j.done || []); draw(); hint(); } catch (e) { /* offline */ }
    }
    function hint() {                                 // refresh the NPT hint of the open hour form
      if (typeof MB === 'undefined' || !MB.L || !MB.L.d || !MB.mechHint) return;
      const npt = document.querySelector('#ml-form .hf-npt');
      if (!npt) return;
      const old = npt.parentNode.querySelector('.hf-mc');
      const h = MB.mechHint(MB.L.d.slots[MB.L.hour]);
      if (old) old.outerHTML = h; else if (h) npt.insertAdjacentHTML('afterend', h);
    }
    function draw() {
      bar.hidden = !calls.length;
      bar.innerHTML = calls.map((c) => '<div class="mc-li ' + c.status + '"><span class="i">🔧</span><div><b>' + esc(c.machine) + (c.machine_no ? ' #' + esc(c.machine_no) : '') + ' · ' + esc(c.problem) + '</b>' +
        '<small>' + (c.status === 'open' ? 'Waiting for mechanic' : 'Mechanic ' + esc(c.ack_name || '') + ' working') + ' · called ' + hm(c.called_at) + '</small></div>' +
        '<em data-t="' + esc(c.called_at) + '">' + clock(now() - ts(c.called_at)) + '</em></div>').join('');
    }
    load();
    setInterval(load, 20000);
    setInterval(() => $$('#mc-line em[data-t]').forEach((e) => { e.textContent = clock(now() - ts(e.dataset.t)); }), 1000);
    if (location.hash === '#mech') setTimeout(() => MECH.sheet(lid, code, load), 300);
  };

  /* minutes the line had a machine down inside one hour slot (clock = start hour, e.g. 8 or 13.5) */
  MECH.hourHint = function (date, clockH) {
    const list = (MECH.today || []).filter((c) => c.status !== 'cancel' && c.date === date);
    if (!list.length) return null;
    const base = new Date(date + 'T00:00:00').getTime(), hs = base + clockH * 3600000, he = hs + 3600000;
    let m = 0;
    const what = [];
    list.forEach((c) => {
      const s = ts(c.called_at), e = c.fixed_at ? ts(c.fixed_at) : now();
      const ov = (Math.min(e, he) - Math.max(s, hs)) / 60000;
      if (ov > 0) { m += ov; what.push(c.machine + (c.machine_no ? ' #' + c.machine_no : '')); }
    });
    return m >= 1 ? { min: Math.min(60, Math.round(m)), what: [...new Set(what)].join(', ') } : null;
  };

  /* ---------------- board ---------------- */
  MECH.board = function () {
    const box = $('#mc'), only = +box.dataset.line || 0, canFix = box.dataset.fix === '1';
    let J = null, first = true;
    async function load() {
      try { J = await api('/m/api/mech' + (only ? '?line=' + only : '')); } catch (e) { $('#mc-st').textContent = 'offline — retrying…'; return; }
      $('#mc-st').textContent = 'updated ' + new Date(now()).toTimeString().slice(0, 5);
      const ids = new Set(J.active.filter((c) => c.status === 'open').map((c) => c.id));
      if (!first && [...ids].some((i) => !MECH.known.has(i))) { beep(); toast('🔧 New mechanic call!'); }
      MECH.known = ids; first = false;
      draw();
    }
    function card(c) {
      const t = c.status === 'open' ? ts(c.called_at) : ts(c.ack_at);
      return '<section class="mb-card mc-c ' + c.status + '" data-id="' + c.id + '">' +
        '<div class="mc-top"><div class="mc-ln"><b>' + esc(c.line) + '</b><small>' + esc(c.floor || '') + '</small></div>' +
        '<div class="mc-w"><b>' + esc(c.machine) + (c.machine_no ? ' <span>#' + esc(c.machine_no) + '</span>' : '') + '</b><small>' + esc(c.problem) + '</small></div>' +
        '<div class="mc-tm"><em data-t="' + esc(c.status === 'open' ? c.called_at : c.ack_at) + '">' + clock(now() - t) + '</em><small>' + (c.status === 'open' ? 'waiting' : 'repairing') + '</small></div></div>' +
        (c.note ? '<p class="mc-n">“' + esc(c.note) + '”</p>' : '') +
        '<p class="mc-m">Called ' + hm(c.called_at) + ' by ' + esc(c.called_name || '–') + (c.style ? ' · ' + esc(c.buyer) + ' ' + esc(c.style) : '') +
        (c.status === 'working' ? ' · accepted ' + hm(c.ack_at) + ' by <b>' + esc(c.ack_name || '') + '</b>' : '') + '</p>' +
        (canFix ? '<div class="mc-b">' + (c.status === 'open' ? '<button class="mb-btn" data-a="accept">✋ Accept — going</button>' : '') +
          '<button class="mb-btn ok" data-a="fixed">✓ Fixed — machine running</button></div>' : '') +
        '<button class="lnk mut" data-a="cancel">Called by mistake</button></section>';
    }
    function draw() {
      const S = J.summary || {};
      const open = J.active.filter((c) => c.status === 'open').length, work = J.active.length - open;
      $('#mc-k').innerHTML = '<div class="' + (open ? 'bad' : 'ok') + '"><small>Waiting</small><b>' + open + '</b></div><div class="' + (work ? 'warn' : '') + '"><small>Repairing</small><b>' + work + '</b></div>' +
        '<div><small>Fixed today</small><b>' + (S.fixed || 0) + '</b></div><div><small>Avg response</small><b>' + (S.resp == null ? '–' : Math.round(S.resp) + "'") + '</b></div>' +
        '<div><small>Down today</small><b>' + (S.down || 0) + "'</b></div>";
      $('#mc-list').innerHTML = (J.active.length ? J.active.map(card).join('') : '<div class="mb-card mb-msg mc-ok">✓ No machine waiting. All running.</div>') +
        (J.done.length ? '<h4 class="mc-dh">Today — closed</h4>' + J.done.map((c) => '<div class="mc-d ' + c.status + '"><b>' + esc(c.line) + '</b><span>' + esc(c.machine) + (c.machine_no ? ' #' + esc(c.machine_no) : '') + ' · ' + esc(c.problem) +
          '<small>' + hm(c.called_at) + '–' + hm(c.fixed_at) + (c.status === 'cancel' ? ' · cancelled' : ' · ' + esc(c.fixed_name || '') + ' · response ' + mins(c.response) + ' · repair ' + mins(c.repair)) + '</small></span><em>' + (c.status === 'cancel' ? '–' : Math.round(c.downtime || 0) + "'") + '</em></div>').join('') : '');
    }
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const id = +b.closest('[data-id]').dataset.id, a = b.dataset.a;
      let note = '';
      if (a === 'fixed') { note = prompt('What was done? (optional — e.g. needle changed, timing set)') ; if (note === null) return; }
      if (a === 'cancel' && !confirm('Cancel this call? (only if it was called by mistake)')) return;
      b.disabled = true;
      try { const j = await api('/m/api/mech/' + id + '/' + a, { note }); toast(j.message, !j.ok); } catch (err) { toast('No network — try again.', true); }
      load();
    });
    // the first tap anywhere unlocks the sound on phones
    document.addEventListener('click', () => { try { const A = window.AudioContext || window.webkitAudioContext; MECH.ac = MECH.ac || new A(); MECH.ac.resume && MECH.ac.resume(); } catch (e) { /* */ } }, { once: true });
    load();
    setInterval(load, 12000);
    setInterval(() => $$('#mc-list em[data-t]').forEach((e) => { e.textContent = clock(now() - ts(e.dataset.t)); }), 1000);
  };

  /* header badge: open calls */
  MECH.badge = async function () {
    const els = $$('[data-mech]');
    if (!els.length) return;
    try {
      const j = await (await fetch('/m/api/mech?count=1', { credentials: 'same-origin' })).json();
      els.forEach((el) => { el.hidden = !j.n; el.textContent = j.n; el.classList.toggle('hi', !!j.open); });
    } catch (e) { /* offline */ }
  };
  document.addEventListener('DOMContentLoaded', () => { MECH.badge(); setInterval(MECH.badge, 60000); });
})();
