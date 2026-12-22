{
const $ = s => document.querySelector(s), map = $('#map'), panel = $('#panel');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ALL = [0, 500, 22900, 35300];               // 全台灣的範圍 [左, 上, 右, 下]
const OUT = {台北市: [14700, 1500], 基隆市: [21300, 1300], 新竹市: [9900, 5700], 嘉義市: [2300, 19000]}; // 太小的縣市，名稱拉到海上
const AT = {台中市: [10900, 11700], 彰化縣: [7900, 14000], 雲林縣: [7300, 17200], 嘉義縣: [10200, 19700], 高雄市: [10000, 22700], 台東縣: [14000, 23200], 台南市: [6200, 22500], 桃園市: [14300, 4500], 新北市: [18300, 5900]}; // 名稱位置微調
const ISLE = ['連江縣', '金門縣', '澎湖縣'];
const areas = c => AREAS.filter(a => a.county === c);
const area = (c, t) => AREAS.find(a => a.county === c && a.town === t);
const cache = {}, towns = c => cache[c.k] ||= fetch(`home/towns/${c.k}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).catch(e => { delete cache[c.k]; throw e });
let C = [], cur = null, T = [], box = ALL, raf = 0, turn = 0;

const cards = L => `<ul>${L.map(a => `<li><b><span>${esc(a.county)}</span>${esc(a.town)}</b><div class="go">${a.links.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join('')}</div></li>`).join('')}</ul>`;
const SRC = '<p class="src">行政區界線：內政部，經 <a href="https://github.com/dkaoster/taiwan-atlas" style="color:inherit">taiwan-atlas</a> 簡化。離島的位置和大小為示意。</p>';

function drawPanel() {
  if (!cur) { panel.innerHTML = `<h2>目前支援 ${AREAS.length} 區</h2><p class="mut">點地圖上的縣市看行政區，或直接從這裡進去。</p>${cards(AREAS)}${SRC}`; return }
  const A = areas(cur.n), rest = T.filter(t => !area(cur.n, t.n));
  panel.innerHTML = `<h2>${esc(cur.n)}</h2><p id="msg"></p>` +
    (A.length ? `<p class="mut">支援 ${A.length} 區，點紅色的區就能進去。</p>${cards(A)}` : `<p class="mut">這裡還沒有支援的行政區。目前可以看的是：</p>${cards(AREAS)}`) +
    (rest.length ? `<p class="mut"><b>還沒支援的 ${rest.length} 區</b><br>${rest.map(t => esc(t.n)).join('、')}</p>` : '') + SRC;
}

// 目前畫面上 1px 等於幾個地圖單位
const unit = b => { const r = map.getBoundingClientRect(); return Math.max((b[2] - b[0]) / r.width, (b[3] - b[1]) / r.height) };
const setBox = b => map.setAttribute('viewBox', `${b[0]} ${b[1]} ${b[2] - b[0]} ${b[3] - b[1]}`);

function drawMap() {
  const hot = cur ? [] : C.filter(c => c.T).flatMap(c => c.T.filter(t => area(c.n, t.n)));
  map.innerHTML = C.filter(c => c !== cur).map(c => `<a class="county ${ISLE.includes(c.n) ? 'isle' : ''} ${areas(c.n).length ? 'part' : ''} ${cur ? 'off' : ''}" href="#${encodeURIComponent(c.n)}" aria-label="${esc(c.n)}${areas(c.n).length ? `，支援 ${areas(c.n).length} 區` : ''}">${ISLE.includes(c.n) && !cur ? `<rect class="box" x="${c.b[0] - 350}" y="${c.b[1] - 350}" width="${c.b[2] - c.b[0] + 700}" height="${c.b[3] - c.b[1] + 700}" rx="300"/>` : ''}<path d="${c.d}"/></a>`).join('') +
    hot.map(t => `<path class="on" d="${t.d}" style="pointer-events:none"/>`).join('') +
    T.map((t, i) => { const a = area(cur.n, t.n); return a ? `<a class="town on" href="${esc(a.links[0][1])}" aria-label="${esc(t.n)}，${esc(a.links[0][0])}"><path d="${t.d}"/></a>` : `<path class="town" data-i="${i}" d="${t.d}"/>` }).join('') +
    '<g id="labs"></g>';
}

function drawLabels() {
  const u = unit(box), g = $('#labs'); if (!g) return;
  if (!cur) {
    const f = 13 * u;
    g.innerHTML = C.map(c => {
      const o = OUT[c.n], isle = ISLE.includes(c.n);
      const at = AT[c.n] || c.c;
      if (!o && !isle) return `<text class="lab" x="${at[0]}" y="${at[1]}" font-size="${f}">${esc(c.n)}</text>`;
      const [x, y] = o || [(c.b[0] + c.b[2]) / 2, c.b[3] + 350 + 11 * u], w = 46 * u, h = 34 * u;
      const side = o && Math.abs(x - c.c[0]) > w / 2 ? Math.sign(c.c[0] - x) * w / 2 : 0;
      return (o ? `<path class="lead lab" style="fill:none;stroke:#fff" d="M${x + side} ${y}L${c.c[0]} ${c.c[1]}"/><circle class="lab" cx="${c.c[0]}" cy="${c.c[1]}" r="${2.5 * u}" fill="#14262d"/>` : '') +
        `<a class="out" href="#${encodeURIComponent(c.n)}" tabindex="-1" aria-hidden="true"><rect class="hit" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/><text x="${x}" y="${y}" font-size="${f}">${esc(c.n)}</text></a>`;
    }).join('');
    return;
  }
  // 行政區名稱：已支援的先放，會疊到的就不放（下面清單有全部名稱）
  const used = [], f = 13 * u;
  g.innerHTML = T.map(t => ({t, on: !!area(cur.n, t.n), s: (t.b[2] - t.b[0]) * (t.b[3] - t.b[1])})).sort((a, b) => b.on - a.on || b.s - a.s).map(({t, on}) => {
    const F = on ? f * 1.1 : f, w = t.n.length * F / 2 + 2 * u, h = F * (on ? 1.1 : .6), small = on && (t.b[2] - t.b[0]) < 2 * w + 20 * u, y = t.c[1], x = small ? t.b[0] - w - 14 * u : t.c[0]; // 區太小就把名稱放旁邊，不蓋住顏色
    if (used.some(r => Math.abs(r[0] - x) < r[2] + w && Math.abs(r[1] - y) < r[3] + h)) return '';
    used.push([x, y, w, h]);
    if (on) return `<a class="pin" href="${esc(area(cur.n, t.n).links[0][1])}" tabindex="-1" aria-hidden="true">${small ? `<path class="pinlead" d="M${x} ${y}L${t.c[0]} ${y}"/>` : ''}<rect class="hit" x="${x - w - 8 * u}" y="${y - 22 * u}" width="${2 * w + 16 * u}" height="${44 * u}"/><rect class="pill" x="${x - w - 4 * u}" y="${y - 13 * u}" width="${2 * w + 8 * u}" height="${26 * u}" rx="${13 * u}"/><text class="hot" x="${x}" y="${y}" font-size="${F}">${esc(t.n)}</text></a>`;
    return `<text class="lab" x="${x}" y="${y}" font-size="${F}">${esc(t.n)}</text>`;
  }).join('');
}

function moveTo(b) {
  cancelAnimationFrame(raf);
  const from = box, t0 = performance.now(); box = b;
  const done = () => { setBox(b); drawLabels() };
  if (from === b || matchMedia('(prefers-reduced-motion:reduce)').matches) return done();
  setBox(from);
  const step = t => {
    const p = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - (1 - p) ** 3;
    if (p === 1) return done();
    setBox(from.map((v, i) => v + (b[i] - v) * e)); raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

async function route() {
  const me = ++turn; let n = ''; try { n = decodeURIComponent(location.hash.slice(1)) } catch {}
  const c = C.find(c => c.n === n) || null; let t = [];
  if (c) try { t = await towns(c) } catch { if (me === turn) panel.innerHTML = '<h2>行政區載入失敗</h2><p>請檢查網路後重新整理。</p>'; return }
  if (me !== turn) return;
  cur = c; T = t; $('#back').hidden = !c; document.title = c ? `${c.n} · Find UR Home` : 'Find UR Home';
  drawMap(); drawPanel();
  if (c) { const p = Math.max(c.b[2] - c.b[0], c.b[3] - c.b[1]) * .05; moveTo([c.b[0] - p, c.b[1] - p, c.b[2] + p, c.b[3] + p]); scrollTo({top: 0}) } else moveTo(ALL);
}

map.addEventListener('click', e => {
  const p = e.target.closest('path[data-i]'); if (!p) return;
  map.querySelector('.sel')?.classList.remove('sel'); p.classList.add('sel');
  $('#msg').textContent = `${T[p.dataset.i].n}還沒支援。`;
});
addEventListener('hashchange', route);
new ResizeObserver(drawLabels).observe(map);
fetch('home/counties.json').then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(async d => {
  C = d; const first = route();
  await Promise.allSettled(C.filter(c => areas(c.n).length).map(async c => { c.T = await towns(c) }));
  await first; if (!cur) { drawMap(); drawLabels() }
}).catch(() => { panel.innerHTML = `<h2>地圖載入失敗</h2><p>請重新整理，或直接從這裡進去。</p>${cards(AREAS)}` });
}
