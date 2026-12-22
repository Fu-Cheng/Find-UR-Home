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
const map=L.map('map',{zoomControl:false,minZoom:13,maxZoom:19.5,zoomSnap:.5,zoomAnimation:false,doubleClickZoom:!touch,markerZoomAnimation:false,fadeAnimation:false,preferCanvas:true,attributionControl:true}).setView([25.012,121.462],16);
map.attributionControl.setPrefix(false);if(!touch)L.control.zoom({position:'bottomleft'}).addTo(map);
map.createPane('mask').style.zIndex=350;map.createPane('areas').style.zIndex=360;
map.attributionControl.addAttribution('地圖資料 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Overture Maps');
RPG.init(map);

// ---------- data ----------
const D={fac:null,v:null,roads:null,bq:null,items:[]};
const layers={};for(const k in CAT)layers[k]=L.layerGroup();
const areaLayers={park:L.layerGroup(),school:L.layerGroup(),hospital:L.layerGroup(),industry:L.layerGroup(),power:L.layerGroup()};
function icon(cat,size){const C=CAT[cat];return L.divIcon({className:'',html:`<div class="fi ${size||''}" style="background:${C.c}">${C.e}</div>`,iconSize:size==='big'?[34,34]:size==='sm'?[20,20]:[26,26]})}
function popup(it){return `<b>${esc(it.n)}</b><br><span style="color:${CAT[it.c].c}">${CAT[it.c].g?'加分':'留意'} · ${esc(it.sub||CAT[it.c].n)}</span><br><span class="pd" data-i="${it.i}"></span>`}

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

