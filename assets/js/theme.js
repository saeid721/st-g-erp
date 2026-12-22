/* Page colour (16-Dec-2026): a view choice of this browser only, nothing is saved on the server.
   Black & white is the normal look and stays exactly as the style sheets have it. For another colour every rule that paints
   black (#111) takes the chosen colour, so all pages follow, also the ones with their own <style>. */
(function () {
  'use strict';
  var T = [['black', 'Black & white', '#111111'], ['blue', 'Blue & white', '#1d4ed8'], ['navy', 'Navy & white', '#14305c'], ['green', 'Green & white', '#166534'],
    ['teal', 'Teal & white', '#0f766e'], ['maroon', 'Maroon & white', '#8f1d2c'], ['purple', 'Purple & white', '#5b21b6']];
  var KEY = 'erp-theme', html = document.documentElement, done = [], BLACK = /^rgb\((17, 17, 17|0, 0, 0|15, 23, 42)\)$/;
  var PROPS = ['background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'];

  function get() { try { var v = localStorage.getItem(KEY); return T.some(function (t) { return t[0] === v; }) ? v : 'black'; } catch (e) { return 'black'; } }
  function rules(list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.style && r.selectorText && !/data-theme|th-pick/.test(r.selectorText)) {
        for (var k = 0; k < PROPS.length; k++) {
          if (BLACK.test(r.style.getPropertyValue(PROPS[k]).replace(/^#(111|111111)$/i, 'rgb(17, 17, 17)'))) r.style.setProperty(PROPS[k], 'var(--th)', r.style.getPropertyPriority(PROPS[k]));
        }
      }
      if (r.style && r.selectorText && /rgb\(17, 17, 17\)|#111\b/.test(r.style.boxShadow)) r.style.setProperty('box-shadow', r.style.boxShadow.replace(/rgb\(17, 17, 17\)|#111\b/g, 'var(--th)'), r.style.getPropertyPriority('box-shadow'));
      if (r.cssRules && r.cssRules.length) rules(r.cssRules);
    }
  }
  function paint() {
    if (html.getAttribute('data-theme') === 'black') return;
    [].forEach.call(document.styleSheets, function (s) {
      if (done.indexOf(s) >= 0) return;
      try { rules(s.cssRules); done.push(s); } catch (e) { /* not readable */ }
    });
  }
  function set(v) {
    html.setAttribute('data-theme', v);
    html.style.setProperty('--th', T.filter(function (t) { return t[0] === v; })[0][2]);
    paint(); mark();
  }
  function mark() {
    var p = document.getElementById('thPick'); if (!p) return;
    [].forEach.call(p.children, function (b) { b.setAttribute('aria-pressed', b.dataset.t === html.getAttribute('data-theme')); });
  }
  set(get());
  document.addEventListener('DOMContentLoaded', function () {
    var p = document.getElementById('thPick');
    if (p) {
      p.innerHTML = T.map(function (t) { return '<button type="button" data-t="' + t[0] + '" title="' + t[1].replace('&', '&amp;') + '" aria-label="' + t[1].replace('&', '&amp;') + '" style="--c:' + t[2] + '"></button>'; }).join('');
      p.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.t); } catch (x) { /* storage blocked */ } set(b.dataset.t); };
    }
    set(get());
    new MutationObserver(function (l) {                 /* a style added later by a pop-up */
      if (l.some(function (m) { return [].some.call(m.addedNodes, function (n) { return n.nodeName === 'STYLE' || n.nodeName === 'LINK' || n.querySelector && n.querySelector('style'); }); })) setTimeout(paint, 0);
    }).observe(html, { childList: true, subtree: true });
  });
  window.addEventListener('load', paint);
  window.addEventListener('storage', function (e) { if (e.key === KEY) set(get()); });       /* the other open tabs follow */
})();
