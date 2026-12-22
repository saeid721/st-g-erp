/* =====================================================================
   PLANNING · reports
   📊 Reports button → pick reports + period + factory / floor → new tab.
   Right-click a bar or card → Style Wise Plan Report → new tab.
   ===================================================================== */
'use strict';

const RPT = { opt: null, sel: new Set(), styles: new Set() };   // 17-Dec-2026: nothing ticked by itself (Production Plan came along unasked)
// small drawings of each report (what the page looks like)
const RPT_ICON = {
  plan: '<svg viewBox="0 0 64 44"><rect x="2" y="3" width="60" height="7" rx="2" class="a"/><rect x="2" y="13" width="60" height="5" rx="1.5" class="b"/>' +
    '<rect x="2" y="21" width="60" height="5" rx="1.5" class="c"/><rect x="2" y="29" width="60" height="5" rx="1.5" class="b"/><rect x="2" y="37" width="38" height="5" rx="1.5" class="c"/></svg>',
  daywise: '<svg viewBox="0 0 64 44"><rect x="2" y="3" width="60" height="7" rx="2" class="a"/>' +
    [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => '<rect x="' + (2 + c * 7.6) + '" y="' + (13 + r * 7.6) + '" width="6" height="6" rx="1.2" class="' + ((r + c) % 3 ? 'b' : 'c') + '"/>').join('')).join('') + '</svg>',
  style: '<svg viewBox="0 0 64 44"><rect x="2" y="3" width="60" height="7" rx="2" class="a"/><polyline points="4,40 16,34 28,30 40,22 52,16 60,12" class="l1"/>' +
    '<polyline points="4,41 16,37 28,35 40,29 52,26" class="l2"/></svg>',
  // the ten table reports (erp/planrep.py): boxes on top, a table below
  gen: '<svg viewBox="0 0 64 44"><rect x="2" y="3" width="18" height="8" rx="2" class="a"/><rect x="23" y="3" width="18" height="8" rx="2" class="c"/><rect x="44" y="3" width="18" height="8" rx="2" class="b"/>' +
    '<rect x="2" y="15" width="60" height="5" rx="1.5" class="a"/><rect x="2" y="23" width="60" height="4" rx="1" class="b"/><rect x="2" y="30" width="60" height="4" rx="1" class="c"/><rect x="2" y="37" width="60" height="4" rx="1" class="b"/></svg>',
};

RPT.style = function (oid) {
  if (!oid) return;
  window.open('/planning/reports/style/' + oid, '_blank');
};

