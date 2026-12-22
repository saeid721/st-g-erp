/* Delete a grid row: unsaved rows disappear, saved rows are deleted from the DB */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-del-row]');
    if (!btn) return;
    var tr = btn.closest('tr');
    var table = btn.closest('table');
    if (!tr || !table) return;

    var id = tr.getAttribute('data-id');
    if (!id) { tr.remove(); return; }

    if (!confirm('Delete this saved row from the database?')) return;

    var f = document.createElement('form');
    f.method = 'post';
    f.action = '/production/' + table.getAttribute('data-grid') + '/' + id + '/delete';
    f.style.display = 'none';
    document.body.appendChild(f);
    if (window.ERPkeep) ERPkeep();          // the page comes back at the same place
    f.submit();
  });
})();
