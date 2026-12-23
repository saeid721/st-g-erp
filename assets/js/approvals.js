/* Approval Center: builds the step view from the table already in the page */
(function () {
  var main = document.querySelector('main.content'), table = main && main.querySelector('table.rt');
  if (!table) return;
  var steps = [].slice.call(table.querySelectorAll('thead th'), 1).map(function (t) { return t.textContent.trim(); });
  var flt = table.querySelector('tr.flt'); if (flt) flt.remove();
  var rows = [].slice.call(table.tBodies[0].rows);
  var q = main.querySelector('#ap-q'), at = main.querySelector('#ap-at'), chips = main.querySelector('#ap-chips'),
      clear = main.querySelector('#ap-clear'), empty = main.querySelector('#ap-empty');

  function button(step, text) {
    var n = parseInt(text, 10);
    if (/Estimation/.test(text)) return 'Submission (' + (n || 1) + ')';
    return step === 'Booking' ? '' : 'Submit';
  }
  function draw(cell, step, text) {
    var state = /approved/i.test(text) ? 'done' : /^(not made|no lines)$/i.test(text) ? 'none' : 'wait';
    var label = state === 'done' ? 'Approved' : text;
    cell.dataset.state = state;
    cell.innerHTML = '<div class="ap-step ' + state + '"><span></span></div>';
    cell.querySelector('span').textContent = label;
    var name = state === 'wait' && button(step, text);
    if (name) cell.firstChild.insertAdjacentHTML('beforeend', '<button type="button">✓ ' + name + '</button><small>normally: Merchant</small>');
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
      var match = r.cells[0].textContent.toLowerCase().indexOf(text) > -1;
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
    for (var i = 1; i < r.cells.length; i++) {
      r.cells[i].dataset.label = steps[i - 1];
      draw(r.cells[i], steps[i - 1], r.cells[i].textContent.trim());
    }
  });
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
    var b = e.target.closest('.ap-step button'); if (!b) return;
    var cell = b.closest('td'); draw(cell, cell.dataset.label, 'Approved'); refresh();
  });
  refresh();
})();
