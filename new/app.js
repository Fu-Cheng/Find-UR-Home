// 新建案清單。資料由 tools/newcase.py 產生：new/data/<區>.json
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let MAPS = new Set();   // 有自己地圖的區
let AREA = {};      // new/areas.json：代號 → 顯示名稱
const TAB = {new: '最新開案', pre: '預售中', done: '新成屋', slow: '半年沒新簽約'};
const cache = {};
let area = '', tab = 'new', sort = 'new', D = null;

const n0 = v => Math.round(v).toLocaleString('en');
const range = (a, f = n0) => f(a[0]) === f(a[1]) ? f(a[0]) : `${f(a[0])}–${f(a[1])}`;
const ym = s => s ? `${+s.slice(0, 4)} 年 ${+s.slice(5, 7)} 月` : '';
const span = o => o.since === o.to ? ym(o.to) : `${o.since.replace('-', '/')}–${o.to.replace('-', '/')}`;
const old = o => (Date.parse(D.deals) - Date.parse(o.to + '-28')) / 864e5 > 330;

function price(o) {
  if (!o.t) return '<p class="none">還沒有簽約紀錄，價格要問接待中心</p>';
  const verb = o.s === 'done' && o.after >= 3 ? '完工後成交' : '簽約';
  return `<p class="big">${o.u ? `<b>${o.u.toFixed(1)}<small>萬/坪</small></b>` : ''}<span>總價 ${range(o.t)} 萬</span></p>
<p class="when ${old(o) ? 'old' : ''}">${span(o)} ${verb} ${o.n} 筆${old(o) ? '，價格較舊' : ''}</p>
<p class="facts">${[o.a && `${range(o.a)} 坪`, o.rooms.length && `${o.rooms.join('、')} 房`, o.p && `車位約 ${o.p} 萬`].filter(Boolean).join('｜')}</p>`;
}
const stage = o => o.done ? `${ym(o.done)}完工` : o.open ? `${ym(o.open)}開案` : '';
function card(o) {
  const name = o.name || o.at, where = `${o.name ? o.name + ' ' : ''}${AREA[area]}${o.name ? '' : ' ' + o.at}`;
  const by = o.by && (/建築經理/.test(o.by) ? `${o.by}（信託登記，不是實際建商）` : o.by);
  const map = MAPS.has(area) && o.x ? `<a href="../${area}/map/#case=${o.id}">看地圖</a>` : `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}" target="_blank" rel="noopener">Google 地圖</a>`;
  return `<li id="c-${o.id}"><h2>${esc(name)}</h2>
<p class="at">${esc([o.name && o.at, by].filter(Boolean).join('｜'))}</p>${o.name ? '' : '<p class="at">資料裡沒有案名</p>'}
${price(o)}
<div class="sold">${o.hh ? `預售已登錄 <b>${o.sold}</b>／${o.hh} 戶${o.after ? `，完工後近一年再成交 ${o.after} 戶` : ''}<i aria-hidden="true"><i style="width:${Math.min(100, o.sold / o.hh * 100)}%"></i></i>` : o.after ? `完工後近一年成交 ${o.after} 戶` : `已登錄 ${o.sold} 戶，總戶數不明`}</div>
<p class="facts">${esc([stage(o), o.tf && `${o.tf} 層`, o.who.length && o.who.join('、')].filter(Boolean).join('｜'))}</p>
${o.last?.length ? `<details><summary>最近成交</summary><table><tr><th>日期</th><th>樓</th><th>房</th><th>坪數</th><th>總價</th><th>單價</th></tr>${o.last.map(r => `<tr><td>${r[0].slice(2).replaceAll('-', '/')}</td><td>${r[1] ?? '–'}</td><td>${r[2] || '–'}</td><td>${r[3].toFixed(1)}</td><td>${n0(r[4])} 萬</td><td>${r[5]?.toFixed(1) ?? '–'}</td></tr>`).join('')}</table></details>` : ''}
<p class="lk">${map}<a href="https://www.google.com/search?q=${encodeURIComponent(where + ' 建案')}" target="_blank" rel="noopener">查建案</a></p></li>`;
}

const SORT = {
  new: (a, b) => (b.done || b.open || '').localeCompare(a.done || a.open || ''),
  u: (a, b) => (a.u ?? 1e9) - (b.u ?? 1e9), t: (a, b) => (a.t?.[0] ?? 1e9) - (b.t?.[0] ?? 1e9),
  left: (a, b) => (b.hh ? b.hh - b.sold : -1) - (a.hh ? a.hh - a.sold : -1),
};
function draw() {
  $('#area').innerHTML = Object.entries(AREA).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === area}">${v}</button>`).join('');
  if (!D) return;
  $('#tabs').innerHTML = Object.entries(TAB).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === tab}">${v}<small>${D.list.filter(o => o.s === k).length}</small></button>`).join('');
  const L = D.list.filter(o => o.s === tab).sort(SORT[sort]);
  $('#n').textContent = `${L.length} 個建案｜資料到 ${D.deals.replaceAll('-', '/')}`;
  $('#list').innerHTML = L.map(card).join('');
  $('#src').innerHTML = `<p>價格是登錄的成交價，不是建商現在的開價；單價不含車位。沒登錄的戶數可能是地主戶或保留戶，不一定買得到。</p>${tab === 'done' ? '<p>完工後的成交可能有少數是屋主轉賣。</p>' : ''}<p>內政部資料：建案備查到 ${D.filed}，簽約到 ${D.deals}。</p>`;
}
async function open() {
  const [a, id] = location.hash.slice(1).split('/'); area = AREA[a] ? a : 'banqiao'; document.title = `${AREA[area]}新建案｜Find UR Home`; $('#est').href = `../${area}/`; $('#cur').href = '#' + area;
  const want = area; D = cache[area] || null; draw();
  if (!D) { $('#list').innerHTML = ''; $('#n').textContent = '載入中…' }
  try {
    const d = cache[want] ||= await fetch(`data/${want}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json() });
    if (want === area) { D = d; const o = id && d.list.find(o => o.id === id); if (o) tab = o.s; draw(); if (o) $('#c-' + o.id).scrollIntoView({block: 'center'}) }
  } catch { if (want === area) $('#n').textContent = '資料沒載到，請重新整理。' }
}
$('#area').onclick = e => { const b = e.target.closest('button'); if (b) location.hash = b.dataset.k };
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; draw(); $(`#tabs [data-k=${tab}]`).focus({preventScroll: true}) } };
$('#sort').onchange = e => { sort = e.target.value; draw() };
fetch('areas.json').then(r => r.json()).then(d => {
  AREA = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.name]));
  MAPS = new Set(Object.keys(d).filter(k => d[k].map));
  addEventListener('hashchange', open); open();
}).catch(() => $('#n').textContent = '資料沒載到，請重新整理。');
