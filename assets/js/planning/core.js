/* =====================================================================
   PLANNING · core
   Shared state (PP), talking to the server (PP.api), date + number helpers,
   toast / confirm, loading the board and the top-bar controls.
   Every other file uses these.
   ===================================================================== */
'use strict';

const COL_W = 44;                                   // width of one day column (px)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PP = {
  data: null,                                       // last /planning/api/board answer
  start: null,                                      // first day on screen (yyyy-mm-dd)
  days: 60,
  floor: '',
  factory: '',
  q: '',
  canEdit: document.body.dataset.canEdit === '1',
  today: document.body.dataset.today,
  cal: {},                                          // date -> {status, hours, reason}
  lines: {},                                        // id -> line
};

/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
const fmt = (v) => Math.round(num(v)).toLocaleString('en-US');
const fmtK = (v) => { v = num(v); return Math.abs(v) >= 1000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + 'K' : fmt(v); };
const money = (v) => '$' + num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function pd(s) { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(s, n) { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); }
function diffDays(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
function dstr(s) { const d = pd(s); return d ? d.getDate() + ' ' + MONTHS[d.getMonth()] : '—'; }
function dlong(s) { const d = pd(s); return d ? d.getDate() + '-' + MONTHS[d.getMonth()] + '-' + String(d.getFullYear()).slice(2) : '—'; }

/* ---------- server ---------- */
PP.api = async function (method, url, body) {
  PP.busy(true);
  try {
    const r = await fetch(url, {
      method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let j = {};
    try { j = await r.json(); } catch (e) { j = { ok: false, message: 'The server did not answer correctly (' + r.status + ').' }; }
    if (!r.ok || j.ok === false) {
      PP.toast(j.message || ('Error ' + r.status), 'error');
      const err = new Error(j.message || 'error'); err.handled = true; throw err;
    }
    return j;
  } finally { PP.busy(false); }
};

let busyN = 0;
PP.busy = function (on) {
  busyN = Math.max(0, busyN + (on ? 1 : -1));
  const el = $('#pp-busy');
  if (el) el.classList.toggle('on', busyN > 0);
};

/* ---------- messages ---------- */
PP.toast = function (msg, kind) {
  const colors = { ok: '#059669', error: '#dc2626', warn: '#d97706', info: '#4f46e5' };
  const t = document.createElement('div');
  t.className = 'pp-toast';
  t.style.background = colors[kind || 'ok'] || colors.ok;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), kind === 'error' || kind === 'warn' ? 5200 : 3200);
  setTimeout(() => t.remove(), kind === 'error' || kind === 'warn' ? 5600 : 3600);
};

let confirmResolve = null;
PP.confirm = function (msg, opts) {
  opts = opts || {};
  $('#ppc-title').textContent = opts.title || 'Please confirm';
  $('#ppc-msg').textContent = msg;
  const yes = $('#ppc-yes');
  yes.textContent = opts.yes || 'OK';
  yes.className = 'btn ' + (opts.danger ? 'btn-danger-solid' : 'btn-primary');
  $('#pp-confirm').classList.add('open');
  setTimeout(() => yes.focus(), 30);
  return new Promise((res) => { confirmResolve = res; });
};
PP._confirmDone = function (v) {
  $('#pp-confirm').classList.remove('open');
  if (confirmResolve) { const r = confirmResolve; confirmResolve = null; r(v); }
};

/* after a change: show the answer, then reload the board */
PP.done = function (j) {
  if (j && j.message) PP.toast(j.message, 'ok');
  if (j && j.warning) setTimeout(() => PP.toast(j.warning, 'warn'), 400);
  return PP.load();
};

/* ---------- board ---------- */
/* 14-Dec-2026 (owner): "auto plan adjust er akta icon deo ... default lock thakbe".
   The board never adjusts itself on load any more. The lock starts closed on every page load (not remembered);
   unlocked, a right-click on a line (or a bar) offers Plan adjust = the plan takes the real output. The frozen plan
   (baseline) is kept either way. */
PP.autoFollow = false;
PP.adjUnlocked = false;
PP.setAdjLock = function (unlocked) {
  PP.adjUnlocked = !!unlocked;
  const b = $('#pp-adjlock');
  if (b) {
    b.classList.toggle('on', PP.adjUnlocked);
    b.innerHTML = PP.adjUnlocked ? '🔓 Auto adjust ON' : '🔒 Auto adjust';
    b.title = PP.adjUnlocked ? 'Plan adjust is open: right-click a line → Plan adjust (match actual). Click to lock again.'
      : 'Locked: plans keep their dates. Click to open Plan adjust (right-click a line to match the real output).';
  }
  document.body.classList.toggle('pp-adj-open', PP.adjUnlocked);
  if (PP.adjUnlocked) PP.toast('Plan adjust is open - right-click a line → Plan adjust to match the real output. The frozen plan stays.', 'ok');
};
PP.adjOk = function () {
  if (PP.adjUnlocked) return true;
  PP.toast('Plan adjust is locked. Click 🔒 Auto adjust at the top first.', 'warn');
  return false;
};
PP.load = async function () {
  const p = new URLSearchParams({ from: PP.start, days: PP.days });
  if (PP.autoFollow) p.set('follow', '1');
  if (PP.factory) p.set('factory', PP.factory);
  if (PP.floor) p.set('floor', PP.floor);
  const j = await PP.api('GET', '/planning/api/board?' + p.toString());
  PP.data = j;
  PP.canEdit = !!j.can_edit;
  const af = $('#pp-autofollow'); if (af) af.checked = PP.autoFollow;
  if (j.followed && j.followed.length) {
    const t = j.followed.slice(0, 3).map((x) => x.style + ' (' + x.line + ') ' + x.old_end + ' → ' + x.new_end).join(' · ');
    setTimeout(() => PP.toast(j.followed.length + ' plan(s) now follow the real production: ' + t + (j.followed.length > 3 ? ' …' : '') + '. (To keep your own dates, switch Auto follow off.)', 'ok'), 300);
  }
  document.body.classList.toggle('pp-ro', !PP.canEdit);
  PP.cal = {};
  j.calendar.forEach((c) => { PP.cal[c.date] = c; });
  PP.lines = {};
  j.lines.forEach((l) => { PP.lines[l.id] = l; });
  const fc = $('#pp-factory');
  if (fc && fc.options.length <= 1 && j.factories) {
    j.factories.forEach((f) => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name; fc.appendChild(o); });
  }
  const fs = $('#pp-floor');
  if (fs.options.length <= 1) {
    j.floors.forEach((f) => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name; fs.appendChild(o); });
  }
  PP.renderAll();
};

