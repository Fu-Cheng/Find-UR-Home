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
  park:    {n:'公園',    e:'🌳',c:'#2b9348',g:1,z:16},
  school:  {n:'學校',    e:'🏫',c:'#f08c00',g:1,z:16},
  library: {n:'圖書館',  e:'📚',c:'#5b6ee1',g:1,z:16},
  hospital:{n:'醫院',    e:'🏥',c:'#0b7285',g:1,z:16},
  shop:    {n:'超市百貨',e:'🛒',c:'#1c7ed6',g:1,z:17},
  market:  {n:'市場夜市',e:'🏮',c:'#e8a200',g:1,z:17},
  sport:   {n:'運動場館',e:'🏊',c:'#12b886',g:1,z:17},
  police:  {n:'警察消防',e:'👮',c:'#364fc7',g:1,z:17},
  power:   {n:'變電所・高壓電',e:'⚡',c:'#c92a2a',g:0,z:16},
  gas:     {n:'加油站',  e:'⛽',c:'#e8590c',g:0,z:16},
  funeral: {n:'殯葬',    e:'⚱️',c:'#495057',g:0,z:17},
  temple:  {n:'宮廟',    e:'🛕',c:'#a0522d',g:0,z:17},
  waste:   {n:'垃圾回收', e:'🗑️',c:'#6b705c',g:0,z:16},
  night:   {n:'KTV 卡拉OK',e:'🎤',c:'#ae3ec9',g:0,z:17},
  industry:{n:'工廠工業區',e:'🏭',c:'#7f5539',g:0,z:15},
};
const MAPC={substation:'power',tower:'power',fire:'police'}; // data category -> chip
const SUB={substation:'變電所',tower:'高壓電塔',fire:'消防隊',police:'警察',cemetery:'墓地'};
// The district. Banqiao by default; another district's page (wanhua/map/) sets window.MAPAREA before loading this file
// and keeps its own data/ folder next to its index.html.
const AREA=Object.assign({key:'banqiao',town:'板橋區',outline:'data/banqiao.json',me:'fuhMe',
  start:[25.0145,121.462993],view:[25.012,121.462],mrt:'data/mrt.json',bounds:[[24.9721,121.4244],[25.0398,121.489]],
  s591:'regionid=3&section=26',sinyi:'NewTaipei-city/220-zip',yungching:'新北市-板橋區',
  stations:[
  ['BL05','亞東醫院',24.998261,121.452532],['BL06','府中',25.00877,121.459281],['BL07','板橋',25.0145,121.462993],
  ['BL08','新埔',25.023461,121.468308],['BL09','江子翠',25.030424,121.472777],
  ['Y14','中原',25.008178,121.484274],['Y15','板新',25.014475,121.472369],['Y16','板橋',25.015542,121.464619],['Y17','新埔民生',25.026152,121.466694]],
  origins:[{n:'捷運海山站',k:'板南線',lat:24.985318,lng:121.448786},
  {n:'板橋車站',k:'台鐵・高鐵',lat:25.01376,lng:121.4642},{n:'浮洲車站',k:'台鐵',lat:25.004192,lng:121.444762}]},window.MAPAREA);
const STATIONS=AREA.stations;
const LINE={Y:['環狀線','#f5c400'],G:['松山新店線','#008659'],R:['淡水信義線','#e3002c'],O:['中和新蘆線','#d98200'],BR:['文湖線','#a56b1c'],BL:['板南線','#0070bd']},lineOf=c=>LINE[c.replace(/\d+/,'')]||LINE.BL,lineC=c=>lineOf(c)[1];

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
const map=L.map('map',{zoomControl:false,minZoom:13,maxZoom:19.5,zoomSnap:.5,zoomAnimation:false,doubleClickZoom:!touch,markerZoomAnimation:false,fadeAnimation:false,preferCanvas:true,attributionControl:true,inertiaMaxSpeed:1500,maxBoundsViscosity:.9}).setView(AREA.view,16);
// a hard fling used to throw the map off the drawn area (plain green): keep it within the district plus a margin
if(AREA.bounds){ // keep panning near the district; on wide screens widen only the east side by the side panel's width, so places under it can still be dragged out
  const B0=L.latLngBounds(AREA.bounds).pad(.35);
  const fit=()=>{let B=B0;const sh=innerWidth>760&&document.getElementById('sheet');if(sh){const w=sh.offsetWidth+24,a=map.containerPointToLatLng([0,0]),b=map.containerPointToLatLng([w,0]);B=L.latLngBounds(B0.getSouthWest(),[B0.getNorth(),B0.getEast()+Math.abs(b.lng-a.lng)])}map.setMaxBounds(B)};
  fit();map.on('zoomend resize',fit)}
map.attributionControl.setPrefix(false);if(!touch)L.control.zoom({position:'bottomleft'}).addTo(map);
map.createPane('mask').style.zIndex=350;map.createPane('areas').style.zIndex=360;
map.attributionControl.addAttribution('地圖資料 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Overture Maps');
Object.assign(L.Popup.prototype.options,{autoPanPaddingTopLeft:L.point(10,touch?130:120),autoPanPaddingBottomRight:L.point(touch?10:390,touch?170:20)});
RPG.init(map);

// ---------- data ----------
const D={fac:null,v:null,roads:null,bq:null,items:[]};
const layers={};for(const k in CAT)layers[k]=L.layerGroup();
const areaLayers={park:L.layerGroup(),school:L.layerGroup(),hospital:L.layerGroup(),industry:L.layerGroup(),funeral:L.layerGroup(),power:L.layerGroup()};
function icon(cat,size){const C=CAT[cat];return L.divIcon({className:'',html:`<div class="fi ${size||''}" style="background:${C.c}">${C.e}</div>`,iconSize:size==='big'?[34,34]:size==='sm'?[20,20]:[26,26]})}
function popup(it){return `<b>${esc(it.n)}</b><br><span style="color:${CAT[it.c].c}">${CAT[it.c].g?'加分':'留意'} · ${esc(it.sub||CAT[it.c].n)}</span><br><span class="pd wi" data-i="${it.i}"></span><br>${walkBtn(L.latLng(it.lat!=null?it.lat:(L.geoJSON(it.g).getBounds().getCenter().lat),it.lng!=null?it.lng:(L.geoJSON(it.g).getBounds().getCenter().lng)))}`}

