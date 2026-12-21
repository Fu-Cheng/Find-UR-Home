/* House prices in the town (房價): the G key or the 房價 button.
   Shows recent home sales from Taiwan's real-price registry (實價登錄, Oct 2024 to Sep 2026) around you:
   a panel with the median price per ping (萬/坪) within 200 m and the nearest sales, and price tags over nearby buildings.
   Data: map/prices/index.json lists one file per district (x, z in town units, 1 unit = 4 m); a file loads when you walk near it.
   Price per ping leaves out the parking space: (total − parking price) ÷ (floor area − parking area).
   Sales between relatives, employees or other related parties, foreclosures and similar special cases are left out.
   Self-contained: it reads TOWN, tScene, keys, G and BUILD from window.TF (set at the end of the game script) and runs its own small loop. */
(function(){
let TOWN,tScene,keys,G;
const PR={on:false,idx:null,ip:null,ld:new Map(),t:0,lx:1e9,lz:1e9,tags:new Map(),tex:new Map(),pG:false,open:!matchMedia('(pointer:coarse)').matches};   // phones start with just the summary line; tap it for the list
const RAD=50,TAGR=40,TAGN=18,CELL=16;   // town units: 200 m panel radius, 160 m tag radius
const BR=[40,50,60,70,80,90,100,120],COL=['#2b5c8a','#4f8fb8','#8fc1d6','#f1d88a','#f3a35b','#e0603a','#c13a32','#8e1d3a','#5b1035'];
const col=u=>{let i=0;while(i<BR.length&&u>=BR[i])i++;return COL[i]};
const COLT=['#8cc4f2','#6fb0e0','#8fc1d6','#f1d88a','#f3a35b','#ff7a5c','#ff6f6f','#ff86a8','#ffb3d9'];   // the same scale, lighter, for text on the dark panel
const colT=u=>{let i=0;while(i<BR.length&&u>=BR[i])i++;return COLT[i]};
const med=a=>{if(!a.length)return NaN;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=n=>isNaN(n)?'–':n.toFixed(1);
const fmtT=t=>t>=10000?(t/10000).toFixed(2)+' 億':Math.round(t).toLocaleString()+' 萬';
let V='';

const css=document.createElement('style');css.textContent=`
#twPrice{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:calc(env(safe-area-inset-bottom) + 280px);width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(18,16,24,.6);color:#fff;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;font:800 15px/1 "Noto Sans TC",sans-serif;cursor:pointer;touch-action:none}
#twPrice small{font-size:10px;opacity:.7;margin-top:3px;font-weight:700}
#twPrice[aria-pressed=true]{background:#ff4f00;border-color:#fff}
html.rot #twPrice{right:16px;bottom:212px;width:50px;height:50px}
#twPP{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 64px);width:min(300px,38vw);background:rgba(18,16,24,.78);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:8px 12px;pointer-events:auto;font:13px/1.4 "Noto Sans TC",sans-serif;cursor:pointer}
#twPP .k{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
#twPP .k b{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}
#twPP .k span{opacity:.75}
#twPP ol{list-style:none;margin:6px 0 0;padding:0}
#twPP li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;padding:4px 0;border-top:1px solid rgba(255,255,255,.15)}
#twPP li .a{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700}
#twPP li .u{font-weight:900;font-variant-numeric:tabular-nums}
#twPP li .d{grid-column:1/-1;opacity:.7;font-size:12px}
#twPP .n{opacity:.6;font-size:11px;margin-top:4px}
#twPP.min ol,#twPP.min .n{display:none}
body:not(.intown) #twPrice,body:not(.intown) #twPP,body.twui #twPP{display:none!important}
html.rot #twPP{top:72px;left:12px}
@media(max-width:700px){#twPP{width:min(300px,calc(100vw - 100px))}#twPP li:nth-child(n+3){display:none}}`;
document.head.appendChild(css);

function ui(){
  const U=document.getElementById('townUI');if(!U)return;
  let b=document.getElementById('twPrice');
  if(!b){b=document.createElement('button');b.id='twPrice';b.type='button';b.title='House prices nearby (G)';b.setAttribute('aria-pressed','false');b.innerHTML='<span>房價</span><small>G</small>';
    b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();set(!PR.on)});b.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});U.appendChild(b)}
  let p=document.getElementById('twPP');
  if(!p){p=document.createElement('div');p.id='twPP';p.hidden=true;p.setAttribute('role','status');p.title='Tap to show or hide the list';
    p.addEventListener('pointerdown',e=>{e.stopPropagation();PR.open=!PR.open;p.classList.toggle('min',!PR.open)});p.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});U.appendChild(p)}
}
function set(on){PR.on=on;ui();const b=document.getElementById('twPrice'),p=document.getElementById('twPP');
  if(b)b.setAttribute('aria-pressed',String(on));if(p){p.hidden=!on;if(on)p.innerHTML='<div class="k"><span>載入房價資料…</span></div>'}
  PR.lx=1e9;if(!on)clearTags()}

