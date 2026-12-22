/* The town drawn like a top-down RPG map, in the style of True Form's town: grass, wide streets with kerbs and lane
   marks, water, parks with trees, school grounds, and buildings as little blocks with roofs (True Form's colours).
   One canvas over the map, redrawn from a grid of what's on screen, so it stays smooth on a phone.
   Data: data/base.json (roads with class, water, green, rail), data/bld.json (building footprints, delta-coded),
   data/walk.json paths (footways you can walk on) come in through RPG.setPaths. */
(function(){
'use strict';
// True Form's building palette: [walls, roofs] for residential, commercial, school, religious, civic
const PAL=[[['#f3e3c7','#e7d2ae','#f6ead8','#e9dcc8','#f2d9c4','#f0d0c8'],['#c96a50','#8fa6b5','#b98a5e','#7f9c7a','#d08a6a']],
  [['#cfe0ec','#bcd3e6','#dbe7ef','#c4d6dd'],['#7f98ad','#9aaec0','#6f8aa0']],[['#f3d7b6','#efc9a0'],['#c4683f']],
  [['#e7b54a','#d9a23a'],['#b5432f']],[['#e8e4dc','#dcd7cc','#efe9df','#d6dbe0'],['#a8a296','#9db0a8','#b8a492']]];
const C={grass:'#a9d47f',grass2:'#9fcc74',park:'#86c062',tree:'#4f9a45',tree2:'#3f8438',water:'#5db3e6',water2:'#8fd0f2',
  walk:'#e9d9ad',kerb:'#d8d3c4',road:'#6f7787',road1:'#666e7e',line:'#f4f4f0',yellow:'#ffd23f',rail:'#8a7f72',school:'#f2c590'};
const RW={1:22,2:16,3:12,4:8,5:5}; // street width in metres by class
const S0=256; // web-mercator pixels at zoom 0
function P(lng,lat){const s=Math.sin(lat*Math.PI/180);return[(lng+180)/360*S0,(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*S0]}
const CELL=S0/2**14; // ~ a 256 px tile at zoom 14 ... grid in zoom-0 pixels
function Grid(){this.m=new Map()}
Grid.prototype.add=function(f,b){const x0=Math.floor(b[0]/CELL),y0=Math.floor(b[1]/CELL),x1=Math.floor(b[2]/CELL),y1=Math.floor(b[3]/CELL);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=x*100000+y;let a=this.m.get(k);if(!a)this.m.set(k,a=[]);a.push(f)}};
Grid.prototype.q=function(b,out,tag){const x0=Math.floor(b[0]/CELL),y0=Math.floor(b[1]/CELL),x1=Math.floor(b[2]/CELL),y1=Math.floor(b[3]/CELL);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const a=this.m.get(x*100000+y);if(a)for(const f of a)if(f._t!==tag){f._t=tag;out.push(f)}}return out};
function bbox(pts){let b=[1e9,1e9,-1e9,-1e9];for(let i=0;i<pts.length;i+=2){const x=pts[i],y=pts[i+1];if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y}return b}
function flat(coords){const o=[];for(const [x,y] of coords){const p=P(x,y);o.push(p[0],p[1])}return o}
const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)};

