/* TV Dashboard: card view helpers for phone and tablet */
(function () {
  var tv = document.getElementById('tv'), table = tv.querySelector('.tv-t'), empty = tv.querySelector('.tv-empty');
  var ach = table.tHead.rows[0].cells.length - 4;
  [].forEach.call(table.querySelectorAll('tbody tr'), function (r) {
    if (r.matches('.tv-floor')) {
      var c = r.cells[0]; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-expanded', 'true');
      var fold = function () { c.setAttribute('aria-expanded', !r.parentNode.classList.toggle('tvp-shut')); };
      c.onclick = fold; c.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(); } };
      return;
    }
    var a = r.querySelector('.c' + ach); if (!a) return;
    var v = parseFloat(a.textContent) || 0;
    r.style.setProperty('--p', Math.min(v, 100) + '%'); r.dataset.tone = v >= 100 ? 'good' : v >= 90 ? 'warn' : 'bad';
  });
  var none = document.createElement('p'); none.className = 'tvp-none'; none.textContent = 'No line matches. Clear the search or turn off “Behind only”.'; none.hidden = true;
  table.parentNode.appendChild(none);
  var back = document.createElement('button'); back.type = 'button'; back.className = 'tv-btn tvp-back'; back.textContent = 'Show data for 16-11-2026';
  back.onclick = function () {
    tv.querySelector('[data-f="0"][data-l="-1"]').click();
    var d = tv.querySelector('.tv-tools .tv-date'); d.value = '2026-11-16'; d.dispatchEvent(new Event('change', { bubbles: true }));
  };
  empty.appendChild(back);
  function check() {
    var any = [].some.call(table.tBodies, function (b) { return !b.hidden && [].some.call(b.rows, function (r) { return !r.hidden && !r.matches('.tv-floor,.tv-sub,.tv-grand'); }); });
    if (none.hidden !== any) none.hidden = any;
  }
  tv.addEventListener('input', check); tv.addEventListener('click', function () { setTimeout(check); });
})();
