// 只在你 Mac 上的伺服器才會被加進每一頁（GitHub 上的網站不會）。
// 登入後，每一頁讀寫的瀏覽器資料都改成存在伺服器上這個人的檔案裡，不留在這支手機或電腦。
(function () {
  'use strict';
  var x = new XMLHttpRequest();
  try { x.open('GET', '/api/me', false); x.send() } catch (e) { }
  if (x.status !== 200) { location.replace('/login/?next=' + encodeURIComponent(location.pathname + location.search + location.hash)); throw new Error('login') }
  var me = JSON.parse(x.responseText), mem = me.data || {}, ls = window.localStorage, P = Storage.prototype;
  var get = P.getItem, set = P.setItem, del = P.removeItem, clr = P.clear, keyF = P.key;
  // 這支手機以前留下的資料：先合併上去，再從手機刪掉
  var up = {}, old = [];
  for (var i = 0; i < ls.length; i++) old.push(keyF.call(ls, i));
  old.forEach(function (k) {
    var v = get.call(ls, k);
    if (k === 'fuh.homes.v1' && mem[k]) { // 兩邊的房子都留，同一間以較新的修改為準
      try { var a = JSON.parse(mem[k]), b = JSON.parse(v), by = {}; a.concat(b).forEach(function (h) { if (!h || !h.id) return; var o = by[h.id]; if (!o || (h.mt || h.t || '') > (o.mt || o.t || '')) by[h.id] = h }); v = JSON.stringify(Object.keys(by).map(function (k2) { return by[k2] })) } catch (e) { v = mem[k] }
      mem[k] = up[k] = v;
    } else if (!(k in mem)) mem[k] = up[k] = v;
    del.call(ls, k);
  });
  var q = {}, tm = 0;
  function flush(beacon) {
    clearTimeout(tm); tm = 0; var keys = Object.keys(q); if (!keys.length) return;
    var body = JSON.stringify({ set: q }); q = {};
    if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/data', new Blob([body], { type: 'application/json' }));
    else fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: body.length < 6e4, credentials: 'same-origin' }).then(function (r) { if (r.status === 401) location.replace('/login/'); else if (r.status >= 429) throw new Error(r.status) }).catch(function () { var o = JSON.parse(body).set; for (var k in o) if (!(k in q)) q[k] = o[k]; tm = setTimeout(flush, 3000) });
  }
  function put(k, v) { q[k] = v; if (!tm) tm = setTimeout(flush, 400) }
  for (var k in up) q[k] = up[k]; if (Object.keys(q).length) flush();
  P.getItem = function (k) { if (this !== ls) return get.call(this, k); k = String(k); return k in mem ? mem[k] : null };
  P.setItem = function (k, v) { if (this !== ls) return set.call(this, k, v); k = String(k); v = String(v); mem[k] = v; put(k, v) };
  P.removeItem = function (k) { if (this !== ls) return del.call(this, k); k = String(k); delete mem[k]; put(k, null) };
  P.clear = function () { if (this !== ls) return clr.call(this); for (var k in mem) put(k, null); mem = {} };
  P.key = function (i) { return this !== ls ? keyF.call(this, i) : Object.keys(mem)[i] ?? null };
  try { Object.defineProperty(ls, 'length', { get: function () { return Object.keys(mem).length } }) } catch (e) { }
  addEventListener('pagehide', function () { flush(true) });
  addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(true) });
  window.FUH_USER = me.user;
  // 線上房仲：只有伺服器說這個帳號可以用時，才在估價頁載入
  if (me.agent) addEventListener('DOMContentLoaded', function () { if (!window.AREA) return; var s = document.createElement('script'); s.src = '/avm/agent.js'; document.head.appendChild(s) });
  // 登出：一個圖示，有導覽列就放在旁邊，沒有就放右下角
  addEventListener('DOMContentLoaded', function () {
    var d = document.createElement('div'); d.id = 'fuh-user';
    d.style.cssText = 'position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99999';
    d.innerHTML = '<button type="button" aria-label="登出"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:auto" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg></button>';
    d.lastChild.title = '登出 ' + me.user.username;
    d.lastChild.style.cssText = 'width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#17607aee;color:#fff;cursor:pointer';
    d.lastChild.onclick = function () { flush(); fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).finally(function () { location.replace('/login/') }) };
    var mx = document.querySelector('#hmenu .mx'); // maps: inside the ☰ menu, so it never covers the map or the panel
    if (mx) { d.style.cssText = ''; mx.appendChild(d); return }
    var nav = document.querySelector('header nav');
    if (nav) { nav.style.display = 'flex'; nav.style.gap = '8px'; d.style.cssText = ''; d.lastChild.style.background = '#fff2'; nav.appendChild(d) }
    else document.body.appendChild(d);
  });
})();
