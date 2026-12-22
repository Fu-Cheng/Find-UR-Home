/* Find UR Home · 板橋: walk the Banqiao map and see which facilities near you are pluses and which need care.
   data/fac.json: facilities (points, park/school/hospital/industry areas, high-voltage lines) built from Overture Maps.
   data/villages.json: 里 boundaries, used only to name where you are. data/roads.json: named roads, for the nearest road.
   data/base.json: a drawn base map, used only if the map tiles cannot load. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- categories ----------
const CAT={
  mrt:     {n:'捷運站',  e:'🚇',c:'#0070bd',g:1,z:11},
  park:    {n:'公園',    e:'🌳',c:'#2b9348',g:1,z:14},
  school:  {n:'學校',    e:'🏫',c:'#f08c00',g:1,z:14},
  library: {n:'圖書館',  e:'📚',c:'#5b6ee1',g:1,z:14},
  hospital:{n:'醫院',    e:'🏥',c:'#0b7285',g:1,z:14},
  shop:    {n:'超市百貨',e:'🛒',c:'#1c7ed6',g:1,z:15},
  market:  {n:'市場夜市',e:'🏮',c:'#e8a200',g:1,z:15},
  sport:   {n:'運動場館',e:'🏊',c:'#12b886',g:1,z:15},
  police:  {n:'警察消防',e:'👮',c:'#364fc7',g:1,z:16},
  power:   {n:'變電所・高壓電',e:'⚡',c:'#c92a2a',g:0,z:14},
  gas:     {n:'加油站',  e:'⛽',c:'#e8590c',g:0,z:14},
  funeral: {n:'殯葬',    e:'⚱️',c:'#495057',g:0,z:15},
  temple:  {n:'宮廟',    e:'🛕',c:'#a0522d',g:0,z:16},
  waste:   {n:'垃圾回收', e:'🗑️',c:'#6b705c',g:0,z:14},
  night:   {n:'KTV 卡拉OK',e:'🎤',c:'#ae3ec9',g:0,z:16},
  industry:{n:'工廠工業區',e:'🏭',c:'#7f5539',g:0,z:13},
};
const MAPC={substation:'power',tower:'power',fire:'police'}; // data category -> chip
const SUB={substation:'變電所',tower:'高壓電塔',fire:'消防隊',police:'警察',cemetery:'墓地'};
const STATIONS=[
  ['BL05','亞東醫院',24.998261,121.452532],['BL06','府中',25.00877,121.459281],['BL07','板橋',25.0145,121.462993],
  ['BL08','新埔',25.023461,121.468308],['BL09','江子翠',25.030424,121.472777],
  ['Y15','板新',25.014475,121.472369],['Y16','板橋',25.015542,121.464619],['Y17','新埔民生',25.026152,121.466694]];
const lineC=c=>c[0]==='Y'?'#f5c400':'#0070bd';

// ---------- state ----------
const S={on:{},R:300,me:null,head:0,follow:true,target:null,keys:new Set(),joy:[0,0],last:null};
try{Object.assign(S.on,JSON.parse(localStorage.getItem('fuhOn')||'{}'))}catch(e){}
for(const k in CAT)if(!(k in S.on))S.on[k]=true;
try{const r=+localStorage.getItem('fuhR');if([300,500,1000].includes(r))S.R=r}catch(e){}

// ---------- geometry helpers (metres around a point) ----------
const M_LAT=110574;
const mx=(lng,lat)=>lng*Math.cos(lat*Math.PI/180)*111320;
function dist(a,b){const dy=(a.lat-b.lat)*M_LAT,dx=(a.lng-b.lng)*Math.cos(a.lat*Math.PI/180)*111320;return Math.hypot(dx,dy)}
function inRing(R,x,y){let c=false;for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[i],b=R[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function inPoly(P,x,y){return inRing(P[0],x,y)&&!P.slice(1).some(h=>inRing(h,x,y))}
const polysOf=g=>g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
function segD(p,a,b,k){ // metres from p to segment a-b, coordinates [lng,lat], k = cos(lat)
  const ax=(a[0]-p.lng)*k*111320,ay=(a[1]-p.lat)*M_LAT,bx=(b[0]-p.lng)*k*111320,by=(b[1]-p.lat)*M_LAT;
  const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?-(ax*dx+ay*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(ax+t*dx,ay+t*dy)}
function lineD(p,coords){const k=Math.cos(p.lat*Math.PI/180);let d=1e9;for(let i=1;i<coords.length;i++)d=Math.min(d,segD(p,coords[i-1],coords[i],k));return d}
function polyD(p,g){let d=1e9;for(const P of polysOf(g)){if(inPoly(P,p.lng,p.lat))return 0;for(const R of P)d=Math.min(d,lineD(p,R))}return d}
const linesOf=g=>g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];

// ---------- map ----------
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');
const map=L.map('map',{zoomControl:false,minZoom:14,maxZoom:19.5,zoomSnap:.5,zoomAnimation:false,doubleClickZoom:!touch,markerZoomAnimation:false,fadeAnimation:false,preferCanvas:true,attributionControl:true}).setView([25.012,121.462],16);
map.attributionControl.setPrefix(false);if(!touch)L.control.zoom({position:'bottomleft'}).addTo(map);
map.createPane('mask').style.zIndex=350;map.createPane('areas').style.zIndex=360;
map.attributionControl.addAttribution('地圖資料 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Overture Maps');
RPG.init(map);

// ---------- data ----------
const D={fac:null,v:null,roads:null,bq:null,items:[]};
const layers={};for(const k in CAT)layers[k]=L.layerGroup();
const areaLayers={park:L.layerGroup(),school:L.layerGroup(),hospital:L.layerGroup(),industry:L.layerGroup(),power:L.layerGroup()};
function icon(cat,size){const C=CAT[cat];return L.divIcon({className:'',html:`<div class="fi ${size||''}" style="background:${C.c}">${C.e}</div>`,iconSize:size==='big'?[34,34]:size==='sm'?[20,20]:[26,26]})}
function popup(it){return `<b>${esc(it.n)}</b><br><span style="color:${CAT[it.c].c}">${CAT[it.c].g?'加分':'留意'} · ${esc(it.sub||CAT[it.c].n)}</span><br><span class="pd" data-i="${it.i}"></span><br><button type="button" class="walk" data-i="${it.i}" style="margin-top:6px;border:0;background:#1d2330;color:#fff;border-radius:8px;padding:6px 10px;font-weight:700">走到這裡</button>`}

Promise.all(['data/fac.json','data/villages.json','data/roads.json','data/banqiao.json'].map(u=>fetch(u).then(r=>r.json()))).then(([fac,v,roads,bq])=>{
  D.fac=fac;D.v=v.v.map(([n,c])=>({n,P:typeof c[0][0][0]==='number'?[c]:c}));D.bq=bq;
  // roads into a coarse grid for the nearest-road lookup
  D.roads=new Map();for(const [n,cs] of roads){const seen=new Set();for(const [x,y] of cs){const k=Math.floor(x/.002)+','+Math.floor(y/.002);if(seen.has(k))continue;seen.add(k);if(!D.roads.has(k))D.roads.set(k,[]);D.roads.get(k).push([n,cs])}}
  build();if(S.me)update(true);
}).catch(e=>console.error(e));

function build(){
  const fac=D.fac,items=D.items;
  // Banqiao outline and a soft mask outside it
  const ring=D.bq.coordinates[0].map(([x,y])=>[y,x]);
  L.polygon([[[26,120],[26,123],[24,123],[24,120]],ring],{pane:'mask',stroke:false,fillColor:'#1d2330',fillOpacity:.16,interactive:false}).addTo(map);
  L.polyline(ring,{pane:'mask',color:'#ff5a1f',weight:2.5,opacity:.8,dashArray:'8 6',interactive:false}).addTo(map);
  // areas
  const AS={park:{color:'#2b9348',fillColor:'#7bc67e',fillOpacity:.45,weight:1},school:{color:'#f08c00',fillColor:'#ffc078',fillOpacity:.45,weight:1},
    hospital:{color:'#0b7285',fillColor:'#99e9f2',fillOpacity:.45,weight:1},industry:{color:'#7f5539',fillColor:'#b08968',fillOpacity:.35,weight:1,dashArray:'4 3'}};
  for(const k in fac.polys)for(const p of fac.polys[k]){
    L.geoJSON(p.g,{pane:'areas',interactive:false,style:AS[k]}).addTo(areaLayers[k]);
    if(k==='industry'||(k==='park'&&!p.n))items.push({c:k,n:k==='industry'?'工廠・工業區':'公園綠地',g:p.g,a:p.a,i:items.length,area:1,list:k==='industry'||p.a>3000});
    else if(p.n)items.push({c:k,n:p.n,g:p.g,a:p.a,i:items.length,area:1,list:true,named:1});
  }
  for(const l of fac.lines){L.geoJSON(l.g,{pane:'areas',interactive:false,style:{color:'#e03131',weight:2.5,dashArray:'2 6',lineCap:'round'}}).addTo(areaLayers.power);
    items.push({c:'power',n:l.n,sub:'高壓電線',g:l.g,i:items.length,line:1,list:true})}
  // points
  for(const p of fac.pts){
    const c=MAPC[p.c]||(p.c==='cemetery'?'funeral':p.c);if(!CAT[c])continue;
    const it={c,n:p.n||SUB[p.c]||CAT[c].n,sub:SUB[p.c],lat:p.y,lng:p.x,i:items.length,list:!p.poly,big:p.c==='funeral'&&/殯儀館/.test(p.n)};
    items.push(it);
    const sz=p.poly||it.big?'big':(c==='temple'||c==='night'||p.c==='tower'?'sm':'');
    const m=L.marker([p.y,p.x],{icon:icon(c,sz),title:it.n,keyboard:false}).bindPopup(()=>popup(it));
    if(p.poly&&p.n&&(c==='park'||c==='school'))m.bindTooltip(esc(p.n),{direction:'bottom',offset:[0,14],className:'lb',permanent:false});
    m.addTo(layers[c]);it.m=m;
  }
  // MRT stations
  for(const [code,n,lat,lng] of STATIONS){
    const it={c:'mrt',n:'捷運'+n+'站',sub:code,lat,lng,i:items.length,list:true};items.push(it);
    const ic=L.divIcon({className:'',html:`<div class="mrt"><i style="background:${lineC(code)}">🚇</i><span>${esc(n)} <small style="color:${lineC(code)==='#f5c400'?'#a07d00':'#0070bd'}">${code}</small></span></div>`,iconSize:[26,26],iconAnchor:[13,13]});
    L.marker([lat,lng],{icon:ic,title:it.n,zIndexOffset:500}).bindPopup(()=>popup(it)).addTo(layers.mrt);
  }
  // 板橋車站 (台鐵・高鐵) shares the BL07 station
  chips();zoomShow();stationsUI();
}

function zoomShow(){const z=map.getZoom();
  for(const k in CAT){const want=S.on[k]&&z>=CAT[k].z;if(want&&!map.hasLayer(layers[k]))layers[k].addTo(map);else if(!want&&map.hasLayer(layers[k]))map.removeLayer(layers[k])}
  for(const k in areaLayers){const want=S.on[k]&&z>=12.5;if(want&&!map.hasLayer(areaLayers[k]))areaLayers[k].addTo(map);else if(!want&&map.hasLayer(areaLayers[k]))map.removeLayer(areaLayers[k])}
}
map.on('zoomend',zoomShow);

function chips(){const el=$('#chips');let h='';let g=-1;
  for(const k in CAT){const C=CAT[k];if(C.g!==g&&g!==-1)h+='<span class="sep"></span>';g=C.g;
    h+=`<button type="button" data-k="${k}" aria-pressed="${!!S.on[k]}" title="${C.g?'加分':'留意'}"><span class="d" style="background:${C.c}">${C.e}</span>${C.n}</button>`}
  el.innerHTML=h;
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;S.on[k]=!S.on[k];b.setAttribute('aria-pressed',S.on[k]);
    try{localStorage.setItem('fuhOn',JSON.stringify(S.on))}catch(e){}zoomShow();update(true)};
  L.DomEvent.disableClickPropagation(el);L.DomEvent.disableScrollPropagation(el);
}

// ---------- the walker ----------
let meM=null,ring=null;
function placeMe(ll){
  S.me=L.latLng(ll);
  if(!meM){meM=L.marker(S.me,{icon:L.divIcon({className:'',html:'<div class="me"><div class="sh"></div><svg viewBox="0 0 32 44" width="36" height="50"><g class="bd"><rect x="9" y="30" width="5" height="10" rx="2" fill="#2f3d5c"/><rect x="18" y="30" width="5" height="10" rx="2" fill="#2f3d5c"/><rect x="7" y="18" width="18" height="15" rx="5" fill="#c8442e"/><circle cx="16" cy="12" r="9" fill="#e0a985"/><path d="M7 11a9 9 0 0 1 18 0c-3-3-12-4-18 0z" fill="#2a1a14"/><g class="ey"><circle cx="12.5" cy="13" r="1.3" fill="#2b211c"/><circle cx="19.5" cy="13" r="1.3" fill="#2b211c"/></g></g></svg></div>',iconSize:[36,50],iconAnchor:[18,44]}),zIndexOffset:1000,interactive:false,keyboard:false}).addTo(map);
    ring=L.circle(S.me,{radius:S.R,color:'#c92a2a',weight:1.5,opacity:.6,fillColor:'#c92a2a',fillOpacity:.04,dashArray:'4 6',interactive:false}).addTo(map)}
  meM.setLatLng(S.me);ring.setLatLng(S.me);ring.setRadius(S.R);
  const el=meM.getElement();if(el){const sv=el.querySelector('svg');const hd=((S.head%360)+360)%360;sv.style.transform=hd>180&&hd<360?'scaleX(-1)':'';el.querySelector('.ey').style.display=hd>60&&hd<300&&!(hd>=300||hd<=60)?'':'';el.querySelector('.me').classList.toggle('back',hd>=300||hd<=60);el.querySelector('.me').classList.toggle('walk',performance.now()-(S.mvT||0)<150)}
}
function inBanqiao(ll){if(!D.bq)return true;const P=D.bq.coordinates;return inPoly(P,ll.lng,ll.lat)}
function goTo(ll,zoom){S.path=null;ll=L.latLng(ll);if(WK.ok&&snapMe(ll))ll=posOnEdge();placeMe(ll);S.follow=true;map.setView(S.me,zoom||Math.max(map.getZoom(),18),{animate:false});save();update(true)}
function save(){try{localStorage.setItem('fuhMe',JSON.stringify([S.me.lat,S.me.lng]))}catch(e){}}

// keys
const KM={ArrowUp:[0,1],KeyW:[0,1],ArrowDown:[0,-1],KeyS:[0,-1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('select,input,textarea'))return;if(KM[e.code]){S.keys.add(e.code);e.preventDefault()}if(e.key==='Shift')S.run=true});
addEventListener('keyup',e=>{S.keys.delete(e.code);if(e.key==='Shift')S.run=false});
addEventListener('blur',()=>{S.keys.clear();S.run=false});
// joystick
(function(){const st=$('#stick'),kn=st.querySelector('i');let id=null,c=null;
  st.addEventListener('pointerdown',e=>{id=e.pointerId;try{st.setPointerCapture(id)}catch(_){}const r=st.getBoundingClientRect();c=[r.left+r.width/2,r.top+r.height/2];mv(e);e.preventDefault()});
  st.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});
  const end=e=>{if(e.pointerId!==id)return;id=null;S.joy=[0,0];kn.style.transform=''};
  st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
  function mv(e){let dx=e.clientX-c[0],dy=e.clientY-c[1];const l=Math.hypot(dx,dy),mxl=46;if(l>mxl){dx*=mxl/l;dy*=mxl/l}
    kn.style.transform=`translate(${dx}px,${dy}px)`;S.joy=[dx/mxl,-dy/mxl]}
})();
// ---------- walking only along the streets ----------
// You stand on a street edge (S.ea -> S.eb, fraction S.et). Keys and the joystick push you along it; at a corner you take
// the street closest to the way you're pushing. Tapping the map (or 走到這裡) walks the shortest street route there.
function nodeLL(q){return L.latLng(WK.Y[q],WK.X[q])}
function posOnEdge(){const a=S.ea,b=S.eb,t=S.et;return L.latLng(WK.Y[a]+(WK.Y[b]-WK.Y[a])*t,WK.X[a]+(WK.X[b]-WK.X[a])*t)}
function eLen(a,b){for(let e=WK.off[a];e<WK.off[a+1];e++)if(WK.to[e]===b)return WK.len[e];return 1}
function uvec(a,b){const k=Math.cos(WK.Y[a]*Math.PI/180)*111320,dx=(WK.X[b]-WK.X[a])*k,dy=(WK.Y[b]-WK.Y[a])*M_LAT,l=Math.hypot(dx,dy)||1;return[dx/l,dy/l]}
function snapMe(ll){ // the closest point on a street
  let best=null;const k=Math.cos(ll.lat*Math.PI/180)*111320;
  for(const [q] of nearNodes(ll.lat,ll.lng,12,400))for(let e=WK.off[q];e<WK.off[q+1];e++){const v=WK.to[e];
    const ax=(WK.X[q]-ll.lng)*k,ay=(WK.Y[q]-ll.lat)*M_LAT,bx=(WK.X[v]-ll.lng)*k,by=(WK.Y[v]-ll.lat)*M_LAT,dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
    let t=l2?-(ax*dx+ay*dy)/l2:0;t=Math.max(0,Math.min(1,t));const d=Math.hypot(ax+t*dx,ay+t*dy);if(!best||d<best[0])best=[d,q,v,t]}
  if(!best)return false;S.ea=best[1];S.eb=best[2];S.et=best[3];return true}
function pushAlong(vx,vy,dist){ // walk dist metres along the streets, steered by (vx,vy)
  // Keeps going along the street you're on (bends included) unless you clearly push back; at a real crossing it takes
  // the street that best matches your push, preferring to carry straight on; dead ends stop you.
  let moved=false,guard=0;const E=1e-6;
  while(dist>E&&guard++<80){
    if(S.et>=1-E||(S.et<=E&&S.ea!==S.prevA)){
      const n=S.et>=1-E?S.eb:S.ea,prev=S.et>=1-E?S.ea:S.eb,hu=uvec(prev,n);let best=-1,cnt=0;
      for(let e=WK.off[n];e<WK.off[n+1];e++){const m=WK.to[e];if(m===prev)continue;cnt++;
        best=m}
      let m=-1;
      if(cnt===1){const u=uvec(n,best);if(u[0]*vx+u[1]*vy>-.35)m=best}        // a bend, not a crossing: follow it
      else if(cnt>1){let bd=-9;for(let e=WK.off[n];e<WK.off[n+1];e++){const q=WK.to[e];if(q===prev)continue;const u=uvec(n,q),d=u[0]*vx+u[1]*vy,st=hu[0]*u[0]+hu[1]*u[1],sc=d+.45*Math.max(0,st);if(sc>bd&&d>.2){bd=sc;m=q}}}
      if(m<0){const ub=uvec(n,prev);if(ub[0]*vx+ub[1]*vy>.6)m=prev;else break} // only turn back when you clearly push back
      S.ea=n;S.eb=m;S.et=0;S.prevA=n}
    else{const u=uvec(S.ea,S.eb),s=u[0]*vx+u[1]*vy;
      if(s<-.6){const t=S.ea;S.ea=S.eb;S.eb=t;S.et=1-S.et;S.prevA=S.ea}}
    const L0=eLen(S.ea,S.eb),rem=(1-S.et)*L0,st=Math.min(dist,rem),t0=S.et;
    S.et=rem<=dist?1:S.et+st/L0;
    if(!inBanqiao(posOnEdge())){S.et=t0;break}
    dist-=st;if(st>0)moved=true;const u=uvec(S.ea,S.eb);S.head=Math.atan2(u[0],u[1])*180/Math.PI}
  return moved}
function route(q){ // shortest street route from where you stand to node q
  const n=WK.n,Dd=new Float64Array(n).fill(Infinity),P=new Int32Array(n).fill(-1),H=[];
  const push=(d,x)=>{H.push([d,x]);let i=H.length-1;while(i){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m}}return t};
  const L0=eLen(S.ea,S.eb);Dd[S.ea]=S.et*L0;Dd[S.eb]=(1-S.et)*L0;push(Dd[S.ea],S.ea);push(Dd[S.eb],S.eb);
  while(H.length){const [d,u]=pop();if(d>Dd[u])continue;if(u===q)break;if(d>15000)break;
    for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e],nd=d+WK.len[e];if(nd<Dd[v]){Dd[v]=nd;P[v]=u;push(nd,v)}}}
  if(Dd[q]===Infinity)return null;const path=[];for(let x=q;x>=0;x=P[x])path.unshift(x);return path}
function walkTo(ll){if(!WK.ok||S.ea==null)return;const nn=nearNodes(ll.lat,ll.lng,1,250);if(!nn.length)return;
  const p=route(nn[0][0]);if(!p)return;S.path=p;S.follow=true}
function followPath(dist){let moved=false,guard=0;
  while(S.path&&S.path.length&&dist>1e-6&&guard++<200){const n=S.path[0];
    if(S.ea===n&&S.et<=1e-6){S.path.shift();if(S.path.length){S.eb=S.path[0];S.et=0}continue}
    if(S.eb===n&&S.et>=1-1e-6){S.path.shift();if(S.path.length){S.ea=n;S.eb=S.path[0];S.et=0}continue}
    if(S.ea===n){const t=S.ea;S.ea=S.eb;S.eb=t;S.et=1-S.et}
    else if(S.eb!==n){S.path=null;break}
    const L0=eLen(S.ea,S.eb),rem=(1-S.et)*L0,st=Math.min(dist,rem);S.et+=st/L0;if(S.et>1-1e-6)S.et=1;dist-=st;moved=true;
    const u=uvec(S.ea,S.eb);S.head=Math.atan2(u[0],u[1])*180/Math.PI}
  if(S.path&&!S.path.length)S.path=null;return moved}
let zT=0;map.on('zoomstart zoomend',()=>{zT=performance.now()});
map.on('click',e=>{if(!S.me)return;if(performance.now()-zT<450)return;if(e.originalEvent&&e.originalEvent.touches&&e.originalEvent.touches.length>1)return;if(innerWidth<=760&&!sheet.classList.contains('peek')){peek(true);return}walkTo(e.latlng)});
map.on('dragstart',()=>{S.follow=false});
map.on('popupopen',e=>{const el=e.popup.getElement();const pd=el.querySelector('.pd');if(pd&&S.me){const it=D.items[+pd.dataset.i];const s=itemD(it);pd.textContent=CAT[it.c].g&&WK.ok&&wFrom?(()=>{const w=dist(wFrom,S.me)<5?walkD(it):Infinity;return '走路 '+(w<Infinity?fmt(w)+'（約 '+Math.max(1,Math.round(w/80))+' 分鐘）':'超過範圍')+'・直線 '+fmt(s)})():'直線距離 '+fmt(s)}
  const b=el.querySelector('.walk');if(b)b.onclick=()=>{const it=D.items[+b.dataset.i];walkTo(L.latLng(it.lat,it.lng));map.closePopup()}});

let lastT=performance.now();
(function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-lastT)/1000);lastT=t;if(!S.me||!WK.ok||S.ea==null)return;
  let rx=0,ry=0,mag=0;
  if(S.keys.size){for(const k of S.keys){rx+=KM[k][0];ry+=KM[k][1]}const l=Math.hypot(rx,ry);if(l){rx/=l;ry/=l;mag=1}}
  else{const l=Math.hypot(S.joy[0],S.joy[1]),dz=.25;if(l>dz){rx=S.joy[0]/l;ry=S.joy[1]/l;mag=Math.min(1,(l-dz)/(.9-dz))}}
  // smooth the push direction a little so a wobbling thumb doesn't flip streets
  const a2=Math.min(1,dt*12);S.ix=(S.ix||0)+(rx-(S.ix||0))*a2;S.iy=(S.iy||0)+(ry-(S.iy||0))*a2;
  let moved=false;
  if(mag>0){S.path=null;const l=Math.hypot(S.ix,S.iy)||1,sp=S.keys.size?(S.run?80:35):10+28*mag*mag;
    moved=pushAlong(S.ix/l,S.iy/l,sp*dt)}
  else{S.ix=S.iy=0;if(S.path)moved=followPath((S.path.length>12?90:50)*dt)}
  if(!moved&&S.mvT&&performance.now()-S.mvT>200){S.mvT=0;const m=meM&&meM.getElement();if(m)m.querySelector('.me').classList.remove('walk')}
  if(moved){S.mvT=performance.now();placeMe(posOnEdge());S.follow=true;map.panTo(S.me,{animate:false});
    if(!S.last||dist(S.last,S.me)>8)update()}
})(lastT);

// ---------- walking distance along streets (data/walk.json: Banqiao's walkable roads, no expressways) ----------
const WK={ok:false};
fetch('data/walk.json').then(r=>r.json()).then(w=>{
  const n=w.n.length/2,X=new Float64Array(n),Y=new Float64Array(n);
  for(let i=0;i<n;i++){X[i]=121.4+w.n[2*i]/1e6;Y[i]=24.9+w.n[2*i+1]/1e6}
  const deg=new Int32Array(n+1);for(let i=0;i<w.e.length;i+=3){deg[w.e[i]+1]++;deg[w.e[i+1]+1]++}
  for(let i=0;i<n;i++)deg[i+1]+=deg[i];
  const to=new Int32Array(deg[n]),len=new Float64Array(deg[n]),fill=deg.slice(0,n);
  for(let i=0;i<w.e.length;i+=3){const a=w.e[i],b=w.e[i+1],l=Math.max(.01,Math.hypot((X[a]-X[b])*Math.cos(Y[a]*Math.PI/180)*111320,(Y[a]-Y[b])*M_LAT));to[fill[a]]=b;len[fill[a]++]=l;to[fill[b]]=a;len[fill[b]++]=l}
  const G=new Map();for(let i=0;i<n;i++){const k=Math.floor(X[i]/.001)+','+Math.floor(Y[i]/.001);if(!G.has(k))G.set(k,[]);G.get(k).push(i)}
  Object.assign(WK,{ok:true,n,X,Y,off:deg,to,len,G,dist:new Float64Array(n)});RPG.setPaths(WK);
  if(S.me){snapMe(S.me);placeMe(posOnEdge());}
  if(S.me)update(true);
}).catch(()=>{});
function nearNodes(lat,lng,k,maxD){ // up to k nearest street nodes within maxD metres: [[node,metres],...]
  const gx=Math.floor(lng/.001),gy=Math.floor(lat/.001),c=Math.cos(lat*Math.PI/180),out=[];
  for(let r=0;r<=3;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      for(const q of WK.G.get((gx+i)+','+(gy+j))||[]){const d=Math.hypot((WK.X[q]-lng)*c*111320,(WK.Y[q]-lat)*M_LAT);if(d<=maxD)out.push([q,d])}}
    if(out.length>=k&&r>=1)break}
  return out.sort((a,b)=>a[1]-b[1]).slice(0,k)}
function snaps(it){ // where you'd step off the street to reach this place
  if(it.sn)return it.sn;let s=[];
  if(it.area){const seen=new Set();for(const P of polysOf(it.g))for(const R of P)for(let i=0;i<R.length;i+=Math.max(1,Math.floor(R.length/40)))for(const [q,d] of nearNodes(R[i][1],R[i][0],1,80))if(!seen.has(q)){seen.add(q);s.push([q,d])}}
  else s=nearNodes(it.lat,it.lng,3,120);
  return it.sn=s}
let wFrom=null;
function walkRun(max){ // Dijkstra from where you stand, up to max metres
  const D=WK.dist;D.fill(Infinity);const H=[];const push=(d,q)=>{H.push([d,q]);let i=H.length-1;while(i){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m}}return t};
  if(S.ea!=null){const L0=eLen(S.ea,S.eb);for(const [q,d] of [[S.ea,S.et*L0],[S.eb,(1-S.et)*L0]])if(d<D[q]){D[q]=d;push(d,q)}}
  else for(const [q,d] of nearNodes(S.me.lat,S.me.lng,3,150))if(d<D[q]){D[q]=d;push(d,q)}
  while(H.length){const [d,u]=pop();if(d>D[u]||d>max)continue;for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e],nd=d+WK.len[e];if(nd<D[v]&&nd<=max){D[v]=nd;push(nd,v)}}}
  wFrom=S.me;drawReach(max)}
function walkD(it){if(it.area&&polyD(S.me,it.g)===0)return 0;let b=Infinity;for(const [q,d] of snaps(it))b=Math.min(b,WK.dist[q]+d);return b}
// the streets you can reach on foot within the range
let reach=null;const reachR=L.canvas({padding:.2});
function drawReach(max){const segs=[],D=WK.dist;
  for(let u=0;u<WK.n;u++){if(D[u]>max)continue;for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e];if(v<u&&D[v]<=max)continue;
      if(D[v]<=max)segs.push([[WK.Y[u],WK.X[u]],[WK.Y[v],WK.X[v]]]);
      else{const t=Math.max(0,Math.min(1,(max-D[u])/WK.len[e]));segs.push([[WK.Y[u],WK.X[u]],[WK.Y[u]+(WK.Y[v]-WK.Y[u])*t,WK.X[u]+(WK.X[v]-WK.X[u])*t]])}}}
  if(reach)map.removeLayer(reach);
  reach=L.polyline(segs,{renderer:reachR,color:'#ff7a1f',weight:3,opacity:.5,lineCap:'round',interactive:false}).addTo(map)}

// ---------- what's near ----------
function itemD(it){if(it.line)return Math.min(...linesOf(it.g).map(c=>lineD(S.me,c)));if(it.area)return polyD(S.me,it.g);return dist(S.me,it)}
const fmt=d=>d<1?'在範圍內':d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1)+' km';
function village(ll){if(!D.v)return'';for(const v of D.v)for(const P of v.P)if(inPoly(P,ll.lng,ll.lat))return v.n;return''}
function road(ll){if(!D.roads)return'';const gx=Math.floor(ll.lng/.002),gy=Math.floor(ll.lat/.002);let best='',bd=60;const k=Math.cos(ll.lat*Math.PI/180);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const [n,cs] of D.roads.get((gx+i)+','+(gy+j))||[]){for(let q=1;q<cs.length;q++){const d=segD(ll,cs[q-1],cs[q],k);if(d<bd){bd=d;best=n}}}
  return best}
let upT=0;
function update(force){if(!S.me||!D.items.length)return;const now=performance.now();if(!force&&now-upT<200)return;upT=now;S.last=S.me;save();
  const R=S.R,near={1:[],0:[]},seen=new Set();
  if(WK.ok)walkRun(R);
  for(const it of D.items){if(!it.list||!S.on[it.c])continue;
    if(!it.area&&!it.line&&Math.abs(it.lat-S.me.lat)*M_LAT>R+50)continue;
    let d=itemD(it);if(d>R)continue;const g=CAT[it.c].g;
    if(g&&WK.ok){d=walkD(it);if(d>R)continue}
    const key=it.c+'|'+it.n;if(seen.has(key))continue;seen.add(key);near[g].push([d,it])}
  for(const g of [1,0])near[g].sort((a,b)=>a[0]-b[0]);
  $('#nGood').textContent=near[1].length;$('#nBad').textContent=near[0].length;
  const li=arr=>arr.length?arr.slice(0,40).map(([d,it])=>`<li data-i="${it.i}"><span class="d" style="background:${CAT[it.c].c}">${CAT[it.c].e}</span><span class="t">${esc(it.n)}<small>${esc(it.sub&&it.sub!==it.n&&!/^[BY]/.test(it.sub)?it.sub:CAT[it.c].n)}</small></span><span class="m">${fmt(d)}${CAT[it.c].g&&WK.ok&&d>=1?' · '+Math.max(1,Math.round(d/80))+' 分':''}</span></li>`).join('')+(arr.length>40?`<li class="more">還有 ${arr.length-40} 個</li>`:''):'<li class="none">範圍內沒有</li>';
  $('#lGood').innerHTML=li(near[1]);$('#lBad').innerHTML=li(near[0]);
  const v=village(S.me),r=road(S.me);here={v,road:r};
  $('#locV').textContent=v||'板橋區';$('#locR').textContent=r?'近 '+r:'';
  links();
}
for(const ul of ['#lGood','#lBad'])$(ul).addEventListener('click',e=>{const l=e.target.closest('li[data-i]');if(!l)return;const it=D.items[+l.dataset.i];
  if(it.m){if(!map.hasLayer(layers[it.c]))layers[it.c].addTo(map);S.follow=false;map.setView([it.lat,it.lng],Math.max(map.getZoom(),17));it.m.openPopup()}
  else{S.follow=false;const b=L.geoJSON(it.g).getBounds();map.fitBounds(b,{maxZoom:17,padding:[40,40]})}
  if(touch)peek(true)});

// radius
document.querySelectorAll('.rad button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.r===S.R);b.onclick=()=>{S.R=+b.dataset.r;
  document.querySelectorAll('.rad button').forEach(x=>x.setAttribute('aria-pressed',x===b));try{localStorage.setItem('fuhR',S.R)}catch(e){}if(S.me)placeMe(S.me);update(true)}});

// bottom sheet on phones
const sheet=$('#sheet');const peek=v=>{sheet.classList.toggle('peek',v);document.body.classList.toggle('open',!v)};if(touch||innerWidth<=760)peek(true);
$('#grab').onclick=()=>peek(!sheet.classList.contains('peek'));
sheet.querySelector('.loc').onclick=()=>{if(innerWidth<=760)peek(!sheet.classList.contains('peek'))};
L.DomEvent.disableClickPropagation(sheet);L.DomEvent.disableScrollPropagation(sheet);

// ---------- homes for sale: filters + links to the listing sites ----------
let here={v:'',road:''};
const F={type:'',age:'',room:'',floor:'',park:''};
try{Object.assign(F,JSON.parse(localStorage.getItem('fuhFilter')||'{}'))}catch(e){}
const OPT={
 type:['型態',[['','不限'],['大樓','電梯大樓'],['華廈','華廈'],['公寓','公寓'],['透天','透天厝']]],
 age:['屋齡',[['','不限'],['0-5','5 年內'],['5-10','5–10 年'],['10-20','10–20 年'],['20-30','20–30 年'],['30-','30 年以上']]],
 room:['房數',[['','不限'],['1','1 房'],['2','2 房'],['3','3 房'],['4','4 房以上']]],
 floor:['樓層',[['','不限'],['1-5','1–5 樓'],['6-12','6–12 樓'],['13-','13 樓以上']]],
 park:['車位',[['','不限'],['1','要車位'],['0','不要車位']]]};
$('#filters').innerHTML=Object.entries(OPT).map(([k,[lab,o]])=>`<label for="f-${k}">${lab}</label><select id="f-${k}" data-k="${k}">`+o.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</select>').join('');
document.querySelectorAll('#filters select').forEach(s=>{s.value=F[s.dataset.k]||'';s.onchange=()=>{F[s.dataset.k]=s.value;try{localStorage.setItem('fuhFilter',JSON.stringify(F))}catch(e){}links()}});
function links(){const rd=(here.road||'').replace(/\d+巷.*$/,''),A='新北市-板橋區';
  const shape={'大樓':2,'華廈':2,'公寓':1,'透天':3}[F.type];
  const u591='https://sale.591.com.tw/?shType=list&regionid=3&section=26&kind=9'+(F.room?'&room='+F.room:'')+(shape?'&shape='+shape:'')+(rd?'&keywords='+encodeURIComponent(rd):'');
  const uSy='https://www.sinyi.com.tw/buy/list/NewTaipei-city/220-zip';
  const uYc='https://buy.yungching.com.tw/list/'+encodeURIComponent(A)+'_c'+(rd?'/'+encodeURIComponent(rd)+'_kw':'');
  $('#links').innerHTML=[['591',u591,'#f05a24'],['信義房屋',uSy,'#2f7d32'],['永慶房屋',uYc,'#c8102e']].map(([n,u,c])=>`<a href="${esc(u)}" target="_blank" rel="noopener" style="background:${c}">${n}</a>`).join('')}
links();

// ---------- start: pick a station ----------
function stationsUI(){$('#stations').innerHTML=STATIONS.map(([c,n],i)=>`<button type="button" data-i="${i}"><i style="background:${lineC(c)};color:${c[0]==='Y'?'#3d3000':'#fff'}">${c}</i>${esc(n)}</button>`).join('')}
$('#stations').onclick=e=>{const b=e.target.closest('button');if(!b)return;const s=STATIONS[+b.dataset.i];$('#pick').hidden=true;goTo([s[2],s[3]],18)};
$('#where').onclick=()=>{$('#pick').hidden=false};
$('#pick').onclick=e=>{if(e.target.id==='pick'&&S.me)$('#pick').hidden=true};
let saved=null;try{saved=JSON.parse(localStorage.getItem('fuhMe'))}catch(e){}
function readHomes0(){try{const a=JSON.parse(localStorage.getItem('fuh.homes.v1')||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
if(location.hash.includes('home=')&&!(saved&&saved.length===2)){const m0=location.hash.match(/home=([^&]+)/);const h0=readHomes0().find(x=>{try{return x.id===decodeURIComponent(m0[1])}catch(e){return false}});if(h0)saved=[h0.lat,h0.lng]}
if(saved&&saved.length===2){placeMe(saved);map.setView(S.me,18,{animate:false});$('#where span').textContent='換站'}else{$('#pick').hidden=false}
$('#stations').addEventListener('click',()=>{$('#where span').textContent='換站'});

// ---------- homes you've had estimated (kept only in this browser: localStorage fuh.homes.v1, written by the estimator) ----------
const HK='fuh.homes.v1',homeL=L.layerGroup().addTo(map);let homes=[];
const wan=v=>v==null||v===''||isNaN(v)?'':Math.round(+v).toLocaleString('zh-TW')+' 萬';
function readHomes(){try{const a=JSON.parse(localStorage.getItem(HK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function homePopup(h){const gap=h.price&&h.est?Math.round((h.price-h.est)/h.est*100):null;
  return `<div class="hp"><b>${esc(h.name||h.addr||'估過的房子')}</b>${h.approx?' <span class="ap">約略位置</span>':''}<br>`+
  `<span class="mu">${esc([h.name?h.addr:'',h.floor?h.floor+' 樓':'',h.ping?h.ping+' 坪':''].filter(Boolean).join(' · '))}</span>`+
  `<div class="hv"><div><small>開價</small><b>${wan(h.price)||'—'}</b></div><div><small>估價</small><b>${wan(h.est)||'—'}</b>${h.lo&&h.hi?`<small>${wan(h.lo)}–${wan(h.hi)}</small>`:''}</div></div>`+
  (gap!=null?`<div class="gap ${gap>0?'hi':'lo'}">開價${gap>0?'比估價高 ':'比估價低 '}${Math.abs(gap)}%</div>`:'')+
  `<span class="mu">${h.t?esc(new Date(h.t).toLocaleDateString('zh-TW'))+' 估價':''}</span>`+
  `<div class="hb"><button type="button" class="hwalk" data-id="${esc(h.id)}">走到這裡</button>${h.url?`<a href="${esc(h.url)}" target="_blank" rel="noopener">原物件頁</a>`:''}<button type="button" class="hdel" data-id="${esc(h.id)}">刪除</button></div></div>`}
function drawHomes(){homes=readHomes().filter(h=>h&&h.area==='banqiao'&&isFinite(h.lat)&&isFinite(h.lng));homeL.clearLayers();
  for(const h of homes){const ic=L.divIcon({className:'',html:`<div class="hm${h.approx?' ap':''}"><i><em>🏠</em></i><span>${h.est?'估 '+wan(h.est):'估過'}</span></div>`,iconSize:[30,30],iconAnchor:[15,30]});
    h._m=L.marker([h.lat,h.lng],{icon:ic,zIndexOffset:800,title:h.name||h.addr||''}).bindPopup(()=>homePopup(h),{minWidth:220}).addTo(homeL)}
  const n=$('#homeN');if(n){n.textContent=homes.length;n.parentElement.hidden=!homes.length}}
map.on('popupopen',e=>{const el=e.popup.getElement();
  const w=el.querySelector('.hwalk');if(w)w.onclick=()=>{const h=homes.find(x=>x.id===w.dataset.id);if(h){walkTo(L.latLng(h.lat,h.lng));map.closePopup()}};
  const d=el.querySelector('.hdel');if(d)d.onclick=()=>{if(d.dataset.sure!=='1'){d.dataset.sure='1';d.textContent='確定刪除？';return}
    const all=readHomes().filter(x=>x.id!==d.dataset.id);try{localStorage.setItem(HK,JSON.stringify(all))}catch(e){}map.closePopup();drawHomes()}});
addEventListener('storage',e=>{if(e.key===HK)drawHomes()});addEventListener('fuh-homes',drawHomes);addEventListener('focus',drawHomes);
drawHomes();
function openHomeFromHash(){const m=location.hash.match(/home=([^&]+)/);if(!m)return false;let id;try{id=decodeURIComponent(m[1])}catch(e){return false}
  const h=homes.find(x=>x.id===id);if(!h)return false;$('#pick').hidden=true;S.follow=false;map.setView([h.lat,h.lng],18,{animate:false});setTimeout(()=>h._m.openPopup(),50);return true}
addEventListener('hashchange',()=>{drawHomes();openHomeFromHash()});
const fromHash=openHomeFromHash();
window.FUH={map,S,D,WK,goTo,update,drawHomes,pushAlong,uvec};
})();
