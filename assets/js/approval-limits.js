/* Approval limits: validation, unsaved changes, save */
(function () {
  'use strict';
  var page = document.getElementById('alPage');
  if (!page) return;

  var KEY = 'st-approval-limits';               // demo storage: this browser only
  var inputs = [].slice.call(page.querySelectorAll('.al-table input'));
  var save = document.getElementById('alSave');
  var discard = document.getElementById('alDiscard');
  var status = document.getElementById('alStatus');
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}

  function valid(v) { return v === '' || (/^\d+(\.\d{1,2})?$/.test(v) && +v <= 100); }
  function changed(i) { return i.value.trim() !== (saved[i.name] || ''); }
  function say(text, type) { status.textContent = text; status.className = 'al-status ' + (type || ''); }

  // Tooltip: which value is really used (company, then both, then default)
  function hints() {
    inputs.forEach(function (i) {
      var row = i.closest('tr');
      var own = i.value.trim();
      var both = row.querySelector('input[name$="_both"]').value.trim();
      var def = row.querySelector('.al-def').textContent.trim();
      i.title = 'Used: ' + (own ? own + ' %' : both ? both + ' % (both companies)' : def + ' (default)');
    });
  }

  function refresh() {
    var count = 0, bad = 0;
    inputs.forEach(function (i) {
      var ok = valid(i.value.trim());
      i.setAttribute('aria-invalid', String(!ok));
      i.classList.toggle('is-changed', ok && changed(i));
      if (!ok) bad++;
      if (changed(i)) count++;
    });
    discard.hidden = !count;
    hints();
    if (bad) say('Enter a number from 0 to 100 (up to 2 decimals).', 'error');
    else say(count ? count + ' unsaved change' + (count > 1 ? 's' : '') : '');
  }

  function doSave() {
    var wrong = page.querySelector('[aria-invalid="true"]');
    if (wrong) { wrong.focus(); return; }
    if (!inputs.some(changed)) { say('No changes to save.'); return; }
    var next = {};
    inputs.forEach(function (i) { if (i.value.trim() !== '') next[i.name] = i.value.trim(); });
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch (e) { say('Could not save: browser storage is blocked.', 'error'); return; }
    saved = next;
    refresh();
    say('Limits saved in this browser.', 'ok');
  }

  function reset() {
    inputs.forEach(function (i) { i.value = saved[i.name] || ''; });
    refresh();
  }

  page.addEventListener('input', refresh);
  save.addEventListener('click', doSave);
  discard.addEventListener('click', reset);
  page.addEventListener('keydown', function (e) {   // Enter: same column, next row
    var i = inputs.indexOf(e.target);
    if (e.key !== 'Enter' || i < 0) return;
    e.preventDefault();
    (inputs[i + 3] || save).focus();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); }
  });
  window.addEventListener('beforeunload', function (e) {
    if (inputs.some(changed)) { e.preventDefault(); e.returnValue = ''; }
  });
  reset();
})();
