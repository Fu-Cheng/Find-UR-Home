/* Start screen: pick a Banqiao MRT station to start walking from; in town the 換站 button brings the list back and takes you there.
   Every station also gets a tall marker in town (pole, line-coloured sign, name) so you can see where they are.
   Positions are in town units (1 unit = 4 m, x east, z south). */
(function(){
const LINES=[
 {k:'BL',zh:'板南線',col:'#0070bd',st:[['BL05','亞東醫院',-2819.3,992.4],['BL06','府中',-2649.1,701.9],['BL07','板橋',-2555.5,543.5],['BL08','新埔',-2421.5,295.8],['BL09','江子翠',-2308.8,103.3]]},
 {k:'Y',zh:'環狀線',col:'#f5c400',st:[['Y15','板新',-2319.1,544.2],['Y16','板橋',-2514.5,514.7],['Y17','新埔民生',-2462.2,221.4]]}];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=document.createElement('style');css.textContent=`
#bqStart{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,10,18,.55);font-family:"Noto Sans TC",system-ui,sans-serif;color:#fff}
#bqStart[hidden]{display:none}
#bqStart .box{position:relative;width:min(620px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:rgba(18,16,24,.92);border:1px solid rgba(255,255,255,.18);border-radius:20px;overflow:hidden}
#bqStart header{padding:20px 22px 6px}
#bqStart h1{margin:0;font:400 30px/1.1 Bungee,"Noto Sans TC",sans-serif;color:#ffd23f}
#bqStart p{margin:6px 0 0;opacity:.8;font-size:14px}
#bqStart .list{overflow-y:auto;padding:4px 22px 22px}
#bqStart h2{font-size:13px;font-weight:700;margin:14px 0 6px;display:flex;align-items:center;gap:8px;opacity:.9}
#bqStart h2 i{width:14px;height:14px;border-radius:50%;display:inline-block}
#bqStart .row{display:flex;flex-wrap:wrap;gap:8px}
#bqStart button.s{min-height:48px;padding:0 16px;border-radius:24px;border:2px solid var(--c);background:rgba(255,255,255,.06);color:#fff;font:700 16px "Noto Sans TC",sans-serif;cursor:pointer}
#bqStart button.s small{font-weight:500;opacity:.65;margin-left:6px;font-size:11px}
#bqStart button.s:hover,#bqStart button.s:focus-visible{background:var(--c);color:#111;outline:none}
#bqStart button.go{margin:12px 22px 0;min-height:46px;border-radius:14px;border:0;background:#ffd23f;color:#1a1a1a;font:900 16px "Noto Sans TC",sans-serif;cursor:pointer}
#bqStart .x{position:absolute;right:10px;top:8px;width:44px;height:44px;border:0;background:none;color:#fff;font-size:26px;cursor:pointer}
#bqWhere{position:absolute;left:calc(max(10px,env(safe-area-inset-left)) + 50px);top:calc(max(12px,env(safe-area-inset-top)) + 26px);pointer-events:auto;background:rgba(18,16,24,.6);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:14px;padding:4px 12px;font:700 13px "Noto Sans TC",sans-serif;cursor:pointer;min-height:32px}
body:not(.intown) #bqWhere{display:none}
html.rot #bqWhere{top:38px}
#twOut,#twAv,#twHome,#twTime,#twWx,#twMenuB .n,#twMenuB .dot,#twDrawer .tw-on,#townUI .tw-t,#twList,#select,#gate,#login{display:none!important}
#twDrawer .mg{border-top:0!important;margin-top:0!important;padding-top:0!important}`;
document.head.appendChild(css);

function build(){
  const T=window.TF;
  const box=document.createElement('div');box.id='bqStart';box.setAttribute('role','dialog');box.setAttribute('aria-label','選擇起點捷運站');
  let saved=null;try{saved=JSON.parse(localStorage.getItem('pfPos:你')||'null')}catch(e){}
  box.innerHTML=`<div class="box"><button class="x" type="button" aria-label="關閉" hidden>×</button><header><h1>Find UR Home</h1><p>選一個板橋的捷運站當起點，走走看這一區的街道、公園和學校，再看看附近有哪些房子在賣。</p></header>`+
   (saved&&Number.isFinite(saved.x)&&saved.x<-1800?`<button class="go" type="button" data-resume="1">從上次的位置繼續</button>`:'')+
   `<div class="list">`+LINES.map(L=>`<section><h2><i style="background:${L.col}"></i>${esc(L.zh)}</h2><div class="row">`+L.st.map(s=>`<button class="s" type="button" style="--c:${L.col}" data-x="${s[2]}" data-z="${s[3]}" data-n="${esc(s[1])}">${esc(s[1])}<small>${esc(s[0])}</small></button>`).join('')+`</div></section>`).join('')+`</div></div>`;
  document.body.appendChild(box);
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('x')){box.hidden=true;return}
    if(b.dataset.resume){box.hidden=true;T.go(null);return}
    if(b.dataset.x)pick(+b.dataset.x,+b.dataset.z,b.dataset.n)});
  box.addEventListener('keydown',e=>e.stopPropagation());
}
let first=true,want=null;
function pick(x,z,n){const T=window.TF,box=document.getElementById('bqStart');box.hidden=true;want={x,z,n};where(n);
  if(first){first=false;T.go({x,z,r:0});return}
  Promise.all(T.tilesNear(x,z,2).map(k=>T.tileFetch(k))).then(()=>{T.townSpawn(T.TOWN.me,{x,z,r0:2,r1:7});T.TOWN.tgt=null;T.TOWN.camInit=0;T.posSave()})}