Promise.all(['data/fac.json','data/villages.json','data/roads.json',AREA.outline].map(u=>fetch(u).then(r=>r.json()))).then(([fac,v,roads,bq])=>{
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
    hospital:{color:'#0b7285',fillColor:'#99e9f2',fillOpacity:.45,weight:1},industry:{color:'#7f5539',fillColor:'#b08968',fillOpacity:.35,weight:1,dashArray:'4 3'},cemetery:{color:'#495057',fillColor:'#adb5bd',fillOpacity:.4,weight:1,dashArray:'4 3'}};
  for(const k in fac.polys)for(const p of fac.polys[k]){
    L.geoJSON(p.g,{pane:'areas',interactive:false,style:AS[k]}).addTo(areaLayers[k==='cemetery'?'funeral':k]);
    if(k==='cemetery'){items.push({c:'funeral',n:p.n||'墓地',sub:'墓地',g:p.g,a:p.a,i:items.length,area:1,list:true,named:p.n?1:0});continue}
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
    const ic=L.divIcon({className:'',html:`<div class="mrt"><i style="background:${lineC(code)}">🚇</i><span>${esc(n)} <small style="color:${lineC(code)==='#f5c400'?'#a07d00':lineC(code)}">${code}</small></span></div>`,iconSize:[26,26],iconAnchor:[13,13]});
    L.marker([lat,lng],{icon:ic,title:it.n,zIndexOffset:500}).bindPopup(()=>popup(it)).addTo(layers.mrt);
  }
  // 板橋車站 (台鐵・高鐵) shares the BL07 station
  // MRT lines (traced from Overture subway tracks, tools/mrt.py): always shown, under the markers
  if(AREA.mrt)fetch(AREA.mrt).then(r=>r.ok?r.json():null).then(M=>{if(!M)return;if(!map.getPane('lines')){map.createPane('lines').style.zIndex=380;map.getPane('lines').style.pointerEvents='none'}
    // casings first, then colours; 環狀線 last and a bit thinner, so where it runs beside 板南線 (板橋–新埔) both stay visible
    const K=Object.keys(M).sort((a,b)=>(a==='Y')-(b==='Y'));
    for(const k of K)L.polyline(M[k].map(([x,y])=>[y,x]),{pane:'lines',color:'#fff',weight:9,opacity:.85,interactive:false}).addTo(map);
    for(const k of K)L.polyline(M[k].map(([x,y])=>[y,x]),{pane:'lines',color:LINE[k]?LINE[k][1]:'#888',weight:k==='Y'?4:6,opacity:.95,interactive:false}).addTo(map)}).catch(()=>{});
  chips();zoomShow();
}

function zoomShow(){const z=map.getZoom();
  for(const k in CAT){const want=S.on[k]&&z>=CAT[k].z;if(want&&!map.hasLayer(layers[k]))layers[k].addTo(map);else if(!want&&map.hasLayer(layers[k]))map.removeLayer(layers[k])}
  for(const k in areaLayers){const want=S.on[k]&&z>=15;if(want&&!map.hasLayer(areaLayers[k]))areaLayers[k].addTo(map);else if(!want&&map.hasLayer(areaLayers[k]))map.removeLayer(areaLayers[k])}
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

// ---------- you, on the streets: you only move when you press 走到這裡, along the shortest street route ----------
let meM=null,ring=null;
function placeMe(ll){
  S.me=L.latLng(ll);
  if(!meM){meM=L.marker(S.me,{icon:L.divIcon({className:'',html:'<div class="me"><div class="sh"></div><svg viewBox="0 0 32 44" width="36" height="50"><g class="bd"><rect x="9" y="30" width="5" height="10" rx="2" fill="#2f3d5c"/><rect x="18" y="30" width="5" height="10" rx="2" fill="#2f3d5c"/><rect x="7" y="18" width="18" height="15" rx="5" fill="#c8442e"/><circle cx="16" cy="12" r="9" fill="#e0a985"/><path d="M7 11a9 9 0 0 1 18 0c-3-3-12-4-18 0z" fill="#2a1a14"/><g class="ey"><circle cx="12.5" cy="13" r="1.3" fill="#2b211c"/><circle cx="19.5" cy="13" r="1.3" fill="#2b211c"/></g></g></svg></div>',iconSize:[36,50],iconAnchor:[18,44]}),zIndexOffset:1000,interactive:false,keyboard:false}).addTo(map);
    ring=L.circle(S.me,{radius:S.R,color:'#c92a2a',weight:1.5,opacity:.6,fillColor:'#c92a2a',fillOpacity:.04,dashArray:'4 6',interactive:false}).addTo(map)}
  meM.setLatLng(S.me);ring.setLatLng(S.me);ring.setRadius(S.R);
  const el=meM.getElement();if(el){const sv=el.querySelector('svg');const hd=((S.head%360)+360)%360;sv.style.transform=hd>180&&hd<360?'scaleX(-1)':'';el.querySelector('.ey').style.display=hd>60&&hd<300&&!(hd>=300||hd<=60)?'':'';el.querySelector('.me').classList.toggle('back',hd>=300||hd<=60);el.querySelector('.me').classList.toggle('walk',performance.now()-(S.mvT||0)<150)}
}
function inBanqiao(ll){if(!D.bq)return true;const P=D.bq.coordinates;return inPoly(P,ll.lng,ll.lat)}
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
function route(q){ // shortest street route from where you stand to node q
  const n=WK.n,Dd=new Float64Array(n).fill(Infinity),P=new Int32Array(n).fill(-1),H=[];
  const push=(d,x)=>{H.push([d,x]);let i=H.length-1;while(i){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m}}return t};
  const L0=eLen(S.ea,S.eb);Dd[S.ea]=S.et*L0;Dd[S.eb]=(1-S.et)*L0;push(Dd[S.ea],S.ea);push(Dd[S.eb],S.eb);
  while(H.length){const [d,u]=pop();if(d>Dd[u])continue;if(u===q)break;if(d>15000)break;
    for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e],nd=d+WK.len[e];if(nd<Dd[v]){Dd[v]=nd;P[v]=u;push(nd,v)}}}
  if(Dd[q]===Infinity)return null;const path=[];for(let x=q;x>=0;x=P[x])path.unshift(x);path.d=Dd[q];return path}
