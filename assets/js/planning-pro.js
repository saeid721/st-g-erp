/* Production Planning: Board / Pending orders tabs on phone and tablet (the board re-renders itself) */
(function () {
  var root = document.getElementById('pb'); if (!root) return;
  var view = 'board', nav = document.createElement('div'); nav.className = 'pbp-nav no-print';
  nav.innerHTML = '<p hidden>Order selected. Tap a day on a sewing line.</p><div><button type="button" data-v="board">Planning board</button><button type="button" data-v="orders">Pending orders <b></b></button></div>';
  root.parentNode.insertBefore(nav, root);
  function sync() {
    var count = root.querySelector('.pb-po em');
    root.dataset.view = view;
    nav.querySelector('b').textContent = count ? count.textContent : '';
    nav.querySelector('p').hidden = !root.querySelector('.pb-card.sel,.pb-list tr.sel');
    [].forEach.call(nav.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === view); b.setAttribute('aria-pressed', b.dataset.v === view); });
  }
  nav.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { view = b.dataset.v; sync(); } });
  root.addEventListener('click', function (e) {          // a ticked order goes to the board to pick a day
    if (!e.target.matches('[data-o] input[type=checkbox]')) return;
    setTimeout(function () { if (root.querySelector('.pb-card.sel,.pb-list tr.sel')) view = 'board'; sync(); });
  }, true);
  new MutationObserver(sync).observe(root, { childList: true });
  sync();
})();