const G={roads:new Grid(),areas:new Grid(),bld:new Grid(),paths:new Grid()};let ready=false,tag=1;
const RPG=L.Layer.extend({
  onAdd(map){this._map=map;const c=this._c=L.DomUtil.create('canvas','rpg');c.style.cssText='position:absolute;left:0;top:0;pointer-events:none';
    map.getPane('tilePane').appendChild(c);map.on('move zoom viewreset resize zoomend moveend',this._req,this);this._req()},
  onRemove(map){this._c.remove();map.off('move zoom viewreset resize zoomend moveend',this._req,this)},
  _req(){if(this._f)return;this._f=requestAnimationFrame(()=>{this._f=0;this._draw()})},
  redraw(){this._ver=(this._ver||0)+1;this._req()},
  _draw(){const map=this._map,c=this._c,vs=map.getSize(),dpr=Math.min(2,devicePixelRatio||1);
    if(c.width!==vs.x*dpr||c.height!==vs.y*dpr){c.width=vs.x*dpr;c.height=vs.y*dpr;c.style.width=vs.x+'px';c.style.height=vs.y+'px'}
    L.DomUtil.setPosition(c,map.containerPointToLayerPoint([0,0]));
    const z=map.getZoom(),o=map.project(map.containerPointToLatLng([0,0]),z),M=320;
    const B=this._b;
    // reuse the pre-drawn buffer while the view stays inside it (panning costs one image copy)
    if(!(B&&B.ready===ready&&B.z===z&&B.dpr===dpr&&B.v===this._ver&&o.x>=B.ox&&o.y>=B.oy&&o.x+vs.x<=B.ox+B.w&&o.y+vs.y<=B.oy+B.h)){
      const w=vs.x+2*M,h=vs.y+2*M,cv=B&&B.cv||document.createElement('canvas');if(cv.width!==w*dpr||cv.height!==h*dpr){cv.width=w*dpr;cv.height=h*dpr}
      this._b={cv,z,dpr,ready,v:this._ver,ox:Math.round(o.x-M),oy:Math.round(o.y-M),w,h};
      this._render(cv.getContext('2d'),z,this._b.ox,this._b.oy,{x:w,y:h},dpr)}
    const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);
    const b=this._b;x.drawImage(b.cv,Math.round((o.x-b.ox)*dpr),Math.round((o.y-b.oy)*dpr),vs.x*dpr,vs.y*dpr,0,0,vs.x*dpr,vs.y*dpr)},
  _render(x,z,ox,oy,sz,dpr){const map=this._map;x.setTransform(dpr,0,0,dpr,0,0);
    x.fillStyle=C.grass;x.fillRect(0,0,sz.x,sz.y);
    if(!ready)return;
    const k=2**z;
    const mpp=40075016.7*Math.cos(map.getCenter().lat*Math.PI/180)/(256*k); // metres per pixel
    const pad=40/k*0+60;const vb=[(ox-pad)/k,(oy-pad)/k,(ox+sz.x+pad)/k,(oy+sz.y+pad)/k];
    // grass texture: little tufts on a fixed world grid
    if(z>=17){x.fillStyle=C.grass2;const st=z>=18?28:20,wx0=Math.floor(ox/st),wy0=Math.floor(oy/st);
      for(let i=wx0;i<=wx0+sz.x/st+1;i++)for(let j=wy0;j<=wy0+sz.y/st+1;j++){const h=(i*73856093^j*19349663)&255;if(h>90)continue;
        const px=i*st-ox+(h%st),py=j*st-oy+((h>>3)%st);x.fillRect(px,py,3,2);x.fillRect(px+1,py-1,1,1)}}
    const path=(pts)=>{x.beginPath();x.moveTo(pts[0]*k-ox,pts[1]*k-oy);for(let i=2;i<pts.length;i+=2)x.lineTo(pts[i]*k-ox,pts[i+1]*k-oy)};
    const poly=(rings)=>{x.beginPath();for(const r of rings){x.moveTo(r[0]*k-ox,r[1]*k-oy);for(let i=2;i<r.length;i+=2)x.lineTo(r[i]*k-ox,r[i+1]*k-oy);x.closePath()}};
    const t=++tag;
    // areas: green, school grounds, water
    const A=G.areas.q(vb,[],t);
    for(const f of A)if(f.k==='green'){poly(f.r);x.fillStyle=C.park;x.fill()}
    for(const f of A)if(f.k==='school'){poly(f.r);x.fillStyle=C.school;x.fill()}
    for(const f of A)if(f.k==='water'){poly(f.r);x.fillStyle=C.water2;x.fill();x.lineWidth=Math.max(2,3/mpp);x.strokeStyle=C.water2;x.stroke();poly(f.r);x.fillStyle=C.water;x.fill()}
    for(const f of A)if(f.k==='river'){path(f.p);x.lineCap='round';x.lineJoin='round';x.strokeStyle=C.water;x.lineWidth=Math.max(3,8/mpp);x.stroke()}
    // trees in parks
    if(z>=16.5){for(const f of A)if(f.k==='green'&&f.trees){for(const [tx,ty] of f.trees){const px=tx*k-ox,py=ty*k-oy;if(px<-20||py<-20||px>sz.x+20||py>sz.y+20)continue;
        const r=Math.max(3,3.2/mpp);x.fillStyle='#00000026';x.beginPath();x.ellipse(px+r*.3,py+r*.5,r,r*.7,0,0,7);x.fill();
        x.fillStyle=C.tree2;x.beginPath();x.arc(px,py,r,0,7);x.fill();x.fillStyle=C.tree;x.beginPath();x.arc(px-r*.25,py-r*.3,r*.7,0,7);x.fill()}}}
    // footpaths you can walk on
    const W=G.paths.q(vb,[],t);x.lineCap='round';x.lineJoin='round';
    x.strokeStyle=C.walk;x.lineWidth=Math.max(2,3.2/mpp);for(const f of W){path(f.p);x.stroke()}
    // streets: kerb, asphalt, lane marks
    const R=G.roads.q(vb,[],t).sort((a,b)=>b.c-a.c);
    for(const f of R){path(f.p);x.strokeStyle=C.kerb;x.lineWidth=Math.max(3,(RW[f.c]+3)/mpp);x.stroke()}
    for(const f of R){path(f.p);x.strokeStyle=f.c<=2?C.road1:C.road;x.lineWidth=Math.max(2,RW[f.c]/mpp);x.stroke()}
    if(z>=16.5){x.setLineDash([3/mpp,4/mpp]);for(const f of R)if(f.c<=3){path(f.p);x.strokeStyle=f.c<=2?C.yellow:C.line;x.lineWidth=Math.max(1,(f.c<=2?.5:.3)/mpp);x.stroke()}x.setLineDash([])}
    for(const f of A)if(f.k==='rail'){path(f.p);x.strokeStyle=C.rail;x.lineWidth=Math.max(1.5,1.6/mpp);x.setLineDash([1.2/mpp,1.2/mpp]);x.stroke();x.setLineDash([])}
    // buildings: wall block, then the roof lifted by its height (a little oblique, like an RPG town)
    if(z>=15.5){const B=G.bld.q(vb,[],t).sort((a,b)=>a.b[3]-b.b[3]);const lift=Math.min(1,(z-15.5)/2);
      for(const f of B){const h=Math.min(18,2.2+f.fl*1.1)/mpp*.55*lift,pal=PAL[f.k]||PAL[0],r=f.r;
        x.beginPath();x.moveTo(r[0]*k-ox,r[1]*k-oy);for(let i=2;i<r.length;i+=2)x.lineTo(r[i]*k-ox,r[i+1]*k-oy);x.closePath();
        x.fillStyle='#0000002a';x.fill();
        if(h>.5){x.fillStyle=pal[0][f.s%pal[0].length];x.fill();x.strokeStyle='#00000030';x.lineWidth=1;x.stroke();
          // side walls: join the base and the lifted roof
          x.fillStyle=pal[0][f.s%pal[0].length];for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,ax=r[i]*k-ox,ay=r[i+1]*k-oy,bx=r[j]*k-ox,by=r[j+1]*k-oy;
            if(bx<ax)continue; // south-facing walls only
            x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.lineTo(bx,by-h);x.lineTo(ax,ay-h);x.closePath();x.fill();x.strokeStyle='#0000001f';x.stroke()}}
        x.beginPath();x.moveTo(r[0]*k-ox,r[1]*k-oy-h);for(let i=2;i<r.length;i+=2)x.lineTo(r[i]*k-ox,r[i+1]*k-oy-h);x.closePath();
        x.fillStyle=pal[1][f.s%pal[1].length];x.fill();x.strokeStyle='#00000040';x.lineWidth=1;x.stroke()}}
    // zoomed out, soften the town so the homes you looked up stand out
    if(z<16.5){x.fillStyle=`rgba(255,255,255,${Math.min(.45,(16.5-z)*.3)})`;x.fillRect(0,0,sz.x,sz.y)}
  }
});
let layer=null;
window.RPG={
  init(map){layer=new RPG();layer.addTo(map);
    Promise.all([fetch('data/base.json').then(r=>r.json()),fetch('data/bld.json').then(r=>r.json()),fetch('data/fac.json').then(r=>r.json())]).then(([b,bl,fac])=>{
      for(const f of b.roads){const g=f.geometry;for(const cs of g.type==='LineString'?[g.coordinates]:g.coordinates){const p=flat(cs);const o={c:f.properties.c||5,p};G.roads.add(o,bbox(p))}}
      for(const f of b.rail){const g=f.geometry;for(const cs of g.type==='LineString'?[g.coordinates]:g.coordinates){const p=flat(cs);G.areas.add({k:'rail',p},bbox(p))}}
      for(const f of b.water){const g=f.geometry;
        if(g.type==='Polygon'){const r=g.coordinates.map(flat);G.areas.add({k:'water',r},bbox(r[0]))}
        else for(const cs of g.type==='LineString'?[g.coordinates]:g.coordinates){const p=flat(cs);G.areas.add({k:'river',p},bbox(p))}}
      for(const f of b.green){const g=f.geometry;for(const P0 of g.type==='Polygon'?[g.coordinates]:g.coordinates){const r=P0.map(flat),bb=bbox(r[0]);
        // scatter trees inside, on a fixed grid so they don't move
        const trees=[],st=S0/2**21*14;for(let X=Math.ceil(bb[0]/st)*st;X<bb[2];X+=st)for(let Y=Math.ceil(bb[1]/st)*st;Y<bb[3];Y+=st){const h=hash(Math.round(X*1e7)+','+Math.round(Y*1e7));if(h%3)continue;const tx=X+(h%7-3)*st*.12,ty=Y+((h>>4)%7-3)*st*.12;if(inR(r[0],tx,ty))trees.push([tx,ty])}
        G.areas.add({k:'green',r,trees},bb)}}
      for(const p of (fac.polys.school||[])){const g=p.g;for(const P0 of g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]){const r=P0.map(flat);G.areas.add({k:'school',r},bbox(r[0]))}}
      for(const a of bl){const k=a[0],fl=a[1];let X=a[2],Y=a[3];const r=[];for(let i=2;i<a.length;i+=2){if(i>2){X+=a[i];Y+=a[i+1]}const p=P(121.4+X/1e6,24.9+Y/1e6);r.push(p[0],p[1])}
        const bb=bbox(r);G.bld.add({k,fl,r,b:bb,s:hash(r[0]+''+r[1])},bb)}
      ready=true;layer.redraw();
    }).catch(e=>console.error(e))},
  setPaths(WK){ // the walk network, drawn as footpaths under the streets
    const seen=new Set();for(let u=0;u<WK.n;u++)for(let e=WK.off[u];e<WK.off[u+1];e++){const v=WK.to[e];if(v<u)continue;
      const a=P(WK.X[u],WK.Y[u]),b=P(WK.X[v],WK.Y[v]),p=[a[0],a[1],b[0],b[1]];G.paths.add({p},bbox(p))}
    if(layer)layer.redraw()},
  redraw(){if(layer)layer.redraw()}
};
function inR(R,x,y){let c=false;for(let i=0,j=R.length-2;i<R.length;j=i,i+=2){const ax=R[i],ay=R[i+1],bx=R[j],by=R[j+1];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)c=!c}return c}
})();