function followPath(dist){let moved=false,guard=0;
  while(S.path&&S.path.length&&dist>1e-6&&guard++<200){const n=S.path[0];
    if(S.ea===n&&S.et<=1e-6){S.path.shift();if(S.path.length){S.eb=S.path[0];S.et=0}continue}
    if(S.eb===n&&S.et>=1-1e-6){S.path.shift();if(S.path.length){S.ea=n;S.eb=S.path[0];S.et=0}continue}
    if(S.ea===n){const t=S.ea;S.ea=S.eb;S.eb=t;S.et=1-S.et}
    else if(S.eb!==n){S.path=null;break}
    const L0=eLen(S.ea,S.eb),rem=(1-S.et)*L0,st=Math.min(dist,rem);S.et+=st/L0;if(S.et>1-1e-6)S.et=1;dist-=st;moved=true;
    const u=uvec(S.ea,S.eb);S.head=Math.atan2(u[0],u[1])*180/Math.PI}
  if(S.path&&!S.path.length)S.path=null;return moved}
// 走到這裡 starts from a station: the nearest MRT, TRA or HSR station by street, with the others one tap away
const ORIG=[...STATIONS.map(([c,n,la,ln])=>({n:'捷運'+n+'站',k:lineOf(c)[0],lat:la,lng:ln})),...AREA.origins];
const FAR=2500; // metres: farther than this we just say how far it is
function distsFrom(q,max){const n=WK.n,Dd=new Float64Array(n).fill(Infinity),H=[];
  const push=(d,x)=>{H.push([d,x]);let i=H.length-1;while(i){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m}}return t};
  Dd[q]=0;push(0,q);while(H.length){const [d,u]=pop();if(d>Dd[u]||d>max)continue;for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e],nd=d+WK.len[e];if(nd<Dd[v]){Dd[v]=nd;push(nd,v)}}}
  return Dd}
function fromStations(ll){if(!WK.ok)return[];const t=nearNodes(ll.lat,ll.lng,1,250);if(!t.length)return[];const Dd=distsFrom(t[0][0],8000);
  return ORIG.map((o,i)=>{if(o.q==null){const s=nearNodes(o.lat,o.lng,1,250);o.q=s.length?s[0][0]:-1;o.sd=s.length?s[0][1]:0}
    const d=o.q<0?Infinity:Dd[o.q]+o.sd+t[0][1];return{i,o,d,line:dist(L.latLng(o.lat,o.lng),ll)}}).sort((a,b)=>a.d-b.d)}
const mins=d=>Math.max(1,Math.round(d/80));
function walkChoices(ll){const r=fromStations(ll);if(!r.length)return'<span class="mu">算不出步行路線</span>';
  const fmtS=x=>x.d<Infinity?`${fmt(x.d)}・約 ${mins(x.d)} 分`:`直線 ${fmt(x.line)}`;
  const b=r[0],k=`data-ll="${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}"`;let h='';
  if(b.d<=FAR)h+=`<button type="button" class="walk" data-o="${b.i}" ${k}>🚶 從${esc(b.o.n)}走過來<small>${fmtS(b)}</small></button>`;
  else h+=`<span class="mu">離最近的${esc(b.o.n)} ${fmtS(b)}，比較遠，不建議走路</span>`;
  const more=r.slice(1,5).filter(x=>x.d<Infinity);
  if(more.length)h+='<div class="alt">'+more.map(x=>x.d<=FAR?`<button type="button" class="walk2" data-o="${x.i}" ${k}>${esc(x.o.n.replace(/^捷運/,''))}<small>${esc(x.o.k)}・${fmtS(x)}</small></button>`:`<span class="far">${esc(x.o.n.replace(/^捷運/,''))}<small>${esc(x.o.k)}・${fmtS(x)}・較遠</small></span>`).join('')+'</div>';
  return h}
function walkFrom(oi,ll){if(!WK.ok)return;const o=ORIG[oi];map.closePopup();
  startAt([o.lat,o.lng]);const nn=nearNodes(ll.lat,ll.lng,1,250);if(!nn.length)return;const p=route(nn[0][0]);if(!p)return;
  S.path=p;S.follow=true;map.setView(S.me,Math.max(map.getZoom(),17),{animate:false});if(innerWidth<=760)peek(true)}
function startAt(ll){ll=L.latLng(ll);if(WK.ok&&snapMe(ll))ll=posOnEdge();placeMe(ll);update(true)}
function save(){try{localStorage.setItem(AREA.me,JSON.stringify([S.me.lat,S.me.lng]))}catch(e){}}
let zT=0;map.on('zoomstart zoomend',()=>{zT=performance.now()});
map.on('dragstart',()=>{S.follow=false});
const walkBtn=ll=>`<div class="wc" data-ll="${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}"></div>`;
map.on('click',e=>{if(performance.now()-zT<450)return;if(innerWidth<=760&&!sheet.classList.contains('peek')){peek(true);return}
  const v=village(e.latlng),r=road(e.latlng);
  L.popup({className:'tp',offset:[0,-4]}).setLatLng(e.latlng).setContent(`<b>${esc(r||v||'這裡')}</b>${v&&r?`<br><span class="mu">${esc(v)}</span>`:''}${walkBtn(e.latlng)}`).openOn(map)});
