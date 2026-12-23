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
  // 右下角的小標籤：誰登入、登出
  addEventListener('DOMContentLoaded', function () {
    var d = document.createElement('div'); d.id = 'fuh-user';
    d.style.cssText = 'position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99999;font:13px/1.2 system-ui,sans-serif;background:#17607aee;color:#fff;border-radius:999px;padding:6px 6px 6px 12px;display:flex;gap:8px;align-items:center;box-shadow:0 2px 8px #0003';
    d.innerHTML = '<span></span><button type="button" style="border:0;border-radius:999px;background:#fff;color:#17607a;font:inherit;padding:4px 10px;cursor:pointer">登出</button>';
    d.firstChild.textContent = '👤 ' + me.user.username;
    d.lastChild.onclick = function () { flush(); fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).finally(function () { location.replace('/login/') }) };
    var nav = document.querySelector('header nav');
    if (nav) { d.style.cssText = 'display:inline-flex;gap:6px;align-items:center;font:inherit;font-size:13px;color:inherit;margin-left:6px'; d.lastChild.style.cssText = 'border:1px solid currentColor;border-radius:999px;background:none;color:inherit;font:inherit;padding:4px 10px;cursor:pointer'; nav.appendChild(d) }
    else document.body.appendChild(d);
  });
})();
