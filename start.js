/* Start screen: pick an MRT station to start walking from; in town the 換站 button brings the list back and takes you there.
   Station positions are in town units (1 unit = 4 m). Most come from the game's MRT line table (TF.MT.lines);
   the extra ones (circular, brown and green line) are the station buildings in map/places.json. */
(function(){
const EXTRA=[
 {k:'Y',zh:'環狀線',col:'#ffdb00',st:[['Y10','頭前庄',-2619.9,-153.5],['Y11','新埔民生',-2462.2,221.4],['Y12','板橋',-2514.5,514.7],['Y13','板新',-2319.1,544.2],['Y14','中原',-2013.0,719.4]]},
 {k:'BR',zh:'文湖線',col:'#c48c31',st:[['BR09','大安',-522.4,33.9],['BR10','忠孝復興',-518.7,-204],['BR11','南京復興',-508.9,-502.3],['BR12','中山國中',-510.1,-736.5],['BR13','松山機場',-323.1,-807.2],['BR08','科技大樓',-526.3,225.9],['BR07','六張犁',-284.8,286.5],['BR23','南港軟體園區',1302.9,-715.3],['BR24','南港展覽館',1350.0,-585.4]]},
 {k:'G',zh:'松山新店線',col:'#008659',st:[['G13','北門',-1363.0,-422.6],['G12','西門',-1405.3,-236.4],['G10','中正紀念堂',-1179.9,12.9],['G16','松江南京',-787.5,-489.2],['G15','南京復興',-508.9,-502.3]]}];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=document.createElement('style');css.textContent=`
#bqStart{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,10,18,.55);font-family:"Noto Sans TC",system-ui,sans-serif;color:#fff}
#bqStart[hidden]{display:none}
#bqStart .box{width:min(720px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:rgba(18,16,24,.92);border:1px solid rgba(255,255,255,.18);border-radius:20px;overflow:hidden}
#bqStart header{padding:20px 22px 12px}
#bqStart h1{margin:0;font:400 30px/1.1 Bungee,"Noto Sans TC",sans-serif;color:#ffd23f}
#bqStart p{margin:6px 0 0;opacity:.8;font-size:14px}
#bqStart .q{margin:12px 0 0;width:100%;font:16px "Noto Sans TC",sans-serif;padding:10px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff}
#bqStart .list{overflow-y:auto;padding:4px 22px 20px}
#bqStart h2{font-size:13px;font-weight:700;margin:14px 0 6px;display:flex;align-items:center;gap:8px;opacity:.9}
#bqStart h2 i{width:14px;height:14px;border-radius:50%;display:inline-block}
#bqStart .row{display:flex;flex-wrap:wrap;gap:8px}
#bqStart button.s{min-height:44px;padding:0 14px;border-radius:22px;border:2px solid var(--c);background:rgba(255,255,255,.06);color:#fff;font:700 15px "Noto Sans TC",sans-serif;cursor:pointer}
#bqStart button.s small{font-weight:500;opacity:.65;margin-left:6px;font-size:11px}
#bqStart button.s:hover,#bqStart button.s:focus-visible{background:var(--c);outline:none}
#bqStart button.go{margin:10px 22px 0;min-height:46px;border-radius:14px;border:0;background:#ffd23f;color:#1a1a1a;font:900 16px "Noto Sans TC",sans-serif;cursor:pointer}
#bqStart .x{position:absolute;right:14px;top:12px;width:44px;height:44px;border:0;background:none;color:#fff;font-size:26px;cursor:pointer}
#bqWhere{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 26px);transform:translateX(140px);pointer-events:auto;background:rgba(18,16,24,.6);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:14px;padding:4px 10px;font:700 13px "Noto Sans TC",sans-serif;cursor:pointer;min-height:28px}
body:not(.intown) #bqWhere{display:none}
html.rot #bqWhere{top:38px}
#twOut,#twAv,#twHome,#twTime,#twWx,#twMenuB .n,#twMenuB .dot,#twDrawer .tw-on,#townUI .tw-t,#twList,#select,#gate,#login{display:none!important}
#twDrawer .mg{border-top:0!important;margin-top:0!important;padding-top:0!important}`;
document.head.appendChild(css);

let lines=null;
function build(){
  const T=window.TF;const M=T.MT.lines;
  lines=[...['BL','R','O'].filter(k=>M[k]).map(k=>({k,zh:M[k].zh,col:M[k].col,st:M[k].st.map(s=>[s[0],s[1],s[3],s[4]])})),...EXTRA];
  // Banqiao first: the blue line west of Longshan Temple and the circular line
  const box=document.createElement('div');box.id='bqStart';box.setAttribute('role','dialog');box.setAttribute('aria-label','選擇起點捷運站');
  let saved=null;try{saved=JSON.parse(localStorage.getItem('pfPos:你')||'null')}catch(e){}
  box.innerHTML=`<div class="box" style="position:relative"><button class="x" type="button" aria-label="關閉" hidden>×</button><header><h1>房價漫遊</h1><p>選一個捷運站當起點，在台北和板橋的街道上走走，身邊的實價登錄成交會跟著你。</p><input class="q" type="search" placeholder="搜尋車站，例如 府中" aria-label="搜尋車站"></header>`+
   (saved&&Number.isFinite(saved.x)?`<button class="go" type="button" data-resume="1">從上次的位置繼續</button>`:'')+
   `<div class="list">`+lines.map(L=>`<section data-k="${L.k}"><h2><i style="background:${L.col}"></i>${esc(L.zh)}</h2><div class="row">`+L.st.map(s=>`<button class="s" type="button" style="--c:${L.col}" data-x="${s[2]}" data-z="${s[3]}" data-n="${esc(s[1])}">${esc(s[1])}<small>${esc(s[0])}</small></button>`).join('')+`</div></section>`).join('')+`</div></div>`;
  document.body.appendChild(box);
  box.querySelector('.q').addEventListener('input',e=>{const q=e.target.value.trim();box.querySelectorAll('button.s').forEach(b=>b.hidden=!!q&&!b.dataset.n.includes(q));box.querySelectorAll('section').forEach(s=>s.hidden=![...s.querySelectorAll('button.s')].some(b=>!b.hidden))});
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('x')){box.hidden=true;return}
    if(b.dataset.resume){box.hidden=true;T.go(null);return}
    if(b.dataset.x)pick(+b.dataset.x,+b.dataset.z,b.dataset.n)});
  box.addEventListener('keydown',e=>e.stopPropagation());
}
let first=true,want=null;
function pick(x,z,n){const T=window.TF,box=document.getElementById('bqStart');box.hidden=true;want={x,z,n};where(n);
  if(first){first=false;T.go({x,z,r:0});return}
  // already in town: load the tiles there, then step out next to the station
  Promise.all(T.tilesNear(x,z,2).map(k=>T.tileFetch(k))).then(()=>{T.townSpawn(T.TOWN.me,{x,z,r0:2,r1:7});T.TOWN.tgt=null;T.TOWN.camInit=0;T.posSave()})}
function where(n){let b=document.getElementById('bqWhere');const U=document.getElementById('townUI');if(!U)return;
  if(!b){b=document.createElement('button');b.id='bqWhere';b.type='button';b.title='換一個捷運站';b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const s=document.getElementById('bqStart');s.querySelector('.x').hidden=false;s.querySelector('[data-resume]')?.remove();s.hidden=false;s.querySelector('.q').focus()});U.appendChild(b)}
  b.textContent='🚇 換站'+(n?' · '+n:'')}
// the first time you arrive: step out beside the station rather than inside it
let placed=false;
(function wait(){const T=window.TF;if(!T||!document.getElementById('townUI')){setTimeout(wait,100);return}
  if(!lines)build();
  if(T.G.mode==='town'&&T.TOWN.me&&!placed){placed=true;where(want&&want.n);if(want)T.townSpawn(T.TOWN.me,{x:want.x,z:want.z,r0:2,r1:7})}
  setTimeout(wait,200)})();
})();