function where(n){let b=document.getElementById('bqWhere');const U=document.getElementById('townUI');if(!U)return;
  if(!b){b=document.createElement('button');b.id='bqWhere';b.type='button';b.title='換一個捷運站';b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const s=document.getElementById('bqStart');s.querySelector('.x').hidden=false;s.querySelector('[data-resume]')?.remove();s.hidden=false});U.appendChild(b)}
  b.textContent='🚇 換站'+(n?' · '+n:'')}
// station markers: a pole, a sign in the line colour, the name above (seen from far away)
function markers(){const T=window.TF,S=T.tScene;
  for(const L of LINES)for(const s of L.st){const g=new THREE.Group();g.position.set(s[2],0,s[3]);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,6,8),new THREE.MeshLambertMaterial({color:'#e9edf2'}));pole.position.y=3;g.add(pole);
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,.25,24),new THREE.MeshLambertMaterial({color:L.col}));disc.rotation.x=Math.PI/2;disc.position.y=6.2;g.add(disc);
    const c=document.createElement('canvas');c.width=512;c.height=160;const x=c.getContext('2d');x.fillStyle=L.col;x.beginPath();x.roundRect?x.roundRect(6,6,500,148,40):x.rect(6,6,500,148);x.fill();
    x.fillStyle=L.k==='Y'?'#1a1a1a':'#fff';x.textAlign='center';x.textBaseline='middle';x.font='900 64px "Noto Sans TC",sans-serif';x.fillText(s[1]+'站',256,66,480);x.font='800 34px sans-serif';x.fillText(s[0]+' '+L.zh,256,124,480);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true,sizeAttenuation:false}));sp.scale.set(512*.00055,160*.00055,1);sp.center.set(.5,0);sp.position.y=7;sp.renderOrder=6;g.add(sp);
    S.add(g)}}
let placed=false,built=false;
(function wait(){const T=window.TF;if(!T||!document.getElementById('townUI')){setTimeout(wait,100);return}
  if(!built){built=true;build()}
  if(T.G.mode==='town'&&T.TOWN.me&&!placed){placed=true;where(want&&want.n);markers();if(want)T.townSpawn(T.TOWN.me,{x:want.x,z:want.z,r0:2,r1:7})}
  setTimeout(wait,200)})();
})();