map.on('popupopen',fillPopup);
function fillPopup(e){const el=e.popup.getElement();const pd=el.querySelector('.pd');
  if(pd&&S.me){const it=D.items[+pd.dataset.i];pd.textContent=''}
  const wc=el.querySelector('.wc');if(wc){const [la,ln]=wc.dataset.ll.split(',').map(Number);wc.innerHTML=walkChoices(L.latLng(la,ln));e.popup._updateLayout();e.popup._updatePosition();if(e.popup._adjustPan)e.popup._adjustPan()}
  el.querySelectorAll('.walk,.walk2').forEach(b=>b.onclick=()=>{const [la,ln]=b.dataset.ll.split(',').map(Number);walkFrom(+b.dataset.o,L.latLng(la,ln))})}
let lastT=performance.now();
(function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-lastT)/1000);lastT=t;if(!S.me||!WK.ok||S.ea==null)return;
  let moved=false;if(S.path)moved=followPath((S.path.length>12?90:50)*dt);
  if(!moved&&S.mvT&&performance.now()-S.mvT>200){S.mvT=0;const m=meM&&meM.getElement();if(m)m.querySelector('.me').classList.remove('walk')}
  if(moved){S.mvT=performance.now();placeMe(posOnEdge());if(S.follow)map.panTo(S.me,{animate:false});
    if(!S.last||dist(S.last,S.me)>8||!S.path)update()}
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
  if(S.me)startAt(S.me);
  if(map._popup&&map._popup.isOpen())fillPopup({popup:map._popup}); // opened before the streets had loaded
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
  for(const [q,d] of nearNodes(S.me.lat,S.me.lng,3,150))if(d<D[q]){D[q]=d;push(d,q)}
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
  const li=arr=>arr.length?arr.slice(0,40).map(([d,it])=>`<li data-i="${it.i}"><span class="d" style="background:${CAT[it.c].c}">${CAT[it.c].e}</span><span class="t">${esc(it.n)}<small>${esc(it.sub&&it.sub!==it.n&&!/^(BL|Y|G)\d/.test(it.sub)?it.sub:CAT[it.c].n)}</small></span><span class="m">${fmt(d)}${CAT[it.c].g&&WK.ok&&d>=1?' · '+Math.max(1,Math.round(d/80))+' 分':''}</span></li>`).join('')+(arr.length>40?`<li class="more">還有 ${arr.length-40} 個</li>`:''):'<li class="none">範圍內沒有</li>';
  $('#lGood').innerHTML=li(near[1]);$('#lBad').innerHTML=li(near[0]);
  const v=village(S.me),r=road(S.me);here={v,road:r};
  $('#locV').textContent=v||AREA.town;$('#locR').textContent=r?'近 '+r:'';
  links();
}
for(const ul of ['#lGood','#lBad'])$(ul).addEventListener('click',e=>{const l=e.target.closest('li[data-i]');if(!l)return;const it=D.items[+l.dataset.i];
  if(it.m){if(!map.hasLayer(layers[it.c]))layers[it.c].addTo(map);map.setView([it.lat,it.lng],Math.max(map.getZoom(),17));it.m.openPopup()}
  else{const b=L.geoJSON(it.g).getBounds();map.fitBounds(b,{maxZoom:17,padding:[40,40]})}
  if(touch)peek(true)});

// radius
document.querySelectorAll('.rad button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.r===S.R);b.onclick=()=>{S.R=+b.dataset.r;
  document.querySelectorAll('.rad button').forEach(x=>x.setAttribute('aria-pressed',x===b));try{localStorage.setItem('fuhR',S.R)}catch(e){}if(S.me)placeMe(S.me);update(true)}});

// bottom sheet on phones
// Bottom sheet on phones: three heights (peek, half, full). Drag the handle or the header up/down, or tap the handle.
const sheet=$('#sheet');const mobile=()=>innerWidth<=760;
const sabP=document.createElement('div');sabP.style.cssText='position:fixed;bottom:0;height:0;padding-bottom:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none';document.body.appendChild(sabP);
const safeB=()=>parseFloat(getComputedStyle(sabP).paddingBottom)||0;
const sheetH=()=>{const top=$('#top').getBoundingClientRect().bottom;return[156+safeB(),Math.round(innerHeight*.55),Math.round(innerHeight-top-10)]};
let shIdx=0;
function setSheet(i,anim){if(!mobile()){sheet.style.height='';sheet.classList.remove('peek');return}
  shIdx=Math.max(0,Math.min(2,i));const h=sheetH()[shIdx];sheet.style.transition=anim===false?'none':'';sheet.style.height=h+'px';
  sheet.classList.toggle('peek',shIdx===0);document.body.classList.toggle('open',shIdx>0);L.Popup.prototype.options.autoPanPaddingBottomRight=L.point(10,h+14);if(shIdx===0)sheet.scrollTop=0}
