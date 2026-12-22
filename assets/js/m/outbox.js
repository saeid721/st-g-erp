/* ST G-ERP phone outbox: works without network.
   A save (production entry, production study, capacity timing, assessment, manpower / target) that cannot reach the
   ERP is kept on this phone and sent by itself when the factory WiFi is back - nothing typed is lost.
   (The hourly entry has its own queue in m.js.) */
(function () {
  'use strict';
  var K = 'shl_outbox', real = window.fetch.bind(window);
  var SAVE = /^\/(m\/api\/(entry\/[a-z_]+\/save|ps\/\d+\/save|cap\/\d+\/(item|settings)|assess\/save|skills)|production\/(manpower|target)\/api\/save)/;
  function all() { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { return []; } }
  function keep(a) { try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* storage blocked */ } badge(); }
  function path(u) { try { return new URL(u, location.href); } catch (e) { return null; } }
  function queueable(url, o) {
    var u = path(url);
    return o && (o.method || 'GET').toUpperCase() === 'POST' && u && u.origin === location.origin && SAVE.test(u.pathname) &&
      (o.body == null || typeof o.body === 'string');
  }
  function put(url, o) {
    var u = path(url), a = all(), item = { url: u.pathname + u.search, body: o.body || '', type: (o.headers && (o.headers['Content-Type'] || o.headers['content-type'])) || 'application/json', t: Date.now(), page: document.title };
    // a later save of the same thing replaces the earlier one (capacity timings are each kept)
    if (!/\/item$/.test(u.pathname)) a = a.filter(function (x) { return x.url !== item.url; });
    a.push(item); keep(a);
  }
  function reply() {
    return new Response(JSON.stringify({ ok: false, queued: true,
      message: '📶 No network — saved on this phone. It goes to the ERP by itself when the WiFi is back (' + all().length + ' waiting).' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  window.fetch = function (url, o) {
    if (!queueable(url, o)) return real(url, o);
    return real(url, o).catch(function (e) { put(url, o); return reply(); });
  };

  var busy = false;
  async function flush() {
    var a = all();
    if (busy || !a.length) return 0;
    busy = true;
    var sent = 0;
    try {
      while (a.length) {
        var x = a[0], r;
        try { r = await real(x.url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': x.type }, body: x.body }); }
        catch (e) { break; }                                   // still offline
        if (r.status === 401 || r.redirected) { badge('login'); break; }   // signed out: keep it until the login
        var j = null;
        try { j = await r.clone().json(); } catch (e) { /* not json */ }
        a.shift(); keep(a);
        if (j && j.ok === false) toast('Not saved (' + (x.page || x.url) + '): ' + (j.message || 'refused by the ERP'), true);
        else sent++;
        a = all();
      }
    } finally { busy = false; }
    if (sent) toast(sent + ' saved entr' + (sent === 1 ? 'y' : 'ies') + ' sent to the ERP ✓');
    return sent;
  }
  function online() {                                       // the ERP answers again: pages load fresh from it
    try { if (window.ShanguApp && ShanguApp.net) ShanguApp.net(); } catch (e) { /* old app */ }
    flush();
  }
  async function ping() {
    try { var r = await real('/m/manifest.webmanifest?ping=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }); if (r.ok) online(); }
    catch (e) { badge(); }
  }

  var el;
  function badge(state) {
    var n = all().length;
    if (!document.body) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'shl-ob';
      el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));z-index:9999;' +
        'background:#b45309;color:#fff;font:700 13px system-ui,sans-serif;padding:8px 14px;border-radius:20px;box-shadow:0 6px 18px rgba(0,0,0,.25);max-width:92%;text-align:center';
      el.onclick = function () { ping(); };
      document.body.appendChild(el);
    }
    var off = false;
    try { off = !!(window.ShanguApp && ShanguApp.offline && ShanguApp.offline()); } catch (e) { /* old app */ }
    if (state === 'login') el.textContent = '🔒 ' + n + ' saved on phone — sign in again to send them';
    else if (n) el.textContent = '📶 ' + n + ' saved on phone — will send when WiFi is back (tap to try)';
    else if (off || !navigator.onLine) el.textContent = '📶 Offline — showing the last copy of this page';
    el.hidden = !(n || off || !navigator.onLine || state === 'login');
  }
  function toast(t, bad) {
    badge();
    var d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(12px + env(safe-area-inset-top));z-index:9999;background:' + (bad ? '#dc2626' : '#059669') + ';color:#fff;max-width:92%;text-align:center;' +
      'font:700 14px system-ui,sans-serif;padding:9px 16px;border-radius:20px;box-shadow:0 6px 18px rgba(0,0,0,.25)';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, bad ? 9000 : 3500);
  }

  window.SHL_OUTBOX = { all: all, flush: flush, ping: ping };
  window.addEventListener('online', ping);
  window.addEventListener('offline', function () { badge(); });
  document.addEventListener('DOMContentLoaded', function () { badge(); ping(); });
  setInterval(ping, 20000);
})();
