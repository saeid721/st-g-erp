/* Approval Center: builds the step view from the table already in the page */
(function () {
  var main = document.querySelector('main.content'), table = main && main.querySelector('table.rt');
  if (!table) return;
  var steps = [].slice.call(table.querySelectorAll('thead th'), 1).map(function (t) { return t.textContent.trim(); });
  var flt = table.querySelector('tr.flt'); if (flt) flt.remove();
  var rows = [].slice.call(table.tBodies[0].rows);
  var q = main.querySelector('#ap-q'), at = main.querySelector('#ap-at'), chips = main.querySelector('#ap-chips'),
      clear = main.querySelector('#ap-clear'), empty = main.querySelector('#ap-empty');

  function draw(cell, text, name) {
    var state = /approved|old system/i.test(text) ? 'done' : /^(not made|no lines)$/i.test(text) ? 'none' : 'wait';
    var label = state === 'done' ? 'Approved' : text;
    cell.dataset.state = state;
    cell.innerHTML = '<div class="ap-step ' + state + '"><span></span></div>';
    cell.querySelector('span').textContent = label;
  }
  function current(r) {                       // first step that is not approved yet
    for (var i = 1; i < r.cells.length; i++) if (r.cells[i].dataset.state !== 'done') return i - 1;
    return -1;
  }
  function refresh() {
    var text = q.value.trim().toLowerCase(), shown = 0, count = steps.map(function () { return 0; });
    rows.forEach(function (r) {
      var now = current(r);
      for (var i = 1; i < r.cells.length; i++) r.cells[i].firstChild.classList.toggle('now', i - 1 === now);
      var old = r.querySelector('.ap-act'); if (old) old.remove();
      if (now > -1 && r.cells[now + 1].dataset.state === 'wait') {
        var act = document.createElement('button'); act.type = 'button'; act.className = 'ap-act';
        act.textContent = '✓ Approve ' + steps[now]; r.cells[now + 1].firstChild.appendChild(act);
      }
      var done = [].filter.call(r.cells, function (c) { return c.dataset.state === 'done'; }).length;
      var pg = r.cells[0].querySelector('.ap-pg');
      pg.style.setProperty('--p', done / steps.length * 100 + '%'); pg.textContent = done + ' of ' + steps.length + ' approved';
      var match = r.dataset.find.indexOf(text) > -1;
      if (match && now > -1) count[now]++;
      r.hidden = !(match && (at.value === '' || +at.value === now));
      if (!r.hidden) shown++;
    });
    chips.innerHTML = steps.map(function (s, i) {
      return '<button type="button" data-i="' + i + '" class="' + (at.value === String(i) ? 'on' : '') + '">At ' + s + ' <b>' + count[i] + '</b></button>';
    }).join('') + '<button type="button" data-i="">Orders shown <b>' + shown + '</b></button>';
    clear.hidden = !text && at.value === '';
    empty.hidden = shown > 0;
  }

  rows.forEach(function (r) {
    r.dataset.find = r.cells[0].textContent.toLowerCase();
    r.cells[0].insertAdjacentHTML('beforeend', '<span class="ap-pg"></span>');
    for (var i = 1; i < r.cells.length; i++) {
      var cell = r.cells[i];
      cell.dataset.label = steps[i - 1];
      draw(cell, cell.textContent.trim());
    }
  });
  var note = main.querySelector('.ap-note');
  note.textContent = 'Tap “Approve” on the current step. Demo data: approvals reset when the page reloads.';
  var toast = document.createElement('div'), undo, timer; toast.className = 'ap-toast'; toast.hidden = true;
  toast.setAttribute('role', 'status'); toast.innerHTML = '<span></span><button type="button">Undo</button>'; document.body.appendChild(toast);
  toast.querySelector('button').onclick = function () { if (undo) undo(); toast.hidden = true; };
  steps.forEach(function (s, i) { at.add(new Option('At ' + s, i)); });
  q.addEventListener('input', refresh);
  at.addEventListener('change', refresh);
  main.querySelector('#ap-show').addEventListener('click', refresh);
  clear.addEventListener('click', function () { q.value = ''; at.value = ''; refresh(); });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    at.value = at.value === b.dataset.i ? '' : b.dataset.i; refresh();
  });
  table.addEventListener('click', function (e) {      // demo only: nothing is saved
    var b = e.target.closest('.ap-act'); if (!b) return;
    var td = b.closest('td'), was = td.querySelector('span').textContent, job = td.parentNode.cells[0].querySelector('b').textContent;
    draw(td, 'Approved'); refresh();
    undo = function () { draw(td, was); refresh(); };
    toast.querySelector('span').textContent = job + ': ' + td.dataset.label + ' approved'; toast.hidden = false;
    clearTimeout(timer); timer = setTimeout(function () { toast.hidden = true; }, 6000);
  });
  refresh();
})();