function loadIdx(){if(PR.ip)return;PR.ip=fetch('map/prices/index.json?v='+V).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{PR.idx=d;PR.lx=1e9}).catch(()=>setTimeout(()=>{PR.ip=null},5000))}
function loadFile(D){const s=PR.ld.get(D.f);if(s&&(s.rows||s.busy||performance.now()-s.fail<10000))return;
  PR.ld.set(D.f,{busy:1});
  fetch('map/prices/'+D.f+'?v='+V).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{const c=d.c,grid=new Map();
    const rows=d.r.map(a=>{const o={dist:D.n};c.forEach((k,i)=>o[k]=a[i]);const k=Math.floor(o.x/CELL)+'_'+Math.floor(o.z/CELL);(grid.get(k)||grid.set(k,[]).get(k)).push(o);return o});
    PR.ld.set(D.f,{rows,grid});PR.lx=1e9}).catch(()=>PR.ld.set(D.f,{fail:performance.now()}))}

function texFor(u,n){const k=u.toFixed(1)+'|'+n;let t=PR.tex.get(k);if(t)return t;
  const c=document.createElement('canvas');c.width=256;c.height=112;const g=c.getContext('2d');
  const txt=f1(u)+'萬',W=Math.min(244,40+txt.length*30);g.fillStyle=col(u);
  g.beginPath();g.roundRect?g.roundRect((256-W)/2,6,W,72,20):g.rect((256-W)/2,6,W,72);g.fill();
  g.beginPath();g.moveTo(116,76);g.lineTo(140,76);g.lineTo(128,98);g.fill();
  g.lineWidth=4;g.strokeStyle='rgba(255,255,255,.9)';g.beginPath();g.roundRect?g.roundRect((256-W)/2,6,W,72,20):g.rect((256-W)/2,6,W,72);g.stroke();
  g.fillStyle=u>=50&&u<70?'#1a1a1a':'#fff';g.font='900 46px "Noto Sans TC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,43);
  if(n>1){g.fillStyle='#fff';g.strokeStyle='#1a1a1a';g.lineWidth=3;g.beginPath();g.arc((256+W)/2-4,12,17,0,7);g.fill();g.stroke();g.fillStyle='#1a1a1a';g.font='800 20px sans-serif';g.fillText(n>99?'99+':n,(256+W)/2-4,13)}
  t=new THREE.CanvasTexture(c);t.anisotropy=4;PR.tex.set(k,t);if(PR.tex.size>400){const f=PR.tex.keys().next().value;PR.tex.get(f).dispose();PR.tex.delete(f)}return t}
function clearTags(){for(const s of PR.tags.values()){tScene.remove(s);s.material.dispose()}PR.tags.clear()}

function near(p,R){const o=[],c0=Math.floor((p.x-R)/CELL),c1=Math.floor((p.x+R)/CELL),r0=Math.floor((p.z-R)/CELL),r1=Math.floor((p.z+R)/CELL);
  for(const s of PR.ld.values()){if(!s.grid)continue;for(let i=c0;i<=c1;i++)for(let j=r0;j<=r1;j++)for(const r of s.grid.get(i+'_'+j)||[]){const d=Math.hypot(r.x-p.x,r.z-p.z);if(d<=R)o.push([d,r])}}
  return o.sort((a,b)=>a[0]-b[0])}