const peek=v=>setSheet(v?0:1);
if(mobile())setSheet(0,false);
addEventListener('resize',()=>{placeChips();setSheet(shIdx,false)});
$('#grab').onclick=()=>setSheet(shIdx===0?1:shIdx===1?2:0);
(function(){let y0=null,h0=0,moved=false,id=null,noClick=0;
  sheet.addEventListener('click',ev=>{if(performance.now()<noClick){ev.stopPropagation();ev.preventDefault()}},true);
  const start=e=>{if(!mobile())return;if(!e.target.closest('#grab')&&(sheet.scrollTop>0||!e.target.closest('.loc,.sum,.rad')))return;
    y0=e.clientY;h0=sheet.getBoundingClientRect().height;moved=false;id=e.pointerId};
  sheet.addEventListener('pointerdown',start);
  sheet.addEventListener('pointermove',e=>{if(y0==null||e.pointerId!==id)return;const dy=e.clientY-y0;if(!moved&&Math.abs(dy)<6)return;
    if(!moved){moved=true;try{sheet.setPointerCapture(id)}catch(_){}}
    const s=sheetH();sheet.style.transition='none';sheet.style.height=Math.max(s[0]-20,Math.min(s[2],h0-dy))+'px';e.preventDefault()});
  const end=e=>{if(y0==null||e.pointerId!==id)return;y0=null;if(!moved)return;
    const h=sheet.getBoundingClientRect().height,s=sheetH();let best=0;s.forEach((v,i)=>{if(Math.abs(v-h)<Math.abs(s[best]-h))best=i});setSheet(best);
    noClick=performance.now()+350};
  sheet.addEventListener('pointerup',end);sheet.addEventListener('pointercancel',end)})();
// keep the category chips just under the header, however the header wraps
function placeChips(){const b=$('#top').getBoundingClientRect().bottom;$('#chips').style.top=(b+8)+'px';
  L.Popup.prototype.options.autoPanPaddingTopLeft=L.point(10,b+56);const t=$('#toast');if(t)t.style.top=(b+56)+'px'}
placeChips();setTimeout(placeChips,300);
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
function links(){const rd=(here.road||'').replace(/\d+巷.*$/,''),A=AREA.yungching;
  const shape={'大樓':2,'華廈':2,'公寓':1,'透天':3}[F.type];
  const u591='https://sale.591.com.tw/?shType=list&'+AREA.s591+'&kind=9'+(F.room?'&room='+F.room:'')+(shape?'&shape='+shape:'')+(rd?'&keywords='+encodeURIComponent(rd):'');
  const uSy='https://www.sinyi.com.tw/buy/list/'+AREA.sinyi;
  const uYc='https://buy.yungching.com.tw/list/'+encodeURIComponent(A)+'_c'+(rd?'/'+encodeURIComponent(rd)+'_kw':'');
  $('#links').innerHTML=[['591',u591,'#f05a24'],['信義房屋',uSy,'#2f7d32'],['永慶房屋',uYc,'#c8102e']].map(([n,u,c])=>`<a href="${esc(u)}" target="_blank" rel="noopener" style="background:${c}">${n}</a>`).join('')}
links();

