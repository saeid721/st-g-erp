/* Type-to-search dropdowns for every <select> in the app.
   The original <select> stays in place (all existing logic keeps working);
   a searchable list is drawn on top when the select is clicked or focused. */
(function () {
  'use strict';

  var open = null;
  var openFor = null;
  var MIN_OPTIONS = 2;   // every real list (3+ items) gets type-to-search

  function closeList() {
    if (open) { open.remove(); open = null; openFor = null; }
  }

  function forced(sel) {
    return sel.matches('select[data-role="buyer"], select[data-role="style"], select[data-combo]');
  }

  function eligible(sel) {
    if (!sel || sel.tagName !== 'SELECT' || sel.disabled || sel.multiple) return false;
    if (sel.getAttribute('data-nocombo') !== null) return false;
    if (forced(sel)) return true;
    return sel.options.length > MIN_OPTIONS;
  }

  function build(sel) {
    closeList();
    var rect = sel.getBoundingClientRect();
    var box = document.createElement('div');
    box.className = 'combo';
    box.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - 280)) + 'px';
    box.style.top = (rect.bottom + 2) + 'px';
    box.style.width = Math.max(rect.width, 240) + 'px';

    var inp = document.createElement('input');
    inp.className = 'combo-in';
    inp.placeholder = 'Type to search…';
    box.appendChild(inp);

    var list = document.createElement('div');
    list.className = 'combo-list';
    box.appendChild(list);

    function fill(term) {
      list.innerHTML = '';
      var t = term.toLowerCase();
      var shown = 0;
      Array.prototype.forEach.call(sel.options, function (o) {
        if (o.hidden) return;
        if (!o.value && !(o.text || '').trim()) return;          // blank placeholder only
        if (t && o.text.toLowerCase().indexOf(t) === -1) return;
        if (shown++ > 300) return;
        var d = document.createElement('div');
        d.className = 'combo-item' + (o.selected ? ' sel' : '') + (o.value ? '' : ' combo-all');
        d.textContent = o.text;
        d.addEventListener('mousedown', function (ev) {
          ev.preventDefault();
          sel.value = o.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          closeList();
        });
        list.appendChild(d);
      });
      if (!shown) {
        var e = document.createElement('div');
        e.className = 'combo-empty';
        e.textContent = 'No match';
        list.appendChild(e);
      }
    }

    inp.addEventListener('input', function () { fill(inp.value); });
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { closeList(); }
      if (ev.key === 'Enter') {
        var first = list.querySelector('.combo-item');
        if (first) { ev.preventDefault(); first.dispatchEvent(new MouseEvent('mousedown')); }
      }
    });

    document.body.appendChild(box);
    fill('');
    inp.focus();
    open = box;
    openFor = sel;
  }

  function maybeOpen(e) {
    var sel = e.target && e.target.closest && e.target.closest('select');
    if (!sel || !eligible(sel)) return;
    e.preventDefault();               // stop the browser's own dropdown
    if (openFor === sel) return;
    build(sel);
  }

  ['pointerdown', 'mousedown', 'click'].forEach(function (type) {
    document.addEventListener(type, maybeOpen, true);
  });

  // keyboard users
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
    var sel = document.activeElement;
    if (!eligible(sel)) return;
    e.preventDefault();
    build(sel);
  }, true);

  // click outside closes
  document.addEventListener('mousedown', function (e) {
    if (!open) return;
    if (e.target.closest && (e.target.closest('.combo') || e.target.closest('select'))) return;
    closeList();
  });
})();