function update(p){
  for(const D of PR.idx){const b=D.b;if(p.x>b[0]-RAD-20&&p.x<b[2]+RAD+20&&p.z>b[1]-RAD-20&&p.z<b[3]+RAD+20)loadFile(D)}
  const N=near(p,RAD),pn=document.getElementById('twPP');
  if(pn){const m=med(N.map(n=>n[1].u)),busy=[...PR.ld.values()].some(s=>s.busy);
    pn.innerHTML=N.length?`<div class="k"><span>周邊 200 公尺</span><b style="color:${colT(m)}">${f1(m)}</b><span>萬／坪 · ${N.length} 筆 · ${esc(N[0][1].dist)}</span></div><ol>`+
      N.slice(0,3).map(([d,r])=>`<li><span class="a">${esc(r.a)}</span><span class="u" style="color:${colT(r.u)}">${f1(r.u)}</span><span class="d">${Math.round(d*4)} 公尺 · ${esc(r.d)} · ${esc(r.k)} · ${f1(r.pg)} 坪${r.fl?' · '+r.fl+'F':''} · ${fmtT(r.t)}</span></li>`).join('')+'</ol><div class="n">實價登錄 2024/10–2026/9，單價不含車位，已排除特殊交易</div>'
      :`<div class="k"><span>${busy||!PR.idx?'載入房價資料…':'周邊 200 公尺內近 2 年沒有成交紀錄'}</span></div>`;
    pn.classList.toggle('min',!PR.open)}
  // tags: one per building, nearest first
  const bl=new Map();for(const [d,r] of near(p,TAGR)){const k=Math.round(r.x)+','+Math.round(r.z);let b=bl.get(k);if(!b){if(bl.size>=TAGN)continue;bl.set(k,b={x:r.x,z:r.z,u:[]})}b.u.push(r.u)}
  for(const [k,s] of PR.tags)if(!bl.has(k)){tScene.remove(s);s.material.dispose();PR.tags.delete(k)}
  for(const [k,b] of bl){const m=med(b.u),key=f1(m)+'|'+b.u.length;let s=PR.tags.get(k);
    if(s&&s.userData.k===key)continue;if(s){tScene.remove(s);s.material.dispose()}
    s=new THREE.Sprite(new THREE.SpriteMaterial({map:texFor(m,b.u.length),depthTest:false,transparent:true,sizeAttenuation:false}));
    s.scale.set(256*.00062,112*.00062,1);s.center.set(.5,0);s.position.set(b.x,3.4,b.z);s.renderOrder=5;s.userData.k=key;tScene.add(s);PR.tags.set(k,s)}
}

function tick(){requestAnimationFrame(tick);
  const T=window.TF;if(!T)return;if(!TOWN){({TOWN,tScene,keys,G}=T);V=T.BUILD||''}
  const inTown=G.mode==='town';
  if(inTown){ui();if(!PR.auto){PR.auto=1;set(true)}}   // prices are on when you arrive
  const g=keys.has('KeyG');if(g&&!PR.pG&&inTown&&!TOWN.ui&&!(document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName)))set(!PR.on);PR.pG=g;
  if(!PR.on)return;
  const me=TOWN.me;if(!inTown||!me||!TOWN.real||TOWN.metro||TOWN.stn||TOWN.tp||TOWN.ps){if(PR.tags.size)clearTags();PR.lx=1e9;return}
  if(!PR.idx){loadIdx();return}
  const p=me.position,now=performance.now();
  if(Math.hypot(p.x-PR.lx,p.z-PR.lz)<1&&now-PR.t<1500)return;
  PR.lx=p.x;PR.lz=p.z;PR.t=now;update(p);
  for(const s of PR.tags.values()){const d=Math.hypot(s.position.x-p.x,s.position.z-p.z);s.material.opacity=Math.min(1,(TAGR+4-d)/8)}
}
requestAnimationFrame(tick);
})();