PP.renderAll = function () {
  const d = PP.data; if (!d) return;
  GANTT.render();
  PEND.render();
  PP.renderHolidays();
  PP.renderWip();
  $('#pp-range').textContent = '';
  $('#pp-from').value = d.start; $('#pp-to').value = addDays(d.start, d.days - 1);
  if (PP.q) PP.search(PP.q);
};

PP.renderHolidays = function () {
  const el = $('#holiday-chips');
  const h = PP.data.holidays;
  el.innerHTML = h.length ? h.map((x) => '<div class="holiday-chip"><span class="hdate">' + dstr(x.date) + '</span>' +
    esc(x.reason || 'Holiday') + (/eid/i.test(x.reason || '') ? ' <span class="eid">EID</span>' : '') + '</div>').join('')
    : '<span class="holiday-none">No holiday in this period · add holidays from 📅 Calendar</span>';
};

PP.renderWip = function () {
  const w = PP.data.wip, s = PP.data.stats;
  [['cut', w.cut], ['sew', w.sew], ['fin', w.fin], ['ship', w.ship]].forEach(([k, v]) => {
    const el = $('#wip-' + k); el.textContent = fmtK(v); el.classList.toggle('neg', v < 0);
  });
  $('#st-lines').textContent = s.lines; $('#st-loaded').textContent = s.loaded;
  $('#st-free').textContent = s.free; $('#alloc-count').textContent = s.allocations;
};

/* ---------- top bar ---------- */
PP.setView = function (days, btn) {
  $$('.view-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  PP.days = days;
  PP.load();
};
PP.setFloor = function (v) { PP.floor = v; PP.load(); };
/* factory first, then floor: changing the factory re-fills the floor list */
PP.setFactory = function (v) {
  PP.factory = v;
  PP.floor = '';
  const fl = $('#pp-floor');
  if (fl) fl.innerHTML = '<option value="">All floors</option>';
  PP.load();
};
/* From → To on the top bar: any period, back dates too (7 … 180 days) */
PP.setRange = function () {
  const a = $('#pp-from').value, b = $('#pp-to').value;
  if (!a) return;
  let n = b ? diffDays(a, b) + 1 : PP.days;
  if (n < 1) { $('#pp-to').value = addDays(a, PP.days - 1); n = PP.days; }
  PP.start = a; PP.days = Math.max(7, Math.min(180, n));
  $$('.view-btn').forEach((x) => x.classList.toggle('active', +x.dataset.days === PP.days));
  PP.load();
};
PP.shift = function (n) { PP.start = addDays(PP.start, n); PP.load(); };
PP.goToday = function () { PP.start = PP.today; PP.load(); };
PP.search = function (q) {
  PP.q = (q || '').toLowerCase().trim();
  $$('.order-card').forEach((c) => { c.style.display = !PP.q || c.dataset.text.indexOf(PP.q) >= 0 ? '' : 'none'; });
  $$('.order-block').forEach((b) => { b.classList.toggle('dim', !!PP.q && b.dataset.text.indexOf(PP.q) < 0); });
};
PP.undo = async function () {
  try { PP.done(await PP.api('POST', '/planning/api/undo')); } catch (e) { /* toast shown */ }
};

/* ---------- close pop-ups with Esc ---------- */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('#pp-confirm').classList.contains('open')) { PP._confirmDone(false); return; }
  if (document.querySelector('.dp-pop.on')) return;            // the calendar picker closes itself
  DET.hideMenus();
  if (GANTT.sel && !document.querySelector('.open#modal-overlay, #sub-overlay.open')) GANTT.select(GANTT.sel);
  ['#add-holiday-popup'].forEach((s) => $(s).classList.remove('open'));
  if ($('#props-overlay').classList.contains('open')) return PR.close();
  if ($('#editplan-overlay').classList.contains('open')) return EP.close();
  if ($('#lp-overlay').classList.contains('open')) return LP.close();
  if ($('#sub-overlay').classList.contains('open')) return DET.closeSub();
  if ($('#cal-overlay').classList.contains('open')) return CAL.close();
  if ($('#modal-overlay').classList.contains('open')) return DET.close();
  if ($('#po-drawer-overlay').classList.contains('open')) return PO.close();
});

/* start (after every file is loaded) */
window.addEventListener('DOMContentLoaded', () => {
  PP.start = PP.today;
  PP.load().then(() => {
    const sc = $('#gantt-scroll'); if (sc) sc.scrollLeft = 0;
  }).catch(() => {});
});