// ---------- homes you've looked up (kept only in this browser: localStorage fuh.homes.v1, written by the estimator) ----------
const HK='fuh.homes.v1',homeL=L.layerGroup().addTo(map);let homes=[],undo=null,undoT=0;
const wan=v=>v==null||v===''||isNaN(v)?'':Math.round(+v).toLocaleString('zh-TW')+' 萬';
function readHomes(){try{const a=JSON.parse(localStorage.getItem(HK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function writeHomes(a){try{localStorage.setItem(HK,JSON.stringify(a))}catch(e){}}  // an empty list stays as [], never removed
// 每坪單價，跟估價頁同算法：估價單價 = 估價頁存的 unit；開價單價 = (開價−車位價)/(坪數−車位坪數) = unit + (開價−估價)/(坪數−車位坪數)
function homeUnit(h){const f=h.form||{},unit=+h.unit,ping=+h.ping;if(!(unit>0)||!(ping>0))return{};
  const flat=String(f.kc??'1')!=='3',npk=+f.npk||0,pa=flat&&npk?(f.pa!==''&&f.pa!=null&&isFinite(+f.pa)?+f.pa:9.5*npk):0,pg=ping-pa;
  const r={flat,est:unit.toFixed(1)};if(h.price&&h.est&&pg>=6){const a=unit+(h.price-h.est)/pg;if(a>0)r.ask=a.toFixed(1)}return r}
function homePopup(h){const u=homeUnit(h),gap=h.price&&h.est?Math.round((h.price-h.est)/h.est*100):null;
  return `<div class="hp"><b>${esc(h.name||h.addr||'查過的物件')}</b>${h.approx?' <span class="ap">約略位置</span>':''}<br>`+
  `<span class="mu">${esc([h.name?h.addr:'',h.floor?h.floor+' 樓':'',h.ping?h.ping+' 坪':'',homeAge(h)].filter(Boolean).join(' · '))}</span>`+
  `<div class="hv"><div><small>開價</small><b>${wan(h.price)||'—'}</b>${u.ask?`<small>每坪 ${u.ask} 萬</small>`:''}</div><div><small>估價</small><b>${wan(h.est)||'—'}</b>${u.est?`<small>每坪 ${u.est} 萬</small>`:''}${h.lo&&h.hi?`<small>${wan(h.lo)}–${wan(h.hi)}</small>`:''}</div></div>`+
  (u.est?`<div class="mu" style="font-size:11px">單價${u.flat?'不含車位':'含土地'}，和估價頁一樣算法</div>`:'')+
  (gap!=null?`<div class="gap ${gap>0?'hi':'lo'}">開價${gap>0?'比估價高 ':'比估價低 '}${Math.abs(gap)}%</div>`:'')+
  `<span class="mu">${h.t?esc(new Date(h.t).toLocaleDateString('zh-TW'))+' 估價':''}</span>`+
  `<div class="vt" data-id="${esc(h.id)}"><button type="button" class="up${h.vote===1?' on':''}" aria-label="喜歡">👍</button><button type="button" class="dn${h.vote===-1?' on':''}" aria-label="不喜歡">👎</button>`+
  `<textarea class="nt" rows="2" placeholder="寫個註解…" maxlength="500">${esc(h.note||'')}</textarea></div>`+
  `${walkBtn(L.latLng(h.lat,h.lng))}<div class="hb"><a href="../#home=${encodeURIComponent(h.id)}">回估價</a>${h.url?`<a href="${esc(h.url)}" target="_blank" rel="noopener">原物件頁</a>`:''}<button type="button" class="hdel" data-id="${esc(h.id)}">✕ 移除</button></div></div>`}
function removeHome(id){const all=readHomes(),i=all.findIndex(x=>x.id===id);if(i<0)return;const [h]=all.splice(i,1);writeHomes(all);
  map.closePopup();drawHomes();
  undo={h,i};clearTimeout(undoT);const t=$('#toast');t.querySelector('span').textContent='已移除「'+(h.name||h.addr||'物件')+'」';t.hidden=false;
  undoT=setTimeout(()=>{t.hidden=true;undo=null},7000)}
$('#toast button').onclick=()=>{if(!undo)return;const all=readHomes();if(!all.some(x=>x.id===undo.h.id))all.splice(Math.min(undo.i,all.length),0,undo.h);writeHomes(all);
  $('#toast').hidden=true;clearTimeout(undoT);undo=null;drawHomes()};
// FC: choosing a home moves the person straight there (no walking) and the panel shows that home's surroundings
function selectHome(h){S.path=null;S.follow=false;if(!S.me||S.me.distanceTo([h.lat,h.lng])>5)startAt([h.lat,h.lng]);
  if(mobile())peek(true);if(h._m.isPopupOpen())return;const o=h._m.getPopup().options,pp=popPad();o.autoPanPaddingTopLeft=pp[0];o.autoPanPaddingBottomRight=pp[1];
  o.maxHeight=Math.max(200,innerHeight-pp[0][1]-pp[1][1]-10);h._m.openPopup()}  // taller than the free space: scroll inside the popup
// keep a popup clear of the chips on top and, on wide screens, of the side panel
function popPad(){const c=$('#chips'),t=c?c.getBoundingClientRect().bottom:120,wide=innerWidth>760,sh=$('#sheet');return [[10,Math.round(t)+10],[wide?sh.offsetWidth+30:10,(wide?20:(mobile()?sheetH()[0]:sh.offsetHeight)+30)+70]]}  // +70: the pin and its price label sit below the popup and must stay above the panel/attribution  // re-opening an open popup re-renders it and drops the 👍👎/note wiring
// 屋齡：估價頁存的表單裡有；預售屋顯示「預售」
const homeAge=h=>{const f=h.form||{};if(f.pre===true||f.pre==='true'||h.pre)return'預售';const a=h.age??f.age;return a===''||a==null||!isFinite(+a)?'':'屋齡 '+(+(+a).toFixed(1))+' 年'};
// 左上角回到這一區的估價頁（FC：從地圖退不回估房價）
(()=>{const b=document.querySelector('#top .brand');if(!b)return;b.href='../';b.setAttribute('aria-label','回到'+(b.querySelector('span')?.textContent||'')+'估房價');const t=b.querySelector('b');if(t)t.textContent='‹ 估房價'})();
const homeSort=(a,b)=>(a.pos??-1)-(b.pos??-1)||(a.t<b.t?1:a.t>b.t?-1:0); // same rule as the estimator: unsorted (newest first), then pos
function drawHomes(){homes=readHomes().filter(h=>h&&h.area===AREA.key&&isFinite(h.lat)&&isFinite(h.lng)).sort(homeSort);homeL.clearLayers();
  for(const h of homes){const sel=false;
    const ic=L.divIcon({className:'',html:`<div class="hm${h.approx?' ap':''}${sel?' sel':''}"><i><em>🏠</em></i><span>${h.vote===1?'👍 ':h.vote===-1?'👎 ':''}${h.est?'估 '+wan(h.est):'查過'}</span>${h.note?'<b class="nb" title="有註解">✎</b>':''}<button type="button" class="x" aria-label="移除">✕</button></div>`,iconSize:[34,52],iconAnchor:[17,40],popupAnchor:[0,-40]});
    const m=h._m=L.marker([h.lat,h.lng],{icon:ic,zIndexOffset:sel?900:800,title:h.name||h.addr||'',bubblingMouseEvents:false}).bindPopup(()=>homePopup(h),{minWidth:220,autoPan:true,autoPanPaddingTopLeft:[10,130],autoPanPaddingBottomRight:[10,30]});
    m.off('click');m.on('click',e=>{const t=e.originalEvent&&e.originalEvent.target;if(t&&t.closest&&t.closest('.x')){removeHome(h.id);return}selectHome(h)});
    m.addTo(homeL)}
  $('#homeN').textContent=homes.length;$('#fitHomes').hidden=false;placeChips();if(!$('#hmenu').hidden)drawMenu()}
function editHome(id,ch){const all=readHomes(),o=all.find(x=>x.id===id);if(!o)return;Object.assign(o,ch,{mt:new Date().toISOString()});writeHomes(all);  // keeps every other field (form included)
  const h=homes.find(x=>x.id===id);if(h)Object.assign(h,ch);}
function homePopupOpen(e){const el=e.popup.getElement(),d=el.querySelector('.hdel');if(d)d.onclick=()=>removeHome(d.dataset.id);
  const v=el.querySelector('.vt');if(!v)return;const id=v.dataset.id,up=v.querySelector('.up'),dn=v.querySelector('.dn'),nt=v.querySelector('.nt');
  const setV=x=>{const cur=(homes.find(h=>h.id===id)||{}).vote||0,nv=cur===x?0:x;editHome(id,{vote:nv});up.classList.toggle('on',nv===1);dn.classList.toggle('on',nv===-1);S.dirty=true};
  up.onclick=()=>setV(1);dn.onclick=()=>setV(-1);
  // note saves as you type (same note field as the estimator card); flushed on blur and when the popup closes, so nothing is lost
  let tm=0,last=nt.value.trim();const ok=document.createElement('small');ok.className='sv';v.appendChild(ok);
  const save=()=>{clearTimeout(tm);const val=nt.value.trim();if(val===last)return;last=val;editHome(id,{note:val});S.dirty=true;
    const h=homes.find(x=>x.id===id),pin=h&&h._m&&h._m.getElement()&&h._m.getElement().querySelector('.hm');
    if(pin){let b=pin.querySelector('.nb');if(val&&!b){b=document.createElement('b');b.className='nb';b.title='有註解';b.textContent='✎';pin.insertBefore(b,pin.querySelector('.x'))}else if(!val&&b)b.remove()}
    if(!$('#hmenu').hidden)drawMenu();ok.textContent='已儲存 ✓';clearTimeout(ok._t);ok._t=setTimeout(()=>ok.textContent='',1500)};
  nt.oninput=()=>{clearTimeout(tm);ok.textContent='';tm=setTimeout(save,400)};nt.onblur=save;e.popup.once('remove',save);
  L.DomEvent.disableClickPropagation(v);L.DomEvent.disableScrollPropagation(v)}
map.on('popupopen',homePopupOpen);
// a home opened by #home=<id> (coming from the estimator) pops up before this runs: wire its 👍👎 and note too
if(map._popup&&map._popup.isOpen())homePopupOpen({popup:map._popup});
map.on('popupclose',()=>{if(S.dirty){S.dirty=false;setTimeout(drawHomes,0)}});
addEventListener('storage',e=>{if(e.key===HK)drawHomes()});addEventListener('fuh-homes',drawHomes);addEventListener('focus',drawHomes);
const BQB=L.latLngBounds(AREA.bounds);
function fitHomes(){if(!homes.length){map.fitBounds(BQB,{padding:[10,10]});return}
  if(homes.length===1){map.setView([homes[0].lat,homes[0].lng],17);return}
  map.fitBounds(L.latLngBounds(homes.map(h=>[h.lat,h.lng])),{padding:[60,60],maxZoom:17})}
// ☰ menu: the homes you've recorded in this district, in your own order (the order of the fuh.homes.v1 list)
(function(){const f=$('#fitHomes');f.innerHTML='☰ 我的房子 <span id="homeN">'+homes.length+'</span>';f.setAttribute('aria-haspopup','true');
  const m=document.createElement('aside');m.id='hmenu';m.hidden=true;m.setAttribute('aria-label','我記錄的房子');
  m.innerHTML='<div class="mh"><b>我記錄的房子</b><span class="mx"></span><button type="button" class="cl" aria-label="關閉">✕</button></div><p class="ms">照你排的順序・按住右邊的 ⠿ 拖曳可以重排</p><button type="button" class="all">🗺 在地圖上看全部</button><ol></ol>';
  document.body.appendChild(m);L.DomEvent.disableClickPropagation(m);L.DomEvent.disableScrollPropagation(m);
  const close=()=>{m.hidden=true;f.setAttribute('aria-expanded','false')};
  f.onclick=()=>{if(m.hidden){drawMenu();m.hidden=false;f.setAttribute('aria-expanded','true')}else close()};
  m.querySelector('.cl').onclick=close;m.querySelector('.all').onclick=()=>{close();fitHomes()};
  m.querySelector('ol').onclick=e=>{if(e.target.closest('.dg'))return;const li=e.target.closest('li[data-id]');if(!li)return;const h=homes.find(x=>x.id===li.dataset.id);if(!h)return;
    close();map.setView([h.lat,h.lng],18,{animate:false});setTimeout(()=>selectHome(h),30)};
  addEventListener('keydown',e=>{if(e.key==='Escape')close()})})();
// drag ⠿ to reorder; on release every home in this district gets pos 0,1,2… and the same pt (other fields kept).
// iOS: never move the row under the finger (that can cut the touch off); move its neighbours instead. End on any of
// pointerup/cancel, touchend/cancel or blur, and don't redraw the menu while dragging.
let menuDrag=null;
(function(){let id=null;const ol=()=>$('#hmenu ol');
  document.addEventListener('pointerdown',e=>{const d=e.target.closest&&e.target.closest('#hmenu .dg');if(!d||menuDrag)return;menuDrag=d.closest('li');id=e.pointerId;menuDrag.classList.add('drag');try{d.setPointerCapture(id)}catch(_){}e.preventDefault()});
  document.addEventListener('pointermove',e=>{const li=menuDrag;if(!li||e.pointerId!==id)return;e.preventDefault();
    const p=li.previousElementSibling,n=li.nextElementSibling;
    if(p&&p.dataset.id){const r=p.getBoundingClientRect();if(e.clientY<r.top+r.height/2){ol().insertBefore(p,n);return}} // finger above the previous row's middle: that row drops below
    if(n&&n.dataset.id){const r=n.getBoundingClientRect();if(e.clientY>r.top+r.height/2)ol().insertBefore(n,li)}},{passive:false}); // below the next row's middle: that row goes up
  const end=e=>{const li=menuDrag;if(!li||(e&&e.pointerId!=null&&e.pointerId!==id))return;menuDrag=null;li.classList.remove('drag');
    const ids=[...ol().children].map(x=>x.dataset.id).filter(Boolean),all=readHomes(),now=new Date().toISOString();
    ids.forEach((hid,i)=>{const o=all.find(x=>x.id===hid&&x.area===AREA.key);if(o){o.pos=i;o.pt=now}});writeHomes(all);drawHomes();drawMenu()};
  for(const t of ['pointerup','pointercancel'])document.addEventListener(t,end);
  for(const t of ['touchend','touchcancel'])document.addEventListener(t,()=>end());
  addEventListener('blur',()=>end());})();
function drawMenu(){if(menuDrag)return;const ol=$('#hmenu ol');
  ol.innerHTML=homes.length?homes.map((h,i)=>`<li data-id="${esc(h.id)}"><span class="n">${i+1}</span><span class="t"><b>${esc(h.name||h.addr||'查過的物件')}</b>`+
    `<small>${esc([h.name?h.addr:'',h.floor?h.floor+' 樓':'',h.ping?h.ping+' 坪':'',homeAge(h)].filter(Boolean).join(' · '))}</small>`+
    (h.note?`<small class="nt">✎ ${esc(h.note)}</small>`:'')+`</span><span class="v">${h.vote===1?'👍':h.vote===-1?'👎':''}<b>${h.est?wan(h.est):''}</b>${h.price?`<small>開 ${wan(h.price)}</small>`:''}</span><span class="dg" aria-label="拖曳排序">⠿</span></li>`).join('')
    :'<li class="none">這一區還沒有記錄。在估價頁估過的房子會出現在這裡。</li>'}
function openHomeFromHash(){const m=location.hash.match(/home=([^&]+)/);if(!m)return false;let id;try{id=decodeURIComponent(m[1])}catch(e){return false}
  const h=homes.find(x=>x.id===id);if(!h)return false;map.setView([h.lat,h.lng],18,{animate:false});setTimeout(()=>selectHome(h),50);return true}
addEventListener('hashchange',()=>{drawHomes();openHomeFromHash()});
drawHomes();
let saved=null;try{saved=JSON.parse(localStorage.getItem(AREA.me))}catch(e){}
placeMe(saved&&saved.length===2?saved:homes.length?[homes[0].lat,homes[0].lng]:AREA.start);
if(!openHomeFromHash()){fitHomes();if(homes.length===1)setTimeout(()=>selectHome(homes[0]),50)}

// ---------- new builds (預售・新成屋), read from the new-builds page's own data: ../../new/data/<area>.json ----------
// Each case may carry id, x (lng), y (lat), rough (1 = only the road is known). Cases without x/y are not drawn.
const caseL=L.layerGroup();let cases=[],caseOn=true;try{caseOn=localStorage.getItem('fuhCases')!=='0'}catch(e){}
const CS={new:['最新開案','#7048e8'],pre:['預售中','#1c7ed6'],done:['新成屋','#0b7285'],slow:['半年沒新簽約','#868e96']};
function casePopup(o){const st=CS[o.s]||['','#555'],nm=o.name||o.at||'建案';
  return `<div class="hp cp"><b>${esc(nm)}</b> <span class="cs" style="background:${st[1]}">${st[0]}</span>${o.rough?' <span class="ap">大約位置</span>':''}<br>`+
  `<span class="mu">${esc([o.name?o.at:'',o.by].filter(Boolean).join(' · '))}</span>`+
  `<div class="hv"><div><small>簽約單價</small><b>${o.u?o.u.toFixed(1)+' 萬/坪':'—'}</b>${o.ur?`<small>${o.ur[0]}–${o.ur[1]}</small>`:''}</div><div><small>總價</small><b>${o.t?wan(o.t[0]).replace(' 萬','')+'–'+wan(o.t[1]):'—'}</b></div></div>`+
  `<span class="mu">${o.hh?'共 '+o.hh+' 戶':''}${o.sold!=null?'・已登錄 '+o.sold+' 戶':''}</span>`+
  `${walkBtn(L.latLng(o.y,o.x))}<div class="hb"><a href="../../new/#${encodeURIComponent(AREA.key)}/${encodeURIComponent(o.id)}" target="_blank" rel="noopener">新建案頁</a></div></div>`}
function drawCases(){caseL.clearLayers();
  for(const o of cases){const st=CS[o.s]||['','#555'];
    const lab=o.u?o.u.toFixed(0)+' 萬/坪':(o.name||o.at||'').slice(0,6);
    const ic=L.divIcon({className:'',html:`<div class="cm${o.rough?' ap':''}" style="--c:${st[1]}"><i>🏗</i><span>${esc(lab)}</span></div>`,iconSize:[30,44],iconAnchor:[15,34],popupAnchor:[0,-32]});
    o._m=L.marker([o.y,o.x],{icon:ic,zIndexOffset:600,title:o.name||o.at||''}).bindPopup(()=>casePopup(o),{minWidth:220}).addTo(caseL)}
  const b=$('#caseBtn');if(b){b.hidden=!cases.length;b.querySelector('span').textContent=cases.length;b.setAttribute('aria-pressed',caseOn)}placeChips();
  if(caseOn&&!map.hasLayer(caseL))caseL.addTo(map);if(!caseOn&&map.hasLayer(caseL))map.removeLayer(caseL)}
(function(){const b=document.createElement('button');b.id='caseBtn';b.type='button';b.hidden=true;b.innerHTML='🏗 新建案 <span>0</span>';b.title='顯示或隱藏新建案';
  const f=$('#fitHomes');f.parentNode.insertBefore(b,f.nextSibling);
  b.onclick=()=>{caseOn=!caseOn;try{localStorage.setItem('fuhCases',caseOn?'1':'0')}catch(e){}drawCases()}})();
function openCaseFromHash(){const m=location.hash.match(/case=([^&]+)/);if(!m)return false;let id;try{id=decodeURIComponent(m[1])}catch(e){return false}
  const o=cases.find(x=>String(x.id)===id);if(!o)return false;if(!caseOn){caseOn=true;drawCases()}map.setView([o.y,o.x],18,{animate:false});setTimeout(()=>o._m.openPopup(),50);return true}
fetch('../../new/data/'+encodeURIComponent(AREA.key)+'.json').then(r=>r.json()).then(d=>{
  cases=(d.list||[]).filter(o=>isFinite(o.x)&&isFinite(o.y)&&o.x&&o.y);drawCases();openCaseFromHash()}).catch(()=>{});
addEventListener('hashchange',openCaseFromHash);
window.FUH={map,S,D,WK,update,drawHomes,walkFrom,fromStations};
})();
// attribution links open in a new tab, so a mis-tap near the bottom never leaves the map
document.querySelector('.leaflet-control-attribution')?.addEventListener('click',e=>{const a=e.target.closest('a');if(a){a.target='_blank';a.rel='noopener'}},true);
