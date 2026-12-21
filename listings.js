/* Homes for sale near you (在售): the G key or the 在售 button opens a panel with where you are (里 and the nearest road),
   filters like the big listing sites (type, age, rooms, floor, parking) and buttons that open 591, 信義房屋 and 永慶房屋
   on their own sites with your area (and the filters each site's address accepts). Nothing is copied from those sites.
   map/villages.json: Banqiao's 126 villages (里) in town units. */
(function(){
const F={type:'',age:'',room:'',floor:'',park:''};
try{Object.assign(F,JSON.parse(localStorage.getItem('fuhFilter')||'{}'))}catch(e){}
const OPT={
 type:['型態',[['','不限'],['大樓','電梯大樓'],['華廈','華廈'],['公寓','公寓'],['透天','透天厝']]],
 age:['屋齡',[['','不限'],['0-5','5 年內'],['5-10','5–10 年'],['10-20','10–20 年'],['20-30','20–30 年'],['30-','30 年以上']]],
 room:['房數',[['','不限'],['1','1 房'],['2','2 房'],['3','3 房'],['4','4 房以上']]],
 floor:['樓層',[['','不限'],['1-5','1–5 樓'],['6-12','6–12 樓'],['13-','13 樓以上']]],
 park:['車位',[['','不限'],['1','要車位'],['0','不要車位']]]};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=document.createElement('style');css.textContent=`
#fuhBtn{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:calc(env(safe-area-inset-bottom) + 280px);width:58px;height:58px;border-radius:50%;border:2px solid #fff;background:#ff4f00;color:#fff;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;font:900 15px/1 "Noto Sans TC",sans-serif;cursor:pointer;touch-action:none}
#fuhBtn small{font-size:10px;opacity:.8;margin-top:3px}
#fuhBtn[aria-pressed=false]{background:rgba(18,16,24,.6);border-color:rgba(255,255,255,.55)}
html.rot #fuhBtn{right:16px;bottom:212px;width:50px;height:50px}
#fuhP{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 66px);width:min(320px,calc(100vw - 100px));max-height:calc(100% - 180px);overflow-y:auto;background:rgba(18,16,24,.86);color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:10px 12px;pointer-events:auto;font:13px/1.4 "Noto Sans TC",sans-serif}
#fuhP[hidden]{display:none}
#fuhP .w{font-size:20px;font-weight:900;line-height:1.15}
#fuhP .r{opacity:.75;margin-top:2px}
#fuhP .f{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 8px;align-items:center;margin-top:10px}
#fuhP label{opacity:.8;font-weight:700}
#fuhP select{font:700 15px "Noto Sans TC",sans-serif;min-height:36px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;padding:0 8px}
#fuhP select option{color:#111}
#fuhP .go{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px}
#fuhP .go a{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:10px;text-decoration:none;color:#fff;font:900 14px "Noto Sans TC",sans-serif;text-align:center}
#fuhP .n{opacity:.6;font-size:11px;margin-top:8px}
#fuhP .min{float:right;border:0;background:none;color:#fff;font-size:18px;width:32px;height:32px;cursor:pointer;margin:-6px -6px 0 0}
#fuhP.c .f,#fuhP.c .n{display:none}
body:not(.intown) #fuhBtn,body:not(.intown) #fuhP,body.twui #fuhP{display:none!important}
@media(max-width:700px),(max-height:500px){#fuhP{width:min(300px,calc(100vw - 100px))}}`;
document.head.appendChild(css);

let V=null,TF=null,on=true,open=!matchMedia('(pointer:coarse)').matches,last={x:1e9,z:1e9,t:0},here={v:'',road:''};
fetch('map/villages.json').then(r=>r.json()).then(d=>{V=d.map(v=>{let b=[1e9,1e9,-1e9,-1e9];for(const R of v.r)for(const[x,z]of R){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],z);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],z)}return{...v,b}})}).catch(()=>{});
function inRing(R,x,z){let c=false;for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[i],b=R[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function village(x,z){if(!V)return'';for(const v of V){const b=v.b;if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;if(v.r.some(R=>inRing(R,x,z)))return v.n}return''}
function road(x,z){let best='',bd=40;const D=TF.TOWN.tileData;if(!D)return'';const S=64,tx=Math.floor(x/S),tz=Math.floor(z/S);
  for(let i=tx-1;i<=tx+1;i++)for(let j=tz-1;j<=tz+1;j++){const t=D.get(i+'_'+j);if(!t||t instanceof Promise||!t.L)continue;for(const l of t.L){if(l.k!=='r')continue;const d=Math.hypot(l.x-x,l.z-z);if(d<bd){bd=d;best=l.n}}}
  return best.replace(/[一二三四五六七八九十]+段$/,m=>m)}
// links: area and the filters each site's address is known to take
function links(){const rd=here.road.replace(/\d+巷.*$/,''),A='新北市-板橋區';
  const shape={'大樓':2,'華廈':2,'公寓':1,'透天':3}[F.type];
  const u591='https://sale.591.com.tw/?shType=list&regionid=3&section=26&kind=9'+(F.room?'&room='+F.room:'')+(shape?'&shape='+shape:'')+(rd?'&keywords='+encodeURIComponent(rd):'');
  const uSy='https://www.sinyi.com.tw/buy/list/NewTaipei-city/220-zip';
  const uYc='https://buy.yungching.com.tw/list/'+encodeURIComponent(A)+'_c'+(rd?'/'+encodeURIComponent(rd)+'_kw':'');
  return[['591',u591,'#f05a24'],['信義房屋',uSy,'#2f7d32'],['永慶房屋',uYc,'#c8102e']]}
function ui(){const U=document.getElementById('townUI');if(!U)return;
  let b=document.getElementById('fuhBtn');
  if(!b){b=document.createElement('button');b.id='fuhBtn';b.type='button';b.title='附近在售的房子 (G)';b.innerHTML='<span>在售</span><small>G</small>';
    b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();set(!on)});U.appendChild(b)}
  let p=document.getElementById('fuhP');
  if(!p){p=document.createElement('div');p.id='fuhP';
    ['pointerdown','touchstart','wheel','keydown'].forEach(t=>p.addEventListener(t,e=>e.stopPropagation(),{passive:t!=='keydown'}));
    p.innerHTML='<button class="min" type="button" aria-label="收合">–</button><div class="w"></div><div class="r"></div><div class="f">'+
      Object.entries(OPT).map(([k,[lab,o]])=>`<label for="fuh-${k}">${lab}</label><select id="fuh-${k}" data-k="${k}">`+o.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</select>').join('')+
      '</div><div class="go"></div><div class="n">按下去會在新分頁打開該網站的板橋在售物件。591 會帶入型態和房數，永慶會帶入附近的路名；其餘條件請在網站上再選一次。</div>';
    p.querySelector('.min').addEventListener('click',()=>{open=!open;draw()});
    p.querySelectorAll('select').forEach(s=>{s.value=F[s.dataset.k]||'';s.addEventListener('change',()=>{F[s.dataset.k]=s.value;try{localStorage.setItem('fuhFilter',JSON.stringify(F))}catch(e){}draw()})});
    U.appendChild(p)}
}
function set(v){on=v;draw()}
function draw(){const p=document.getElementById('fuhP'),b=document.getElementById('fuhBtn');if(!p)return;
  b.setAttribute('aria-pressed',String(on));p.hidden=!on;p.classList.toggle('c',!open);p.querySelector('.min').textContent=open?'–':'+';
  p.querySelector('.w').textContent=here.v?here.v:'板橋區';p.querySelector('.r').textContent=here.road?'近 '+here.road:'走走看附近的街道';
  p.querySelector('.go').innerHTML=links().map(([n,u,c])=>`<a href="${esc(u)}" target="_blank" rel="noopener" style="background:${c}">${n}</a>`).join('')}
let pG=false;
(function tick(){requestAnimationFrame(tick);TF=window.TF;if(!TF)return;const inTown=TF.G.mode==='town';if(!inTown)return;ui();
  const g=TF.keys.has('KeyG');if(g&&!pG&&!TF.TOWN.ui)set(!on);pG=g;
  const me=TF.TOWN.me;if(!me)return;const p=me.position,now=performance.now();
  if(Math.hypot(p.x-last.x,p.z-last.z)<3&&now-last.t<2000)return;last={x:p.x,z:p.z,t:now};
  const v=village(p.x,p.z),r=road(p.x,p.z);if(v!==here.v||r!==here.road||!document.querySelector('#fuhP .go a')){here={v,road:r};draw()}})();
})();