RPT.open = async function () {
  $('#rpt-overlay').classList.add('open');
  if (!$('#rpt-from').value) RPT.quick('month', true);
  if (!RPT.opt) {
    try { RPT.opt = await PP.api('GET', '/planning/api/report-options?from=' + $('#rpt-from').value + '&to=' + $('#rpt-to').value); }
    catch (e) { return; }
    RPT.renderList();
    RPT.drawCap();
    $('#rpt-factory').innerHTML = '<option value="">All factories</option>' +
      RPT.opt.factories.map((f) => '<option value="' + f.id + '">' + esc(f.code ? f.code + ' · ' + f.name : f.name) + '</option>').join('');
    RPT.fillFloors();
    // start on the floor the board is showing
    if (PP.floor) $('#rpt-floor').value = PP.floor;
    RPT.drawStyles();
  } else RPT.loadStyles();
  RPT.sum();
};
RPT.close = function () { $('#rpt-overlay').classList.remove('open'); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#rpt-overlay') && $('#rpt-overlay').classList.contains('open')) RPT.close(); });

RPT.renderList = function () {
  // 17-Dec-2026: 16 reports - grouped and compact so every one shows without scrolling
  let last = '';
  $('#rpt-list').innerHTML = RPT.opt.reports.map((r) =>
    (r.group && r.group !== last ? '<div class="rpt-grp">' + esc(last = r.group) + '</div>' : '') +
    '<label class="rpt-card' + (RPT.sel.has(r.key) ? ' on' : '') + '" data-k="' + r.key + '" title="' + esc(r.help) + '">' +
      '<input type="checkbox" ' + (RPT.sel.has(r.key) ? 'checked' : '') + ' onchange="RPT.toggle(\'' + r.key + '\',this.checked)">' +
      '<span class="rpt-ico">' + (RPT_ICON[r.key] || RPT_ICON.gen) + '</span>' +
      '<span class="rpt-txt"><b>' + esc(r.name) + '</b><i>' + esc(r.help) + '</i></span>' +
      '<span class="rpt-tick"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
    '</label>').join('');
};
RPT.capOn = function () { return [...RPT.sel].some((k) => k.indexOf('cap') === 0); };
RPT.cap = { groups: new Set(), holders: new Set(), buyers: new Set() };
RPT.drawCap = function () {
  const c = RPT.opt.cap || { groups: [], holders: [], kinds: {}, buyers: [] };
  $('#rpt-c-kind').innerHTML = '<option value="">Orders + projections</option>' + Object.entries(c.kinds).map(([k, v]) => '<option value="' + esc(k) + '">' + esc(v) + '</option>').join('');
  const chips = (list, set, id, key, lab) => { $('#' + id).innerHTML = list.map((x) => '<button type="button" class="rpt-chip' + (set.has(key(x)) ? ' on' : '') + '" data-v="' + esc(key(x)) + '">' + esc(lab(x)) + '</button>').join(''); };
  chips(c.groups, RPT.cap.groups, 'rpt-c-groups', (x) => x, (x) => x);
  chips(c.holders, RPT.cap.holders, 'rpt-c-holders', (x) => x.no, (x) => x.name);
  [['rpt-c-groups', RPT.cap.groups], ['rpt-c-holders', RPT.cap.holders]].forEach(([id, set]) => {
    $('#' + id).onclick = (e) => { const b = e.target.closest('.rpt-chip'); if (!b) return; const v = b.dataset.v; set.has(v) ? set.delete(v) : set.add(v); b.classList.toggle('on', set.has(v)); RPT.sum(); };
  });
  RPT.drawBuyers();
};
RPT.drawBuyers = function () {
  const c = RPT.opt.cap || { buyers: [] }, sq = ($('#rpt-c-bq').value || '').trim().toLowerCase();
  const list = c.buyers.filter((b) => RPT.cap.buyers.has(b) || !sq || b.toLowerCase().indexOf(sq) >= 0).slice(0, 60);
  $('#rpt-c-buyers').innerHTML = list.map((b) => '<button type="button" class="rpt-chip' + (RPT.cap.buyers.has(b) ? ' on' : '') + '" data-v="' + esc(b) + '">' + esc(b) + '</button>').join('') ||
    '<div class="rpt-none">No buyer matches.</div>';
  $('#rpt-c-buyers').onclick = (e) => { const b = e.target.closest('.rpt-chip'); if (!b) return; const v = b.dataset.v; RPT.cap.buyers.has(v) ? RPT.cap.buyers.delete(v) : RPT.cap.buyers.add(v); b.classList.toggle('on', RPT.cap.buyers.has(v)); RPT.sum(); };
};
RPT.toggle = function (k, on) {
  if (on) RPT.sel.add(k); else RPT.sel.delete(k);
  const c = $('.rpt-card[data-k="' + k + '"]'); if (c) c.classList.toggle('on', on);
  $('#rpt-allchk').checked = RPT.sel.size === RPT.opt.reports.length;
  $('#rpt-style-box').classList.toggle('off', !RPT.sel.has('style'));
  $('#rpt-cap-box').classList.toggle('off', !RPT.capOn());
  RPT.sum();
};
RPT.all = function (on) { RPT.opt.reports.forEach((r) => { RPT.toggle(r.key, on); }); RPT.renderList(); };

RPT.quick = function (w, silent) {
  const t = PP.today, d = new Date(t + 'T00:00:00');
  const iso = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  let a, b;
  if (w === 'week') { const k = (d.getDay() + 1) % 7; a = new Date(d); a.setDate(d.getDate() - k); b = new Date(a); b.setDate(a.getDate() + 6); } // Sat → Fri
  else if (w === 'month') { a = new Date(d.getFullYear(), d.getMonth(), 1); b = new Date(d.getFullYear(), d.getMonth() + 1, 0); }
  else if (w === 'next') { a = new Date(d.getFullYear(), d.getMonth() + 1, 1); b = new Date(d.getFullYear(), d.getMonth() + 2, 0); }
  else { a = d; b = new Date(d); b.setDate(d.getDate() + 59); }
  $('#rpt-from').value = iso(a); $('#rpt-to').value = iso(b);
  RPT.q = w; $$('#rpt-quick button').forEach((x) => x.classList.toggle('on', x.dataset.q === w));
  ['rpt-from', 'rpt-to'].forEach((id) => $('#' + id).dispatchEvent(new Event('dp-refresh')));
  if (!silent) RPT.loadStyles();
};

RPT.custom = function () { RPT.q = null; $$('#rpt-quick button').forEach((x) => x.classList.remove('on')); RPT.loadStyles(); };

RPT.fillFloors = function () {
  const f = $('#rpt-factory').value;
  const fl = RPT.opt.floors.filter((x) => !f || String(x.factory_id) === f);
  $('#rpt-floor').innerHTML = '<option value="">All floors</option>' + fl.map((x) => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('');
};

RPT.loadStyles = async function () {
  const a = $('#rpt-from').value, b = $('#rpt-to').value;
  if (!a || !b || !RPT.opt) return RPT.sum();
  try {
    const j = await PP.api('GET', '/planning/api/report-options?from=' + a + '&to=' + b);
    RPT.opt.styles = j.styles;
    RPT.styles = new Set([...RPT.styles].filter((id) => j.styles.some((s) => s.id === id)));
    RPT.drawStyles();
  } catch (e) { /* shown */ }
  RPT.sum();
};
RPT.drawStyles = function () {
  const all = RPT.opt.styles || [];
  $('#rpt-style-box').classList.toggle('off', !RPT.sel.has('style'));
  // buyer list (keeps the chosen buyer when the period changes)
  const bs = $('#rpt-buyer'), cur = bs.value;
  const buyers = [...new Set(all.map((s) => s.buyer))];
  bs.innerHTML = '<option value="">— Select buyer —</option>' + buyers.map((b) => '<option' + (b === cur ? ' selected' : '') + '>' + esc(b) + '</option>').join('');
  const b = bs.value;
  const sq = ($('#rpt-sq').value || '').trim().toLowerCase();
  const st = all.filter((s) => s.buyer === b);
  RPT.styles = new Set([...RPT.styles].filter((id) => st.some((s) => s.id === id)));
  $('#rpt-styles').innerHTML = !all.length ? '<div class="rpt-none">No style is planned in this period.</div>'
    : !b ? '<div class="rpt-none">Select a buyer first.</div>'
    : st.filter((s) => !sq || s.style_no.toLowerCase().indexOf(sq) >= 0 || RPT.styles.has(s.id)).map((s) =>
        '<button class="rpt-chip' + (RPT.styles.has(s.id) ? ' on' : '') + '" onclick="RPT.pick(' + s.id + ',this)">' + esc(s.style_no) + '</button>').join('') ||
      '<div class="rpt-none">No style matches “' + esc(sq) + '”.</div>';
  RPT.sum();
};
RPT.pick = function (id, btn) {
  if (RPT.styles.has(id)) RPT.styles.delete(id); else RPT.styles.add(id);
  btn.classList.toggle('on', RPT.styles.has(id)); RPT.sum();
};

RPT.sum = function () {
  const n = RPT.sel.size, a = $('#rpt-from').value, b = $('#rpt-to').value;
  const days = a && b && a <= b ? diffDays(a, b) + 1 : 0;
  $('#rpt-days').textContent = days ? days + ' day' + (days > 1 ? 's' : '') : '';
  const names = {}; (RPT.opt ? RPT.opt.reports : []).forEach((r) => { names[r.key] = r.name; });
  const fac = $('#rpt-factory'), flo = $('#rpt-floor');
  const scope = (flo.value ? flo.options[flo.selectedIndex].text : (fac.value ? fac.options[fac.selectedIndex].text : 'Whole factory'));
  const needStyle = RPT.sel.has('style') && !RPT.styles.size;
  $('#rpt-summary').innerHTML = !n ? '<span class="warn">Choose at least one report on the left</span>' :
    (n > 3 ? '<i>' + n + ' reports</i>' : [...RPT.sel].map((k) => '<i>' + esc(names[k] || k) + '</i>').join('')) +
    (a && b ? '<span>' + dlong(a) + ' → ' + dlong(b) + '</span>' : '') + '<span>' + esc(scope) + '</span>' +
    (RPT.sel.has('style') ? '<span class="' + (needStyle ? 'warn' : '') + '">' + (needStyle ? 'Pick a buyer and style' : RPT.styles.size + ' style(s)') + '</span>' : '');
  $('#rpt-go').disabled = !n || !a || !b || a > b || needStyle;
};

RPT.generate = function () {
  const a = $('#rpt-from').value, b = $('#rpt-to').value, err = $('#rpt-err');
  err.textContent = '';
  if (!RPT.sel.size) { err.textContent = 'Tick at least one report.'; return; }
  if (!a || !b) { err.textContent = 'From and To dates are required.'; return; }
  if (a > b) { err.textContent = 'From date is after To date.'; return; }
  if (RPT.sel.has('style') && !RPT.styles.size) { err.textContent = 'Style Wise Forecast: select the buyer and at least one style.'; return; }
  const q = new URLSearchParams();
  RPT.opt.reports.forEach((r) => { if (RPT.sel.has(r.key)) q.append('r', r.key); });   // 17-Dec-2026: every ticked report, not only the first three
  q.set('from', a); q.set('to', b);
  q.set('factory', $('#rpt-factory').value);   // empty = all factories (17-Dec-2026: leaving it out meant FKCL only)
  if ($('#rpt-floor').value) q.set('floor', $('#rpt-floor').value);
  if (RPT.sel.has('style')) RPT.styles.forEach((id) => q.append('order', id));
  if (RPT.capOn()) {
    ['basis', 'eff', 'view', 'kind'].forEach((k) => { const v = $('#rpt-c-' + k).value; if (v) q.set('c_' + k, v); });
    RPT.cap.groups.forEach((v) => q.append('c_group', v));
    RPT.cap.holders.forEach((v) => q.append('c_holder', v));
    RPT.cap.buyers.forEach((v) => q.append('c_buyer', v));
  }
  window.open('/planning/reports?' + q.toString(), '_blank');
};
