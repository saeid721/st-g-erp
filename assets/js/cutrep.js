/* Cutting Reports: a click opens the filter; Show, Print and Excel use the same address. */
(function () {
  'use strict';
  var B = window.CR, D = document.getElementById('crd'), box = D.querySelector('.f'), key = '', J = null, S = {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var opt = function (v, t) { return '<option value="' + esc(v) + '"' + (String(S[this] == null ? '' : S[this]) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  var sel = function (k, label, list, all, wide) { return '<label' + (wide ? ' class="w"' : '') + '>' + label + '<select data-f="' + k + '">' + (all ? opt.call(k, '', all) : '') + list.map(function (x) { return opt.call(k, x[0], x[1]); }).join('') + '</select></label>'; };
  var inp = function (k, label, type) { return '<label class="' + (type === 'date' ? 'd' : '') + '"><span>' + label + '</span><input type="' + type + '" data-f="' + k + '" value="' + esc(S[k]) + '"' + (type === 'date' ? ' max="' + B.today + '" data-nonav="1"' : '') + '></label>'; };
  var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }).map(function (x) { return [x, x]; }); };
  var rows = function () { return J ? J.order.sizes.filter(function (r) { return (!S.po || r.po === S.po) && (!S.colour || r.colour === S.colour); }) : []; };
  var day = function (d) { return d ? d.slice(8) + '-' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+d.slice(5, 7) - 1] + '-' + d.slice(0, 4) : ''; };
  var F = {
    job: function () { return '<label class="w p">Job No, style or buyer<input data-j autocomplete="off" placeholder="Type and choose" value="' + esc(J ? J.order.our_ref + ' · ' + J.order.buyer + ' · ' + J.order.style : '') + '"><ul hidden></ul></label>'; },
    po: function () { var a = uniq(J ? J.order.sizes.map(function (r) { return r.po; }) : []); return sel('po', 'PO', a, 'All (' + a.length + ')'); },
    colour: function () { var a = uniq((J ? J.order.sizes : []).filter(function (r) { return !S.po || r.po === S.po; }).map(function (r) { return r.colour; })); return sel('colour', 'Colour', a, key === 'order-sheet' ? 'Choose the colour' : 'All (' + a.length + ')'); },
    size: function () { var a = uniq(rows().map(function (r) { return r.size; })); return sel('size', 'Size', a, 'All (' + a.length + ')'); },
    place: function () { return sel('place', 'Fabric', (J ? J.order.fabrics : []).map(function (x) { return [x.place, x.place + (x.main ? ' (main)' : '')]; })); },
    cut: function () { return sel('cut', 'Cut No', (J ? J.cuts : []).map(function (c) { return [c.id, 'Cut ' + c.cut_no + ' · ' + day(c.cut_date) + ' · ' + c.colour + ' · ' + c.pcs.toLocaleString('en-US') + ' pcs' + (c.bundles ? ' · ' + c.bundles.n + ' bundles' : '') + (c.status === 'ok' ? '' : ' · ' + c.status)]; }), J && !J.cuts.length ? 'No cut is saved for this job' : 'Choose the cut', true); },
    from: function () { return inp('from', 'Cut from', 'date'); }, to: function () { return inp('to', 'Cut to', 'date'); },
    date: function () { return inp('date', 'Report date', 'date'); }, month: function () { return inp('month', 'Month', 'month'); },
    days: function () { return sel('days', 'Styles running in line, last', [[7, '7 days'], [15, '15 days'], [30, '30 days'], [60, '60 days']]); },
    factory: function () { return sel('factory', 'Factory', B.factories, ''); }, buyer: function () { return sel('buyer', 'Buyer', B.buyers, 'All'); }, orders: function () { return sel('orders', 'Orders', B.orders); },
    view: function () { return sel('view', 'Show by', B.views); }, q: function () { return inp('q', 'Search', 'text'); }
  };
  function draw() {
    var f = B.fields[key], own = !B.elsewhere[key];
    D.querySelector('.h b').textContent = B.titles[key];
    box.innerHTML = f.map(function (k) { return F[k](); }).join('') + (own ? sel('paper', 'Paper', [['landscape', 'A4 Landscape'], ['portrait', 'A4 Portrait']]) : '') + '<div class="e" hidden></div>';
    D.querySelector('[data-a=xls]').hidden = D.querySelector('[data-a=print]').hidden = key === 'bundle-register';
    box.querySelectorAll('select[data-f]').forEach(function (e) { S[e.dataset.f] = e.value; });
  }
  function say(t) { var e = box.querySelector('.e'); e.textContent = t; e.hidden = !t; }
  function load(id, done) {
    fetch('/production/cutting-job/' + id).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { return say(d.message); }
      J = d; S.job = d.order.id; draw(); if (done) { done(); }
    }).catch(function () { say('The job could not be read. Try again.'); });
  }
  function open(k, had) {
    key = k; S = { date: B.last, month: B.last.slice(0, 7), days: 7, view: 'cut', orders: 'finished', paper: 'landscape', factory: (B.factories[0] || [''])[0] };
    if (k === 'register') { S.from = B.last.slice(0, 8) + '01'; S.to = B.today; }
    Object.keys(had || {}).forEach(function (x) { S[x] = had[x]; });
    var f = B.fields[k], job = f.indexOf('job') >= 0 ? +S.job || (J && J.order.id) : 0;
    if (!f.length) { location.href = B.elsewhere[k]; return; }
    if (!D.open) { D.showModal(); }
    if (job && !(J && J.order.id === job)) { J = null; draw(); load(job); } else { if (J) { S.job = J.order.id; } draw(); }
  }
  function url() {
    var q = new URLSearchParams();
    if (B.fields[key].indexOf('job') >= 0) {
      if (!J) { say('Choose the job from the list.'); return ''; }
      q.set('job', J.order.id);
    }
    box.querySelectorAll('[data-f]').forEach(function (e) { if (e.value || e.dataset.f === 'factory') { q.set(e.dataset.f, e.value); } });
    if (B.fields[key].indexOf('cut') >= 0 && !q.get('cut')) { say('Choose the cut.'); return ''; }
    if (key === 'order-sheet' && !q.get('colour')) { say('Choose the colour. A Cut Order Sheet is for one colour.'); return ''; }
    if (q.get('from') && q.get('to') && q.get('from') > q.get('to')) { say('The first date is after the last date.'); return ''; }
    return (B.elsewhere[key] || '/production/cutting-report/' + key) + '?' + q;
  }
  function print(u) {                                            // the report prints from a hidden frame, the list stays open
    var old = document.getElementById('crp'); if (old) { old.remove(); }
    var i = document.createElement('iframe'); i.id = 'crp'; i.style.cssText = 'position:fixed;left:-3000px;top:0;width:1500px;height:1000px;border:0';
    i.onload = function () { setTimeout(function () { i.contentWindow.focus(); i.contentWindow.print(); }, 500); };
    i.src = u; document.body.appendChild(i);
  }
  document.querySelector('.crl').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) { open(b.dataset.k); } });
  D.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a]'), li = e.target.closest('li[data-id]');
    if (li) { e.preventDefault(); S.po = S.colour = S.size = S.place = S.cut = ''; load(li.dataset.id); return; }
    if (!a) { return; }
    if (a.dataset.a === 'x') { D.close(); return; }
    var u = url(); if (!u) { return; }
    if (a.dataset.a === 'show') { location.href = u; } else if (a.dataset.a === 'xls') { location.href = '/export.xlsx?path=' + encodeURIComponent(u); } else { print(u); }
  });
  box.addEventListener('change', function (e) {
    var k = e.target.dataset.f; if (!k) { return; }
    S[k] = e.target.value; say('');
    if (k === 'po') { S.colour = S.size = ''; } if (k === 'colour') { S.size = ''; }
    if ((k === 'po' || k === 'colour') && J) { draw(); }
  });
  var t = 0;
  function find(e) {
    if (!e.target.matches('[data-j]')) { return; }
    var i = e.target, ul = i.nextElementSibling, q = J && i.value.indexOf(' · ') > 0 ? '' : i.value; clearTimeout(t);
    t = setTimeout(function () {
      fetch('/production/cutting-jobs?q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (d) {
        ul.innerHTML = d.map(function (o) { return '<li data-id="' + o.id + '"><b>' + esc(o.job) + '</b> · ' + esc(o.buyer) + ' · ' + esc(o.style) + ' · ' + Number(o.qty || 0).toLocaleString('en-US') + ' pcs</li>'; }).join('') || '<li>No job found</li>'; ul.hidden = false;
      });
    }, 200);
  }
  box.addEventListener('input', function (e) { if (e.target.matches('[data-j]')) { J = null; S.job = ''; } find(e); });
  box.addEventListener('focusin', function (e) { if (e.target.matches('[data-j]')) { e.target.select(); find(e); } });
  box.addEventListener('focusout', function (e) { if (e.target.matches('[data-j]')) { var ul = e.target.nextElementSibling; setTimeout(function () { ul.hidden = true; }, 250); } });
  if (B.open && B.fields[B.open]) { open(B.open, B.had); }
}());