// ---------- the centre: a home you've looked up, or any point you tap ----------
let meM=null,ring=null;
function placeMe(ll,home){
  S.me=L.latLng(ll);S.home=home||null;
  if(!meM){meM=L.marker(S.me,{icon:L.divIcon({className:'',html:'<div class="pin"></div>',iconSize:[22,22],iconAnchor:[11,11]}),zIndexOffset:700,interactive:false,keyboard:false}).addTo(map);
    ring=L.circle(S.me,{radius:S.R,color:'#c92a2a',weight:1.5,opacity:.6,fillColor:'#c92a2a',fillOpacity:.04,dashArray:'4 6',interactive:false}).addTo(map)}
  meM.setLatLng(S.me);ring.setLatLng(S.me);ring.setRadius(S.R);meM.setOpacity(home?0:1);
}
function setCenter(ll,home){placeMe(ll,home);update(true);if(innerWidth<=760)peek(true)}
let zT=0;map.on('zoomstart zoomend',()=>{zT=performance.now()});
map.on('click',e=>{if(performance.now()-zT<450)return;if(innerWidth<=760&&!sheet.classList.contains('peek')){peek(true);return}setCenter(e.latlng,null)});
map.on('popupopen',e=>{const el=e.popup.getElement();const pd=el.querySelector('.pd');if(pd&&S.me){const it=D.items[+pd.dataset.i];const s=itemD(it);
  pd.textContent=CAT[it.c].g&&WK.ok&&wFrom?(()=>{const w=dist(wFrom,S.me)<5?walkD(it):Infinity;return '離中心走路 '+(w<Infinity?fmt(w)+'（約 '+Math.max(1,Math.round(w/80))+' 分鐘）':'超過範圍')+'・直線 '+fmt(s)})():'離中心直線 '+fmt(s)}});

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
function update(force){if(!S.me||!D.items.length)return;const now=performance.now();if(!force&&now-upT<200)return;upT=now;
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
  $('#locV').textContent=S.home?(S.home.name||S.home.addr||'查過的物件'):(v||'板橋區');$('#locR').textContent=[S.home?v:'',r?'近 '+r:''].filter(Boolean).join(' · ');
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

// ---------- homes you've looked up (kept only in this browser: localStorage fuh.homes.v1, written by the estimator) ----------
const HK='fuh.homes.v1',homeL=L.layerGroup().addTo(map);let homes=[],undo=null,undoT=0;
const wan=v=>v==null||v===''||isNaN(v)?'':Math.round(+v).toLocaleString('zh-TW')+' 萬';
function readHomes(){try{const a=JSON.parse(localStorage.getItem(HK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function writeHomes(a){try{localStorage.setItem(HK,JSON.stringify(a))}catch(e){}}  // an empty list stays as [], never removed
function homePopup(h){const gap=h.price&&h.est?Math.round((h.price-h.est)/h.est*100):null;
  return `<div class="hp"><b>${esc(h.name||h.addr||'查過的物件')}</b>${h.approx?' <span class="ap">約略位置</span>':''}<br>`+
  `<span class="mu">${esc([h.name?h.addr:'',h.floor?h.floor+' 樓':'',h.ping?h.ping+' 坪':''].filter(Boolean).join(' · '))}</span>`+
  `<div class="hv"><div><small>開價</small><b>${wan(h.price)||'—'}</b></div><div><small>估價</small><b>${wan(h.est)||'—'}</b>${h.lo&&h.hi?`<small>${wan(h.lo)}–${wan(h.hi)}</small>`:''}</div></div>`+
  (gap!=null?`<div class="gap ${gap>0?'hi':'lo'}">開價${gap>0?'比估價高 ':'比估價低 '}${Math.abs(gap)}%</div>`:'')+
  `<span class="mu">${h.t?esc(new Date(h.t).toLocaleDateString('zh-TW'))+' 估價':''}</span>`+
  `<div class="hb">${h.url?`<a href="${esc(h.url)}" target="_blank" rel="noopener">原物件頁</a>`:''}<button type="button" class="hdel" data-id="${esc(h.id)}">✕ 移除</button></div></div>`}
function removeHome(id){const all=readHomes(),i=all.findIndex(x=>x.id===id);if(i<0)return;const [h]=all.splice(i,1);writeHomes(all);
  map.closePopup();if(S.home&&S.home.id===id){S.home=null;update(true)}drawHomes();
  undo={h,i};clearTimeout(undoT);const t=$('#toast');t.querySelector('span').textContent='已移除「'+(h.name||h.addr||'物件')+'」';t.hidden=false;
  undoT=setTimeout(()=>{t.hidden=true;undo=null},7000)}
$('#toast button').onclick=()=>{if(!undo)return;const all=readHomes();if(!all.some(x=>x.id===undo.h.id))all.splice(Math.min(undo.i,all.length),0,undo.h);writeHomes(all);
  $('#toast').hidden=true;clearTimeout(undoT);undo=null;drawHomes()};
function selectHome(h){setCenter([h.lat,h.lng],h);drawHomes();const n=homes.find(x=>x.id===h.id);if(n)setTimeout(()=>n._m.openPopup(),0)}
function drawHomes(){homes=readHomes().filter(h=>h&&h.area==='banqiao'&&isFinite(h.lat)&&isFinite(h.lng));homeL.clearLayers();
  for(const h of homes){const sel=S.home&&S.home.id===h.id;
    const ic=L.divIcon({className:'',html:`<div class="hm${h.approx?' ap':''}${sel?' sel':''}"><i><em>🏠</em></i><span>${h.est?'估 '+wan(h.est):'查過'}</span><button type="button" class="x" aria-label="移除">✕</button></div>`,iconSize:[34,52],iconAnchor:[17,40],popupAnchor:[0,-40]});
    const m=h._m=L.marker([h.lat,h.lng],{icon:ic,zIndexOffset:sel?900:800,title:h.name||h.addr||'',bubblingMouseEvents:false}).bindPopup(()=>homePopup(h),{minWidth:220,autoPan:true});
    m.off('click');m.on('click',e=>{const t=e.originalEvent&&e.originalEvent.target;if(t&&t.closest&&t.closest('.x')){removeHome(h.id);return}selectHome(h)});
    m.addTo(homeL)}
  $('#homeN').textContent=homes.length;$('#fitHomes').hidden=!homes.length;
  if(S.home&&!homes.some(x=>x.id===S.home.id))S.home=null}
map.on('popupopen',e=>{const d=e.popup.getElement().querySelector('.hdel');if(d)d.onclick=()=>removeHome(d.dataset.id)});
addEventListener('storage',e=>{if(e.key===HK)drawHomes()});addEventListener('fuh-homes',drawHomes);addEventListener('focus',drawHomes);
const BQB=L.latLngBounds([24.9721,121.4244],[25.0398,121.489]);
function fitHomes(){if(!homes.length){map.fitBounds(BQB,{padding:[10,10]});return}
  if(homes.length===1){map.setView([homes[0].lat,homes[0].lng],17);return}
  map.fitBounds(L.latLngBounds(homes.map(h=>[h.lat,h.lng])),{padding:[60,60],maxZoom:17})}
$('#fitHomes').onclick=fitHomes;
function openHomeFromHash(){const m=location.hash.match(/home=([^&]+)/);if(!m)return false;let id;try{id=decodeURIComponent(m[1])}catch(e){return false}
  const h=homes.find(x=>x.id===id);if(!h)return false;map.setView([h.lat,h.lng],18,{animate:false});setTimeout(()=>selectHome(h),50);return true}
addEventListener('hashchange',()=>{drawHomes();openHomeFromHash()});
drawHomes();
if(!openHomeFromHash()){fitHomes();if(homes.length===1)setTimeout(()=>selectHome(homes[0]),50)}
window.FUH={map,S,D,WK,update,drawHomes};
})();
